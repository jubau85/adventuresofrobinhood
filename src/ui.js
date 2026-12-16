// Oberfläche: Kopfleiste, Meldungen, Tafeln (Siedlung, Burg, Gefolge, Aufträge, Politik, Karte, Menü).

import { G, log, homeName, playerColor, versionText, NUR_ENGLAND, STEAM_SEITE } from './state.js';
import { protokollZeigen, protokollPfad, fehlerBericht, BERICHT_AN } from './protokoll.js';
import { oberflaecheFest, setOberflaecheFest, felderVerschoben, anordnungZuruecksetzen, initAnordnung } from './anordnung.js';
import {
  FACTIONS, FACTION_IDS, GOODS, GOOD_IDS, GOOD_CATS, ITEMS, SLOTS, SLOT_NAME, CLASSES, BUILDINGS, BUILDING_IDS,
  TYPE_NAME, siteTypeName, SEASONS, REGIONS, dirText, CASTLE_BONUS, FOOD_PRICE, FOOD_GOODS, GROUP_TYPES, DAY_LEN,
  OVERSEAS, NORTH_PORTS, KOGGE, TROOPS, FORMS, FORM_IDS, RANKS, BANNER_RANKS,
  WAREN_BILD,
} from './data.js';
import {
  bannerList, troopsOf, bannerById, bannerLeader, bannerName, bannerWesen, persOf, persText, persHint, bannerLoyalty, bannerTreueGruende, loyaltyText, troopOffers, hireTroops, freeCaptains,
  newBanner, disbandBanner, moveTroops, dismissTroops, setBannerPlan, setBannerForm, PLANS, PLAN_IDS, BN_MAX, troopWages, troopSample,
  bannerHud, bannerFormKey, bannerPause, bannerSlow, bannerCyclePlan, bannerOrder, bannerSelect, bannerSelectAll, probeBattle, troopList, bannerRuheHud,
  troopRank, bannerRank, bannerBond, bannerBearer, setBearer, freeVeterans, promoteInfo, promoteTroops, drillTroops, troopsAll, BN_BANNERS, bannerShow,
  setGarrison, garrisonBlock, garrisonBanners, BN_GARRISON, inBurg, setMauer, mauerBlock, mauerAlle, quartier, quartierBlock,
} from './banner.js';
import {
  OVERSEAS_IDS, voyage, voyageBlock, voyageCost, sailHome, homeBlock, sailCoast, coastHours, kogge, koggeAt, koggeBlock,
  buyKogge, sellKogge, stowAll, unloadAll, holdOf, holdFree, holdLoad, osGoods, osMarket, osBuyPrice, osSellPrice, osBuy, osSell, osHave, osFree,
} from './nordsee.js';
import { werftView, flotteKaufen, flotteVerkaufen, flotteEinschiffen } from './flotte.js';
import {
  buy, sell, sellStored, storedSellPrice, buyPrice, sellPrice, cargoUsed, shopItems, itemBuyPrice, itemSellPrice, buyItem, sellItem, siteById, shopBeyond, ordersAt, orderDays, orderReady, pickOrder, fmtWarte, isNorthPort, itemMacher, beyondText, handwerkerAt, pferdeStufe, PFERDE_NAME, itemBlock, itemNeedText,
} from './economy.js';
import { betriebeAlle, betriebeAt, betriebOrt, betriebEigenLand, betriebArten, betriebPreis, betriebGewinn, betriebNah, kaufeBetrieb, betriebAusbau, betriebAufgeben, betriebSchalter, betriebAnliefern, betrFuhreInfo, betriebFuhre, betriebMitnehmen, betriebVerkaufen, BETR_STUFE, BETR_LAEUFE, BETR_LOHN, BETRIEB_MAX, BETRIEB_ORT_MAX } from './betriebe.js';
import { WEG_STUFE, WEG_UNTERHALT, WEG_TEMPO, WEG_SCHUTZ, WEG_NEU, wegBauInfo, wegAusbauen, wegZoll, bauRestTage, bauProzent, ORT_UNTERHALT, ORT_R, ortEigen, ortWegBauInfo, ortWegAusbauen, strassenVon, strassenImBau, strassenZiele, strasseBauBlock, strasseBauen } from './strassen.js';
import { GEWERKE, GEWERK_STUFE, GEWERK_GRUPPE } from './gewerke.js';
import { FUHR, FUHR_MAX, fuhrAlle, fuhrMarkt, fuhrPreis, fuhrRueck, buyFuhr, sellFuhr, parkFuhr, nahHeim, fuhrTempo, fuhrFutter } from './fuhrpark.js';
import {
  repStatus, isHostileFaction, isAlly, alliesCount, acceptQuest, canDeliver, deliverQuest, claimQuest,
  deliverLetter, abandonQuest, questTarget, refreshTownQuests, giftCost, giveGift, ALLY_AT, HOSTILE_AT, parteiLeute,
} from './politics.js';
import { botenAngebote, botenAnnehmen, botenAblehnen, BOTEN_ART } from './boten.js';
import {
  bLevel, levelName, partyCap, cargoCap, cargoCapTeile, buildInfo, startBuild, hire, setCompanionStatus, dismiss,
  castleDefense, dailyBalance, storeCargo, loadCargo, castleSite, homeBase, seatSite, isHomeBase, conProgress, villageHouses, foodNeed, foodStock,
  castlePlots, castleLayout, homeBesieged, bakeCap, repairCost, startRepair, demolish, typeChangeCost, typeChangeDays, typeChangeLosses, startTypeChange, castleTypeName,
  fernBauListe, fernBauKey, fernBauInfo, fernBauTage,
} from './castle.js';
import { CASTLE_TYPES, TYPE_IDS, OUTER_ONLY, STACKABLE, PLOT_BUILDINGS, castleType } from './plots.js';
import { partyMembers, equip, unequip, previewEquip, xpNeeded, setPlayerPath, ferryRoutes, ferryCost, sail, laufVon } from './units.js';
import { seasonIndex, yearOf, clockText, passHours, hourOf } from './sim.js';
import { buffActive } from './life.js';
import { drawMap, miniToWorld, mapLod, strohpuppeMalen, ORTSZEICHEN, drawOrtszeichen, ortszeichenArt, ozVorladen } from './render.js';
import { herrschaftAt, reichKurz, artName, gebietSitz } from './herrschaften.js';
import { landAt, flussVereist, inEngland } from './world.js';
import {
  canRaid, raidBlock, raidable, startRaid, isBlighted, isAbandoned, canDonate, donate, donateCost, atone, atoneCost, siteHouses, underConstruction, standing,
  dorfBauGrund, dorfBauKosten, dorfBauArt,
} from './dynamics.js';
import { tourneyAt, canJoin, joinTourney, tourneyJoined, tourneyIsMe, tourneyPending, tourneyFee, tourneySperre, TJ_AUSRICHTEN, hostTourneyBlock, hostTourney, tourneyErsetztText, tourneyArt } from './tournament.js';
import { FEST_ARTEN, festKosten, festGaeste, festSperre, planFest } from './feste.js';
import { hochzeit, hochzeitView, hochzeitBild, hzTagWahl, hzStufeWahl, hzGastWahl, hzZukaufWahl, hzEinladen } from './hochzeit.js';
import { siegeAt, siegeStatus, sideBlock, sideOffer, joinSiege, canCallStorm, callStorm, hasHomeGate, homeGateClosed, setHomeGate, abortOwnSiege, siegeInfo, workPrice, workBlock, buildSiegeWork, siegeTalk, siegeBribe, answerHerald, siegeSally, siegeAskHelp, siegeHelpBlock, sallyBlock, sallyOut } from './siege.js';
import { SIEGE_WORKS, SIEGE_WORK_IDS, ENTRY_NAME } from './belagerung.js';
import { siteEco, siteMakes, siteNeeds, RECIPES, fairAt, fairsNow } from './wirtschaft.js';
import { EXTRA_NACH, EXTRAS, extrasPool, extraById, extraName, freeExtras, assignExtra, clearSlot, setChapelRelic, dismissExtra, extraOffers, buyExtra, extraPlace, relicOffer, buyRelic, supplyState, chapelPilgrims, WEEKDAYS, weekday, isTruceDay, isUnluckyDay, MEN_PER_RATION } from './reliquien.js';
import {
  holdingOf, isHeld, isOwnSite, heldSites, ORDERS, ORDER_IDS, WORKS, castellanOf, holdingEff, worksDone, nextWork, holdingDefense, holdingIncome,
  setHoldingOrder, appointCastellan, recallCastellan, repairCostHolding, repairHolding, RECRUIT, recruitHolding, workCost, payWork,
  LEVIES, levyCost, SIEGE_GEAR, MERC_COST, siegeHelpers, besiegeBlock, startOwnSiege, counterStrength, holdingLine, burgArbeiten, BURG_ARBEIT,
} from './holdings.js';
import {
  trips, planTrip, startTrip, REISE_FELDER, stopRoute, recallTrip, travelCandidates, travelerTrip, tripPos, fmtDays, DELEGABLE, WAGON, nowDay, towardText,
} from './travels.js';
import {
  THEATERS, THEATER_IDS, ALLEGIANCE, allegiance, war, sideStrength, sideTitle, sideColor, sideOfSeat, theaterSeats, goalProgress, warEnded,
  swearTo, sendSupport, supportCost, supportActive, humanOaths, oathChoices, oathLand, oathNom, isWarSide,
} from './war.js';
import { HOSTS, HOST_IDS, commanders, commander, cmdName, cmdWesen, leaderDef, statusText, TRAITS, MEN_MAX, hostEnemies } from './heerfuehrer.js';
import { captiveList, holderName, ransomOwn, exchangeFor, swapCandidate, buyOther, breakOut, giveBack, keepCaptive, releaseHeld, kerkerGruppen, kerkerLoesegeld, kerkerWerben, kerkerFrei } from './gefangen.js';
import { landfriedenList, LF_WAR_AT } from './landfrieden.js';
import { MINE_YIELD, leaseCost, ownsShare, leaseMine, hermitState, visitHermit, hermitAdvice, canBless, hermitBless, hermitGift } from './mines.js';
import { WEATHER_NAME, weatherKind, windNow, windName } from './weather.js';
import { CHEATS, cheatOn, anyCheat, toggleCheat, cheatDo, teleport } from './cheats.js';
import { AUFLOESUNGEN, SCHLACHTGROESSEN, HAUSSTILE, opts, setOpt } from './optionen.js';
import { SPRACHEN, sprache, spracheWahl, setSprache, spracheName, spTausend, spKomma, tr } from './sprache.js';
import { campGoods, buyAtCamp, campRecruits, hireAtCamp, CAMP_TEXT, townMercs, hireInTown } from './camps.js';
import { armsSVG } from './heraldry.js';
import { mpRoster, seatName } from './mp.js';
import { PVP_NAMES, pvpPlayers, pvpDeclareFeud, pvpOffer, pvpAccept, pvpDecline, pvpEndAlliance, pvpGift, GIFTS } from './pvp.js';
import { heimParteien, family, married, ageText, childAge, kinWith, herrMatch, herrMarryBlock, marryHerr, dowryOf, houseMatch, houseMarryBlock, marryHouse, wardBlock, sendWard, recallWard, betrothBlock, betroth, BRAUTGABE, WARD_AGE, YEAR_DAYS, KIND_JAHR, PAGE_AGE, KNAPPE_AGE, RITTER_AGE, PAGE_AUSSTATTUNG, KLOSTER_GABE, PFLEGE_KOST, PFLEGE_RUHM, knappeBlock, sendKnappe, knappeRuhm, knappeTitel, sohnImGefolge, klosterListe, klosterBlock, sendKloster, klosterName, pflegeListe, pflegePlaetze, pflegeAngebot, pflegeBlock, pflegeAnnehmen, pflegeAblehnen, pflegeHeimschicken } from './familie.js';
import { KEEP_FLOORS, ROOMS, ROOM_MAX, STUFE_NAME, hasRoom, roomLv, roomCon, roomBlock, roomCost, roomDays, roomNeed, roomEffText, startRoom, keepName } from './bergfried.js';
import { keepSchnitt, keepRaumView } from './bergfriedbild.js';
import {
  herrenAmSitz, herrPol, herrStatus, herrName, herrStufe, herrGeistlich, herrDa, herrBund, herrVasallVonDir, herrInFehde, herrGefangen, meineVasallen,
  meineVerbuendeten, herrLehnsText, herrBezirke, herrBurgen, HERR_GABE, HERR_FEST, gabeBlock, herrGeschenk, festBlock, herrFestGeben, duellBlock,
  duellChance, herrDuell, bundNoetig, bundBlock, herrBundAnbieten, herrBundKuendigen, fehdeBlock, herrFehdeAnsagen, herrSuehnePreis, friedenBlock,
  herrFriedenKaufen, angebotBlock, herrAngebotAnnehmen, burgHerr,
} from './herrpolitik.js';
import { difficulty, herrKasse, herrEinkommen, herrWesen, herrPartei, halterOrte, ortHalter, isHerrHalter, halterName, vasallenVon, kroneKasse, kroneEinkommen, kronSold, LH_SOLD } from './lehen.js';
import { herren, herrById, herrState, herrDisplayName } from './herren.js';
import { herrHeldRel } from './fehden.js';
import { hausText, lageImLand } from './haeuser.js';
import { herrBitte, bitteBlock, herrBitteAnnehmen, herrBitteAblehnen } from './herrsinn.js';
import { ladung, ladungCmd, ladungNah, antretenBlock, ladungAntreten, schildgeld, schildgeldBlock, ladungZahlen, hfSchuld, hfMeineLeute, aufgebotVon, hfHerrscher, vasallenRufBlock, vasallenRufen, lehnsleuteBeiDir, HF_TAGE } from './heerfolge.js';
import { unitWesen, wesenPunkt, wesenText, wesenName, wesenBekannt, wesenEindruck, wesenBegegnung, sendKundschafter, kundschafterBlock, KUNDSCHAFTER_PREIS } from './wesen.js';
import { SHIRES, HOME_SHIRE, shireOfSite, shireName, shireSites, shireOwner, ownerName, ownerPhrase, ownerColor, shireTax } from './shires.js';
import { sym, symInstall, symFill } from './symbole.js';
import { initTips, tipCheck, hideTip, begriff, tipAttr, tipText, LEX } from './erklaer.js';
import {
  leuteHerrschaften, leuteWert, leuteWort, leuteFleiss, leuteZiel, leuteLasten, leuteAufstand, leuteKeyOf, leuteBesuch, leuteLastSetzen,
  leuteNachgeben, leuteFreikaufen, leuteFreikaufKosten, leuteNiederschlagen, leuteNiederGrund, LEUTE_ABGABE, LEUTE_FRON,
} from './stimmung.js';
import { SCHRITTE, initRatgeber, renderRatgeber, ratgeberMark, ratgeberDone, ratgeberReset, ratgeberState } from './ratgeber.js';
import { renderKampagne, initKampagne } from './kampagne.js';
import { zwischenStart } from './zwischen.js';
import { drawLobbyMap } from './shiremap.js';

export function byId(id) { return document.getElementById(id); }

export function esc(v) {
  return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const fmt = (n) => spTausend(n);

// ---------------------------------------------------------------- Kopfleiste & Meldungen
export function updateHUD() {
  const s = G.s;
  if (!s) return;
  // __de: zuletzt gesetzter (deutscher) Wert, die Anzeige kann übersetzt sein (sprache.js)
  const set = (id, v) => { const el = byId(id); if (el && el.__de !== String(v)) { el.__de = String(v); el.textContent = v; } };
  set('hud-gold', fmt(s.gold));
  set('hud-renown', fmt(s.renown));
  set('hud-party', `${partyMembers().length}/${partyCap()}`);
  set('hud-cargo', `${cargoUsed()}/${cargoCap()}`);
  set('hud-hp', `${Math.ceil(s.player.hp)}/${s.player.st.maxHp}`);
  const wn = WEATHER_NAME[weatherKind()], wd = windNow();
  // Kräftiger Wind steht oben mit (den Wind zeigt sonst der Pfeil im Kompass)
  const wi = wd.str >= 0.8 ? `Sturm aus ${windName(wd.dir).replace('wind', 'en')}` : wd.str >= 0.55 ? `starker ${windName(wd.dir)}` : '';
  set('hud-date', `Tag ${s.day} · ${SEASONS[seasonIndex()]} ${yearOf()}${wn ? ` · ${wn}` : ''}${wi ? ` · ${wi}` : ''}${buffActive() ? ' · ausgeruht' : ''}`);
  set('hud-clock', clockText());
  const mode = byId('hud-mode');
  const label = [G.fast ? 'Zeitraffer' : '', G.s.schutz > 0 ? `geschützt ${Math.ceil(G.s.schutz)} s` : '', anyCheat() ? 'Testmodus' : ''].filter(Boolean).join(' · ');
  mode.hidden = !label;
  set('hud-mode', label);
  set('order-label', { folgen: 'Folgen', halten: 'Halten', angriff: 'Angriff', rueckzug: 'Rückzug' }[s.order]);
  const oi = byId('order-ico');
  if (oi && oi.dataset.sym !== s.order) { oi.dataset.sym = s.order; symFill(oi.parentNode); }
  const hpEl = byId('hud-hp-wrap');
  if (hpEl) hpEl.classList.toggle('low', s.player.hp < s.player.st.maxHp * 0.35);
  const ride = document.querySelector('[data-tool="ride"]');
  if (ride) ride.classList.toggle('on', !!s.player.mounted);
  const fast = document.querySelector('[data-tool="fast"]');
  if (fast) fast.classList.toggle('on', G.fast);
  // Kleine Kampagne: In Wartezeiten leuchten Reiten und Zeitraffer (kampagne.js, W30/W31), Gefolge und Karte in dem
  // Schritt, der sie braucht (W37)
  const wink = G.kampagneWink || (() => false);
  if (fast) fast.classList.toggle('wink', wink('fast'));
  if (ride) ride.classList.toggle('wink', wink('ride'));
  for (const t of ['party', 'map']) { const b = document.querySelector(`[data-tool="${t}"]`); if (b) b.classList.toggle('wink', wink(t)); }
  fokusLeisten();
  // Boten warten auf der Burg (boten.js): Punkt am Aufträge-Knopf
  const qb = document.querySelector('[data-tool="quests"]');
  if (qb) qb.classList.toggle('ruf', botenAngebote().length > 0);
  const now = performance.now();
  for (const el of byId('log').children) el.classList.toggle('old', now - Number(el.dataset.t) > 25000);
  renderBattleBar();
  // Kleine Kampagne: Kapitel und Ziele im Kasten des Ratgebers (kampagne.js)
  if (!renderKampagne()) renderRatgeber();
}

// ---------------------------------------------------------------- Lehrzeit-Fokus (kampagne.js, W37)
// Was die Lehrzeit noch nicht braucht, ist grau und nicht bedienbar (Knöpfe, Reiter) oder ausgeblendet (Kopfleiste).
// '' heißt frei, sonst steht der Grund in der Erklärblase.
export function fokusSperre(was) { return G.kampagneFokus ? G.kampagneFokus(was) : ''; }
const FOKUS_TOOL = { party: 'tafel:party', quests: 'tafel:quests', politics: 'tafel:politics', map: 'tafel:map', order: 'tool:order', fast: 'tool:fast' };
const FOKUS_HUD = { 'hud-renown': 'hud:ruhm', 'hud-party': 'hud:gefolge', 'hud-cargo': 'hud:ladung' };
let fokusSig = null;
function fokusLeisten() {
  const sp = {};
  for (const [t, k] of Object.entries(FOKUS_TOOL)) sp[t] = fokusSperre(k);
  for (const [id, k] of Object.entries(FOKUS_HUD)) sp[id] = fokusSperre(k);
  const sig = JSON.stringify(sp);
  if (sig === fokusSig) return;
  fokusSig = sig;
  for (const t of Object.keys(FOKUS_TOOL)) {
    const b = document.querySelector(`#toolbar [data-tool="${t}"]`);
    if (!b) continue;
    b.classList.toggle('gesperrt', !!sp[t]);
    if (sp[t]) { b.setAttribute('aria-disabled', 'true'); b.dataset.sperre = sp[t]; } else { b.removeAttribute('aria-disabled'); delete b.dataset.sperre; }
  }
  for (const id of Object.keys(FOKUS_HUD)) { const el = byId(id); if (el && el.parentElement) el.parentElement.classList.toggle('fokus-aus', !!sp[id]); }
}

// ---------------------------------------------------------------- Schlachtleiste (banner.js)
// Größe der Schlachtleiste: voll, klein (eine Zeile) oder aus (nur ein kleiner Knopf zum Zurückholen); Taste Tab
const BB_SIZES = ['voll', 'klein', 'aus'];
export function battleBarSize() {
  if (!G.ui.bbSize) { let v = null; try { v = localStorage.getItem('ritter-schlachtleiste'); } catch (e) { /* ohne Speicher */ } G.ui.bbSize = BB_SIZES.includes(v) ? v : 'voll'; }
  return G.ui.bbSize;
}
export function cycleBattleBar() {
  G.ui.bbSize = BB_SIZES[(BB_SIZES.indexOf(battleBarSize()) + 1) % BB_SIZES.length];
  try { localStorage.setItem('ritter-schlachtleiste', G.ui.bbSize); } catch (e) { /* ohne Speicher */ }
  renderBattleBar(true);
}
// Ort der Schlachtleiste: oben in der Mitte, links, rechts, unten oder frei, wohin man sie am Griff ⠿ (oder an einer
// freien Stelle der Leiste) gezogen hat. Gilt für dieses Gerät; der freie Platz wird als Anteil der Fenstergröße gemerkt,
// damit er auch bei anderer Fenstergröße passt, und so begrenzt, dass die Leiste immer ganz zu sehen ist.
const BB_ORTE = [['oben', 'oben'], ['links', 'links'], ['rechts', 'rechts'], ['unten', 'unten'], ['frei', 'frei', 'Wo du sie hingezogen hast: am Griff ⠿ links in der Leiste ziehen']];
export function battleBarPlace() {
  if (!G.ui.bbOrt) {
    let v = null, xy = null;
    try { v = localStorage.getItem('ritter-schlachtleiste-ort'); xy = JSON.parse(localStorage.getItem('ritter-schlachtleiste-xy') || 'null'); } catch (e) { /* ohne Speicher */ }
    G.ui.bbXY = Array.isArray(xy) && Number.isFinite(xy[0]) && Number.isFinite(xy[1]) ? xy : null;
    G.ui.bbOrt = BB_ORTE.some(([k]) => k === v) && (v !== 'frei' || G.ui.bbXY) ? v : 'oben';
  }
  return G.ui.bbOrt;
}
function saveBattleBarPlace() {
  try { localStorage.setItem('ritter-schlachtleiste-ort', G.ui.bbOrt); if (G.ui.bbXY) localStorage.setItem('ritter-schlachtleiste-xy', JSON.stringify(G.ui.bbXY.map((v) => Math.round(v * 1000) / 1000))); } catch (e) { /* ohne Speicher */ }
}
export function setBattleBarPlace(v) {
  battleBarPlace();
  if (!BB_ORTE.some(([k]) => k === v)) return;
  if (v === 'frei' && !G.ui.bbXY) {   // noch nie gezogen: dort frei machen, wo sie gerade steht
    const el = byId('battlebar'), host = el && el.offsetParent;
    if (el && host && !el.hidden) { const r = el.getBoundingClientRect(), hr = host.getBoundingClientRect(); G.ui.bbXY = [(r.left - hr.left) / hr.width, (r.top - hr.top) / hr.height]; } else G.ui.bbXY = [0.3, 0.08];
  }
  G.ui.bbOrt = v;
  saveBattleBarPlace();
  placeBattleBar();
}
function placeBattleBar() {
  const el = byId('battlebar');
  if (!el) return;
  const ort = battleBarPlace();
  for (const [k] of BB_ORTE) el.classList.toggle(`at-${k}`, k === ort);
  const host = el.offsetParent;
  if (ort === 'frei' && G.ui.bbXY && host) {
    const W = host.clientWidth, H = host.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = `${Math.round(Math.max(4, Math.min(W - w - 4, G.ui.bbXY[0] * W)))}px`;
    el.style.top = `${Math.round(Math.max(4, Math.min(H - h - 4, G.ui.bbXY[1] * H)))}px`;
  } else if (el.style.left || el.style.top) { el.style.left = ''; el.style.top = ''; }
}
// Ziehen am Griff oder an einer freien Stelle der Leiste (nicht an Knöpfen und Kärtchen); erst ab ein paar Bildpunkten
function dragBattleBar(bar, e) {
  const host = bar.offsetParent;
  if (!host) return;
  e.preventDefault(); e.stopPropagation();
  const hr = host.getBoundingClientRect(), r = bar.getBoundingClientRect();
  const ox = e.clientX - r.left, oy = e.clientY - r.top, sx = e.clientX, sy = e.clientY;
  let moved = false;
  try { bar.setPointerCapture(e.pointerId); } catch (err) { /* ältere Browser */ }
  const move = (ev) => {
    if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
    moved = true; bar.classList.add('dragging');
    G.ui.bbOrt = 'frei'; G.ui.bbXY = [(ev.clientX - ox - hr.left) / hr.width, (ev.clientY - oy - hr.top) / hr.height];
    placeBattleBar();
  };
  const up = () => {
    bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up);
    bar.classList.remove('dragging');
    if (!moved) return;
    // gemerkt wird, wo sie nach dem Begrenzen wirklich steht
    const rr = bar.getBoundingClientRect(), hh = host.getBoundingClientRect();
    G.ui.bbXY = [(rr.left - hh.left) / hh.width, (rr.top - hh.top) / hh.height];
    saveBattleBarPlace();
    if (G.ui.panel === 'optionen') renderPanel();
  };
  bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
}
const BB_GRIP = '<span class="grip" title="Ziehen: Schlachtleiste verschieben (Ort auch unter Optionen)" aria-hidden="true">⠿</span>';
export function renderBattleBar(force = false) {
  const el = byId('battlebar');
  if (!el) return;
  const h = bannerHud();
  if (!h) {
    // W14: Ohne Schlacht steht die Leiste trotzdem da, sobald Truppen mitziehen
    const r = G.started ? bannerRuheHud() : null;
    if (!r) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; el._h = ''; } return; }
    if (el.hidden) { el.hidden = false; force = true; }
    renderRuheBar(el, r, force);
    return;
  }
  if (el.hidden) { el.hidden = false; force = true; }
  const size = battleBarSize();
  el.classList.toggle('small', size !== 'voll');
  el.classList.toggle('off', size === 'aus');
  // Befehle gehen an die gewählten Banner (Kärtchen oder Fahne anklicken, Umschalt/Strg für mehrere, 0 für alle)
  const sel = h.banners.filter((b) => b.sel && b.state !== 'aufgerieben');
  const short = (b) => (b.key === 'eigen' ? 'Dein Banner' : b.name.replace(/^Banner von /, ''));
  const allSel = h.cmdN > 1 && sel.length === h.cmdN;
  const selWho = !sel.length ? '' : sel.length === 1 ? short(sel[0]) : allSel ? 'Alle Banner' : `${sel.length} Banner`;
  const allForm = (f) => sel.length > 0 && sel.every((b) => b.formId === f), allOrd = (o) => sel.length > 0 && sel.every((b) => b.order === o);
  const ORD = [['folgen', 'Folgen', '1', 'Folgt mir: an deiner Seite bleiben'], ['halten', 'Halten', '2', 'Stellung halten, wo sie stehen'], ['angriff', 'Vorrücken', '3', 'Vorrücken und angreifen'], ['verfolgen', 'Verfolgen', '8', 'Fliehenden nachsetzen'], ['rueckzug', 'Rückzug', '9', 'Vom Feind lösen, zurückziehen und dort stehen bleiben; gekämpft wird nur in Notwehr. Rechtsklick ins Feld: dorthin ziehen und halten']];
  const mineN = h.banners.filter((b) => b.side === 0).reduce((a, b) => a + b.men, 0), foeN = h.banners.filter((b) => b.side === 1).reduce((a, b) => a + b.men, 0);
  // Weiter/Pause steht immer vorn und ist immer beschriftet (auch klein und ausgeblendet, solange die Zeit steht)
  // Im Mehrspieler läuft die Zeit für alle: kein Anhalten, keine Zeitlupe
  const goBtn = G.mp ? '' : `<button class="go${h.pause ? ' on' : ''}" data-bact="pause" title="${h.pause ? 'Die Zeit steht still: weiter mit Q' : 'Zeit anhalten (Q)'}"><kbd>Q</kbd>${h.pause ? 'Weiter' : 'Pause'}</button>`;
  if (size !== 'voll') {
    const kb = (on, act, data, key, title) => `<button class="${on ? 'on' : ''}" data-bact="${act}" ${data} title="${esc(title)}"><kbd>${key}</kbd></button>`;
    const html = size === 'aus'
      ? `${BB_GRIP}${h.pause ? goBtn : ''}<button data-bact="size" title="Schlachtleiste zeigen (Tab)">Schlacht ${mineN} : ${foeN} <kbd>Tab</kbd></button>`
      : `<div class="brow">${BB_GRIP}${goBtn}${G.mp ? '' : kb(h.slow, 'slow', '', 'X', 'Zeitlupe (X)')}${kb(h.rumor === 'geruecht', 'show', '', 'C', 'Zeig dich deinen Leuten (C)')}${sel.length ? `<span class="sep"></span><span class="selwho" title="Befehle gehen an: ${esc(sel.map(short).join(', '))}">${esc(selWho)}</span>${FORM_IDS.map((f) => kb(allForm(f), 'form', `data-f="${FORMS[f].key}"`, FORMS[f].key, FORMS[f].name)).join('')}<span class="sep"></span>${ORD.map(([o, l, k, t]) => kb(allOrd(o), 'order', `data-o="${o}"`, k, `${l}: ${t}`)).join('')}${h.cmdN > 1 ? kb(allSel, 'all', '', '0', 'Alle deine Banner wählen (0)') : ''}` : ''}<span class="muted">${mineN} : ${foeN} Mann · gefallen ${h.fallen[0]} : ${h.fallen[1]}</span><button data-bact="size" title="Leiste ausblenden (Tab)" aria-label="Leiste ausblenden">${sym('pfeil')}</button></div>`;
    if (force || el._h !== html) { el.innerHTML = html; el._h = html; placeBattleBar(); }
    return;
  }
  const fb = (f) => `<button class="${allForm(f) ? 'on' : ''}" data-bact="form" data-f="${FORMS[f].key}" title="${esc(FORMS[f].text)}"><kbd>${FORMS[f].key}</kbd>${esc(FORMS[f].name)}</button>`;
  const ob = ([o, label, key, t]) => `<button class="${allOrd(o) ? 'on' : ''}" data-bact="order" data-o="${o}" title="${esc(t)}"><kbd>${key}</kbd>${label}</button>`;
  const mor = (m) => `<i class="mor"><i style="width:${m}%;background:${m > 50 ? '#7cc45a' : m > 30 ? '#e0b030' : '#d8503a'}"></i></i>`;
  const flagTxt = (b) => (b.flag === 'unten' ? ' · <span class="warn">Banner am Boden</span>' : b.flag === 'verloren' ? ' · <span class="warn">verloren</span>' : '');
  // Deine Banner: kompakte, nummerierte Kärtchen im Raster (bis zu 12 Banner); ein Klick wählt das Banner für Befehle
  // (Umschalt/Strg: dazu oder weg), der kleine Knopf schaltet den Plan eines Gefolgsbanners weiter (was es ohne Befehl tut)
  const ORDN = { folgen: 'Folgen', halten: 'Halten', angriff: 'Vorrücken', verfolgen: 'Verfolgen', rueckzug: 'Rückzug' };
  const PLAN_KURZ = { mitte: 'Mitte', links: 'Links', rechts: 'Rechts', reserve: 'Rückhalt', halten: 'Halten', sturm: 'Sturm' };
  const chip = (b, i) => `<div class="bchip mine side${b.side}${b.sel ? ' sel' : ''}${b.state === 'flieht' || b.state === 'aufgerieben' ? ' flee' : ''}"${b.cmd ? ` data-bact="sel" data-id="${b.id}"` : ''} title="${esc(b.name)}${b.pers ? `: ${esc(b.pers)}` : ''} · ${b.men}/${b.start} Mann, ${esc(b.form)}, ${esc(b.state)}, Moral ${b.morale}${b.cmd ? '. Klicken: wählen, mit Umschalt oder Strg dazu' : ''}"><span class="l1"><span class="nr">${i + 1}</span><span class="swatch" style="--c:${b.color}"></span><b>${esc(short(b))}</b>${b.key === 'gefolge' && b.cmd ? `<button class="plan" data-bact="plan" data-id="${b.id}" title="Plan ohne Befehl: ${esc(PLANS[b.plan] ? `${PLANS[b.plan].name}, ${PLANS[b.plan].text}` : '')}. Klicken: weiterschalten">${esc(PLAN_KURZ[b.plan] || b.plan)}</button>` : ''}</span><span class="l2">${b.men}/${b.start} · ${esc(b.form)} · ${esc(b.state)}${flagTxt(b)}${b.key === 'gefolge' && b.order ? ` · <em>${ORDN[b.order]}</em>` : ''}</span>${mor(b.morale)}</div>`;
  // Fremde Heere (Gegner und Verbündete): ein Kärtchen je Heer, mit Bannern, Männern, Fliehenden und mittlerer Moral
  const groupChips = (list) => {
    const by = new Map();
    for (const b of list) { const k = b.name.split(':')[0]; const e = by.get(k) || { name: k, side: b.side, color: b.color, n: 0, men: 0, start: 0, mor: 0, flee: 0, forms: new Set() }; e.n++; e.men += b.men; e.start += b.start; e.mor += b.morale; if (b.state === 'flieht' || b.state === 'aufgerieben') e.flee++; else e.forms.add(b.form); by.set(k, e); }
    return [...by.values()].map((e) => `<div class="bchip side${e.side}${e.flee === e.n ? ' flee' : ''}" title="${esc(list.filter((b) => b.name.startsWith(e.name)).map((b) => `${b.name}: ${b.men}, ${b.form}, ${b.state}`).join(' | '))}"><span class="swatch" style="--c:${e.color}"></span><b>${esc(e.name)}</b><span>${e.n} Banner · ${e.men}/${e.start} Mann${e.flee ? ` · ${e.flee} fliehen` : ''}${e.forms.size ? ` · ${esc([...e.forms].join(', '))}` : ''}</span>${mor(Math.round(e.mor / e.n))}</div>`).join('');
  };
  const mine = h.banners.filter((b) => b.side === 0 && (b.key === 'eigen' || b.key === 'gefolge'));
  const friends = h.banners.filter((b) => b.side === 0 && b.key === 'freund'), foes = h.banners.filter((b) => b.side === 1);
  const march = (h.marching || []).map((m) => `<div class="bchip side${m.side}"><span class="swatch" style="--c:${m.color}"></span><b>${esc(m.name)}</b><span>${m.men} Mann · ${m.side === 0 ? 'eilt zu Hilfe' : 'zieht heran'} · etwa ${m.eta} s</span></div>`).join('');
  const mini = !!G.ui.bbMini;
  const men = (l) => l.reduce((a, b) => a + b.men, 0);
  const html = `<div class="brow">${BB_GRIP}${goBtn}${G.mp ? '' : `<button class="${h.slow ? 'on' : ''}" data-bact="slow"><kbd>X</kbd>Zeitlupe</button>`}<button class="${h.rumor === 'geruecht' ? 'on warnbtn' : ''}" data-bact="show" title="Helm ab: Zeig dich deinen Leuten"><kbd>C</kbd>${h.rumor === 'geruecht' ? 'Zeig dich!' : 'Sammeln'}</button><span class="muted">${mineN} : ${foeN} Mann · gefallen ${h.fallen[0]} : ${h.fallen[1]}${h.prisoners ? ` · ${h.prisoners} Gefangene` : ''}</span><span class="grow"></span><button data-bact="mini" title="Kärtchen ein- oder ausklappen" aria-label="Kärtchen ein- oder ausklappen">${sym('pfeil', mini ? 'unten' : '')}</button><button data-bact="size" title="Kleine Leiste (Tab)" aria-label="Kleine Leiste">–</button></div>
    ${sel.length ? `<div class="brow cmds"><span class="blabel">Befehl an</span><span class="selwho" title="${esc(sel.map(short).join(', '))}">${esc(selWho)}</span>${FORM_IDS.map(fb).join('')}<span class="sep"></span>${ORD.map(ob).join('')}${h.cmdN > 1 ? `<span class="sep"></span><button class="${allSel ? 'on' : ''}" data-bact="all" title="Alle deine Banner wählen; noch einmal: nur dein eigenes"><kbd>0</kbd>Alle</button>` : ''}</div>` : ''}
    ${mini ? `<div class="brow"><span class="muted">Deine ${mine.length} Banner: ${men(mine)} Mann${friends.length ? ` · Verbündete ${men(friends)}` : ''} · Feinde ${men(foes)}${march ? ' · Verstärkung im Anmarsch' : ''}</span></div>`
    : `<div class="brow mine">${mine.map(chip).join('')}</div>
    ${friends.length || foes.length ? `<div class="brow">${groupChips(friends)}${groupChips(foes)}</div>` : ''}
    ${march ? `<div class="brow"><span class="blabel">Im Anmarsch</span>${march}</div>` : ''}`}`;
  if (force || el._h !== html) { el.innerHTML = html; el._h = html; placeBattleBar(); }
}

// Bannerleiste ohne Schlacht (W14): Banner wählen, Formation und Plan für die nächste Schlacht, Befehle an Gefolge und
// Truppen, „Aufstellen“ in Schlachtordnung vor dir (oder Rechtsklick ins Feld: dort)
function renderRuheBar(el, h, force) {
  const size = battleBarSize();
  el.classList.toggle('small', size !== 'voll');
  el.classList.toggle('off', size === 'aus');
  const sel = h.banners.filter((b) => b.sel);
  const short = (b) => (b.key === 'eigen' ? 'Dein Banner' : b.name.replace(/^Banner von /, ''));
  const allSel = h.cmdN > 1 && sel.length === h.cmdN;
  const selWho = !sel.length ? '' : sel.length === 1 ? short(sel[0]) : allSel ? 'Alle Banner' : `${sel.length} Banner`;
  const allForm = (f) => sel.length > 0 && sel.every((b) => b.formId === f);
  const men = h.banners.reduce((a, b) => a + b.men, 0);
  const ORD = [['folgen', 'Folgen', '1', 'Gefolge und Truppen folgen dir in Kolonne'], ['halten', 'Halten', '2', 'Stehen bleiben, wo sie sind'], ['angriff', 'Angriff', '3', 'Feinde in der Nähe angreifen'], ['rueckzug', 'Rückzug', '9', 'Niemanden angreifen, nur wehren; ist die Burg nah, zurück in den Hof']];
  const AUF = 'Aufstellen: Die gewählten Banner stellen sich vor dir in Schlachtordnung auf (Formation und Plan wie eingestellt) und halten. Rechtsklick ins Feld: dort (weiter weg ziehen sie geschlossen in ihrer Formation hin). Kommt der Feind, bleiben sie an ihrem Platz. Klick auf eine Fahne wählt das Banner (Umschalt: dazu), Rechtsklick auf einen Feind: die gewählten Banner greifen ihn an.';
  const ob = ([o, l, k, t]) => `<button class="${h.order === o ? 'on' : ''}" data-bact="order" data-o="${o}" title="${esc(t)}"><kbd>${k}</kbd>${l}</button>`;
  const fb = (f) => `<button class="${allForm(f) ? 'on' : ''}" data-bact="form" data-f="${FORMS[f].key}" title="${esc(FORMS[f].text)} Gilt ab sofort und in der nächsten Schlacht."><kbd>${FORMS[f].key}</kbd>${esc(FORMS[f].name)}</button>`;
  const PLAN_KURZ = { mitte: 'Mitte', links: 'Links', rechts: 'Rechts', reserve: 'Rückhalt', halten: 'Halten', sturm: 'Sturm' };
  let html;
  if (size !== 'voll') {
    const kb = (on, act, data, key, title) => `<button class="${on ? 'on' : ''}" data-bact="${act}" ${data} title="${esc(title)}"><kbd>${key}</kbd></button>`;
    html = size === 'aus'
      ? `${BB_GRIP}<button data-bact="size" title="Bannerleiste zeigen (Tab)">Banner ${men} Mann <kbd>Tab</kbd></button>`
      : `<div class="brow">${BB_GRIP}<span class="selwho" title="Befehle gehen an: ${esc(sel.map(short).join(', '))}">${esc(selWho)}</span>${FORM_IDS.map((f) => kb(allForm(f), 'form', `data-f="${FORMS[f].key}"`, FORMS[f].key, FORMS[f].name)).join('')}<span class="sep"></span>${ORD.map(([o, l, k, t]) => kb(h.order === o, 'order', `data-o="${o}"`, k, `${l}: ${t}`)).join('')}<button data-bact="auf" title="${esc(AUF)}">Aufstellen</button>${h.cmdN > 1 ? kb(allSel, 'all', '', '0', 'Alle deine Banner wählen (0)') : ''}<span class="muted">${men} Mann</span><button data-bact="size" title="Leiste ausblenden (Tab)" aria-label="Leiste ausblenden">${sym('pfeil')}</button></div>`;
  } else {
    const mini = !!G.ui.bbMini;
    const chip = (b, i) => `<div class="bchip mine side0${b.sel ? ' sel' : ''}" data-bact="sel" data-id="${b.id}" title="${esc(b.name)} · ${b.men}/${BN_MAX} Mann${b.wounded ? `, ${b.wounded} verwundet im Tross` : ''}, ${esc(b.form)}${b.key === 'gefolge' && PLANS[b.plan] ? `, Plan: ${esc(PLANS[b.plan].name)}` : ''}. Klicken: wählen, mit Umschalt oder Strg dazu"><span class="l1"><span class="nr">${i + 1}</span><span class="swatch" style="--c:${h.color}"></span><b>${esc(short(b))}</b>${b.key === 'gefolge' ? `<button class="plan" data-bact="plan" data-id="${b.id}" title="Plan in der Schlacht: ${esc(PLANS[b.plan] ? `${PLANS[b.plan].name}, ${PLANS[b.plan].text}` : '')}. Klicken: weiterschalten">${esc(PLAN_KURZ[b.plan] || b.plan)}</button>` : ''}</span><span class="l2">${b.men}/${BN_MAX}${b.wounded ? ` (+${b.wounded})` : ''} · ${esc(b.form)}${b.auf ? ' · <em>aufgestellt</em>' : ''}${b.far ? ' · <span class="warn">fern</span>' : ''}</span></div>`;
    html = `<div class="brow">${BB_GRIP}<span class="blabel">Banner</span><span class="muted">${men} Mann in ${h.cmdN} ${h.cmdN === 1 ? 'Banner' : 'Bannern'}</span>${ORD.map(ob).join('')}<button class="${h.banners.some((b) => b.auf) ? 'on' : ''}" data-bact="auf" title="${esc(AUF)}">Aufstellen</button><span class="grow"></span><button data-bact="mini" title="Kärtchen ein- oder ausklappen" aria-label="Kärtchen ein- oder ausklappen">${sym('pfeil', mini ? 'unten' : '')}</button><button data-bact="size" title="Kleine Leiste (Tab)" aria-label="Kleine Leiste">–</button></div>
    ${sel.length ? `<div class="brow cmds"><span class="blabel">Formation für</span><span class="selwho" title="${esc(sel.map(short).join(', '))}">${esc(selWho)}</span>${FORM_IDS.map(fb).join('')}${h.cmdN > 1 ? `<span class="sep"></span><button class="${allSel ? 'on' : ''}" data-bact="all" title="Alle deine Banner wählen; noch einmal: nur dein eigenes"><kbd>0</kbd>Alle</button>` : ''}</div>` : ''}
    ${mini ? '' : `<div class="brow mine">${h.banners.map(chip).join('')}</div>`}`;
  }
  if (force || el._h !== html) { el.innerHTML = html; el._h = html; placeBattleBar(); }
}

// ---------------------------------------------------------------- Truppen werben (banner.js)
function troopView(site) {
  const offers = troopOffers(site);
  if (!offers) return '<p class="muted">Hier wirbt niemand Truppen.</p>';
  const bl = bannerList();
  const to = bannerById(G.ui.bnTo) ? Number(G.ui.bnTo) : bl[0].id;
  const opts = bl.map((b) => { const n = troopsOf(b.id).length, w = troopsAll(b.id).length - n; return `<option value="${b.id}" ${b.id === to ? 'selected' : ''}>${esc(bannerName(b))} (${n}/${BN_MAX}${w ? ` · ${w} verwundet` : ''})</option>`; }).join('');
  const cards = offers.map((o) => {
    const u = troopSample(o.id), t = o.t, sh = u.eq.schild ? ITEMS[u.eq.schild] : null;
    const gear = ['waffe', 'ruestung', 'schild', 'pferd'].filter((k) => u.eq[k]).map((k) => ITEMS[u.eq[k]].name).join(', ') || 'ohne Ausrüstung';
    const can = !o.why && o.n > 0 && G.s.gold >= o.cost;
    return `<article class="recruit">
      <header><b>${esc(t.name)}</b><span class="muted">Stufe ${t.lv[0]}${t.lv[1] > t.lv[0] ? `–${t.lv[1]}` : ''} · ${o.n ? `${o.n} bereit` : 'niemand da'}</span></header>
      <p>${esc(t.desc)}</p>
      <p class="muted">${unitStatsLine(u)} · ${esc(gear)}${sh ? ` (Schild deckt ${Math.round((sh.block || 0) * 100)} %)` : ''}</p>
      <div class="chips">${goldChip(o.cost)}<span class="chip">Sold ${t.wage}/Tag</span></div>
      ${o.why ? `<p class="warn">${esc(o.why)}</p>` : ''}
      <div class="row"><button class="btn primary" data-act="thire" data-id="${o.id}" data-n="1" ${can ? '' : 'disabled'}>Werben</button>${o.n > 1 ? `<button class="btn" data-act="thire" data-id="${o.id}" data-n="5" ${can ? '' : 'disabled'}>5 werben</button><button class="btn" data-act="thire" data-id="${o.id}" data-n="99" ${can ? '' : 'disabled'}>alle</button>` : ''}</div>
    </article>`;
  }).join('');
  const home = G.ui.panel === 'castle';
  const drill = home ? `<div class="action"><div><b>Exerzieren</b><p>Acht Stunden Drill auf dem Hof: Reihen schließen, Schildwall, Keil. Rekruten werden „erprobt“, mehr lehrt nur die Schlacht. Mit ausgebauter Unterkunft lernen sie schneller. Einmal am Tag.</p></div><button class="btn" data-act="drill" ${G.s.drillDay === G.s.day ? 'disabled' : ''}>Exerzieren</button></div>` : '';
  const leiter = home ? '<p class="muted">Wer bei dir dient, hängt am Ausbau: Bauern und Bogner kommen immer, mit der Holzburg Schleuderer und die Leute der Gegend, mit Unterkunft Speerknechte, mit Kapelle ein Feldgeistlicher. Die Steinburg bringt mit Schmiede Schwertknechte (Stufe 2: Armbrustschützen), mit Stall berittene Sergeanten, mit Unterkunft Stufe 2 Pavesenträger; die Festung mit Stall Stufe 2 Ritter. Jede Stufe der Unterkunft füllt den Vorrat um die Hälfte mehr.</p>' : '';
  return `${drill}${leiter}<p class="lede">Wer hier dienen will, folgt deinem Banner gegen Handgeld und Sold und bringt seine eigene Ausrüstung mit. Bessere stellst du ihnen später bei der Beförderung. Essen müssen sie auch: im Feld je acht Mann eine Ration am Tag aus deiner Ladung. Die Leute füllen sich jede Woche neu auf.</p>
    <p class="meta">Gold <b>${fmt(G.s.gold)}</b> · Sold aller Truppen <b>${fmt(troopWages())}</b> am Tag · Werben für <select data-field="bn.to">${opts}</select></p>
    <div class="rgrid">${cards}</div>${extrasShop(site)}`;
}
// Zubehör für die Banner (reliquien.js): Wundarzt, Hornbläser, Prachtbanner, Feldkaplan, Reliquien der Abteien
function extrasShop(site) {
  if (!site || site.type === 'spieler') return '';
  const offers = extraOffers(site), rel = relicOffer(site);
  if (!offers.length && !rel) return '';
  const friend = ((G.s.rep && G.s.rep.kirche) || 0) >= 20;
  const cards = offers.map((o) => `<div class="action"><div><b>${esc(o.name)}</b><p>${esc(o.text)}${o.wage ? ` Sold ${o.wage} Gold am Tag.` : ''}${o.goods ? ` Gemacht aus ${esc(Object.entries(o.goods).map(([g, n]) => `${n} ${GOODS[g].name}`).join(' und '))} vom Markt hier.` : ''}</p><p class="muted">Hier zu haben: ${o.frei} von ${o.cap}${o.frei < o.cap ? ` · ${o.frei ? 'der nächste' : 'wieder einer'} in ${o.bald === 1 ? 'einem Tag' : `${o.bald} Tagen`}` : ''}</p>${(() => { const mine = extrasPool().filter((e) => e.kind === o.kind); if (!mine.length) return ''; const inB = mine.filter((e) => { const pl = extraPlace(e); return pl !== null && pl !== 'kapelle'; }).length; return `<p class="good">Im Heer: ${mine.length}${o.kind === 'kaplan' ? '' : ` (${inB} in einem Banner${mine.length - inB ? `, ${mine.length - inB} ohne Platz` : ''})`}</p>`; })()}${o.why ? `<p class="warn">${esc(o.why)}</p>` : ''}</div><button class="btn" data-act="xbuy" data-k="${o.kind}" ${o.why ? 'disabled' : ''}>${fmt(o.cost)} Gold</button></div>`).join('');
  const relic = rel ? `<div class="action"><div><b>Reliquie: ${esc(rel.name)}</b><p>Die Mönche zeigen einen Schrein. Im Banner: Mut +${rel.power}, und einmal in der Schlacht sammelt er die Wankenden. In deiner Burgkapelle zieht er Pilger an. Nicht jeder Schrein ist echt${friend ? ', doch einem Freund der Kirche zeigt man die guten' : ''}. Fällt er dem Feind in die Hände, ist das ein Unglück.</p></div><div class="row">${rel.gift ? '<button class="btn primary" data-act="xrelic" data-gift="1">Als Geschenk erbitten</button>' : ''}<button class="btn" data-act="xrelic" data-gift="0" ${G.s.gold >= rel.price ? '' : 'disabled'}>${fmt(rel.price)} Gold</button></div></div>` : '';
  return `<h3>Für deine Banner</h3><p class="muted">Jedes Banner hat drei Plätze für Leute und Dinge, die es besser machen; einsetzen kannst du sie unter „Gefolge“, Reiter „Banner &amp; Truppen“. Wird ein Banner aufgerieben, ist sein Zubehör meist verloren. Jeder Ort hat nur wenige solche Leute (Grafensitze und große Städte einen mehr); für jeden, den du mitnimmst, findet sich erst nach einer Jahreszeit (${EXTRA_NACH} Tage) ein neuer.</p>${cards}${relic}`;
}
// Plätze eines Banners
function bannerSlotsHtml(b) {
  const slots = b.slots || [null, null, null];
  const cells = slots.map((uid, i) => {
    const e = uid && extraById(uid);
    return e ? `<span class="chip ok">${esc(extraName(e))}</span><button class="btn sm" data-act="xclear" data-b="${b.id}" data-i="${i}">abnehmen</button>` : '<span class="chip">frei</span>';
  }).join(' ');
  const empty = slots.findIndex((u) => !u || !extraById(u));
  const free = freeExtras().filter((e) => e.kind !== 'kaplan');
  const add = empty >= 0 && free.length ? ` · einsetzen: ${free.slice(0, 6).map((e) => `<button class="btn sm" data-act="xset" data-b="${b.id}" data-i="${empty}" data-u="${e.uid}">${esc(extraName(e))}</button>`).join('')}` : '';
  return `<p><b>Plätze:</b> ${cells}${add}</p>`;
}
// Das ganze Heer: Feldkaplan, Verpflegung, Kalender und Vorzeichen, Reliquie in der Kapelle, Leute im Sold
// Einquartieren (W2): alle Feldbanner und das Gefolge auf der eigenen Burg lassen und wieder abholen
function quartierHtml() {
  if (G.mp && G.mp.role === 'guest' && !G.s.castle) return '';
  const drin = bannerList().filter((b) => b.quartier).length + G.s.companions.filter((c) => c.quartier && c.status === 'garnison').length;
  const an = quartierBlock(true), ab = quartierBlock(false);
  if (an && ab && !drin) return '';
  return `<div class="action"><div><b>Einquartieren</b><p>Auf deiner Burg legst du alle Banner des Feldes (außer deinem) und dein Gefolge ins Quartier. Sie halten Wache im Hof oder auf der Mauer und verteidigen die Burg, bis du sie wieder abholst. Anders als die Garnison verlieren sie ihren Platz im Feld nicht.${drin ? ` <b>Jetzt im Quartier: ${drin}.</b>` : ''}</p></div><div class="row"><button class="btn" data-act="quartier" data-on="1" ${an ? `disabled title="${esc(an)}"` : ''}>Banner und Gefolge einquartieren</button><button class="btn" data-act="quartier" data-on="0" ${ab ? `disabled title="${esc(ab)}"` : ''}>Aus dem Quartier holen</button></div></div>`;
}
function armyExtrasHtml() {
  const kap = G.s.kaplan && extraById(G.s.kaplan);
  const sup = supplyState();
  const chap = G.s.chapelRelic && extraById(G.s.chapelRelic);
  const relics = freeExtras().filter((e) => e.kind === 'reliquie');
  const people = extrasPool().filter((e) => EXTRAS[e.kind].wage);
  const omen = G.s.omen && G.s.omen.until >= G.s.day ? G.s.omen : null;
  const hunger = G.s.troopHunger || 0;
  const today = `${WEEKDAYS[weekday()]}${isTruceDay() ? ', Gottesfriede (wer heute eine Fehde beginnt, verliert Ansehen bei der Kirche)' : ''}${isUnluckyDay() ? ', ein Unglückstag (Mut −5)' : ''}`;
  return `<h3>Heer</h3><dl class="facts">
    <dt>Feldkaplan</dt><dd>${kap ? 'liest vor jeder Schlacht die Messe (+4 Mut für alle Banner) und mildert böse Vorzeichen' : 'keiner (in Abteien anzuwerben)'}</dd>
    <dt>Verpflegung</dt><dd>${sup.field ? `${sup.field} Mann im Feld ${sup.field === 1 ? 'isst' : 'essen'} ${sup.need === 1 ? 'eine Ration' : `${sup.need} Rationen`} am Tag (je ${MEN_PER_RATION} Mann eine: Brot, Fleisch, Hering, Stockfisch); in der Ladung ${sup.cargo}, das reicht ${Math.floor(sup.cargo / Math.max(1, sup.need)) === 1 ? 'einen Tag' : `${Math.floor(sup.cargo / Math.max(1, sup.need))} Tage`}` : 'Wer auf der Burg steht, isst aus dem Burglager'}${hunger ? ` · <span class="neg">Hunger seit ${hunger} ${hunger === 1 ? 'Tag' : 'Tagen'}</span>` : ''}</dd>
    <dt>Heute</dt><dd>${esc(today)}</dd>
    ${omen ? `<dt>Vorzeichen</dt><dd class="${omen.mor < 0 ? 'neg' : 'pos'}">${esc(omen.name)} (Mut ${omen.mor > 0 ? '+' : ''}${omen.mor}${omen.mor < 0 && kap ? ', durch den Kaplan halb so viel' : ''})</dd>` : ''}
    <dt>Burgkapelle</dt><dd>${chap ? `${esc(extraName(chap))}: Pilger bringen ${chapelPilgrims()} Gold am Tag <button class="btn sm" data-act="xunchapel">ins Heer holen</button>` : bLevel('kapelle') ? 'keine Reliquie' : 'Erst mit einer Kapelle auf der Burg kann dort eine Reliquie stehen'}</dd>
  </dl>
  ${relics.length && bLevel('kapelle') && !chap ? `<p>In die Kapelle stellen: ${relics.map((e) => `<button class="btn sm" data-act="xchapel" data-u="${e.uid}">${esc(extraName(e))}</button>`).join('')}</p>` : ''}
  ${people.length ? `<p class="muted">Im Sold: ${people.map((e) => `${esc(extraName(e))} (${EXTRAS[e.kind].wage}/Tag) <button class="btn sm" data-act="xdismiss" data-u="${e.uid}">entlassen</button>`).join(' · ')}</p>` : ''}`;
}

// ---------------------------------------------------------------- Banner verwalten (banner.js)
function bannerView() {
  const bl = bannerList();
  const rankChip = (r) => `<span class="chip">${esc(RANKS[r].name)}</span>`;
  const cards = bl.map((b) => {
    const men = troopsOf(b.id), all = troopsAll(b.id), own = b.lead === 'held', lead = own ? G.s.player : bannerLeader(b);
    const wounded = all.length - men.length;
    const groups = {};
    for (const u of men) (groups[u.tt] || (groups[u.tt] = [])).push(u);
    const wage = all.reduce((a, u) => a + (u.probe ? 0 : u.wage || 0), 0);
    const rows = Object.entries(groups).map(([tt, list]) => {
      const ranks = [0, 0, 0, 0];
      for (const u of list) ranks[troopRank(u)]++;
      const rk = ranks.map((n, r) => (n ? `${n} ${RANKS[r].name}` : '')).filter(Boolean).join(', ');
      const ready = list.filter((u) => { const pi = promoteInfo(u); return pi && pi.ready; });
      const pi = ready.length ? promoteInfo(ready[0]) : TROOPS[tt].up ? promoteInfo(list[0]) : null;
      const up = pi ? (ready.length
        ? `<button class="btn sm primary" data-act="bnpromote" data-b="${b.id}" data-t="${tt}" data-n="1" ${G.s.gold >= pi.cost ? '' : 'disabled'} title="Gestellte Ausrüstung: ${esc(pi.gear.map((id) => ITEMS[id].name).join(', ') || 'keine neue')}${pi.fromChest.length ? ` (aus der Truhe: ${esc(pi.fromChest.map((id) => ITEMS[id].name).join(', '))})` : ''}">${pi.knight ? 'Zum Ritter schlagen' : `Befördern: ${esc(TROOPS[pi.to].one)}`} (${fmt(pi.cost)})</button>${ready.length > 1 && !pi.knight ? `<button class="btn sm" data-act="bnpromote" data-b="${b.id}" data-t="${tt}" data-n="99">alle ${ready.length}</button>` : ''}`
        : `<span class="muted">Beförderung zu ${esc(TROOPS[pi.to].one)} ab Rang ${esc(RANKS[pi.rank].name)}</span>`) : '';
      return `<tr><th scope="row">${esc(TROOPS[tt].name)}<br><span class="muted">${esc(rk)}</span></th><td class="num">${list.length}</td>
        <td class="btns">${up}${bl.length > 1 ? `<button class="btn sm" data-act="bnmove" data-b="${b.id}" data-t="${tt}" data-n="1" title="ins nächste Banner">1 →</button><button class="btn sm" data-act="bnmove" data-b="${b.id}" data-t="${tt}" data-n="99" title="alle ins nächste Banner">alle →</button>` : ''}<button class="btn sm" data-act="bndismiss" data-b="${b.id}" data-t="${tt}" data-n="1">entlassen</button></td></tr>`;
    }).join('');
    const pers = !own && (lead || b.chief) ? (b.chief ? b.chief.pers : persOf(lead)) : null;
    const plan = own ? '' : `<label class="field-inline">Plan in der Schlacht <select data-field="bn.plan.${b.id}">${PLAN_IDS.map((id) => `<option value="${id}" ${b.plan === id ? 'selected' : ''}>${esc(PLANS[id].name)}</option>`).join('')}</select></label> <span class="muted">${esc(PLANS[b.plan] ? PLANS[b.plan].text : '')}</span>`;
    const form = own ? `<label class="field-inline">Formation zu Beginn <select data-field="bn.form.${b.id}">${FORM_IDS.map((id) => `<option value="${id}" ${b.form === id ? 'selected' : ''}>${esc(FORMS[id].name)}</option>`).join('')}</select></label>` : '';
    // Bannerträger: ein Ehrenamt, nach dem sich im Lärm alle richten
    const bearer = b.probe ? null : bannerBearer(b);
    const cands = men.filter((u) => !u.priest && u !== lead).sort((x, y) => (y.xp || 0) - (x.xp || 0)).slice(0, 6);
    const bearerRow = bearer ? `<p><b>Bannerträger:</b> ${esc(bearer.vname ? bearer.name : TROOPS[bearer.tt].one)} <span class="muted">(${esc(RANKS[troopRank(bearer)].name)})</span>${cands.length > 1 ? ` · ernennen: ${cands.filter((u) => u !== bearer).map((u) => `<button class="btn sm" data-act="bnbearer" data-b="${b.id}" data-u="${u.id}">${esc(u.vname ? u.name : TROOPS[u.tt].one)} (${esc(RANKS[troopRank(u)].name)})</button>`).join('')}` : ''}</p>` : '';
    const vets = men.filter((u) => u.vname);
    const brank = bannerRank(b), bond = Math.round(bannerBond(b.id) * 100);
    const honors = (b.honors || []).length ? `<p class="muted"><b>Ehren:</b> ${(b.honors || []).map(esc).join(' · ')}</p>` : '';
    return `<article class="quest">
      <header><span class="swatch" style="--c:${playerColor()}"></span><b>${esc(bannerName(b))}</b><span class="muted">${men.length}/${BN_MAX} Mann${wounded ? ` (+${wounded} verwundet)` : ''}${wage ? ` · Sold ${wage}/Tag` : ''} · Ruf: ${esc(BANNER_RANKS[brank].name)}${b.battles ? ` · ${b.battles} Schlachten, ${b.wins || 0} Siege` : ''} · Waffenbrüder ${bond} %</span></header>
      ${pers ? `<p><b>Charakter${b.lead === 'capt' ? ' des Hauptmanns' : ''}:</b> ${esc(persText(pers))}. ${esc(persHint(pers).replace(/^./, (c) => c.toUpperCase()))}.</p>` : ''}
      ${!own && bannerWesen(b) ? (() => { const w = bannerWesen(b), key = b.chief ? '' : lead ? `u:${lead.id}` : ''; return `<p class="muted wesen"><b>Wesen:</b> ${wesenPunkt(w, key, !!b.chief)}${esc(wesenText(w, key, { force: !!b.chief, sie: !!(lead && lead.female) }))}</p>`; })() : ''}
      ${!own && (b.kraenk || 0) >= 1 ? '<p class="warn">Er murrt, man habe ihn übergangen (keine Ehre, kein Sold, Männer weggenommen). Siege mit Ehren für sein Banner, Sold und Brot versöhnen ihn mit der Zeit.</p>' : ''}
      ${!own && !b.probe ? (() => { const v = bannerLoyalty(b); return `<p><b>Treue:</b> <span class="${v < 0.45 ? 'neg' : v >= 0.7 ? 'pos' : ''}">${esc(loyaltyText(v))}</span>${v < 0.45 ? '. Steht es in der Schlacht schlecht, könnte er mit seinem Banner zum Feind überlaufen (zu Räubern nie); in deiner Nähe wagt er es nicht. Siege, Sold und volle Bäuche machen treuer.' : ''}${(() => { const gr = bannerTreueGruende(b); return gr.length && v < 0.7 ? ` <span class="neg">Es nagt: ${esc(gr.join(', '))}.</span>` : ''; })()}</p>`; })() : ''}
      ${!own && !lead && !b.chief ? '<p class="warn">Der Bannerführer ist nicht im Gefolge. Ohne ihn kämpft das Banner ohne Führung.</p>' : ''}
      ${bearerRow}${b.probe ? '' : bannerSlotsHtml(b)}${honors}
      ${vets.length ? `<p class="muted"><b>Veteranen:</b> ${vets.map((u) => `${esc(u.name)} (${esc(RANKS[troopRank(u)].name)}${u.kills ? `, ${u.kills} besiegt` : ''})`).join(' · ')}</p>` : ''}
      ${b.garnison ? '<p class="good"><b>Garnison:</b> Bleibt auf deiner Burg, hält Wache im Hof und verteidigt sie bei einer Belagerung.</p>' : ''}${b.quartier ? '<p class="good"><b>Im Quartier:</b> Liegt auf deiner Burg, bis du es abholst, und verteidigt sie bei einer Belagerung. Im Feld behält es seinen Platz.</p>' : ''}${inBurg(b) ? `<p class="muted"><b>Wache:</b> ${b.mauer ? 'Auf Mauer und Türmen. Schützen schießen von oben, die Zinnen fangen manchen Pfeil ab.' : 'Im Hof. Bei einer Belagerung steigen die Schützen von selbst auf die Mauer.'} <button class="btn sm" data-act="bnmauer" data-b="${b.id}" data-on="${b.mauer ? 0 : 1}">${b.mauer ? 'In den Hof' : 'Auf die Mauer'}</button></p>` : ''}${!inBurg(b) && !b.probe && homeBesieged() ? (() => { const why = mauerBlock(b); return `<p class="muted"><b>Belagerung:</b> Feinde liegen vor deiner Burg. <button class="btn sm" data-act="bnmauer" data-b="${b.id}" data-on="1" ${why ? `disabled title="${esc(why)}"` : ''}>Auf Mauer und Palisade</button></p>`; })() : ''}
      <div class="row">${plan}${form}${own || b.probe || b.quartier ? '' : `<button class="btn sm" data-act="bngarnison" data-b="${b.id}" data-on="${b.garnison ? 0 : 1}" ${garrisonBlock(b.id, !b.garnison) ? `disabled title="${esc(garrisonBlock(b.id, !b.garnison))}"` : ''}>${b.garnison ? 'Aus der Garnison holen' : 'In die Garnison legen'}</button>`}${own ? '' : `<button class="btn sm danger" data-act="bndisband" data-b="${b.id}">Banner auflösen</button>`}</div>
      ${rows ? `<div class="table-wrap"><table class="market"><tbody>${rows}</tbody></table></div>` : '<p class="muted">Noch keine Truppen. Werben kannst du in Dörfern, Marktflecken, Städten, Abteien und auf Burgen (Reiter „Truppen werben“) und auf deiner eigenen Burg.</p>'}
    </article>`;
  }).join('');
  const free = freeCaptains(), vetsFree = freeVeterans().slice(0, 6), full = bl.filter((b) => !b.probe && !b.garnison).length >= BN_BANNERS;
  const add = full ? `<p class="muted">Mehr als ${BN_BANNERS} Banner kann niemand im Getümmel führen. Bis zu ${BN_GARRISON} weitere bleiben als Garnison auf deiner Burg.</p>`
    : free.length || vetsFree.length
      ? `<div class="action"><div><b>Neues Banner</b><p>Ein Gefährte aus deinem Gefolge führt es, oder ein Veteran steigt aus den eigenen Reihen zum Hauptmann auf. Sein Charakter bestimmt, wie selbstständig er handelt. Höchstens ${BN_BANNERS} Banner.</p></div><div class="row">${free.map((c) => `<button class="btn" data-act="bnnew" data-u="${c.id}">${esc(c.name)}${wesenPunkt(unitWesen(c), `u:${c.id}`)} <span class="muted">(${esc(persText(persOf(c)))})</span></button>`).join('')}${vetsFree.map((u) => `<button class="btn" data-act="bnnew" data-u="u${u.id}">Hauptmann ${esc(u.name)} <span class="muted">(${esc(RANKS[troopRank(u)].name)}, ${esc(persText(persOf(u)))})</span></button>`).join('')}</div></div>`
      : '<p class="muted">Für ein weiteres Banner brauchst du einen Gefährten im Gefolge, der noch keines führt, oder einen Veteranen, der Hauptmann werden kann.</p>';
  const forms = FORM_IDS.map((id) => `<li><b>${FORMS[id].key} · ${esc(FORMS[id].name)}:</b> ${esc(FORMS[id].text)}</li>`).join('');
  const probe = G.mp ? '' : `<h3>Probeschlacht</h3>
    <p>Zum Ausprobieren auf offenem Land: Ein fremdes Heer zieht heran. Dir zur Seite stehen Leihtruppen in drei Bannern: deins mit Speerknechten und Armbrustern, Hauptmann Wulfric (ruhmsüchtig, eigensinnig) mit Rittern und Hauptmann Odo (besonnen, gehorsam) mit Aufgebot, Bognern und Feldgeistlichem. Deine eigenen Truppen kämpfen mit, ihre Verluste zählen, und sie gewinnen keine Erfahrung. Beute und Lösegeld gibt es nicht.</p>
    <div class="row"><button class="btn primary" data-act="probe" data-k="gemischt">Gegen ein gemischtes Heer</button><button class="btn" data-act="probe" data-k="reiter">Gegen Ritter</button><button class="btn" data-act="probe" data-k="schildwall">Gegen einen Schildwall</button><button class="btn" data-act="probe" data-k="entsatz">Mit Entsatz und Verrat</button></div>`;
  return `<p class="lede">Deine Truppen sammeln sich unter Bannern. Dein eigenes führst du selbst, jedes weitere ein Gefährte oder ein Hauptmann aus den eigenen Reihen. Höchstens ${BN_MAX} Mann je Banner und ${BN_BANNERS} Banner im Feld; dazu bis zu ${BN_GARRISON} als Garnison auf deiner Burg (${bl.filter((b) => b.garnison).length} sind es jetzt). Sold aller Truppen: <b>${fmt(troopWages())}</b> Gold am Tag.</p>
    ${armyExtrasHtml()}
    ${quartierHtml()}
    ${cards}${add}
    <h3>Erfahrung</h3>
    <p>Wer eine Schlacht übersteht, wird erfahrener: Rekrut, Erprobt, Veteran, Kerntruppe. Jeder Rang macht stärker und mutiger, Veteranen bekommen einen Namen. Wer schon zusammen gekämpft hat (Waffenbrüder), hält die Formation länger. Ein Banner gewinnt Ruf und Siegesehren; das gibt allen darunter Mut. Gefallene sind oft nur verwundet und kehren nach ein paar Tagen zurück. Wer genug gelernt hat, kann befördert werden; die bessere Ausrüstung stellst du, sie kommt zurück, wenn er geht. Ein Sergeant der Kerntruppe kann zum Ritter geschlagen werden.</p>
    <h3>In der Schlacht</h3>
    <p>Greift dich ein Haufen von sechs oder mehr an, werden die Banner entrollt, und ${G.mp ? 'die Zeit läuft weiter (im Mehrspieler läuft sie für alle): Gib deine Befehle gleich in der Schlachtleiste (am Griff ⠿ verschiebbar).' : 'die Zeit steht still, bis du mit <kbd>Q</kbd> weitermachst. <kbd>X</kbd> schaltet die Zeitlupe.'} Befehle gehen an die gewählten Banner (Klick auf ihr Kärtchen in der Schlachtleiste oder ihre Fahne, mit Umschalt oder Strg mehrere, <kbd>0</kbd> alle): folgen (<kbd>1</kbd>), Stellung halten (<kbd>2</kbd>), vorrücken (<kbd>3</kbd>), Fliehenden nachsetzen (<kbd>8</kbd>), Rückzug (<kbd>9</kbd>: vom Feind lösen und stehen bleiben, nur Notwehr), Formation (<kbd>4</kbd> bis <kbd>7</kbd>); ein Rechtsklick ins Feld schickt sie dorthin, wo sie den Platz halten, ein Rechtsklick auf einen Feind lässt sie genau dieses Banner angreifen (sie bleiben daran, bis es flieht oder fällt). Ein Klick auf die Fahne wählt ein Banner, auch schon vor der Schlacht. Ob ein Bannerführer gehorcht, hängt an seiner Zucht, seinem Mut und Ruhm und an der Furcht seiner Leute: Bauern vor Rittern zögern oder weichen, Ruhmsüchtige stürmen ohne Befehl los. Im Lärm hört keiner Befehle, alle richten sich nach dem Banner: Fällt der Bannerträger, wanken die Reihen und deine Befehle kommen nicht an, bis einer es aufhebt; erbeutet der Feind es, ist die Ordnung dahin. Geht das Gerücht, du seist gefallen, zeig dich mit <kbd>C</kbd>. Heere in der Nähe können der einen oder anderen Seite zu Hilfe kommen, und wer wankelmütig ist, wechselt mitten in der Schlacht die Seiten. Auch einer deiner eigenen Bannerführer kann zum Feind überlaufen, wenn er wenig Treue hat und es schlecht steht: Erst zögert er, dann geht er mit seinem Banner hinüber; in deiner Nähe wagt er es nicht. Wird ein Banner in Flanke oder Rücken angegriffen, wendet es sich dem Angreifer zu. <kbd>Tab</kbd> schaltet die Schlachtleiste klein oder aus, <kbd>V</kbd> die Meldungen auf „nur wichtige“ oder aus.</p>
    <ul class="plain">${forms}</ul>
    <h3>Zubehör, Glaube und Aberglaube</h3>
    <p>Jedes Banner hat drei Plätze: ein Wundarzt (mehr Verwundete statt Tote, schneller wieder auf den Beinen), ein Hornbläser (fällt das Banner, wanken die Reihen nur halb so sehr), ein Prachtbanner aus Seide (Mut, und die Feinde sehen es ungern) oder eine Reliquie (viel Mut, und einmal in der Schlacht sammelt sie die Wankenden). Der Feldkaplan liest für das ganze Heer die Messe. Hornbläser, Wundärzte und Prachtbanner hat jeder Ort nur wenige (eine Burg einen Hornbläser, eine Stadt je einen, Grafensitze und große Städte einen mehr); nach einer Jahreszeit findet sich für jeden ein neuer. Reliquien gibt es in Abteien, manchmal im Tross eines geschlagenen Heerführers; manche sind gefälscht. Vorzeichen am Himmel und die Unglückstage des Kalenders drücken auf den Mut. Von Donnerstag bis Sonntag gilt der Gottesfriede.</p>
    <p class="muted">Stein, Schere, Papier: Schildwall schlägt Reiter und Schützen, Keil schlägt Schildwall, Reiter in Flanke und Rücken schlagen Keil, lockere Ordnung und Schützen. Große Schilde fangen mehr ab als kleine. Eine Formation wirkt nur, solange die Reihen geschlossen stehen und das Banner zu sehen ist.</p>
    ${probe}`;
}

// Meldungen links unten: alle, nur wichtige (ohne Geplauder der Schlacht und ohne bloße Hinweise) oder aus (Taste V).
// In der Chronik (N) steht immer alles.
const LOG_MODES = ['alle', 'wichtig', 'aus'], LOG_MODE_NAME = { alle: 'alle', wichtig: 'nur wichtige', aus: 'aus' };
export function logMode() {
  if (!G.ui.logMode) { let v = null; try { v = localStorage.getItem('ritter-meldungen'); } catch (e) { /* ohne Speicher */ } G.ui.logMode = LOG_MODES.includes(v) ? v : 'alle'; }
  return G.ui.logMode;
}
export function cycleLogMode() {
  G.ui.logMode = LOG_MODES[(LOG_MODES.indexOf(logMode()) + 1) % LOG_MODES.length];
  try { localStorage.setItem('ritter-meldungen', G.ui.logMode); } catch (e) { /* ohne Speicher */ }
  renderLog();
}
// Neue Meldung, während ein Fenster offen ist: im Fenster unten einblenden (Käufe, Werbung, Fehler), sonst läge sie hinter
// dem Fenster und man sähe keine Bestätigung
let toastT = 0, toastTimer = null;
function panelToast() {
  const el = byId('panel-toast'), m = G.messages[G.messages.length - 1];
  if (!el || !m || m.t <= toastT || !G.ui || !G.ui.panel || m.chatter) return;
  toastT = m.t;
  if (m.kind === 'info' && G.ui.panel !== 'town' && G.ui.panel !== 'castle') return;
  el.innerHTML = msgSym(m.kind) + esc(m.text); el.className = `panel-toast ${m.kind}`; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.add('aus'); toastTimer = setTimeout(() => { el.hidden = true; }, 400); }, 4200 + Math.min(4000, m.text.length * 25));
}
// Art der Meldung als Symbol: Erfolg, Gefahr, Gold, Nachricht, Gespräch
const LOG_SYM = { good: 'haken', bad: 'warnung', gold: 'gold', info: 'info', chat: 'sprechen' };
function msgSym(kind) { return sym(LOG_SYM[kind] || 'info', 'msym'); }
export function renderLog() {
  panelToast();
  const el = byId('log');
  const mode = logMode();
  const keep = (m) => mode === 'alle' || (mode === 'wichtig' && !m.chatter && m.kind !== 'info');
  const msgs = mode === 'aus' ? [] : G.messages.filter(keep).slice(G.bb ? -5 : -8);
  if (G.ui && G.ui.panel === 'chronik') refreshPanel();
  el.innerHTML = msgs.map((m) => `<p class="msg ${m.kind}" data-t="${m.t}" title="Chronik öffnen (N)">${msgSym(m.kind)}${esc(m.text)}</p>`).join('')
    + `<button class="logmode" type="button" data-logmode="1" title="Meldungen: alle, nur wichtige oder aus (V). In der Chronik (N) steht immer alles.">Meldungen: ${LOG_MODE_NAME[mode]} <kbd>V</kbd></button>`;
}

export function showPrompt(text) {
  const el = byId('prompt');
  if (!text) { el.hidden = true; return; }
  el.hidden = false;
  if (el.dataset.text !== text) { el.dataset.text = text; el.innerHTML = text; }
}

// ---------------------------------------------------------------- Dialog
let dialogYes = null, dialogNo = null;
// alt: eine dritte Wahl { label, fn } (etwa: Gaukler aufspielen lassen oder auf die Burg einladen)
let dialogAlt = null;
export function confirmDialog(text, yesLabel, onYes, onNo = null, alt = null, arms = null) {
  const dt = byId('dialog-text');
  dt.textContent = text; dt.dataset.de = text; // der deutsche Text, auch wenn die Anzeige übersetzt ist (sprache.js)
  // Ein Wappen neben dem Text (Begegnung mit einem Herrn)
  const ic = byId('dialog-arms');
  if (ic) { ic.hidden = !arms; ic.innerHTML = arms ? armsSVG(arms, 56, (G.wappenText && G.wappenText(arms)) || 'Wappen') : ''; }
  byId('dialog-yes').textContent = yesLabel;
  // alt: ein Knopf { label, fn } oder eine Liste davon (weitere Knöpfe vor „Abbrechen“)
  const alts = Array.isArray(alt) ? alt.filter(Boolean) : alt ? [alt] : [];
  dialogYes = onYes; dialogNo = onNo; dialogAlt = alts[0] || null;
  const ab = byId('dialog-alt');
  if (ab) { ab.hidden = !alts.length; if (alts.length) ab.textContent = alts[0].label; }
  for (const b of document.querySelectorAll('#dialog .dialog-extra')) b.remove();
  const no = byId('dialog-no');
  for (const a of alts.slice(1)) {
    const b = document.createElement('button');
    b.className = 'btn dialog-extra'; b.textContent = a.label;
    b.addEventListener('click', () => { dialogAlt = null; dialogYes = null; dialogNo = null; byId('dialog').hidden = true; if (a.fn) a.fn(); });
    no.parentNode.insertBefore(b, no);
  }
  byId('dialog').hidden = false;
  byId('dialog-yes').focus();
}
export function dialogOpen() { return !byId('dialog').hidden; }

// W45: Ausblick nach der Krönung (kampagne.js kgAusblick): „Das ist erst der Anfang“ mit der Europakarte aus dem
// Startmenü, deine Grafschaft in deinen Farben, und was ganz Europa bietet. Das Spiel ruht, solange es offen ist
const AUSBLICK_PUNKTE = [
  ['welt', () => 'Eine Karte von Irland bis Ungarn und von Norwegen bis Sizilien, viele Male größer als England.'],
  ['kirche', () => 'Jedes Land mit eigener Art: Trachten, Bauweisen, Kirchen, Schiffe und Häfen, von den Fjorden bis al-Andalus.'],
  ['burg', () => `${Object.keys(SHIRES).length} Grafschaften mit ihren Burgen, dazu Städte, Klöster, Marktflecken und Dörfer, jede mit ihrem eigenen Herrn.`],
  ['truppen', () => 'Neue Truppen: almohadische Reiter, Almogavaren, Genueser Armbrustschützen, ungarische Reiter, dänische Axtkämpfer.'],
  ['krone', () => 'Könige, ein Kaiser und ein Kalif: Lehnswesen, Heerfolge, Fehden und Bündnisse quer durch Europa.'],
  ['gefolge', () => 'Mehrspieler mit bis zu 16 Spielern, gemeinsam oder gegeneinander.'],
];
let ausblickReq = 0;
// „Auf die Steam-Wunschliste“: öffnet die Shopseite im Browser (die Desktop-App gibt https-Links an den Browser weiter,
// desktop/main.js setWindowOpenHandler). Ohne Adresse (state.js STEAM_SEITE leer) erscheint der Hinweis darunter
export function steamWunsch(hinweisId) {
  if (STEAM_SEITE) { try { window.open(STEAM_SEITE, '_blank', 'noopener'); } catch (e) { /* ohne Fenster */ } return; }
  const h = byId(hinweisId);
  if (h) h.hidden = false;
}
export function ausblickOffen() { const a = byId('ausblick'); return !!a && !a.hidden; }
function ausblickKarte() {
  const cv = byId('ausblick-karte');
  if (!cv || !ausblickOffen()) return;
  drawLobbyMap(cv, { seats: [{ id: HOME_SHIRE, by: (G.s.player && G.s.player.name) || '', color: playerColor(), arms: G.s.arms || null }], mine: HOME_SHIRE, hover: null });
}
function ausblickBald() { if (!ausblickReq) ausblickReq = requestAnimationFrame(() => { ausblickReq = 0; ausblickKarte(); }); }
export function ausblickZu() {
  const a = byId('ausblick');
  if (!a || a.hidden) return;
  a.hidden = true;
  window.removeEventListener('resize', ausblickBald);
}
function ausblickZeigen() {
  const a = byId('ausblick');
  if (!a) return;
  byId('ausblick-liste').innerHTML = AUSBLICK_PUNKTE.map(([s, t]) => `<li>${sym(s)}<span>${esc(t())}</span></li>`).join('');
  byId('ausblick-fuss').textContent = NUR_ENGLAND
    ? 'All das bringt die volle Fassung von Occidens – Europe 1194. Hier geht deine Geschichte weiter: Johanns Barone halten noch viele Burgen in England.'
    : 'Im Startmenü wählst du unter „Große Kampagne“ eine Grafschaft irgendwo in Europa. Hier geht deine Geschichte weiter: Johanns Barone halten noch viele Burgen in England.';
  // In der England-Fassung führt der Ausblick auch zur Wunschliste des Hauptspiels
  byId('ausblick-wunsch').hidden = !NUR_ENGLAND;
  byId('ausblick-bald').hidden = true;
  a.hidden = false;
  a.classList.remove('ausblick-auf'); void a.offsetWidth; a.classList.add('ausblick-auf');
  window.addEventListener('resize', ausblickBald);
  ausblickBald();
  setTimeout(() => { const b = byId('ausblick-weiter'); if (b && ausblickOffen()) b.focus({ preventScroll: true }); }, 60);
}
export function closeDialog(accept) {
  byId('dialog').hidden = true;
  const f = dialogYes, n = dialogNo;
  dialogYes = null; dialogNo = null;
  if (accept && f) f();
  else if (!accept && n) n();
}

// ---------------------------------------------------------------- Tafeln
// Symbole der Tafeln und Reiter (symbole.js)
const PANEL_SYM = { town: 'ort', castle: 'burg', party: 'gefolge', quests: 'auftrag', politics: 'politik', kerker: 'kerker', map: 'karte', menu: 'menue', optionen: 'zahnrad', help: 'hilfe', chronik: 'chronik', victory: 'krone', cheat: 'schluessel', siege: 'tor', camp: 'zelt', lager: 'zelt', see: 'schiff', bericht: 'auftrag' };
const TAB_SYM = {
  info: 'info', markt: 'markt', waren: 'amboss', auftraege: 'auftrag', truppen: 'truppen', ausbau: 'hammer', halle: 'kelch', gefolge: 'gefolge',
  lager: 'fass', ruest: 'ruestung', bergfried: 'turm', familie: 'familie', banner: 'banner', reisen: 'wagen', list: 'liste', uebersicht: 'auge',
  map: 'karte', herren: 'wappen', krieg: 'angriff', grafschaften: 'ort', mitspieler: 'sprechen', alle: 'chronik', kampf: 'schwert', erfolge: 'lorbeer',
  ladung: 'ladung', sonst: 'feder', fahrt: 'schiff', werft: 'schiff', wege: 'wagen', fuhr: 'wagen', start: 'kompass', steuerung: 'tasten', tipps: 'feder', lexikon: 'liste',
  feste: 'musik', leute: 'haus', betriebe: 'zahnrad',
};
// Worum geht es hier? Kurze Erklärung je Tafel und Reiter; beim ersten Öffnen einer Tafel von selbst, sonst mit „?“
const HILFE = {
  'town:info': 'Die Übersicht des Ortes: wem er gehört, was er erzeugt und braucht und wie seine Leute zu dir stehen. Die Farbe oben zeigt die Partei, daneben dein Ansehen bei ihr.',
  'fuhr': 'Karren und Planwagen: Sie fahren hinter deinem Zug her und tragen Ware (Laderaum steht in der Tabelle). Dafür reist ihr etwas langsamer, und Zugtiere und Fuhrknechte kosten jeden Tag Futter und Lohn. Zu kaufen in jeder Stadt und auf jedem Markt, daheim ab dem Stall. In der eigenen Burg kannst du sie stehen lassen.',
  'markt': 'Kaufen und verkaufen. „Vorrat“ ist, was der Ort hat, „Kauf“ und „Verkauf“ sind die Preise je Stück. Was der Ort selbst erzeugt („von hier“), ist billig, was er braucht („gefragt“), bringt mehr. Gekauftes kommt in deine Ladung; was in deinem Burglager liegt, verkaufst du direkt von dort.',
  'waren': 'Waffen, Rüstungen, Schilde und Pferde. Gekauftes liegt in deiner Truhe, anlegen kannst du es in der Gefolge-Tafel (I). Bessere Stücke brauchen teils Waren wie Eisen oder Leder.',
  'auftraege': 'Aufträge des Ortes. Bis zu sechs kannst du zugleich annehmen. Sie bringen Gold, Ruhm und Ansehen bei der Partei des Ortes. Fehlt dir die Zeit, schickst du einen Gefährten („Jemanden schicken“).',
  'wege': 'Straßen und Wege des Ortes. In deinen eigenen Grafschaften und um deine Burg baust du hier neue Straßen zu Nachbarorten, in deren Richtung noch keine führt, und richtest die Wege rund um den Ort in drei Stufen her: ausgebessert, Kies mit Gräben, Steinpflaster. Den neuen Belag sieht man auf allen Wegen im Umkreis. Holz und Stein kommen aus dem Burglager.',
  'werft': 'Die Werft des Hafens. Hier kaufst du Schiffe der Seegegend und gehst mit Gefolge, Bannern, Pferden und Karren an Bord. Reicht der Platz nicht, kauf ein weiteres Schiff: Alle fahren als Kolonne hinter dem ersten. Auf See steuerst du mit W A S D oder einem Klick aufs Wasser, mit E legst du in einem Hafen oder an einer Küste an.',
  'truppen': 'Hier wirbst du Männer für deine Banner: Handgeld sofort, danach jeden Tag Sold. Im Feld essen je acht Mann eine Ration am Tag aus deiner Ladung.',
  'castle:ausbau': 'Deine Burg wächst Stufe um Stufe. Auf den Bauplätzen errichtest du Gebäude: Holzfäller und Steinbruch liefern Baustoff, Felder und Schafzucht Essen, Kaserne und Stall mehr Gefolge und Tragkraft. Jeder Bau braucht Gold, Holz oder Stein und einige Tage.',
  'castle:halle': 'Im Rittersaal warten Männer, die dir als Gefährten dienen wollen. Gefährten wachsen mit Erfahrung, kosten aber jeden Tag Sold.',
  'castle:gefolge': 'Wer mit dir ins Feld zieht und wer in der Garnison bleibt. Plätze im Feld bringt die Kaserne.',
  'castle:lager': 'Das Burglager: Baustoffe, Essen und Waren deiner Burg. Hier lädst du zwischen deiner Ladung und dem Lager um. Jeder Kopf isst jeden Tag eine Ration daraus.',
  'castle:bergfried': 'Die Räume des Bergfrieds bringen Vorteile, etwa die Schreibstube ein Zehntel mehr Einnahmen. Jeder Raum lässt sich in drei Stufen ausbauen. Ab der Steinburg siehst du den Turm im Schnitt: Klicke auf einen Raum, um ihn von innen zu sehen.',
  'castle:familie': 'Heirat, Kinder und Bündnisse durch Ehe.',
  'castle:feste': 'Feste und Turniere auf deiner Burg. Ein Fest bringt Ruhm und Ansehen bei den Parteien der Gäste. Nach einer Hochzeit schuldest du ein Hochzeitsfest in der nächsten Jahreszeit: Wähle Tag, Pracht und Würdenträger, sende die Boten aus und bring die Waren bis zum Festabend ins Lager.',
  'ruest': 'Waffen, Rüstungen und Pferde aus deiner eigenen Schmiede und deinem Stall.',
  'party:gefolge': 'Links wählst du eine Person, rechts stehen ihre Werte und ihre Ausrüstung. Fahre über einen unterstrichenen Begriff für eine Erklärung. Aus der Truhe legst du Waffen, Rüstungen, Schilde und Pferde an; grüne Zahlen heißen besser.',
  'party:banner': 'Deine Truppen in Bannern. Jedes Banner hat einen Führer, eine Formation und ein Verhalten in der Schlacht. Neue Männer wirbst du in Orten unter „Truppen werben“.',
  'party:ladung': 'Was dein Zug gerade mitführt: Nahrung für die Truppen, Baustoffe und Handelsware, dazu wie viel Platz noch frei ist und woher er kommt. Kaufen und verkaufen kannst du auf jedem Markt; in deiner Burg lädst du hier ins Lager aus.',
  'party:reisen': 'Schick Gefährten mit Briefen, Lieferungen oder als Händler los. Die Tafel nennt Dauer, Zehrgeld, Gefahr und Aussicht. Mit „Wiederholen“ wird daraus eine feste Route.',
  'quests': 'Deine angenommenen Aufträge mit Ziel und Frist. Neue gibt es in Städten und Dörfern im Reiter „Aufträge“.',
  'politics:list': 'Dein Ansehen bei jeder Partei. Ab +50 bist du verbündet, ab −30 wird sie feindlich. Aufträge heben das Ansehen beim Auftraggeber, Kämpfe gegen eine Partei senken es.',
  'politics:uebersicht': 'Wer mit wem Krieg führt, wer in Fehde liegt, wer wen gefangen hält und wo Landfrieden gilt.',
  'map:map': 'Klicke auf einen Ort, um dorthin zu reisen. Mausrad oder + und − zoomen, Ziehen verschiebt. Übers Meer geht es nur per Schiff von einem Hafen aus.',
  'map:herren': 'Die Herren halten ihr Land als Lehen, besolden davon ihre Hausmacht und führen Fehden, auch gegen dich. Hier siehst du ihre Stärke und wie sie zu dir stehen.',
  'map:krieg': 'Die Kriege der Könige: Jede Partei hat drei Heerführer, die Männer werben, einander zur Schlacht stellen und Burgen belagern.',
  'map:grafschaften': 'Wer die Burg einer Grafschaft hält, beherrscht sie: Abgaben ihrer Orte und ein besonderer Vorzug.',
  'map:mitspieler': 'Frieden, Fehde und Bündnis mit den anderen Herren der Partie.',
  'chronik': 'Alle Meldungen zum Nachlesen, die neuesten oben. Mit den Reitern filterst du nach Kampf, Erfolgen und Übrigem. Mit V wählst du, welche Meldungen unten links erscheinen.',
  'siege': 'Die Belagerungstafel: Vorräte, Mauern und Moral beider Seiten, dazu Belagerungswerke und Verhandlungen.',
  'camp': 'Ein Lager abseits der Wege: Hier gibt es Waren und Männer, die keinem Herrn gehören.',
  'see': 'In fernen Häfen handeln, dann weiterfahren oder heimkehren.',
  'kerker': 'Du bist gefangen. Zahle Lösegeld, warte auf einen Austausch oder wage die Flucht.',
};
function hilfeKey() { const k = G.ui.panel, t = G.ui.tab; return HILFE[`${k}:${t}`] ? `${k}:${t}` : HILFE[t] ? t : HILFE[k] ? k : null; }
function hilfeSeen(kind) {
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem('ritter-tafelhilfe') || '[]'); } catch (e) { seen = []; }
  if (!Array.isArray(seen)) seen = [];
  if (seen.includes(kind)) return true;
  seen.push(kind);
  try { localStorage.setItem('ritter-tafelhilfe', JSON.stringify(seen)); } catch (e) { /* ohne Speicher */ }
  return false;
}
function hilfeBox() {
  const key = hilfeKey();
  if (!G.ui.hilfe || !key) return '';
  return `<aside class="tafelhilfe" role="note">${sym('info')}<div><b>Worum geht es hier?</b><p>${esc(HILFE[key])}</p><p class="muted">Alle Begriffe erklärt: Hilfe <kbd>H</kbd>, Reiter „Lexikon“. Über unterstrichene Begriffe und Werte fahren zeigt mehr.</p></div><button class="btn sm" data-act="hilfezu">Verstanden</button></aside>`;
}

const DEFAULT_TAB = { town: 'info', castle: 'ausbau', party: 'gefolge', quests: 'list', politics: 'list', map: 'map', menu: 'menu', optionen: 'o', help: 'start', chronik: 'alle', victory: 'v', cheat: 'c', siege: 's', camp: 'c', see: 'markt' };

// Geräusch beim Öffnen einer Tafel (Kennungen der Geräuschliste, audio.js)
const TAFEL_KLANG = { party: 'UI-011', map: 'UI-012', quests: 'BRG-025', chronik: 'UI-013', menu: 'UI-018', optionen: 'UI-018', help: 'UI-018',
  town: 'UI-017', castle: 'UI-017', camp: 'UI-017', see: 'UI-017', siege: 'BRG-025', politics: 'UI-013', kerker: 'BRG-020', victory: 'KST-013' };
export function openPanel(kind, arg = null, tab = null) {
  // W37: Tafeln, die die Lehrzeit noch nicht braucht (Gefolge, Aufträge, Politik, Karte), bleiben zu
  const fs = fokusSperre(`tafel:${kind}`);
  if (fs) { log(fs, 'info'); return; }
  // Die Burg deiner Grafschaft (Mehrspieler) ist deine Heimburg: dieselbe Tafel wie in Ashcombe
  if (kind === 'town' && arg && isHomeBase(arg)) { kind = 'castle'; arg = null; tab = null; }
  // Im Kerker gibt es nur den Kerker (und Menü, Chronik, Hilfe, Politik) (gefangen.js)
  if (G.s && G.s.captive && !['kerker', 'menu', 'chronik', 'help', 'politics', 'bericht'].includes(kind)) { kind = 'kerker'; arg = null; tab = null; }
  if (G.sfx && TAFEL_KLANG[kind] && G.ui.panel !== kind) { G.sfx(TAFEL_KLANG[kind], 0.7); if (kind === 'kerker') { G.sfx('BRG-019', 0.8); G.sfx('DRF-022', 0.6); } }
  if (G.ui.panel === 'castle' && kind !== 'castle') truhenKlang('castle', G.ui.tab, null);
  G.ui.panel = kind;
  G.ui.arg = arg;
  G.ui.tab = tab || DEFAULT_TAB[kind];
  G.ui.keepRaum = null; G.ui.keepStufe = null;
  const hasHelp = !!HILFE[kind] || kind === 'town' || Object.keys(HILFE).some((h) => h.startsWith(`${kind}:`));
  G.ui.hilfe = opts().erklaer !== false && hasHelp ? !hilfeSeen(kind) : false;
  hideTip();
  if (kind === 'castle') ratgeberMark('burg');
  if (kind === 'town') ratgeberMark('ort');
  if (kind === 'party') ratgeberMark('ausruest');
  if (kind === 'party' && !G.ui.sel) G.ui.sel = G.s.player.id;
  if (kind === 'town' && arg) refreshTownQuests(arg, true);
  byId('panel').hidden = false;
  byId('panel').dataset.kind = kind;
  renderPanel();
  byId('panel-body').scrollTop = 0;
}

// Das Burglager ist eine Truhe: auf beim Öffnen des Reiters, zu beim Verlassen
function truhenKlang(panel, alt, neu) {
  if (!G.sfx || panel !== 'castle' || alt === neu) return;
  if (neu === 'lager') G.sfx('BRG-022', 0.7);
  else if (alt === 'lager') G.sfx('BRG-023', 0.7);
}

export function closePanel() {
  // In der Fremde bleibt die Tafel offen, bis du heimfährst (nordsee.js)
  if (G.s && G.s.abroad && G.ui.panel === 'see') return;
  // Im Kerker führt jede Tafel zurück in den Kerker
  if (G.s && G.s.captive) { if (G.ui.panel !== 'kerker') openPanel('kerker'); return; }
  truhenKlang(G.ui.panel, G.ui.tab, null);
  G.ui.panel = null;
  byId('panel').hidden = true;
  hideTip();
}

// Zwischensequenzen schließen die offene Tafel (zwischen.js, W33)
G.zwTafelZu = () => closePanel();
export function panelOpen() { return !!G.ui.panel; }

// Aus anderen Modulen (nordsee.js): eine Tafel öffnen oder (null) schließen
G.uiPanel = (kind) => { if (kind) openPanel(kind); else closePanel(); };
// Aus anderen Modulen (pvp.js): offene Tafel neu zeichnen
G.uiRefresh = () => { if (G.ui && G.ui.panel) refreshPanel(); };
G.refreshPanel = () => { if (G.ui && G.ui.panel) refreshPanel(); };
// Gefangenschaft (gefangen.js)
G.openKerker = () => { if (G.ui.panel === 'kerker') refreshPanel(); else openPanel('kerker'); };
G.closeKerker = () => { if (G.ui.panel === 'kerker') { G.ui.panel = null; byId('panel').hidden = true; } };
G.askReturnOrKeep = (kind, ref) => {
  const it = captiveList().find((q) => q.kind === kind && q.ref === ref);
  const name = it ? it.name : 'Der Gefangene';
  confirmDialog(`${name} ist jetzt in deiner Hand. Gibst du ihn seinen Leuten zurück (sie danken es dir, Ruhm +5) oder behältst du ihn als Geisel (sie grollen dir, aber du kannst später Lösegeld verlangen)?`,
    'Zurückgeben', () => giveBack(kind, ref), () => keepCaptive(kind, ref), { label: 'Als Geisel behalten', fn: () => keepCaptive(kind, ref) });
};
// Schieberegler für Musik und Geräusche (0 bis 100 %); main.js stellt G.lautstaerke und G.setLautstaerke bereit
export function lautRegler() {
  const v = (k) => Math.round(100 * (G.lautstaerke ? G.lautstaerke(k) : 1));
  const zeile = (k, name) => `<div class="gfx laut" role="group" aria-label="${name}"><span class="label">${name}</span><input type="range" min="0" max="100" step="5" value="${v(k)}" data-vol="${k}" aria-label="${name}"><output>${v(k)} %</output></div>`;
  return zeile('musik', 'Lautstärke Musik') + zeile('geraeusche', 'Lautstärke Geräusche');
}
export function lautSetzen(el) {
  const p = Math.max(0, Math.min(100, Number(el.value) || 0));
  if (G.setLautstaerke) G.setLautstaerke(el.dataset.vol, p / 100);
  const o = el.parentElement && el.parentElement.querySelector('output');
  if (o) o.textContent = `${p} %`;
}

export function refreshPanel() {
  if (!G.ui.panel) return;
  const body = byId('panel-body');
  const top = body.scrollTop;
  renderPanel();
  body.scrollTop = top;
}

function renderPanel() {
  const k = G.ui.panel;
  const bau = () => ({
    town: townPanel, castle: castlePanel, party: partyPanel, quests: questsPanel, politics: politicsPanel, kerker: kerkerPanel,
    map: mapPanel, menu: menuPanel, optionen: optionenPanel, help: helpPanel, chronik: chronikPanel, victory: victoryPanel, cheat: cheatPanel, siege: siegePanel, camp: campPanel, see: seePanel, bericht: berichtPanel, lager: lagerPanel,
  })[k]();
  let out = bau();
  // W37: Ein Reiter, den die Lehrzeit noch nicht braucht, öffnet nicht; die Tafel zeigt dann den ersten freien
  const rs = (id) => fokusSperre(`reiter:${k}:${id}`);
  if (out.tabs && out.tabs.length && rs(G.ui.tab)) {
    const frei = out.tabs.find(([id]) => !rs(id));
    if (frei) { G.ui.tab = frei[0]; out = bau(); }
  }
  const ps = k === 'town' && G.ui.arg && G.ui.arg.type === 'burg' ? 'burg' : PANEL_SYM[k];
  // Symbol der Tafel im Medaillon links vom Titel; nur neu setzen, wenn es wechselt (sonst flackert der Schatten)
  const med = byId('panel-medaillon');
  if (med && med.dataset.zeichen !== (ps || '')) { med.dataset.zeichen = ps || ''; med.innerHTML = ps ? sym(ps) : ''; med.hidden = !ps; }
  byId('panel-title').textContent = out.title;
  byId('panel-sub').innerHTML = out.sub || '';
  byId('panel-tabs').innerHTML = (out.tabs || []).map(([id, label]) => { const r = rs(id); return `<button class="tab${id === G.ui.tab ? ' active' : ''}${r ? ' gesperrt' : ''}" data-act="tab" data-tab="${id}"${r ? ` aria-disabled="true"${tipText(label.replace(/ \(.*\)$/, ''), r)}` : ''}>${TAB_SYM[id] ? sym(TAB_SYM[id]) : ''}${esc(label)}</button>`; }).join('');
  byId('panel-tabs').hidden = !(out.tabs && out.tabs.length > 1);
  byId('panel-body').innerHTML = hilfeBox() + out.body;
  const hb = byId('panel-hilfe');
  if (hb) { hb.hidden = !hilfeKey(); hb.classList.toggle('on', !!G.ui.hilfe); hb.setAttribute('aria-pressed', String(!!G.ui.hilfe)); }
  if (out.after) out.after();
  for (const cv of byId('panel-body').querySelectorAll('canvas[data-bild="hochzeit"]')) hochzeitBild(cv);
  tipCheck();
}

// ---------------------------------------------------------------- Bausteine
function goldChip(n) { return `<span class="chip gold">${sym('gold')}${fmt(n)} Gold</span>`; }
const COST_SYM = { gold: 'gold', holz: 'holz', stein: 'stein', eisen: 'eisen', getreide: 'getreide' };
function costChips(cost) {
  return Object.entries(cost).map(([k, v]) => {
    const have = k === 'gold' ? G.s.gold : (G.s.castle.storage[k] || 0) + (G.s.cargo[k] || 0);
    const name = k === 'gold' ? 'Gold' : GOODS[k].name;
    return `<span class="chip ${have >= v ? 'ok' : 'miss'}"${have >= v ? '' : tipText(`Fehlt noch: ${fmt(v - have)} ${name}`, `Du hast ${fmt(have)} (Burglager und Ladung zusammen).`)}>${COST_SYM[k] ? sym(COST_SYM[k]) : ''}${fmt(v)} ${name}</span>`;
  }).join('');
}
function repPill(f) {
  const v = G.s.rep[f];
  const st = repStatus(v);
  const tk = { ally: 'verbuendet', friend: 'freundlich', neutral: 'neutral', wary: 'misstrauisch', hostile: 'feindlich' }[st.cls];
  return `<span class="pill ${st.cls}"${tk ? tipAttr(tk) : ''}>${st.label} · ${v > 0 ? '+' : ''}${v}</span>`;
}
// „bei den Sachsen“, aber „bei der Kirche“, „bei der Gilde“
function beiFaction(f) { const n = FACTIONS[f].short; return n === 'Kirche' || n === 'Gilde' ? `bei der ${n}` : `bei den ${n}`; }
function swatch(f) { return f ? `<span class="swatch" style="--c:${FACTIONS[f].color}"></span>` : ''; }

function itemStats(id) {
  const it = ITEMS[id];
  const p = [];
  if (it.atk) p.push(`Angriff ${it.atk}`);
  if (it.def) p.push(`Schutz ${it.def}`);
  if (it.ranged) p.push(`Reichweite ${it.range}`);
  if (it.slot === 'waffe' && !it.ranged && it.range > 1.3) p.push('lange Reichweite');
  if (it.speed) p.push(`Tempo +${Math.round(it.speed * 100)} %`);
  if (it.last) p.push(`Ladung +${it.last}`);
  if (it.gelaende) p.push('trittsicher im Wald');
  if (it.slow) p.push(`Tempo −${Math.round(it.slow * 100)} %`);
  if (it.durch) p.push(`gegen Rüstung +${it.durch}`);
  if (it.twoHanded) p.push('beidhändig');
  return p.join(' · ');
}


function questCard(q, buttons) {
  const s = siteById(q.from);
  const r = q.reward;
  return `<article class="quest">
    <header><b>${esc(q.title)}</b>${swatch(q.faction)}<span class="muted">${esc(s.name)}</span></header>
    <p>${esc(q.desc)}</p>
    <div class="chips">${goldChip(r.gold)}${r.rep ? `<span class="chip"${tipAttr('ansehen')}>${sym('politik')}Ansehen +${r.rep}</span>` : ''}${r.renown ? `<span class="chip"${tipAttr('ruhm')}>${sym('ruhm')}Ruhm +${r.renown}</span>` : ''}${q.heimlich ? `<span class="chip miss" title="Kommt es heraus, kostet es Ansehen${q.risiko && q.risiko.ruhm ? ' und Ruhm' : ''}">Heimlich, Gefahr ${Math.round(((q.risiko && q.risiko.p) || 0) * 100)} %</span>` : ''}${q.deadline ? `<span class="chip">${sym('uhr')}Frist Tag ${q.deadline}</span>` : `<span class="chip">${sym('uhr')}${q.days} Tage Zeit</span>`}</div>
    ${buttons ? `<div class="row">${buttons}</div>` : ''}
  </article>`;
}

// ---------------------------------------------------------------- Siedlung
function townPanel() {
  const site = G.ui.arg;
  if (site.type === 'einsiedelei') return hermitPanel(site);
  if (isAbandoned(site)) return abandonedPanel(site);
  if (isHeld(site)) return holdingPanel(site);
  if (siegeAt(site) && G.siege.stage !== 'anmarsch') return siegePanel();
  const f = site.faction;
  const town = G.s.towns[site.id];
  const shire = shireOfSite(site);
  // Sitzt hier ein Herr (herrpolitik.js), steht er mit seinem Verhältnis zu dir in der Kopfzeile
  const hl = herrenAmSitz(site).find((l) => !herrGeistlich(l)) || herrenAmSitz(site)[0];
  const sub = `${esc(siteTypeName(site))} · ${swatch(f)}${esc(FACTIONS[f].name)} · ${repPill(f)}${hl ? ` · ${esc(capFirst(herrDisplayName(hl)))} (${esc(herrStatus(hl.id))})` : ''}${shire ? ` · ${SHIRES[site.id] ? 'Sitz der Grafschaft' : 'Grafschaft'} ${esc(shireName(shire))}` : ''}`;
  if (isHostileFaction(f)) {
    return {
      title: site.name, sub, tabs: [],
      body: `<div class="notice bad"><p>Die Wachen von ${esc(site.name)} verwehren dir den Zutritt. Die ${esc(FACTIONS[f].name)} sind dir feindlich gesinnt.</p><p>Erledige Aufträge für ihre Freunde, mach Geschenke an verbündete Höfe oder meide ihre Rivalen, damit sich das wieder ändert.</p></div><div class="actions">${letterActions(site, 'den Herrn der Stadt; die Torwache reicht ihn weiter, auch wenn sie dich nicht einlässt')}${siegeAt(site) ? siegeActions() : ''}${besiegeActions(site)}${site.port ? harbourActions(site) : ''}${blightActions(site)}${raidAction(site)}</div>`,
    };
  }
  const tabs = [['info', 'Übersicht'], ['markt', 'Markt'], ['waren', 'Handwerker'], ['auftraege', `Aufträge (${town.quests.length + relevantQuests(site).length})`]];
  // Truppen werben (banner.js): Bauern im Dorf, Söldner in der Stadt, Geistliche in der Abtei, Ritter auf der Burg
  if (troopOffers(site)) tabs.push(['truppen', 'Truppen werben']);
  // Karren und Wagen beim Stellmacher (fuhrpark.js)
  if (fuhrMarkt(site)) tabs.push(['fuhr', 'Stellmacher']);
  // Eigene Betriebe (betriebe.js)
  if (betriebOrt(site)) tabs.push(['betriebe', `Betriebe (${betriebeAt(site).length})`]);
  // Werft im Hafen: eigene Schiffe kaufen, an Bord gehen (flotte.js)
  if (site.port && site.dock) tabs.push(['werft', 'Werft']);
  // Straßen und Wege in den eigenen Grafschaften (strassen.js)
  if (ortEigen(site)) tabs.push(['wege', 'Wege']);
  let body = '';
  if (G.ui.tab === 'wege') body = ortWegeView(site);
  if (G.ui.tab === 'werft') body = werftView(site);
  if (G.ui.tab === 'betriebe') body = betriebView(site);
  if (G.ui.tab === 'truppen') body = troopView(site);
  if (G.ui.tab === 'fuhr') body = fuhrView(site);
  if (G.ui.tab === 'info') body = (SHIRES[site.id] ? shireCard(site.id) : '') + townInfo(site);
  if (G.ui.tab === 'markt') body = marketTable(site);
  if (G.ui.tab === 'waren') body = shopView(site);
  if (G.ui.tab === 'auftraege') body = townQuests(site);
  return { title: site.name, sub, tabs, body };
}

// Verarbeiter (Bäcker, Brauer …) mit Rohstoff → Ware; die Handwerker nach Gewerk stehen in einer eigenen Zeile
function werkeOhneGw(site) { return siteEco(site).works.filter((id) => !RECIPES[id].gewerk); }
function handwerkerZeile(site) {
  const L = handwerkerAt(site).flatMap((h) => h.liste);
  if (!L.length) return '';
  return `<dt${tipAttr('handwerker')}>Handwerker</dt><dd>${L.map((x) => { const r = GEWERKE[x.g].ware && RECIPES[GEWERKE[x.g].ware]; return `<span${tipText(x.name, `${x.text}${r ? ` (${Object.keys(r.in).map((g) => GOODS[g].name).join(' + ')} → ${GOODS[GEWERKE[x.g].ware].name})` : ''}. ${GEWERK_STUFE[x.stufe]}.`)}><span class="sterne">${esc(x.name)} ${sym('stern', 'stern').repeat(x.stufe)}</span></span>`; }).join(', ')}</dd>`;
}
function townInfo(site) {
  const f = site.faction;
  const list = (arr) => arr.map((g) => GOODS[g].name).join(', ') || 'nichts Besonderes';
  return `<div class="cols">
    <div>
      <p class="lede">${esc(site.desc)}</p>
      <dl class="facts">
        <dt>Herrschaft</dt><dd>${swatch(f)}${esc(FACTIONS[f].name)}${hvLehen(site)}</dd>
        <dt>Dein Ansehen</dt><dd>${repPill(f)}</dd>
        <dt>Entsteht hier</dt><dd>${list(Object.keys(siteEco(site).raw))}</dd>
        ${werkeOhneGw(site).length ? `<dt>Werkstätten</dt><dd>${werkeOhneGw(site).map((id) => `${esc(RECIPES[id].name)} (${esc(Object.keys(RECIPES[id].in).map((g) => GOODS[g].name).join(' + '))} → ${esc(GOODS[id].name)})`).join(', ')}</dd>` : ''}
        ${handwerkerZeile(site)}
        ${leuteZeile(site)}
        <dt>Gesucht</dt><dd>${list(siteNeeds(site).slice(0, 8))}</dd>
        ${fairAt(site) ? `<dt>Messe</dt><dd class="pos">${esc(fairAt(site).name)}: viel fremde Ware, bessere Preise</dd>` : ''}
        ${buildFact(site)}
      </dl>
    </div>
    <div class="actions">
      ${herrenAmSitz(site).map((l) => hvAudienz(site, l)).join('')}
      ${letterActions(site)}
      ${siegeAt(site) ? siegeActions() : ''}
      ${besiegeActions(site)}
      <h3>Am Hof</h3>
      <div class="action"><div><b>Geschenk an den Herrn</b><p>Ein Fass Wein, ein Ballen Tuch. Ansehen ${esc(beiFaction(f))} +3 bis +5, ihre Rivalen sehen das weniger gern. Einmal am Tag.</p></div><button class="btn" data-act="gift" ${G.s.towns[site.id].giftDay === G.s.day ? 'disabled' : ''}>${fmt(giftCost(site))} Gold</button></div>
      <div class="action"><div><b>Rasten</b><p>Vier Stunden ausruhen. Du und dein Gefolge kommen wieder zu Kräften.</p></div><button class="btn" data-act="rest">Rasten</button></div>
      ${mineAction(site)}
      ${townMercActions(site)}
      ${tourneyAction(site)}
      ${tavernAction(site)}
      ${harbourActions(site)}
      ${blightActions(site)}
      ${raidAction(site)}
    </div>
  </div>`;
}

// ---------------------------------------------------------------- Lagerplatz vor einer feindlichen Burg (W3)
// Du stehst außerhalb der Bogenschussweite vor der Burg: Hier rufst du dein Aufgebot, das Lager steht genau hier
function lagerPanel() {
  const { site } = G.ui.arg, f = site.faction;
  const am = besiegeActions(site);
  return {
    title: `Lagerplatz vor ${site.name}`,
    sub: `${esc(siteTypeName(site))} · ${swatch(f)}${esc(FACTIONS[f].name)} · ${repPill(f)}`,
    tabs: [],
    body: `<p class="lede">Hier, außer Reichweite der Schützen auf der Mauer, schlägt dein Aufgebot sein Feldlager auf. Die Söldner ziehen von hinten heran, vor den Zelten stellen sie das Trebuchet auf.</p>
      <div class="actions">${am || `<div class="notice"><p>Vor ${esc(site.name)} lässt sich gerade keine Belagerung beginnen.</p></div>`}</div>`,
  };
}

// ---------------------------------------------------------------- Erobern und Halten (holdings.js)
// Vor einer Grafschaftsburg: ein Aufgebot zusammenrufen und belagern
function garrisonGuess() { return Math.round(10 + 8 * ((G.fpsAvg || 60) >= 40 ? 1 : 0.6)); }
function besiegeActions(site) {
  if (site.type !== 'burg' || !SHIRES[site.id] || isHeld(site) || siegeAt(site)) return '';
  const why = besiegeBlock(site), helpers = siegeHelpers(site), sh = SHIRES[site.id], fs = FACTIONS[site.faction].short;
  const home = site.id === HOME_SHIRE;
  const help = helpers.length ? ` Deine Verbündeten schicken Männer: ${helpers.map((h) => `${h.n} ${esc(FACTIONS[h.f].short)}`).join(', ')}.` : '';
  return `<h3>Burg belagern</h3>
    <div class="notice${home ? ' good' : ''}">
      ${home ? `<p><b>Hier sitzt Prinz Johns Vogt.</b> Pontefract ist der Sitz deiner Grafschaft. Nimmst du die Burg, gehört dir das ${esc(sh.name)} wieder, und die Abgaben an den Vogt entfallen.</p>` : ''}
      <p>Mit einem Aufgebot aus Söldnern und deinem Gefolge ziehst du vor ${esc(site.name)}.${help} Das Trebuchet bricht eine Bresche in die Mauer, auf dein Zeichen wird gestürmt. Die Besatzung zählt rund ${garrisonGuess()} Mann.</p>
      <p>Fällt die Burg, gehören dir Burg und Grafschaft <b>${esc(sh.name)}</b> mit ${fmt(shireTax(site.id))} Gold Abgaben am Tag. ${esc(sh.text)} Die überlebenden Söldner bleiben als Besatzung. Ansehen bei den ${esc(fs)} −25 sofort und −15 beim Fall, ihre Feinde freut es.</p>
      ${why ? `<p class="warn"><b>Noch nicht möglich:</b> ${esc(why)}</p>` : ''}
    </div>
    ${LEVIES.map((l) => `<div class="action"><div><b>${esc(l.name)}: ${l.n} Söldner</b><p>Handgeld für ${l.n} Mann (je ${MERC_COST} Gold) und das Belagerungsgerät mit Trebuchet (${SIEGE_GEAR} Gold).</p></div><button class="btn danger" data-act="besiege" data-n="${l.n}" ${besiegeBlock(site, l.n) ? `disabled title="${esc(besiegeBlock(site, l.n))}"` : ''}>${fmt(levyCost(l.n))} Gold</button></div>`).join('')}`;
}

// Eine eroberte Burg: Kastellan, Vorgabe, Besatzung, Ausbau
function holdingPanel(site) {
  const h = holdingOf(site), sh = SHIRES[site.id];
  const tabs = [['info', 'Burg'], ['markt', 'Markt'], ['waren', 'Handwerker'], ['wege', 'Wege']];
  if (fuhrMarkt(site)) tabs.push(['fuhr', 'Stellmacher']);
  if (!tabs.some(([t]) => t === G.ui.tab)) G.ui.tab = 'info';
  let body = '';
  if (G.ui.tab === 'wege') body = ortWegeView(site);
  if (G.ui.tab === 'fuhr') body = fuhrView(site);
  if (G.ui.tab === 'info') body = holdingInfo(site, h);
  if (G.ui.tab === 'markt') body = marketTable(site);
  if (G.ui.tab === 'waren') body = shopView(site);
  return { title: site.name, sub: `Deine Burg · ${ownerSwatch('spieler')}Grafschaft ${esc(sh.name)} · erobert an Tag ${h.since}`, tabs, body };
}
function holdingInfo(site, h) {
  const sh = SHIRES[site.id], c = castellanOf(h), eff = holdingEff(h), from = h.from;
  const nw = nextWork(h), done = worksDone(h);
  const sg = siegeAt(site);
  const besieged = sg ? `<div class="notice bad"><p><b>${esc(site.name)} wird belagert!</b> ${esc(siegeStageText(sg))} Die Besatzung hält ${sg.def ? `mit ${sg.def.members.length} Mann ` : ''}die Mauer. Am Tor lassen dich deine Wachen durch die Pforte ein (E).</p></div>` : '';
  const who = c ? `<div class="notice good"><p><b>${esc(c.name)}</b> (${esc(CLASSES[c.cls].name)}, Stufe ${c.level}) ist Kastellan und führt die Burg mit ${Math.round(eff * 100)} % der Kraft. Mit jedem Tag lernt er dazu.</p></div><div class="action"><div><b>Kastellan abberufen</b><p>Ein gedungener Burgvogt übernimmt (${Math.round(holdingEff({}) * 100)} %, 6 Gold am Tag).</p></div><button class="btn" data-act="hrecall">Abberufen</button></div>`
    : `<div class="notice"><p>Ein gedungener Burgvogt führt die Geschäfte, mehr schlecht als recht: ${Math.round(eff * 100)} % der Kraft, 6 Gold Lohn am Tag. Ein eigener Gefolgsmann macht es besser, und je erfahrener er ist, desto mehr.</p></div>`;
  const party = partyMembers();
  const cand = party.length ? party.map((u) => `<div class="action"><div><b>${esc(u.name)}</b><p>${esc(CLASSES[u.cls].name)} · Stufe ${u.level}: führt die Burg mit ${Math.min(180, Math.round((1 + (u.level - 1) * 0.1) * 100))} %, verlässt dafür dein Gefolge.</p></div><button class="btn" data-act="hcast" data-u="${u.id}">${c ? 'Statt dessen einsetzen' : 'Als Kastellan einsetzen'}</button></div>`).join('')
    : '<p class="muted">Niemand aus deinem Gefolge ist bei dir, den du einsetzen könntest.</p>';
  const orders = ORDER_IDS.map((id) => {
    const o = ORDERS[id], cur = h.order === id;
    const share = Math.round((1 - o.keep) * 100);
    const extra = o.wood ? ` Täglich etwa ${Math.round(o.wood * eff)} Holz.` : '';
    return `<div class="action${cur ? ' current' : ''}"><div><b>${esc(o.name)}${cur ? ' · gilt jetzt' : ''}</b><p>${esc(o.text)}${extra} An dich gehen ${share} % der Abgaben.</p></div><button class="btn${cur ? '' : ' primary'}" data-act="horder" data-o="${id}" ${cur ? 'disabled' : ''}>${cur ? 'Gewählt' : 'Vorgeben'}</button></div>`;
  }).join('');
  const rc = repairCostHolding(h), wc = workCost(h);
  return `${besieged}<div class="cols">
    <div>
      <p class="lede">Dein Banner weht über ${esc(site.name)}. ${from ? `Die ${esc(FACTIONS[from].short)} haben die Burg verloren und wollen sie zurück.` : ''}</p>
      <dl class="facts">
        <dt>Grafschaft</dt><dd>${esc(sh.name)}: ${esc(sh.text)}</dd>
        <dt>Abgaben</dt><dd>${fmt(shireTax(site.id))} Gold am Tag, davon an dich ${fmt(holdingIncome(site.id))}</dd>
        <dt>Besatzung</dt><dd>${h.garrison} Mann${h.garrison < ORDERS[h.order].cap ? `, der Kastellan wirbt bis ${ORDERS[h.order].cap} nach` : ''}</dd>
        <dt>Zustand</dt><dd>${h.dmg > 0 ? `<span class="warn">Schäden ${Math.round(h.dmg * 100)} %</span>, wird ausgebessert` : 'unversehrt'}</dd>
        <dt>Burg</dt><dd>${h.level >= 3 ? 'Festung' : 'Steinburg'}${done.length ? ` mit ${done.map((w) => esc(w.name)).join(', ')}` : ''}</dd>
        <dt>Im Bau</dt><dd>${nw ? `${esc(nw.name)}: ${Math.floor(h.progress)} von ${nw.need}${ORDERS[h.order].works ? '' : ' (ruht bei dieser Vorgabe)'}` : 'Alles fertig gebaut.'}</dd>
        <dt>Verteidigung</dt><dd><b>${holdingDefense(h)}</b> · Angriffe rechnen derzeit mit rund ${Math.round(counterStrength())}</dd>
        ${from ? `<dt>Frühere Herren</dt><dd>${swatch(from)}${esc(FACTIONS[from].name)} · ${repPill(from)}</dd>` : ''}
      </dl>
    </div>
    <div class="actions">
      <h3>Kastellan</h3>
      ${who}
      ${cand}
      <h3>Vorgabe</h3>
      ${orders}
      <h3>Selbst Hand anlegen</h3>
      ${h.dmg > 0 ? `<div class="action"><div><b>Sofort instand setzen</b><p>Zimmerleute und Maurer aus der Stadt beheben alle Schäden auf einmal.</p></div><button class="btn" data-act="hrepair" ${G.s.gold < rc ? 'disabled' : ''}>${fmt(rc)} Gold</button></div>` : ''}
      <div class="action"><div><b>Besatzung verstärken</b><p>${RECRUIT.n} Söldner ziehen gleich ein (höchstens ${RECRUIT.max} Mann).</p></div><button class="btn" data-act="hrecruit" ${G.s.gold < RECRUIT.cost || h.garrison >= RECRUIT.max ? 'disabled' : ''}>${fmt(RECRUIT.cost)} Gold</button></div>
      ${nw ? `<div class="action"><div><b>${esc(nw.name)} bezahlen</b><p>${esc(nw.text)} +${nw.def} Verteidigung.${h.dmg > 0 ? ' Erst müssen die Schäden behoben sein.' : ''}</p></div><button class="btn" data-act="hwork" ${G.s.gold < wc || h.dmg > 0 ? 'disabled' : ''}>${fmt(wc)} Gold</button></div>` : ''}
      <h3>Am Ort</h3>
      <div class="action"><div><b>Rasten</b><p>Vier Stunden ausruhen. Du und dein Gefolge kommen wieder zu Kräften.</p></div><button class="btn" data-act="rest">Rasten</button></div>
      ${tavernAction(site)}
      ${harbourActions(site)}
    </div>
  </div>`;
}

// Briefe für diesen Ort: überall abzugeben, wo man ankommt, auch beim Einsiedler, in der Grube,
// in einem verlassenen Ort, am Tor einer feindlichen oder in einer belagerten Stadt
const LETTER_TO = { einsiedelei: 'den Einsiedler', mine: 'den Steiger der Grube', lager: 'den Anführer der Waldleute' };
function letterActions(site, who = null) {
  const qs = G.s.quests.filter((q) => q.type === 'bote' && q.target === site.id);
  if (!qs.length) return '';
  const to = who || LETTER_TO[site.type] || `den Herrn von ${site.name}`;
  return `<h3>Botschaft</h3>${qs.map((q) => `<div class="action"><div><b>${esc(q.title)}</b><p>${q.answered ? `Die versiegelte Antwort aus ${esc(siteById(q.answerFrom).name)}` : `Der versiegelte Brief aus ${esc(siteById(q.from).name)}`} ist bestimmt für ${esc(to)}.${q.antwort && !q.answered ? ' Man wird dir eine Antwort mitgeben.' : ` Belohnung ${fmt(q.reward.gold)} Gold und Ansehen ${esc(beiFaction(q.faction))}.`}</p></div><button class="btn primary" data-act="letter" data-q="${q.id}">${q.answered ? 'Antwort übergeben' : 'Brief übergeben'}</button></div>`).join('')}`;
}

// Ein geplünderter Ort: leer, kein Markt, kein Gasthaus. Mit Sühne kehren die Leute früher zurück.
function abandonedPanel(site) {
  const back = G.s.abandoned[site.id];
  return {
    title: site.name, sub: `${esc(siteTypeName(site))} · verlassen`, tabs: [],
    body: `<div class="notice bad"><p>Die Türen stehen offen, die Herdstellen sind kalt. Seit deinem Überfall wohnt in ${esc(site.name)} niemand mehr. Markt, Gasthaus und Werkstätten sind verlassen.</p><p>Erst um Tag ${back} wagen sich die ersten Leute zurück.</p></div>
      <div class="actions">${letterActions(site, 'die wenigen, die geblieben sind')}${blightActions(site)}${site.port ? harbourActions(site) : ''}</div>`,
  };
}

// Bautätigkeit im Ort
function buildFact(site) {
  const hs = siteHouses(site.id);
  if (!hs.length) return '';
  const bau = hs.filter(underConstruction).length, ruin = hs.filter((b) => b.cons === -1).length, dmg = hs.filter((b) => standing(b) && b.dmg > 0).length;
  const parts = [];
  if (bau) parts.push(`${bau} ${bau === 1 ? 'Baustelle' : 'Baustellen'}`);
  if (dmg) parts.push(`${dmg} beschädigt`);
  if (ruin) parts.push(`${ruin} ${ruin === 1 ? 'Ruine' : 'Ruinen'}`);
  return `<dt>Häuser</dt><dd>${hs.filter(standing).length} bewohnt${parts.length ? `, ${parts.join(', ')}` : ''}</dd>`;
}

// Erzgrube: Anteil pachten
function mineAction(site) {
  if (site.type !== 'mine') return '';
  const g = GOODS[site.ore].name, n = MINE_YIELD[site.ore];
  if (ownsShare(site)) return `<h3>Dein Anteil</h3><div class="notice"><p>Du bist an der Grube beteiligt. Jeden Morgen bringen Fuhrleute ${n} ${esc(g)} nach ${esc(homeName())}, solange die ${esc(FACTIONS[site.faction].short)} dir nicht feindlich sind.</p></div>`;
  const cost = leaseCost(site);
  return `<h3>Die Grube</h3><div class="action"><div><b>Anteil pachten</b><p>Ein Anteil am Ertrag: jeden Morgen ${n} ${esc(g)} frei Haus in dein Burglager. Im Markt der Grube gibt es ${esc(g)} schon jetzt billig.</p></div><button class="btn primary" data-act="lease" ${G.s.gold < cost ? 'disabled' : ''}>${fmt(cost)} Gold</button></div>`;
}

// Einsiedelei: Rat, Segen, Spende
const FEATURE_TEXT = { quelle: 'Eine Quelle sprudelt zwischen moosigen Steinen.', steine: 'Graue Steine stehen im Kreis, älter als jede Kirche.', grab: 'Ein uralter Grabhügel liegt im Gras, mit einem Tor aus Felsblöcken.', hoehle: 'In der Felswand öffnet sich eine Höhle, ein Kreuz ist in den Stein gehauen.', eibe: 'Eine uralte Eibe breitet ihre Äste aus, bunte Bänder hängen darin.' };
function hermitPanel(site) {
  visitHermit(site);
  const st = hermitState(site);
  const bless = canBless(site);
  return {
    title: site.name, sub: `${esc(siteTypeName(site))} · Einsiedelei`, tabs: [],
    body: `<div class="cols">
      <div><p class="lede">${esc(site.desc)}</p><p>${esc(FEATURE_TEXT[site.feature] || '')} Glühwürmchen tanzen hier in der Dämmerung, und es ist seltsam still.</p></div>
      <div class="actions">
        ${letterActions(site)}
        <h3>Beim Einsiedler</h3>
        <div class="action"><div><b>Um Rat fragen</b><p>Der Einsiedler sieht mehr, als man glaubt: ein Spruch und ein echter Hinweis. Einmal am Tag.</p></div><button class="btn" data-act="hrat" ${st.adviceDay === G.s.day ? 'disabled' : ''}>Fragen</button></div>
        <div class="action"><div><b>Segen erbitten</b><p>Heilkräuter und ein Segen: Du und dein Gefolge seid ganz geheilt, bis morgen Abend +10 % Angriff und Abwehr, +15 % Erfahrung. Alle drei Tage.</p></div><button class="btn primary" data-act="hsegen" ${bless ? '' : 'disabled'}>Segnen lassen</button></div>
        <div class="action"><div><b>Spende für die Armen</b><p>Brot, Salz und Münzen, die der Einsiedler weitergibt. Ansehen bei der Kirche +2, Ruhm +1. Einmal am Tag.</p></div><button class="btn" data-act="hspende" ${st.giftDay === G.s.day || G.s.gold < 20 ? 'disabled' : ''}>20 Gold</button></div>
      </div>
    </div>`,
  };
}

// Belagerung: Lage und Seitenwahl (im Feldlager oder in der belagerten Stadt)
function siegeStageText(sg) {
  if (sg.stage === 'anmarsch') return 'Das Heer ist auf dem Anmarsch.';
  const L = sg.L, w = sg.walls;
  if (sg.stage === 'sturm') return `Sturm ${esc(ENTRY_NAME[sg.entry] || '')}! Von der Mauer fallen Steine und heißes Pech.`;
  if (L && L.inKeep) return `Die Mauern sind gefallen. ${(L.keepMen || 0) === 1 ? 'Ein Mann hält' : `${L.keepMen || 0} Mann halten`} sich im Bergfried${L.keepBroken ? ' hinter der Kreuzmauer, eine Ecke ist eingestürzt' : ''}.`;
  if (!w) return 'Das Lager schließt den Ort ein.';
  return w.st.open ? 'Die Mauer ist gebrochen, durch die Bresche sieht man in die Gassen. Gestürmt wird, wenn die Übermacht reicht.' : 'Die Belagerer schließen den Ort ein und warten auf Hunger, Durst und Seuche.';
}
// Lage beider Seiten aus dem Belagerungsbuch (belagerung.js)
function siegeLedgerHtml(info) {
  const L = info.L, sg = info.sg;
  const days = (v) => (v === -1 ? 'Brunnen' : v <= 0 ? '<span class="neg">aufgezehrt</span>' : `${Math.floor(v)} ${Math.floor(v) === 1 ? 'Tag' : 'Tage'}`);
  const mor = (v) => `<span class="${v < 30 ? 'neg' : v > 65 ? 'pos' : ''}">${Math.round(v)}</span>`;
  const built = SIEGE_WORK_IDS.filter((id) => L.works[id]).map((id) => `${L.works[id] > 1 ? `${L.works[id]} × ` : ''}${esc(SIEGE_WORKS[id].name)}`);
  const bau = L.build.map((b) => `${esc(SIEGE_WORKS[b.id].name)} (noch ${b.left} ${b.left === 1 ? 'Tag' : 'Tage'})`);
  const r = info.ratio, ent = info.entry;
  const stormLine = info.sg.mirror ? '' : !ent ? 'Kein Weg hinein: Erst eine Bresche, ein Turm, eine Ramme oder Leitern.'
    : `${esc(ENTRY_NAME[ent])}: Mauervorteil ${spKomma(info.factor.toFixed(1))}fach, Kräfte ${spKomma(r.toFixed(2))} : 1 (${r >= 1.25 ? '<span class="pos">die Angreifer sind deutlich überlegen</span>' : r >= 0.95 ? 'etwa Patt, ein blutiges Glücksspiel' : '<span class="neg">die Verteidiger sind im Vorteil</span>'})`;
  const st = info.stocks;
  return `<dl class="facts">
    <dt>Belagerer</dt><dd><b>${info.aMen}</b> Mann · Moral ${mor(L.aMor)} · Seuche ${pct(L.aSick)} · Brot für ${days(L.aFood)}</dd>
    <dt>Verteidiger</dt><dd><b>${info.dMen}</b> Mann · Moral ${mor(L.dMor)} · Seuche ${pct(L.dSick)} · Essen für ${days(info.food)} · Wasser: ${days(L.inKeep ? L.keepWater : L.water)}</dd>
    <dt>Mauer</dt><dd>${esc(info.wall)}${L.rings.length > 1 && !L.inKeep ? ` · ${L.ring === 0 ? 'dahinter noch die Kernburg' : 'die Vorburg ist gefallen'}` : ''}${L.keepCap && !L.inKeep ? ` · Bergfried für ${L.keepCap} Mann` : ''}</dd>
    <dt>Werke</dt><dd>${built.length ? built.join(', ') : 'keine'}${bau.length ? `; im Bau: ${bau.join(', ')}` : ''}</dd>
    ${st ? `<dt>Kriegsgerät</dt><dd>${st.stein} Steine · ${st.pech} Pech · ${st.brand} Brandpfeile${info.home ? ' (aus deinem Burglager)' : ''}</dd>` : ''}
    ${stormLine ? `<dt>Sturm</dt><dd>${stormLine}</dd>` : ''}
    ${L.relief ? `<dt>Entsatz</dt><dd>${esc(L.relief.name)}, erwartet ${L.relief.day <= G.s.day ? 'jetzt' : `in ${L.relief.day - G.s.day} ${L.relief.day - G.s.day === 1 ? 'Tag' : 'Tagen'}`}</dd>` : ''}
  </dl>
  ${L.news.length ? `<h3>Tagebuch der Belagerung</h3><ul class="plain">${L.news.slice().reverse().map((n) => `<li><span class="muted">Tag ${n.day - L.day0 + 1}:</span> ${esc(n.text)}</li>`).join('')}</ul>` : ''}`;
}
// Was du je nach Seite tun kannst
function siegeRoleActions(info) {
  const sg = info.sg, L = info.L, out = [];
  const wait = '<div class="action"><div><b>Einen Tag abwarten</b><p>Eine Belagerung dauert. Über Nacht wirken Hunger, Seuche, Bliden und Stollen.</p></div><button class="btn" data-act="swait">Abwarten</button></div>';
  if (info.role === 'att') {
    // Im Mehrspieler führt ein Gast seine Belagerung vom Gastgeber aus: Werke, Sturm, Unterhändler und Abzug gehen als
    // Befehl ins Lager (siege.js, mpwelt.js); Abwarten gibt es nicht, die Zeit läuft für alle
    if (sg.lead) {
      const cards = SIEGE_WORK_IDS.map((id) => {
        const w = SIEGE_WORKS[id], why = workBlock(id), pr = workPrice(id);
        const have = L.works[id] || 0, inb = L.build.filter((b) => b.id === id).length;
        const cost = Object.entries(w.cost).map(([k, v]) => `<span class="chip">${v} ${esc(k === 'fleisch' ? 'Fleisch (Schweinefett)' : k[0].toUpperCase() + k.slice(1))}</span>`).join('');
        return `<article class="bcard${have ? ' built' : ''}"><header><b>${esc(w.name)}</b><span class="lvl">${have}${w.max > 1 ? `/${w.max}` : ''}${inb ? ' · im Bau' : ''}</span></header><p class="muted">${esc(w.text)}</p>
          <div class="chips">${cost}<span class="chip">${w.days} ${w.days === 1 ? 'Tag' : 'Tage'}</span>${pr.gold ? `<span class="chip">Fehlendes gegen ${fmt(pr.gold)} Gold</span>` : ''}</div>
          <button class="btn${why ? '' : ' primary'}" data-act="swork" data-id="${id}" ${why ? 'disabled' : ''}>${why ? esc(why) : 'Bauen'}</button></article>`;
      }).join('');
      out.push(`<h3>Belagerungswerke</h3><p class="muted">Holz und Eisen kommen aus deiner Ladung; was fehlt, schlagen und schmieden Leute aus dem Umland gegen Gold.</p><div class="bgrid">${cards}</div>`);
    }
    if (canCallStorm()) {
      const r = info.ratio;
      out.push(`<div class="action"><div><b>Zum Sturm blasen</b><p>${L.inKeep ? 'Sturm auf den Bergfried: Treppe um Treppe, eng und blutig.' : `${esc(ENTRY_NAME[info.entry] || '')}.`} ${r < 1 ? '<span class="neg">Die Verteidiger sind im Vorteil: Das kostet viele Männer und gelingt wohl nicht.</span>' : r < 1.25 ? 'Das wird ein Glücksspiel.' : 'Die Übermacht sollte reichen.'}</p></div><button class="btn danger" data-act="ssturm">Sturm!</button></div>`);
    } else if (sg.stage === 'sturm') out.push('<div class="notice bad"><p>Der Sturm läuft! Ist die Besatzung auf ein Drittel geschmolzen, ist der Ring genommen; verliert das Heer zu viele, bricht es ab.</p></div>');
    out.push(`<div class="action"><div><b>Unterhändler schicken</b><p>Freier Abzug mit Waffen und Ehre, Schonung für die Bewohner, wenn sie übergeben. ${(() => { const m = G.siegeGegner && G.siegeGegner(sg, 'verhandeln'); return m ? `Die Burg gehört ${esc(m)}: Er entscheidet selbst und hat eine Minute Bedenkzeit.` : `Hunger, Durst, eine Bresche und Hoffnungslosigkeit machen sie geneigt. Aussicht heute: etwa ${pct(info.yieldP)}.`; })()}</p></div><button class="btn" data-act="stalk" ${L.talked === G.s.day ? 'disabled' : ''}>Verhandeln</button></div>`);
    if (!G.mp) out.push(wait);
    if (sg.lead) out.push('<div class="action"><div><b>Belagerung aufgeben</b><p>Die Söldner ziehen ab, das Handgeld ist fort.</p></div><button class="btn" data-act="sabort">Aufgeben</button></div>');
    return out.join('');
  }
  if (info.role === 'def') {
    if (L.offer && L.offer.day === G.s.day && info.home) out.push(`<div class="notice bad"><p><b>Ein Herold vor dem Tor:</b> „Übergebt die Burg, und ihr zieht frei ab, mit Waffen und Ehre.“ Nimmst du an, plündern sie weniger und brennen nichts nieder.</p><div class="row"><button class="btn danger" data-act="sherald" data-y="1">Übergeben</button><button class="btn primary" data-act="sherald" data-y="0">Ablehnen</button></div></div>`);
    if (!sg.mirror) {
      const hb = siegeHelpBlock();
      out.push(`<div class="action"><div><b>Boten um Hilfe schicken</b><p>${info.home ? 'Deine Verbündeten' : 'Die Herren dieses Ortes'} schicken ein Entsatzheer, wenn der Bote durchkommt. Steht ein Belagerungsring, wird er oft gefasst.</p>${hb ? `<p class="muted">${esc(hb)}</p>` : ''}</div><button class="btn" data-act="shelp" ${hb ? 'disabled' : ''}>Bote</button></div>`);
      if (sg.stage === 'belagerung' && !L.inKeep) {
        const sb = sallyBlock();
        out.push(`<div class="action"><div><b>Ausfall mit deinen Bannern</b><p>Die Pforte auf, du und deine Banner (auch die Garnison) hinaus vor die Mauer, und auf das Lager los: eine offene Feldschlacht. Siegst du, ist die Belagerung aufgehoben; verlierst du, sinkt der Mut in der Burg.</p>${sb ? `<p class="muted">${esc(sb)}</p>` : ''}</div><button class="btn primary" data-act="ssallyout" ${sb ? 'disabled' : ''}>Ausfall</button></div>`);
        out.push(`<div class="action"><div><b>Nächtlicher Ausfall</b><p>Ein kleiner Trupp schleicht bei Nacht hinaus und steckt die Werke in Brand: Turm, Ramme oder Blide. Ein Belagerungsring fängt ihn oft ab. Wird nur ausgewürfelt.</p></div><button class="btn" data-act="ssally" ${G.s.day - L.sallied < 2 ? 'disabled' : ''}>Werke anzünden</button></div>`);
      }
      out.push(`<div class="action"><div><b>Abzug erkaufen</b><p>${bribeText(sg, info)}</p></div><button class="btn" data-act="sbribe" ${G.s.gold < info.bribeCost || L.bribed === G.s.day ? 'disabled' : ''}>${fmt(info.bribeCost)} Gold</button></div>`);
      if (!G.mp) out.push(wait);
    } else if (info.bribeCost) {
      // Mehrspieler: Das Heer vor deiner Burg rechnet der Gastgeber; ein Bote mit Gold geht trotzdem hinüber
      out.push(`<div class="action"><div><b>Abzug erkaufen</b><p>${bribeText(sg, info)}</p></div><button class="btn" data-act="sbribe" ${G.s.gold < info.bribeCost || L.bribed === G.s.day ? 'disabled' : ''}>${fmt(info.bribeCost)} Gold</button></div>`);
    }
    out.push('<p class="muted">Von außen kannst du das Lager mit deinen Bannern angreifen: Schlägst du das Heer, ist die Burg entsetzt.</p>');
  }
  return out.join('');
}
function siegePanel() {
  const sg = G.siege, st = siegeStatus();
  if (!sg) return { title: 'Belagerung', tabs: [], body: '<div class="notice"><p>Die Belagerung ist vorbei.</p></div>' };
  const s = sg.site, off = sideOffer();
  const inside = G.ui.panel === 'town';
  const info = siegeInfo();
  const ledger = info ? siegeLedgerHtml(info) : '';
  const roleAct = info ? siegeRoleActions(info) : '';
  const dayT = info ? ` · Tag ${info.day}` : '';
  if (sg.lead) {
    const allies = sg.army.members.filter((m) => m.ally).length;
    return {
      title: `Deine Belagerung von ${s.name}${dayT}`,
      sub: `${ownerSwatch('spieler')}Dein Aufgebot gegen ${swatch(s.faction)}${esc(s.name)}`,
      tabs: [],
      body: `<div class="cols">
        <div>
          <p class="lede">Dein Feldlager vor ${esc(s.name)}: Zelte, Feuer, Zimmerleute und Mineure. ${esc(sg.stage === 'anmarsch' ? 'Dein Aufgebot ist noch auf dem Weg ins Lager.' : '')}${sg.stage === 'anmarsch' ? '' : siegeStageText(sg)}</p>
          ${allies ? `<p class="muted">Davon ${allies} Mann von deinen Verbündeten.</p>` : ''}
          ${ledger}
          <p class="muted">Zu gewinnen: Burg und Grafschaft ${esc(SHIRES[s.id] ? SHIRES[s.id].name : '')}. Hinter der Mauer wiegt ein Verteidiger zwei bis drei Angreifer auf: Stürme nur mit deutlicher Übermacht, sonst hungere sie aus oder verhandle.</p>
        </div>
        <div class="actions">${roleAct}</div>
      </div>`,
    };
  }
  const own = isOwnSite(s);
  return {
    title: `Belagerung von ${st.name}${dayT}`,
    sub: `${swatch(off.fa)}${esc(st.army)} gegen ${own ? ownerSwatch('spieler') : swatch(off.fs)}${esc(st.name)}`,
    tabs: [],
    body: `<div class="cols">
      <div>
        <p class="lede">${inside ? `Die Tore von ${esc(s.name)} sind verrammelt, hinter der Mauer steht die Besatzung. ` : own ? '' : 'Zelte, Feuer und das Knarren der Bliden. '}${siegeStageText(sg)}</p>
        ${ledger || `<dl class="facts">
          <dt>Belagerer</dt><dd>${swatch(off.fa)}${esc(st.army)}: <b>${st.att}</b> Mann · ${repPill(off.fa)}</dd>
          <dt>Verteidiger</dt><dd>${swatch(off.fs)}${sg.def ? `Besatzung: <b>${st.def}</b> Mann` : 'Die Besatzung hinter den Mauern'} · ${repPill(off.fs)}</dd>
        </dl>`}
      </div>
      <div class="actions">${inside ? letterActions(s) : ''}${roleAct}${own ? '' : siegeActions()}${own && homeBesieged() && bannerList().some((b) => !b.probe && !b.mauer) ? `<button class="btn" data-act="mauerAlle" ${bannerList().some((b) => !b.probe && !b.mauer && !mauerBlock(b)) ? '' : 'disabled title="Kein Banner steht bei der Burg bereit."'}>Alle Banner auf Mauer und Palisade</button>` : ''}</div>
    </div>`,
  };
}

function siegeActions() {
  const sg = G.siege;
  if (!sg || isOwnSite(sg.site)) return '';
  if (sg.lead) {
    const s = sg.site;
    const storm = canCallStorm() ? `<div class="action"><div><b>Zum Sturm blasen</b><p>${sg.walls && !sg.walls.st.open ? 'Die Mauer hält noch. Auf dein Zeichen wirft das Trebuchet ohne Pause, und sobald die Bresche offen ist, stürmen alle.' : 'Die Bresche ist offen. Auf dein Zeichen stürmt das ganze Aufgebot.'}</p></div><button class="btn danger" data-act="ssturm">Sturm!</button></div>`
      : sg.stage === 'sturm' ? '<div class="notice bad"><p>Der Sturm läuft! Kämpf mit an der Bresche. Ist die Besatzung auf ein Viertel geschmolzen, streckt sie die Waffen.</p></div>'
        : sg.storm ? '<div class="notice"><p>Das Trebuchet wirft ohne Pause. Sobald die Bresche offen ist, stürmen alle.</p></div>' : '';
    return `<h3>Deine Belagerung</h3><div class="notice good"><p>Du führst das Aufgebot vor ${esc(s.name)}. Das Trebuchet bricht eine Bresche in die Mauer. Gib das Zeichen zum Sturm, wenn du bereit bist; nach vier Minuten stürmen die Söldner von selbst. Entfernst du dich weit, entscheidet sich die Belagerung ohne dich.</p></div>${storm}
      <div class="action"><div><b>Belagerung aufgeben</b><p>Die Söldner ziehen ab, das Handgeld ist fort.</p></div><button class="btn" data-act="sabort">Aufgeben</button></div>`;
  }
  const s = sg.site, off = sideOffer(), fa = FACTIONS[off.fa].short, fs = FACTIONS[off.fs].short;
  if (sg.side) {
    const storm = '';
    const what = sg.side === 'def'
      ? `Du kämpfst für ${esc(s.name)}. ${sg.walls ? 'Die Besatzung bleibt hinter der Mauer. Am Tor lassen dich die Wachen durch die Pforte ein und aus (E).' : 'Kämpf mit der Besatzung gegen das Heer.'} Hält die Stadt, bis die Belagerer aufgeben oder Entsatz kommt, dankt sie dir.`
      : `Du dienst im Heer vor ${esc(s.name)}. Die Besatzung greift dich an, wo sie dich sieht. Fällt die Stadt, bekommst du deinen Beuteanteil.`;
    return `<h3>Belagerung</h3><div class="notice ${sg.side === 'def' ? 'good' : ''}"><p>${what}</p></div>${storm}`;
  }
  const bD = sideBlock('def'), bA = sideBlock('att');
  return `<h3>Belagerung · wähle deine Seite</h3>
    <div class="action"><div><b>Den Verteidigern beistehen</b><p>${sg.walls ? 'Die Wachen lassen dich durch die Pforte im Tor ein (E). Die Besatzung bleibt hinter der Mauer, gemeinsam haltet ihr die Bresche.' : 'Du kämpfst mit der Besatzung gegen das Heer.'} Hält ${esc(s.name)}, dankt dir die Stadt mit etwa ${fmt(off.thanks)} Gold, Ansehen bei den ${esc(fs)} +10 und Ruhm +15. Die ${esc(fa)} sehen das ungern (−5, mehr, wenn du ihr Heer zerschlägst).</p>${bD ? `<p class="muted">${esc(bD)}</p>` : ''}</div><button class="btn primary" data-act="sdef" ${bD ? 'disabled' : ''}>Beistehen</button></div>
    <div class="action"><div><b>Den Belagerern dienen</b><p>Du kämpfst für ${esc(GROUP_TYPES[sg.army.type].acc)} und stürmst mit, die Besatzung greift dich an. Fällt ${esc(s.name)}, bekommst du einen Beuteanteil (etwa ${fmt(off.share)} Gold und Waren aus der Stadt) und Ansehen bei den ${esc(fa)} +8. Die ${esc(fs)} vergessen das nicht (−8 sofort, −6 beim Fall).</p>${bA ? `<p class="muted">${esc(bA)}</p>` : ''}</div><button class="btn danger" data-act="satt" ${bA ? 'disabled' : ''}>Dienen</button></div>
    <p class="muted">Oder du schaust nur zu. Entfernst du dich zu weit, entscheidet sich die Belagerung ohne dich.</p>`;
}

// Turnier: Ankündigung, Teilnehmer, Anmeldung
function tourneyAction(site) {
  const tr = tourneyAt(site);
  if (!tr) return '';
  const when = tr.day === G.s.day ? 'heute' : tr.day === G.s.day + 1 ? 'morgen' : `am Tag ${tr.day}`;
  // Im Mehrspieler stehen Mitspieler mit ihrem Sitz in der Liste (tournament.js)
  const names = tr.knights.map((k) => `<span class="swatch" style="--c:${k.col}"></span>${esc(tourneyIsMe(k) ? `${G.s.player.name} (du)` : k.seat ? `${k.name} (Mitspieler)` : k.name)}`).join(', ');
  const p = G.s.player, reiter = tourneyArt(tr) === 'reiter';
  let btn;
  if (tourneyJoined(tr)) btn = '<span class="chip">Angemeldet</span>';
  else if (tourneyPending()) btn = '<span class="chip">Die Herolde tragen dich ein …</span>';
  else if (tourneySperre()) btn = `<span class="chip">Gesperrt bis Tag ${tourneySperre().bis}</span>`;
  else if (!p.eq.pferd) btn = `<span class="chip">${reiter ? 'Ohne Pferd keine Reiterspiele' : 'Ohne Pferd kein Tjost'}</span>`;
  else btn = `<button class="btn primary" data-act="tjoin" ${canJoin(tr) ? '' : 'disabled'}>${tourneyFee(tr) ? `${fmt(tr.fee)} Gold` : 'Mitreiten'}</button>`;
  // In al-Andalus Reiterspiele statt Tjost (reiterspiele.js)
  if (reiter) return `<h3>Reiterspiele ${when}</h3>
    <div class="action"><div><b>Reiterspiele vor den Toren</b><p>Acht Reiter. Zuerst der Zielwurf im Galopp: Zweimal reitest du an der Scheibe vorbei und wirfst den Rohrspeer, wenn die Marke im goldenen Feld ist (Mitte 3 Punkte, Scheibe 2, Rand 1). Dann das Rohrspeerspiel in zwei Gruppen: Greift deine Gruppe an, wirfst du; wirst du gejagt, hebst du im goldenen Feld den Lederschild. Wer die meisten Punkte hat, gewinnt ${fmt(tr.prize)} Gold und viel Ruhm, der Zweite ein Drittel. Ab der zehnten Stunde auf dem Platz sein! Eintragen kannst du dich hier oder beim Herold am Platz.</p><p class="muted">${names}</p></div>${btn}</div>`;
  return `<h3>Turnier ${when}</h3>
    <div class="action"><div><b>Tjost vor den Toren</b><p>Acht Ritter, drei Runden, Lanzen und Schilde stellt der Herold. Preis: ${fmt(tr.prize)} Gold und viel Ruhm. Senke die Lanze im richtigen Moment, aber nicht viel zu früh: Eine tief gesenkte Spitze fährt ins Pferd des Gegners, und wer ein Ross tötet, ist Jahr und Tag gesperrt und zahlt Buße. Ab der zehnten Stunde bei den Schranken sein! Eintragen kannst du dich hier oder beim Herold an den Schranken.</p><p class="muted">${names}</p></div>${btn}</div>`;
}

// Wiederaufbau stiften oder nach einem Überfall Sühne leisten
function blightActions(site) {
  if (isBlighted(site)) {
    const cost = atoneCost(site), slain = G.s.slain[site.id] || 0;
    return `<h3>Nach dem Überfall</h3><div class="notice bad"><p>${esc(site.name)} liegt darnieder${slain ? `, ${slain} ${slain === 1 ? 'Bewohner ist' : 'Bewohner sind'} tot` : ''}. Bis Tag ${G.s.blight[site.id]} wird hier nichts gebaut und nichts repariert.</p></div>
      <div class="action"><div><b>Sühne leisten</b><p>Gold für die Hinterbliebenen und Messen für die Toten. Danach wird wieder gebaut. Ansehen ${esc(beiFaction(site.faction))} +10, Kirche +4.</p></div><button class="btn" data-act="atone" ${G.s.gold < cost ? 'disabled' : ''}>${fmt(cost)} Gold</button></div>`;
  }
  if (!canDonate(site)) return '';
  const cost = donateCost(site);
  return `<div class="action"><div><b>Wiederaufbau stiften</b><p>Bauholz, Stroh und Lohn für die Zimmerleute: Baustellen wachsen schneller, Ruinen werden neu bebaut, Schäden ausgebessert. Ansehen +4.</p></div><button class="btn" data-act="donate" ${G.s.gold < cost ? 'disabled' : ''}>${fmt(cost)} Gold</button></div>`;
}

function raidAction(site) {
  if (!raidable(site) || isAbandoned(site)) return '';
  const why = raidBlock(site);
  return `<h3>Gewalt</h3><div class="action"><div><b>Ort überfallen</b><p>Die Besatzung stellt sich dir, die Leute fliehen in ihre Häuser. Bei einem Sieg plünderst du Gold und Waren, Häuser gehen in Flammen auf, und die Bewohner verlassen den Ort. Danach ist das ganze Land für einige Tage gewarnt.</p>${why ? `<p class="muted">${esc(why)}</p>` : ''}</div><button class="btn danger" data-act="raid" ${why ? 'disabled' : ''}>Überfallen</button></div>`;
}

// Gasthaus: Übernachten mit Gefolge
function innCost() { return 4 + partyMembers().length * 3; }
function tavernAction(site) {
  if (!site.tavern) return '';
  const cost = innCost();
  return `<h3>${esc(site.tavern.name)}</h3>
    <div class="action"><div><b>Übernachten</b><p>Warmes Essen, Bier und Betten für dich und dein Gefolge. Ihr schlaft bis zum Morgen und seid danach ganz geheilt. Bis zum nächsten Abend seid ihr ausgeruht: +10 % Angriff und Abwehr, +15 % Erfahrung. Und der Wirt weiß immer etwas Neues.</p></div><button class="btn" data-act="inn" ${G.s.gold < cost ? 'disabled' : ''}>${fmt(cost)} Gold</button></div>`;
}

// Gerüchte des Wirts: echte Hinweise aus der Spielwelt
export function rumor(site) {
  const opts = [];
  const bandit = G.groups.filter((g) => g.type === 'banditen' && g.members.length).sort((a, b) => Math.hypot(a.x - site.x, a.y - site.y) - Math.hypot(b.x - site.x, b.y - site.y))[0];
  if (bandit) opts.push(`Eine Bande Wegelagerer treibt sich ${dirText(site, bandit)} herum.`);
  const towns = G.world.sites.filter((t) => t.demands && t.demands.length && t.land === site.land && t !== site);
  if (towns.length) { const t = towns[Math.floor(Math.random() * towns.length)]; const g = t.demands[Math.floor(Math.random() * t.demands.length)]; opts.push(`In ${t.name} zahlen sie gerade gut für ${GOODS[g].name}.`); }
  // Der nächste Heerführer im selben Land: wer er ist, wie viele Männer er hat, was er vorhat
  const cm = commanders().filter((c) => c.st !== 'gefangen' && Math.hypot(c.x - site.x, c.y - site.y) < 320).sort((a, b) => Math.hypot(a.x - site.x, a.y - site.y) - Math.hypot(b.x - site.x, b.y - site.y))[0];
  if (cm) opts.push(`Man sagt, ${cmdName(cm)} steht mit ${cm.men} Mann ${dirText(site, cm)}. ${statusText(cm)}, heißt es.`);
  else { const army = G.groups.find((g) => g.army && g.members.length); if (army) opts.push(`Man sagt, ein großes Heer zieht ${dirText(site, army)}.`); }
  if (G.siege) opts.push(`${G.siege.site.type === 'spieler' ? homeName() : G.siege.site.name} wird belagert, heißt es.`);
  const tr = G.s.tourney;
  if (tr && !tr.done) {
    const ts = siteById(tr.site), rs = tourneyArt(tr) === 'reiter';
    opts.push(rs ? `Am Tag ${tr.day} sind Reiterspiele in ${ts.name}. Da fliegen die Rohrspeere!` : `Am Tag ${tr.day} ist Turnier in ${ts.name}. Da reiten die besten Lanzen des Landes!`);
    opts.push(`Ich wette zwei Pfennige auf ${tr.knights[Math.floor(Math.random() * tr.knights.length)].name} ${rs ? 'bei den Reiterspielen' : 'beim Turnier'} in ${ts.name}.`);
  }
  const rich = G.groups.find((g) => GROUP_TYPES[g.type] && GROUP_TYPES[g.type].tax && g.members.length);
  if (rich) opts.push(`Ein Steuereintreiber ist mit voller Kasse ${dirText(site, rich)} unterwegs.`);
  return opts.length ? opts[Math.floor(Math.random() * opts.length)] : 'Es ist ruhig in letzter Zeit. Zu ruhig, wenn Ihr mich fragt.';
}

// Hafen: Überfahrten mit Preis und Dauer. Der Hafen liegt vor den Mauern und ist immer offen.
function harbourActions(site) {
  // Übers Meer nur von Häfen; Flussschiffe legen an jeder Stadt, jedem Markt und jeder Burg am großen Fluss an
  const routes = ferryRoutes(site.id).filter((r) => r.river || site.port);
  const north = isNorthPort(site);
  // Zugefrorener Fluss: Die Kähne liegen fest (ferryRoutes lässt sie weg)
  const iced = flussVereist(G.world, site.x, site.y) && (G.world.riverRoutes || []).some((r) => r.a === site.id || r.b === site.id);
  if (!routes.length && !north) return iced ? '<h3>Anlegestelle</h3><p class="muted">Der Fluss ist zugefroren, die Kähne liegen im Eis fest. Übers Eis kommst du jetzt aber zu Fuß.</p>' : '';
  const sea = routes.filter((r) => !r.river), river = routes.filter((r) => r.river);
  const row = (r) => {
    const to = siteById(r.to), cost = ferryCost(r);
    const how = r.river ? `${r.hours} Stunden ${r.to === r.b ? 'flussab' : 'flussauf'} auf ${['Rhein', 'Main', 'Po', 'Ebro', 'Shannon', 'Severn', 'Trent'].includes(r.river) ? 'dem' : 'der'} ${esc(r.river)}, mit Gefolge und Pferden. ${cost ? `Fahrgeld ${fmt(cost)} Gold.` : 'Kein Fahrgeld.'}` : `${r.hours} Stunden auf See, mit Gefolge und Pferden. ${cost ? `Fährlohn ${fmt(cost)} Gold.` : 'Für Freunde der Krone Frankreichs kostenlos.'}`;
    return `<div class="action"><div><b>${esc(r.ship)} nach ${esc(to.name)}</b><p>${how}</p></div><button class="btn" data-act="sail" data-to="${r.to}" ${G.s.gold < cost ? 'disabled' : ''}>Ablegen</button></div>`;
  };
  return `${sea.length ? `<h3>Hafen</h3>${sea.map(row).join('')}` : ''}${river.length ? `<h3>Anlegestelle</h3><p class="hint">Flusskähne bringen Reisende, Ware und Pferde den Fluss hinauf und hinab.</p>${river.map(row).join('')}` : ''}${north ? northHarbour(site) : ''}`;
}

// Nordseehandel (nordsee.js): Fahrten in die Fremde, die eigene Kogge und ihr Laderaum
function northHarbour(site) {
  const k = kogge(), here = koggeAt(site.id);
  const trips = OVERSEAS_IDS.map((id) => {
    const o = OVERSEAS[id], c = voyageCost(site.id, id), why = voyageBlock(site.id, id);
    return `<div class="action"><div><b>${here ? 'Mit deiner Kogge' : 'Mit einer Handelskogge'} nach ${esc(o.name)} (${esc(o.land)})</b><p>${c.hours} Stunden auf See, mit Gefolge und Pferden. ${c.fare ? `Fahrgeld ${fmt(c.fare)} Gold.` : 'Kein Fahrgeld.'} Dort gibt es ${o.sells.map((g) => GOODS[g].name).join(', ')}; gefragt sind ${o.buys.map((g) => GOODS[g].name).join(', ')}.</p></div><button class="btn" data-act="nsail" data-to="${id}" ${why ? `disabled title="${esc(why)}"` : ''}>Ablegen</button></div>`;
  }).join('');
  let ship;
  if (!k) {
    const why = koggeBlock(site);
    ship = `<div class="action"><div><b>Eine eigene Kogge kaufen (${fmt(KOGGE.price)} Gold)</b><p>Mit Mannschaft. Sie fährt dich ohne Fahrgeld über die Nordsee und an der Küste entlang, hat Platz für ${KOGGE.hold} Ladungen und kostet jeden Tag ${KOGGE.upkeep} Gold.</p></div><button class="btn" data-act="kbuy" ${why ? `disabled title="${esc(why)}"` : ''}>Kaufen</button></div>`;
  } else if (here) {
    const coast = NORTH_PORTS.filter((id) => id !== site.id && siteById(id)).map((id) => `<button class="btn sm" data-act="kcoast" data-to="${id}">${esc(siteById(id).name)} (${coastHours(site.id, id)} Std.)</button>`).join(' ');
    const load = Object.entries(k.hold).filter(([, n]) => n > 0).map(([g, n]) => `${n} ${GOODS[g].name}`).join(', ');
    ship = `<div class="action"><div><b>Deine Kogge liegt hier</b><p>Laderaum ${holdLoad()}/${KOGGE.hold}${load ? `: ${esc(load)}` : ', leer'}. Beim Handel auf dem Markt zählt der Laderaum mit. Unterhalt ${KOGGE.upkeep} Gold am Tag.</p>
      <div class="btns"><button class="btn sm" data-act="kstow" ${cargoUsed() && holdFree() ? '' : 'disabled'}>Gepäck an Bord</button><button class="btn sm" data-act="kunload" ${holdLoad() ? '' : 'disabled'}>Ausladen</button><button class="btn sm" data-act="ksell" ${holdLoad() ? 'disabled title="Erst den Laderaum leeren."' : ''}>Verkaufen (${fmt(KOGGE.sell)})</button></div></div></div>
      <div class="action"><div><b>An der Küste entlang</b><p>Mit deiner Kogge in einen anderen Nordseehafen, ohne Fahrgeld.</p><div class="btns">${coast}</div></div></div>`;
  } else {
    const at = siteById(k.at);
    ship = `<p class="hint">Deine Kogge liegt ${at ? `in ${esc(at.name)}` : 'woanders'}${holdLoad() ? `, mit ${holdLoad()} Ladungen an Bord` : ''}.</p>`;
  }
  return `<h3>Nordseehandel</h3><p class="hint">Koggen fahren von hier nach Norwegen, Dänemark und an die Ostsee. Dort gibt es Ware, die es im Königreich nicht gibt.</p>${trips}${ship}`;
}

// In der Fremde: Markt des Ortes, Weiterfahrt und Heimfahrt
function seePanel() {
  const a = G.s.abroad;
  if (!a || !OVERSEAS[a.at]) return { title: 'Auf See', tabs: [], body: '<p>Du bist wieder an Land.</p>' };
  const id = a.at, o = OVERSEAS[id], m = osMarket(id);
  const rows = osGoods(id).map((g) => {
    const tag = o.sells.includes(g) ? '<span class="tag cheap">billig</span>' : '<span class="tag dear">gefragt</span>';
    const have = osHave(g);
    return `<tr>
      <th scope="row">${wareIcon(g)}${GOODS[g].name} ${tag}${GOODS[g].fern ? ' <span class="tag">Fernware</span>' : ''}</th>
      <td class="num">${m.stock[g] || 0}</td>
      <td class="num">${osBuyPrice(id, g)}</td>
      <td class="btns"><button class="btn sm" data-act="osbuy" data-good="${g}" data-n="1" ${m.stock[g] ? '' : 'disabled'}>+1</button><button class="btn sm" data-act="osbuy" data-good="${g}" data-n="5" ${m.stock[g] ? '' : 'disabled'}>+5</button></td>
      <td class="num">${osSellPrice(id, g)}</td>
      <td class="btns"><button class="btn sm" data-act="ossell" data-good="${g}" data-n="1" ${have ? '' : 'disabled'}>−1</button><button class="btn sm" data-act="ossell" data-good="${g}" data-n="all" ${have ? '' : 'disabled'}>alle</button></td>
      <td class="num strong">${have}</td>
    </tr>`;
  }).join('');
  const onward = OVERSEAS_IDS.filter((x) => x !== id).map((x) => {
    const c = voyageCost(id, x), why = voyageBlock(id, x);
    return `<div class="action"><div><b>Weiter nach ${esc(OVERSEAS[x].name)} (${esc(OVERSEAS[x].land)})</b><p>${c.hours} Stunden auf See.${c.fare ? ` Fahrgeld ${fmt(c.fare)} Gold.` : ''}</p></div><button class="btn" data-act="nsail" data-to="${x}" ${why ? `disabled title="${esc(why)}"` : ''}>Ablegen</button></div>`;
  }).join('');
  const home = NORTH_PORTS.filter((x) => siteById(x)).map((x) => {
    const c = voyageCost(id, x), why = homeBlock(x);
    return `<div class="action"><div><b>Heim nach ${esc(siteById(x).name)}</b><p>${c.hours} Stunden auf See.${c.fare ? ` Fahrgeld ${fmt(c.fare)} Gold.` : ''}</p></div><button class="btn${x === a.from ? ' primary' : ''}" data-act="nhome" data-to="${x}" ${why ? `disabled title="${esc(why)}"` : ''}>Heimfahrt</button></div>`;
  }).join('');
  const space = a.ship ? `Gepäck und Laderaum deiner Kogge: noch Platz für <b>${osFree()}</b>` : `Gepäck <b>${cargoUsed()}/${cargoCap()}</b>`;
  return {
    title: `${o.name} · ${o.land}`,
    sub: a.ship ? 'Mit deiner eigenen Kogge' : 'Als Gast auf einer Handelskogge',
    tabs: [['markt', 'Markt'], ['fahrt', 'Weiterfahrt und Heimfahrt']],
    body: G.ui.tab === 'fahrt'
      ? `<div class="actions"><h3>Weiterfahrt</h3>${onward}<h3>Heimfahrt</h3>${home}</div>`
      : `<p>${esc(o.desc)}</p><p class="meta">${space} · Gold <b>${fmt(G.s.gold)}</b>${isAlly('gilde') ? ' · Gildenrabatt aktiv' : ''}</p>
  <div class="table-wrap"><table class="market">
    <thead><tr><th>Ware</th><th${tipAttr('vorrat')}>Vorrat</th><th${tipAttr('kauf')}>Kauf</th><th></th><th${tipAttr('verkauf')}>Verkauf</th><th></th><th${tipAttr('ladungSp')}>Dabei</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
  <p class="hint">Fernware verkauft sich im Königreich gut: Pelze in den Städten, Wachs bei den Abteien, Gerfalken auf den Burgen. Je mehr du an einem Ort verkaufst, desto weniger zahlt man dort.</p>`,
  };
}

// Was beim Verkauf des ganzen Lagers liegen bleibt: Nahrung für sieben Tage
function storeKeep(g) { return FOOD_GOODS.includes(g) ? Math.ceil((foodNeed() * 7) / FOOD_GOODS.length) : 0; }
function marketTable(site) {
  const town = G.s.towns[site.id], ship = koggeAt(site.id);
  // Aus dem Burglager verkaufst du nur auf deinem eigenen Markt (Sitz, eigene Orte); in der Fremde nur, was du dabeihast
  const eigen = isOwnSite(site) || G.ui.panel === 'castle';
  // Nur, was es hier gibt oder was du dabeihast (sonst wird die Liste mit über vierzig Waren lang), nach Gruppen
  const makes = new Set(siteMakes(site)), needs = new Set(siteNeeds(site));
  const goods = GOOD_IDS.filter((g) => (town.stock[g] || 0) > 0 || G.s.cargo[g] || (eigen && G.s.castle.storage[g]) || (ship && holdOf(g)) || needs.has(g));
  const order = Object.keys(GOOD_CATS);
  goods.sort((a, b) => order.indexOf(GOODS[a].cat) - order.indexOf(GOODS[b].cat));
  let lastCat = null;
  const rows = goods.map((g) => {
    const head = GOODS[g].cat !== lastCat ? `<tr class="group"><th colspan="${eigen ? 9 : 7}">${esc(GOOD_CATS[GOODS[g].cat] || '')}</th></tr>` : '';
    lastCat = GOODS[g].cat;
    const tag = makes.has(g) ? '<span class="tag cheap">von hier</span>' : GOODS[g].fern ? '<span class="tag dear">Fernware</span>' : needs.has(g) && (town.stock[g] || 0) < 10 ? '<span class="tag dear">gefragt</span>' : '';
    const have = (G.s.cargo[g] || 0) + (ship ? holdOf(g) : 0), stored = G.s.castle.storage[g] || 0;
    return `${head}<tr>
      <th scope="row">${wareIcon(g)}${GOODS[g].name} ${tag}</th>
      <td class="num">${town.stock[g]}</td>
      <td class="num">${buyPrice(site, g)}</td>
      <td class="btns"><button class="btn sm" data-act="buy" data-good="${g}" data-n="1">+1</button><button class="btn sm" data-act="buy" data-good="${g}" data-n="5">+5</button></td>
      <td class="num">${sellPrice(site, g)}</td>
      <td class="btns"><button class="btn sm" data-act="sell" data-good="${g}" data-n="1" ${have ? '' : 'disabled'}>−1</button><button class="btn sm" data-act="sell" data-good="${g}" data-n="all" ${have ? '' : 'disabled'}>alle</button></td>
      <td class="num strong">${have}</td>
      ${eigen ? `<td class="num">${stored}</td>
      <td class="btns"><button class="btn sm" data-act="sellstore" data-good="${g}" ${stored ? '' : 'disabled'} title="Alles davon aus dem Burglager verkaufen, je ${storedSellPrice(site, g)} Gold">verkaufen</button></td>` : ''}
    </tr>`;
  }).join('');
  const storeVal = !eigen ? 0 : GOOD_IDS.reduce((a, g) => a + Math.max(0, (G.s.castle.storage[g] || 0) - storeKeep(g)) * storedSellPrice(site, g), 0);
  return `<p class="meta">Ladung <b>${cargoUsed()}/${cargoCap()}</b>${ship ? ` · Laderaum der Kogge <b>${holdLoad()}/${KOGGE.hold}</b>` : ''} · Gold <b>${fmt(G.s.gold)}</b>${isAlly('gilde') ? ' · Gildenrabatt aktiv' : ''}</p>
  <div class="table-wrap"><table class="market">
    <thead><tr><th>Ware</th><th${tipAttr('vorrat')}>Vorrat</th><th${tipAttr('kauf')}>Kauf</th><th></th><th${tipAttr('verkauf')}>Verkauf</th><th></th><th${tipAttr('ladungSp')}>Ladung</th>${eigen ? `<th${tipAttr('lagerSp')}>Lager</th><th></th>` : ''}</tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
  ${eigen ? `<div class="row"><button class="btn" data-act="sellstoreall" ${storeVal ? '' : 'disabled'}>Lager verkaufen (etwa ${fmt(storeVal)} Gold)</button></div>
  <p class="hint">Aus dem Burglager verkaufen: Händler holen die Ware ab und behalten ein Zehntel als Fuhrlohn. „Lager verkaufen“ lässt Getreide und Fleisch für sieben Tage am Tisch liegen.</p>` : '<p class="hint">Aus deinem Burglager verkaufst du nur auf deinem eigenen Markt. Hier handelst du mit dem, was du dabeihast; lade Waren in der Burg auf (Burg → Lager → aufladen) oder schick einen Gefährten auf Handelsfahrt (Gefolge → Reisen &amp; Handel).</p>'}
  <p class="hint">Was hier entsteht, ist billig; anderswo ist es gefragt. Getreide kommt im Herbst, das Jahr über wird es knapp und teuer. Händler tragen jeden Tag Ware vom Überfluss zum Mangel; Belagerung und Plünderung schneiden einen Ort ab, im Winter fahren kaum Schiffe.${fairAt(site) ? ` <b>${esc(fairAt(site).name)}:</b> billiger kaufen, besser verkaufen.` : ''}</p>
  ${fuhrMarkt(site) ? '<p class="hint">Karren und Planwagen für mehr Laderaum verkauft der Stellmacher: Reiter „Stellmacher“ oben.</p>' : ''}`;
}

// Eigene Betriebe in Städten und auf Märkten (betriebe.js): gründen, beliefern, Ware verkaufen oder mitnehmen
function betriebView(site) {
  const hier = betriebeAt(site), alle = betriebeAlle(), nah = betriebNah(site);
  const roh = (art) => Object.entries(RECIPES[art].in).map(([g, q]) => `${q} ${GOODS[g].name}`).join(' und ');
  const karte = (b) => {
    const r = RECIPES[b.art], w = b.woche;
    const lag = Object.entries(b.lager).filter(([, n]) => n > 0).map(([g, n]) => `${n} ${GOODS[g].name}`).join(', ') || 'leer';
    const unterwegs = (b.fuhre || []).map((f) => `${f.n} ${GOODS[f.g].name} (in ${Math.max(1, f.tag - G.s.day)} T.)`).join(', ');
    const fu = betrFuhreInfo(b), hatRoh = Object.keys(r.in).some((g) => (G.s.cargo[g] || 0) > 0), ware = b.lager[b.art] || 0;
    return `<div class="notice${b.stockt ? ' bad' : ''}">
      <p><b>${esc(r.name)}</b> · ${BETR_STUFE[b.stufe]} · macht aus ${roh(b.art)} ${r.out} ${GOODS[b.art].name}${b.stufe > 1 ? ` (mit Gesellen mehr)` : ''}</p>
      <p class="meta">${BETR_LAEUFE[b.stufe]} Arbeitsgänge am Tag · Lohn ${BETR_LOHN[b.stufe]} Gold am Tag · ein Gang bringt hier gerade etwa ${betriebGewinn(site, b.art, b.stufe)} Gold</p>
      <p>Lager: ${lag}${unterwegs ? ` · aus dem Burglager unterwegs: ${unterwegs}` : ''}${b.stockt ? ' · <b>steht still</b>' : ''}</p>
      <p class="meta">Diese Woche: ${w.stueck} ${GOODS[b.art].name} gemacht, verkauft für ${w.verkauf} Gold, Einkauf ${w.kauf}, Lohn ${w.lohn}</p>
      <div class="row">
        <button class="btn sm" data-act="betrschalt" data-id="${b.id}" data-was="einkauf" title="Der Meister kauft, was für den Tag fehlt, auf dem Markt (ein Rest bleibt für die Leute liegen)">Rohstoffe vom Markt: ${b.einkauf ? 'ja' : 'nein'}</button>
        <button class="btn sm" data-act="betrschalt" data-id="${b.id}" data-was="verkauf" title="Der Meister verkauft, solange die Ware hier noch gut sechs Zehntel ihres Werts bringt; sonst bleibt sie im Lager">Ware hier verkaufen: ${b.verkauf ? 'ja' : 'nein'}</button>
        ${fu && fu.summe ? `<button class="btn sm" data-act="betrfuhre" data-id="${b.id}" title="${Object.entries(fu.menge).map(([g, n]) => `${n} ${GOODS[g].name}`).join(', ')}">Aus dem Burglager schicken (${fu.summe}, ${fu.tage} T., ${fu.lohn} Gold)</button>` : ''}
      </div>
      ${nah ? `<div class="row">
        <button class="btn sm" data-act="betranliefern" data-id="${b.id}" ${hatRoh ? '' : 'disabled'}>Aus der Ladung anliefern</button>
        <button class="btn sm" data-act="betrmit" data-id="${b.id}" ${ware ? '' : 'disabled'}>Ware mitnehmen (${ware})</button>
        <button class="btn sm" data-act="betrverkauf" data-id="${b.id}" ${ware ? '' : 'disabled'}>Alles jetzt verkaufen</button>
        ${b.stufe < 3 ? `<button class="btn sm" data-act="betrausbau" data-id="${b.id}" ${G.s.gold >= betriebPreis(b.art) * b.stufe ? '' : 'disabled'}>Ausbauen zu „${BETR_STUFE[b.stufe + 1]}“: ${betriebPreis(b.art) * b.stufe} Gold</button>` : ''}
        <button class="btn sm danger" data-act="betrauf" data-id="${b.id}">Aufgeben</button>
      </div>` : '<p class="hint">Anliefern, abholen und ausbauen kannst du nur vor Ort.</p>'}
    </div>`;
  };
  const frei = betriebArten(site).filter((art) => !hier.some((b) => b.art === art));
  const voll = alle.length >= BETRIEB_MAX || hier.length >= BETRIEB_ORT_MAX, eigenLand = betriebEigenLand(site);
  const neu = frei.map((art) => `<tr><th scope="row">${wareIcon(art)}${esc(RECIPES[art].name)}</th><td>${roh(art)} → ${RECIPES[art].out} ${GOODS[art].name}</td>
      <td class="num">${betriebGewinn(site, art)}</td><td class="num">${BETR_LOHN[1]}</td>
      <td class="btns"><button class="btn sm" data-act="betrkauf" data-art="${art}" ${voll || !nah || !eigenLand || G.s.gold < betriebPreis(art) ? 'disabled' : ''}>Einrichten: ${betriebPreis(art)} Gold</button></td></tr>`).join('');
  const anderswo = alle.filter((b) => b.site !== site.id).map((b) => { const s = siteById(b.site); return `${esc(RECIPES[b.art].name)} in ${esc(s ? s.name : b.site)}${b.stockt ? ' (steht still)' : ''}`; }).join(' · ');
  return `<p class="lede">Setz hier einen Meister ein und gib ihm Werkstatt und Geld (${begriff('eigener Betrieb', 'betrieb')}). Er macht, was die Handwerker dieses Ortes können, kauft die Rohstoffe auf dem Markt oder nimmt, was du anlieferst, auch aus deinem Burglager. Seine Ware verkauft er hier, oder du holst sie ab und bringst sie dorthin, wo sie mehr gilt.</p>
  ${hier.length ? hier.map(karte).join('') : '<p class="muted">Du hast hier noch keinen Betrieb.</p>'}
  ${frei.length ? `<h3>Betrieb einrichten</h3>
  <div class="table-wrap"><table class="market"><thead><tr><th>Handwerk</th><th>Arbeitsgang</th><th title="Ware zum Verkaufspreis hier, weniger Rohstoffe zum Kaufpreis hier, je Arbeitsgang">Gewinn/Gang</th><th>Lohn/Tag</th><th></th></tr></thead><tbody>${neu}</tbody></table></div>
  ${voll ? `<p class="hint">Höchstens ${BETRIEB_ORT_MAX} Betriebe in einem Ort und ${BETRIEB_MAX} insgesamt.</p>` : ''}${nah ? '' : '<p class="hint">Einrichten kannst du einen Betrieb nur vor Ort.</p>'}${eigenLand ? '' : `<p class="notice bad">Neue Betriebe richtest du nur in deinen eigenen Grafschaften ein: Dort gibst du als Herr das Marktrecht und schützt den Meister. ${esc(site.name)} gehört nicht zu deinem Land.</p>`}` : ''}
  ${anderswo ? `<p class="meta">Deine Betriebe anderswo: ${anderswo}</p>` : ''}
  <p class="hint">Am meisten bringt ein Betrieb, wenn die Rohstoffe billig sind: von deinem eigenen Land (Wolle, Getreide, Holz aus dem Burglager) oder dort gekauft, wo sie entstehen. Jeden Sonntag schickt dir der Meister seine Rechnung (Chronik). Mit Gesellen macht er mehr Ware aus denselben Rohstoffen.</p>`;
}

// Karren und Wagen (fuhrpark.js): beim Stellmacher in Städten und auf Märkten, daheim mit Stall
function fuhrView(site) {
  const L = fuhrAlle(), markt = fuhrMarkt(site), heim = nahHeim();
  if (!markt && !L.length) return '';
  const kauf = markt ? Object.entries(FUHR).map(([art, f]) => `<tr><th scope="row">${f.name}</th><td>${esc(f.text)}</td><td class="num">+${f.cap}</td><td class="num">${Math.round((1 - f.speed) * 100)} %</td><td class="num">${f.futter}</td>
      <td class="btns"><button class="btn sm" data-act="buyfuhr" data-art="${art}" ${L.length >= FUHR_MAX || G.s.gold < fuhrPreis(art, site) ? 'disabled' : ''}>Kaufen: ${fuhrPreis(art, site)} Gold</button></td></tr>`).join('') : '';
  const eigene = L.map((f, i) => `<li><b>${FUHR[f.art].name}</b> · ${f.daheim ? 'steht in der Burg' : `fährt mit, Laderaum +${FUHR[f.art].cap}`}
      ${heim ? `<button class="btn sm" data-act="parkfuhr" data-i="${i}" data-heim="${f.daheim ? 0 : 1}">${f.daheim ? 'anspannen' : 'in der Burg lassen'}</button>` : ''}
      ${markt ? `<button class="btn sm" data-act="sellfuhr" data-i="${i}" title="Der Stellmacher nimmt ihn für die Hälfte zurück">verkaufen: ${fuhrRueck(f.art)} Gold</button>` : ''}</li>`).join('');
  const tempo = fuhrTempo();
  return `<h3>Karren und Wagen</h3>
  ${L.length ? `<p class="meta">Dein Fuhrpark: ${L.length}/${FUHR_MAX}${tempo < 1 ? ` · ihr reist ${Math.round((1 - tempo) * 100)} % langsamer` : ''} · Futter und Fuhrknechte ${fuhrFutter()} Gold am Tag</p><ul class="list">${eigene}</ul>` : ''}
  ${kauf ? `<div class="table-wrap"><table class="market"><thead><tr><th>Fuhrwerk</th><th></th><th>Laderaum</th><th>langsamer</th><th>Gold/Tag</th><th></th></tr></thead><tbody>${kauf}</tbody></table></div>` : ''}
  <p class="hint">Ein Fuhrwerk trägt mehr Ware, als Pferde und Gefolge schleppen können. Der langsamste gibt das Tempo vor, und Futter und Lohn kosten jeden Tag, auch wenn es daheim steht. In der eigenen Burg lässt du die Wagen stehen, wenn du schnell sein musst; was dann nicht mehr passt, kommt ins Burglager.</p>`;
}

// Im Laden zählen die Handwerker, die Waffen, Rüstung, Schilde, Bögen und Reitzeug machen; die übrigen stehen in der Übersicht
const GEWERK_LADEN = new Set(['schwertfeger', 'messerschmied', 'waffenschmied', 'sarwuerker', 'helmschmied', 'schilter', 'wappner', 'bogner', 'pfeilschnitzer', 'armbruster', 'sattler', 'grobschmied']);
function shopView(site) {
  const items = shopItems(site);
  const offer = items.length ? items.map((id) => {
    const why = itemBlock(site, id), need = itemNeedText(id), d = orderDays(site, id), m = site.type !== 'spieler' && itemMacher(site, id);
    const wann = d > 0 ? ` · auf Bestellung, fertig in etwa ${fmtWarte(orderReady(site, id) - nowDay())}` : '';
    return `<div class="item"><div><b>${ITEMS[id].name}</b><span class="muted">${SLOT_NAME[ITEMS[id].slot]} · ${itemStats(id)}${m && m.g !== 'haus' && m.g !== 'pferde' ? ` · beim ${esc(GEWERKE[m.g].name)}` : ''}${need ? ` · braucht ${esc(need)}` : ''}${wann}</span>${why ? `<span class="warn">${esc(why)}</span>` : ''}</div><button class="btn" data-act="buyitem" data-id="${id}" ${G.s.gold >= itemBuyPrice(site, id) && !why ? '' : 'disabled'}>${d > 0 ? 'Bestellen: ' : ''}${fmt(itemBuyPrice(site, id))} Gold</button></div>`;
  }).join('') : '<p class="muted">Hier gibt es nichts zu kaufen.</p>';
  // Wer hier arbeitet, und was ein besserer Handwerker machen könnte
  const eigen = site.type === 'spieler';
  const werker = eigen ? `Schmiede: <b>Stufe ${bLevel('schmiede')}</b> · Stall: <b>Stufe ${bLevel('stall')}</b>`
    : handwerkerAt(site).map((h) => [h.gruppe, h.liste.filter((x) => GEWERK_LADEN.has(x.g))]).filter(([, L]) => L.length)
      .map(([gr, L]) => `${esc(gr)}: ${L.map((x) => `<span${tipText(x.name, `${x.text}. ${GEWERK_STUFE[x.stufe]}.`)}><span class="sterne">${esc(x.name)} <i>${sym('stern', 'stern').repeat(x.stufe)}</i></span></span>`).join(', ')}`)
      .concat(pferdeStufe(site) ? [`Pferde: ${esc(PFERDE_NAME[pferdeStufe(site)])}`] : []).join('<br>') || 'Hier arbeitet niemand, der Waffen oder Rüstung macht.';
  const mehr = shopBeyond(site).map((b) => `<li>${esc(beyondText(b))}: ${b.ids.map((id) => esc(ITEMS[id].name)).join(', ')}</li>`).join('');
  const now = nowDay(), bst = ordersAt(site);
  const bestellt = bst.length ? `<h3>Bestellt</h3><div class="items">${bst.map((o) => `<div class="item"><div><b>${ITEMS[o.item].name}</b><span class="muted">${o.ready <= now ? 'fertig' : `fertig in etwa ${fmtWarte(o.ready - now)}`} · bezahlt ${fmt(o.paid)} Gold</span></div></div>`).join('')}</div>${bst.some((o) => o.ready <= now) ? '<div class="row"><button class="btn primary" data-act="pickorder">Abholen</button></div>' : ''}` : '';
  return `<p class="meta">${werker}</p>
  <div class="cols">
    <div><h3>Angebot</h3><div class="items">${offer}</div>${mehr ? `<p class="hint">Nicht zu haben, das kann hier niemand machen:</p><ul class="hint">${mehr}</ul>` : ''}
    <p class="hint">Jedes Stück macht sein ${begriff('Handwerk', 'handwerker')}, je mehr Sterne, desto besser. Einfaches liegt fertig da. Besseres wird auf Bestellung gemacht: Du bezahlst gleich, der Handwerker arbeitet ein Stück nach dem anderen, und du holst es hier ab (bist du in der Nähe, wenn es fertig wird, bekommst du es gleich).</p></div>
    <div>${bestellt}<h3>Deine Truhe</h3>${chestList(true)}</div>
  </div>`;
}

function chestList(sellable) {
  if (!G.s.inventory.length) return '<p class="muted">Die Truhe ist leer. Beute und Einkäufe landen hier.</p>';
  return `<div class="items">${G.s.inventory.map((id, i) => `<div class="item"><div><b>${ITEMS[id].name}</b><span class="muted">${SLOT_NAME[ITEMS[id].slot]} · ${itemStats(id)}</span></div>${sellable ? `<button class="btn" data-act="sellitem" data-i="${i}">${itemSellPrice(id)} Gold</button>` : ''}</div>`).join('')}</div>`;
}

function relevantQuests(site) {
  return G.s.quests.filter((q) => (q.from === site.id && (q.type === 'lieferung' || q.state === 'erfuellt')) || (q.type === 'bote' && q.target === site.id));
}

function townQuests(site) {
  const town = G.s.towns[site.id];
  const mine = relevantQuests(site).map((q) => {
    let btn = '';
    if (q.type === 'bote' && q.target === site.id) btn = `<button class="btn primary" data-act="letter" data-q="${q.id}">${q.answered ? 'Antwort übergeben' : 'Brief übergeben'}</button>`;
    else if (q.state === 'erfuellt') btn = `<button class="btn primary" data-act="claim" data-q="${q.id}">Belohnung abholen</button>`;
    else if (q.type === 'lieferung') btn = `<button class="btn primary" data-act="deliver" data-q="${q.id}" ${canDeliver(q) ? '' : 'disabled'}>${canDeliver(q) ? 'Liefern' : `Du hast ${G.s.cargo[q.good] || 0}/${q.qty}`}</button>`;
    return questCard(q, btn);
  }).join('');
  const offers = town.quests.map((q) => questCard(q, `<button class="btn" data-act="accept" data-q="${q.id}">Annehmen</button>`)).join('');
  // W38: nach dem ersten Kampagnen-Auftrag auf die übrigen Angebote hinweisen
  const hw = G.kampagneAuftragHinweis ? G.kampagneAuftragHinweis(site) : '';
  return `${hw ? `<div class="notice kg-auftrag-hinweis"><p>${esc(hw)}</p></div>` : ''}${mine ? `<h3>Deine Aufträge hier</h3><div class="quests">${mine}</div>` : ''}
    <h3${hw && offers ? ' class="kg-wink"' : ''}>Angebote</h3>
    ${offers ? `<div class="quests">${offers}</div>` : '<p class="muted">Im Moment gibt es hier nichts zu tun. Schau in ein paar Tagen wieder vorbei.</p>'}`;
}

// ---------------------------------------------------------------- Bergfried von innen (bergfried.js)
// Ab der Steinburg ein Schnitt durch die Geschosse (bergfriedbild.js), ein Klick auf einen Raum zeigt ihn groß;
// auf der Holzburg die Liste der Geschosse mit Stufen und Kosten.
function keepView() {
  const C = G.s.castle, con = roomCon();
  if (G.ui.keepRaum && ROOMS[G.ui.keepRaum]) return keepRaumView(G.ui.keepRaum, G.ui.keepStufe);
  if (C.level >= 2) return keepSchnitt();
  const costText = (c) => Object.entries(c).map(([k, n]) => `${fmt(n)} ${k === 'gold' ? 'Gold' : GOODS[k] ? GOODS[k].name : k}`).join(', ');
  const floors = KEEP_FLOORS.map((f) => {
    const ids = Object.keys(ROOMS).filter((id) => ROOMS[id].floor === f.id);
    const rows = ids.map((id) => {
      const r = ROOMS[id], lv = roomLv(id), busy = con && con.id === id, locked = C.level < r.lv, nx = lv + 1;
      const offen = !busy && !locked && nx <= ROOM_MAX && C.level >= roomNeed(id, nx);
      const state = busy ? `<span class="gold">im Bau (Stufe ${con.lv || nx}), fertig an Tag ${con.done}</span>` : lv ? `<span class="good">Stufe ${lv}, ${STUFE_NAME[lv]}</span>` : locked ? `<span class="muted">ab ${['', 'Holzburg', 'Steinburg', 'Festung'][r.lv]}</span>` : '';
      const why = offen ? roomBlock(id) : null;
      const naechst = nx <= ROOM_MAX ? ` <span class="muted">${lv ? `Stufe ${nx}` : 'Einrichten'}: ${esc(roomEffText(id, nx))} Kosten: ${esc(costText(roomCost(id, nx)))}, ${roomDays(id, nx)} ${roomDays(id, nx) === 1 ? 'Tag' : 'Tage'}${C.level < roomNeed(id, nx) ? `, ab der ${['', 'Holzburg', 'Steinburg', 'Festung'][roomNeed(id, nx)]}` : ''}.</span>` : '';
      return `<div class="action${locked ? ' muted' : ''}"><div><b class="klink" data-act="kraum" data-r="${id}" title="Ansehen">${esc(r.name)}</b> ${state}<p>${lv ? esc(roomEffText(id, lv)) : esc(r.eff)}${!busy ? naechst : ''}</p></div>${offen ? `<button class="btn" data-act="room" data-r="${id}" ${why ? `disabled title="${esc(why)}"` : ''}>${lv ? 'Ausbauen' : 'Einrichten'}</button>` : ''}</div>`;
    }).join('');
    return `<h3>${esc(f.name)}</h3><p class="muted">${esc(f.text)}</p>${rows}`;
  }).join('');
  const n = Object.keys(ROOMS).filter((id) => hasRoom(id)).length;
  return `<div class="notice"><p><b>${esc(keepName())}</b> · ${n} von ${Object.keys(ROOMS).length} Räumen. Vorbild ist der normannische Donjon von Rochester: Keller, Eingangsgeschoss hinter dem Vorbau, ein Saal über zwei Geschosse mit Galerie, darüber die Gemächer der Familie, oben Wehrgang und Ecktürme. Mit jeder Burgstufe kommen Räume dazu, und jeder Raum lässt sich in drei Stufen ausbauen; gebaut wird ein Raum zur Zeit, aus Gold und dem Burglager. Ab der Steinburg siehst du hier den Bergfried im Schnitt.</p></div>${floors}`;
}

// ---------------------------------------------------------------- Familie (familie.js)
const STATE_TEXT = { daheim: 'daheim', pfand: 'als Pfand am Hof von', verlobt: 'verlobt mit dem Haus von', geisel: 'Geisel bei', knappe: 'im Dienst am Hof von', kloster: 'im Kloster' };
// Was ein Kind gerade tut, in einem Satz
function kindLage(c) {
  const a = childAge(c), tag = (n) => `Tag ${fmt(c.born + n)}`;
  if (c.state === 'knappe') return `${knappeTitel(c)} am Hof von ${herrName(c.at)}${a < KNAPPE_AGE ? `, Knappe ab ${tag(KNAPPE_AGE)}` : ''}, Schwertleite an ${tag(RITTER_AGE)}.`;
  if (c.state === 'kloster') return `${c.abt ? (c.female ? 'Äbtissin' : 'Abt') : c.gelobt ? (c.female ? 'Nonne' : 'Mönch') : (c.female ? 'Novizin' : 'Novize')} in ${klosterName(c)}${c.gelobt ? '' : `, Gelübde an Tag ${fmt(c.profess || 0)}`}.`;
  if (c.ritter) { const u = sohnImGefolge(c); return `Ritter seit Tag ${fmt(c.ritter)}${u ? (u.status === 'party' ? ', reitet in deinem Gefolge' : u.status === 'garnison' ? ', in deiner Garnison' : '') : ''}.`; }
  if (c.state === 'daheim') {
    const ab = [];
    if (a < WARD_AGE) ab.push(`als Pfand ab ${tag(WARD_AGE)}`);
    if (a < PAGE_AGE) ab.push(`${c.female ? '' : 'als Page oder '}ins Kloster ab ${tag(PAGE_AGE)}`);
    return `daheim${ab.length ? ` (${ab.join(', ')})` : ''}.`;
  }
  return `${STATE_TEXT[c.state] || c.state}${c.at ? ` ${herrName(c.at)}` : ''}.`;
}
// Höfe, an die ein Sohn als Page gehen kann: weltliche Herren, die dich wenigstens etwas schätzen, die mächtigsten zuerst
function knappenHoefe() {
  return herren().filter((l) => herrDa(l.id) && !herrGeistlich(l) && !herrInFehde(l.id) && herrHeldRel(l.id) >= 10)
    .sort((a, b) => herrStufe(b) - herrStufe(a) || herrHeldRel(b.id) - herrHeldRel(a.id)).slice(0, 16);
}
function erziehungHtml(f) {
  const daheim = f.children.filter((c) => c.state === 'daheim' && !c.ritter);
  if (!daheim.length) return '';
  const F = G.ui.form || {};
  const hoefe = knappenHoefe(), kl = klosterListe();
  const hof = hoefe.find((l) => l.id === F.knHof) || hoefe[0], ks = kl.find((s) => s.id === F.klOrt) || kl[0];
  const hofSel = hoefe.length ? `<select data-field="f.knHof">${hoefe.map((l) => `<option value="${esc(l.id)}" ${l === hof ? 'selected' : ''}>${esc(capFirst(herrDisplayName(l)))} (${['', 'kleiner Herr', 'Graf', 'Fürst'][herrStufe(l)]}, Verhältnis ${herrHeldRel(l.id)}, Ruhm +${knappeRuhm(l.id)})</option>`).join('')}</select>` : '<span class="muted">Kein Herr schätzt dich genug (Verhältnis ab 10).</span>';
  const klSel = kl.length ? `<select data-field="f.klOrt">${kl.map((s) => `<option value="${esc(s.id)}" ${s === ks ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : '';
  const rows = daheim.map((c) => {
    const kn = c.female ? null : `<button class="btn" data-act="fknappe" data-c="${c.id}" data-b="${esc(hof ? hof.id : '')}" ${!hof || knappeBlock(c, hof.id) ? `disabled title="${esc(hof ? knappeBlock(c, hof.id) : 'Kein Hof zur Wahl.')}"` : ''}>Als ${childAge(c) >= KNAPPE_AGE ? 'Knappe' : 'Page'}</button>`;
    const kw = ks ? klosterBlock(c, ks.id) : 'Kein Kloster in der Nähe.';
    return `<div class="action"><div><b>${esc(c.name)}</b> <span class="muted">${c.female ? 'Tochter' : 'Sohn'}, ${esc(ageText(c))}</span></div>${kn || ''}<button class="btn" data-act="fkloster" data-c="${c.id}" data-s="${esc(ks ? ks.id : '')}" ${kw ? `disabled title="${esc(kw)}"` : ''}>Ins Kloster</button></div>`;
  }).join('');
  return `<h3>Erziehung</h3>
    <p class="muted">Ein Sohn ab sieben Jahren kann an den Hof eines Herrn gehen: erst als Page, ab vierzehn als Knappe, mit einundzwanzig empfängt er dort die Schwertleite und reitet als Ritter in dein Gefolge. Pferd, Kleider und Waffen kosten ${PAGE_AUSSTATTUNG} Gold. Je mächtiger der Herr, desto mehr Ruhm; dazu Verhältnis +15 (und weiter steigend) und Ansehen bei seiner Partei +5. Ein Kind ab sieben kann mit einer Gabe von ${KLOSTER_GABE} Gold ins Kloster gehen: Ansehen bei der Kirche +12, danach alle vier Tage +1, mit den Gelübden +3; wird es später Abt oder Äbtissin, noch einmal +10 und Ruhm. Vor den Gelübden kannst du es heimholen (Kirche −8).</p>
    <div class="action"><div><b>An den Hof von</b><p>${hofSel}</p></div></div>
    ${kl.length ? `<div class="action"><div><b>In das Kloster</b><p>${klSel}</p></div></div>` : ''}${rows}`;
}
function pflegeHtml() {
  const L = pflegeListe(), plaetze = pflegePlaetze(), a = pflegeAngebot();
  const rows = L.map((p) => {
    const jahre = Math.floor((G.s.day - p.born) / KIND_JAHR), ritter = p.born + RITTER_AGE;
    return `<div class="action"><div><b>${esc(p.name)}</b> <span class="muted">Sohn von ${esc(herrName(p.from))}, ${jahre} Jahre</span><p>${jahre >= 14 ? 'Knappe' : 'Page'} an deinem Hof seit Tag ${fmt(p.since)}. Schwertleite an Tag ${fmt(ritter)}. Kost ${PFLEGE_KOST} Gold am Tag; sein Vater sagt dir keine Fehde an.</p></div><button class="btn sm" data-act="pflegeheim" data-p="${p.id}">Heimschicken</button></div>`;
  }).join('');
  const why = a ? pflegeBlock() : null;
  const angebot = a ? `<div class="notice good"><p><b>${esc(capFirst(herrName(a.from)))}</b> bietet dir seinen Sohn <b>${esc(a.name)}</b> (${a.jahre} Jahre) als Knappen an (bis Tag ${fmt(a.until)}). Verhältnis +15, Ruhm +2; zur Schwertleite noch einmal Verhältnis +20 und Ruhm.</p></div>
    <div class="action"><div><b>Angebot</b>${why ? `<p class="warn">${esc(why)}</p>` : ''}</div><button class="btn primary" data-act="pflegeja" ${why ? 'disabled' : ''}>Aufnehmen</button><button class="btn" data-act="pflegenein">Ablehnen</button></div>` : '';
  const hint = `Herren geben dir ihre Söhne zur Erziehung, wenn dein Ruhm groß genug ist (kleine Herren ab ${PFLEGE_RUHM[1]}, Grafen ab ${PFLEGE_RUHM[2]}, Fürsten ab ${PFLEGE_RUHM[3]}) und sie dich schätzen (Verhältnis ab 15). Platz hast du für so viele Knappen wie die Stufe deiner Burg (jetzt ${plaetze}).`;
  return `<h3>Knappen an deinem Hof</h3>${angebot}${rows || `<p class="muted">Noch keine.</p>`}<p class="hint">${esc(hint)}${family().pflegeRitter ? ` Schon ${family().pflegeRitter} zum Ritter gegürtet.` : ''}</p>`;
}
function familyView() {
  const f = family(), p = G.s.player;
  const sp = f.spouse;
  const hz = hochzeit();
  const spouse = sp ? `<div class="notice good hz-paar"><canvas class="hz-bild klein" data-bild="hochzeit" width="240" height="340" role="img" aria-label="Bild des Paares"></canvas><p><b>${esc(sp.name)}</b>, ${esc(sp.house)} · verheiratet seit Tag ${sp.day}${sp.from ? ` · ${esc(capFirst(herrName(sp.from)))} ist ${herrById(sp.from) && herrById(sp.from).female ? 'deine Schwiegermutter' : 'dein Schwiegervater'} und sagt dir keine Fehde an` : ''}.${hz ? ` <b>Das Hochzeitsfest steht noch aus:</b> im ${esc(hz.jz)}, ${hz.geladen ? `am Tag ${hz.day}` : `Tag ${hz.von} bis ${hz.bis}`} (Reiter „Feste“).` : ''}</p></div>`
    : `<div class="notice"><p>Du bist noch nicht verheiratet. Eine Heirat bindet Häuser aneinander: Um ein Kind eines Herrn wirbst du an seinem Hof (Audienz an seinem Sitz, ab einem Verhältnis von 25). Hier kannst du um eine Braut oder einen Bräutigam aus einem der großen Häuser werben. Brautgabe ${BRAUTGABE} Gold, die andere Seite gibt eine Mitgift.</p></div>
      ${heimParteien().map((fid) => { const m = houseMatch(fid), why = houseMarryBlock(fid); return `<div class="action"><div><b>${esc(m.name)} ${esc(m.house)}</b><p>${esc(FACTIONS[fid].name)}: Ansehen bei den ${esc(FACTIONS[fid].short)} +15, Ruhm +4.</p></div><button class="btn" data-act="fmarry" data-f="${fid}" ${why ? `disabled title="${esc(why)}"` : ''}>Werben</button></div>`; }).join('')}`;
  const kids = f.children.length ? f.children.map((c) => {
    const heim = c.state === 'pfand' || c.state === 'knappe' || (c.state === 'kloster' && !c.gelobt);
    const act = heim ? `<button class="btn sm" data-act="frecall" data-c="${c.id}" title="${c.state === 'kloster' ? 'Vor den Gelübden; die Kirche sieht es ungern (−8)' : 'Das Verhältnis kühlt ab (−10)'}">Heimholen</button>` : '';
    return `<div class="action"><div><b>${esc(c.name)}</b> <span class="muted">${c.female ? 'Tochter' : 'Sohn'}, ${esc(ageText(c))}</span><p>${esc(kindLage(c))}</p></div>${act}</div>`;
  }).join('') : `<p class="muted">${sp ? 'Noch keine Kinder. Sie kommen mit der Zeit (in der Kemenate des Bergfrieds öfter).' : 'Kinder kommen, wenn du verheiratet bist.'}</p>`;
  const kin = [...new Set([f.spouse && f.spouse.from, ...f.children.map((c) => c.at)].filter(Boolean))].filter((id) => kinWith(id)).map((id) => capFirst(herrName(id)));
  return `${spouse}${sp ? gesandtHtml(sp) : ''}<h3>Kinder</h3>${kids}
    <p class="hint">Ein Jahr hat ${YEAR_DAYS} Tage; Kinder wachsen schneller als der Kalender, ein Spieljahr sind für sie ${YEAR_DAYS / KIND_JAHR} Lebensjahre. Ein Kind kann als Pfand des Friedens an den Hof eines Herrn gehen oder mit seinem Haus verlobt werden (Audienz an seinem Sitz). Verschwägerte Herren sagen dir keine Fehde an und schließen schon ab einem Verhältnis von 25 ein Bündnis. Sagst du einem Herrn die Fehde an, während dein Kind als Pfand oder Page bei ihm lebt, wird es seine Geisel.${kin.length ? ` Verschwägert mit: ${esc(kin.join(', '))}.` : ''}</p>
    ${erziehungHtml(f)}${G.s.castle && G.s.castle.level >= 1 ? pflegeHtml() : ''}`;
}
// Gesandtschaft (gesandte.js): Gemahlin oder Gemahl reist in der Kutsche mit Leibwache an einen Hof
// (über G.gesandt, damit ui.js gesandte.js nicht einbinden muss: sonst ändert sich die Ladereihenfolge der Module)
function gesandtHtml(sp) {
  if (!G.gesandt) return '';
  const { gesandtZiele, gesandtBlock, gesandtStatus, GESANDT_GESCHENK, GESANDT_WACHE } = G.gesandt;
  const wer = sp.female ? 'Deine Gemahlin' : 'Dein Gemahl', st = gesandtStatus();
  if (st) return `<h3>Gesandtschaft</h3><div class="notice"><p><b>${esc(sp.name)}</b> ist ${esc(st)}. Die Kutsche mit der Leibwache fährt über die Straßen; bei der Heimkehr bekommst du Kunde.</p></div>`;
  const ziele = gesandtZiele();
  if (!ziele.length) return '';
  const F = G.ui.form || {}, key = (t) => `${t.kind}:${t.id}`;
  const z = ziele.find((t) => key(t) === F.gsZiel) || ziele[0];
  const wache = Number(F.gsWache) === 4 ? 4 : 2, gift = !!F.gsGeschenk;
  const cost = GESANDT_WACHE[wache] + (gift ? GESANDT_GESCHENK : 0);
  const why = gesandtBlock() || z.why || (G.s.gold < cost ? `Dafür fehlen dir ${cost - G.s.gold} Gold.` : null);
  const eff = z.kind === 'herr' ? `Verhältnis zu ${capFirst(herrName(z.id))} +${12 + (gift ? 10 : 0) + (wache >= 4 ? 2 : 0)} (jetzt ${z.rel})` : `Ansehen bei den ${FACTIONS[z.id].short} +${8 + (gift ? 7 : 0)} (jetzt ${z.rep})`;
  return `<h3>Gesandtschaft</h3><p class="muted">${wer} kann an einen Hof reisen, in der Kutsche und mit Leibwache, und dort für dein Haus Freundschaft pflegen. Am Hof bleibt ${sp.female ? 'sie' : 'er'} zwei Tage. Unterwegs lauern Wegelagerer; mit vier Mann Leibwache ist die Reise fast sicher. Solange ${sp.female ? 'sie' : 'er'} fort ist, werden keine Kinder geboren.</p>
    <div class="action"><div><b>Reise an einen Hof</b>
      <p><select data-field="f.gsZiel">${ziele.map((t) => `<option value="${esc(key(t))}" ${t === z ? 'selected' : ''}>${esc(t.name)}${t.why ? ' (verschlossen)' : ''}</option>`).join('')}</select>
      <select data-field="f.gsWache"><option value="2" ${wache === 2 ? 'selected' : ''}>2 Mann Leibwache (${GESANDT_WACHE[2]} Gold)</option><option value="4" ${wache === 4 ? 'selected' : ''}>4 Mann Leibwache (${GESANDT_WACHE[4]} Gold)</option></select>
      <label class="field-inline"><input type="checkbox" data-field="f.gsGeschenk" ${gift ? 'checked' : ''}> Geschenk mitgeben (${GESANDT_GESCHENK} Gold)</label></p>
      <p>${esc(eff)}, Ruhm +${gift ? 3 : 2}.</p>${why ? `<p class="warn">${esc(why)}</p>` : ''}</div>
      <button class="btn primary" data-act="gsend" data-z="${esc(key(z))}" data-w="${wache}" data-g="${gift ? 1 : 0}" ${why ? 'disabled' : ''}>Aufbrechen (${cost} Gold)</button></div>`;
}
// Familie bei der Audienz: um ein Kind des Herrn werben, eigene Kinder als Pfand schicken oder verloben (familie.js)
function hvFamilie(l) {
  const id = l.id, f = family();
  if (herrGeistlich(l)) return '';
  const btn = (act, label, why, extra = '') => `<button class="btn" data-act="${act}" data-b="${esc(id)}" ${extra} ${why ? `disabled title="${esc(why)}"` : ''}>${esc(label)}</button>`;
  let h = '';
  const m = herrMatch(id), Nm = capFirst(herrDisplayName(l));
  if (f.spouse && f.spouse.from === id) h += `<p class="good">${esc(f.spouse.name)} ist ${f.spouse.female ? 'deine Frau' : 'dein Mann'}: Ihr seid verschwägert.</p>`;
  else if (!married() && m) h += `<div class="action"><div><b>Um ${esc(m.name)} werben</b><p>${esc(m.house)}. Brautgabe ${BRAUTGABE} Gold, Mitgift etwa ${fmt(dowryOf(id))} Gold. Verhältnis +25, Ruhm +6; verschwägert sagt ${esc(Nm)} dir keine Fehde an.</p></div>${btn('hheirat', 'Werben', herrMarryBlock(id))}</div>`;
  for (const c of f.children.filter((x) => x.state === 'daheim')) {
    const kn = c.female || c.ritter ? '' : btn('hknappe', childAge(c) >= KNAPPE_AGE ? 'Als Knappe' : 'Als Page', knappeBlock(c, id), `data-c="${c.id}"`);
    h += `<div class="action"><div><b>${esc(c.name)}</b> <span class="muted">${c.female ? 'Tochter' : 'Sohn'}, ${esc(ageText(c))}</span><p>Als Pfand an diesen Hof: Verhältnis +20 und weiter steigend, der Herr hält Frieden. Oder mit dem Haus verloben: Verhältnis +25, ihr seid verschwägert.${kn ? ` Oder als Page und Knappe in seinen Dienst (${PAGE_AUSSTATTUNG} Gold): Verhältnis +15, Ruhm +${knappeRuhm(id)}, mit einundzwanzig die Schwertleite.` : ''}</p></div>${btn('hpfand', 'Als Pfand', wardBlock(c, id), `data-c="${c.id}"`)}${btn('hverlob', 'Verloben', betrothBlock(c, id), `data-c="${c.id}"`)}${kn}</div>`;
  }
  for (const c of f.children.filter((x) => x.at === id && x.state !== 'daheim')) h += `<p class="muted">${esc(c.name)}: ${esc(c.state === 'knappe' ? `${knappeTitel(c)} am Hof von` : STATE_TEXT[c.state])} ${esc(herrDisplayName(l))}.</p>`;
  const pf = pflegeListe().find((p) => p.from === id);
  if (pf) h += `<p class="good">Sein Sohn ${esc(pf.name)} lebt als Knappe an deinem Hof.</p>`;
  return h ? `<h3>Familie</h3>${h}` : '';
}

// ---------------------------------------------------------------- Burg
function castlePanel() {
  const f = G.ui.arg && G.ui.arg.focus;
  if (f === 'plot') return plotPanel(G.ui.arg.plot);
  const tabs = [['ausbau', 'Ausbau'], ['halle', 'Rittersaal'], ['gefolge', 'Gefolge'], ['lager', 'Lager']];
  // Die Grafschaftsburg hat Markt und Handwerker ihrer Stadt; in Ashcombe kommen sie mit Schmiede, Stall und Markt
  const seat = !!seatSite();
  if (seat || bLevel('schmiede') || bLevel('stall')) tabs.push(['ruest', seat ? 'Handwerker' : 'Rüstkammer']);
  if (seat || bLevel('markt')) tabs.push(['markt', 'Markt']);
  if (G.s.castle.level >= 1) tabs.push(['bergfried', 'Bergfried']);
  tabs.push(['feste', 'Feste']);
  tabs.push(['familie', 'Familie']);
  // Die Leute deiner Herrschaften: Stimmung, Abgaben, Frondienst, Aufstand (stimmung.js)
  tabs.push(['leute', 'Leute']);
  const site = castleSite();
  // Aufgebot aus den eigenen Dörfern, Sergeanten und Ritter, wenn die Burg groß genug ist (banner.js)
  if (site && troopOffers(site)) tabs.push(['truppen', 'Truppen']);
  // Karren und Wagen: daheim baut sie der Stellmacher, sobald ein Stall steht; abgestellte Fuhrwerke spannst du hier an
  if (site && (fuhrMarkt(site) || fuhrAlle().length)) tabs.push(['fuhr', 'Karren']);
  if (site) tabs.push(['wege', 'Wege']);
  let body = '';
  switch (G.ui.tab) {
    case 'fuhr': body = fuhrView(site) || '<p class="hint">Ohne Stall baut dir hier niemand einen Karren. Ab der ersten Stufe des Stalls verkauft ihn der Stellmacher daheim, sonst in jeder Stadt und auf jedem Markt.</p>'; break;
    case 'wege': body = ortWegeView(site); break;
    case 'truppen': body = troopView(site); break;
    case 'ausbau': body = homeShireNote() + gateAction() + castleBuild(); break;
    case 'bergfried': body = keepView(); break;
    case 'familie': body = familyView(); break;
    case 'leute': body = leuteView(); break;
    case 'feste': body = festeView(site); break;
    case 'halle': body = botenHtml() + castleHall() + kerkerHtml(); break;
    case 'gefolge': body = partyView(true); break;
    case 'lager': body = castleStore(); break;
    case 'ruest': body = shopView(site); break;
    case 'markt': body = marketTable(site); break;
    default: body = castleBuild();
  }
  const cb = CASTLE_BONUS[G.s.castle.level];
  return { title: `Burg ${homeName()}`, sub: `${G.s.arms ? `<span class="arms-mini">${armsSVG(G.s.arms, 22, 'Dein Wappen')}</span>` : ''}${esc(levelName())} · Verteidigung ${castleDefense()} · In den Mauern +${Math.round(cb.atk * 100)} % Angriff, +${Math.round(cb.def * 100)} % Abwehr · Ruhm ${fmt(G.s.renown)}`, tabs, body,
    after: G.ui.tab === 'gefolge' ? () => puppeZeichnen(selectedUnit()) : null };
}

// Ein einzelnes Burggebäude (Klick auf Gebäude oder Bauplatz in der Burg)
const FOCUS_TAB = { halle: ['halle', 'Anwerben'], kaserne: ['gefolge', 'Gefolge'], schmiede: ['ruest', 'Rüstkammer'], stall: ['ruest', 'Rüstkammer'], markt: ['markt', 'Markt'] };
// Klick auf ein Gebäude: gleich die passende Tafel (Rittersaal: Anwerben, Schmiede: Rüstkammer …)
export function castleFocusTab(i) { const b = castlePlots()[i]; return b && !b.dmg && bLevel(b.id) && FOCUS_TAB[b.id] ? FOCUS_TAB[b.id][0] : 'ausbau'; }
function conNote(con) {
  const w = G.s.castle.bauWarten, wu = w && G.s.companions.find((x) => x.id === w.von);
  const warte = w ? `<div class="notice"><b>Wartet:</b> ${esc(fernBauInfo(w).label)}${wu ? `, Aufsicht ${esc(wu.name)}` : ''}. Beginnt, sobald die Baumeister frei sind.</div>` : '';
  if (!con) return warte;
  const what = con.id === 'burg' ? BUILDINGS.burg.levels[con.level].name : con.id === 'umbau' ? `Umbau zur ${CASTLE_TYPES[con.type].name}` : con.repair ? `${BUILDINGS[con.id].name} ausbessern` : `${BUILDINGS[con.id].name} Stufe ${con.level}`;
  return `${warte}<div class="notice"><b>Im Bau:</b> ${esc(what)}${con.aufsicht && G.s.companions.find((x) => x.id === con.aufsicht) ? ` (Aufsicht: ${esc(G.s.companions.find((x) => x.id === con.aufsicht).name)})` : ''}, fertig an Tag ${con.done}.<div class="progress" role="progressbar" aria-valuenow="${Math.round(conProgress() * 100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.round(conProgress() * 100)}%"></span></div></div>`;
}
// Tafel eines Bauplatzes: frei (welche Gebäude passen hierher?) oder belegt (Ausbau, Ausbessern, Abreißen)
function plotPanel(i) {
  const plots = castlePlots(), lay = castleLayout(), p = lay[i], b = plots[i], con = G.s.castle.construction;
  if (!p) return { title: 'Bauplatz', sub: '', tabs: [], body: '<p class="muted">Diesen Bauplatz gibt es nicht mehr.</p>' };
  const site = castleSite(), where = p.inner ? 'im Hof (geschützt)' : 'vor der Mauer';
  const tabs = [['ausbau', b ? 'Ausbau' : 'Bauplatz']];
  if (b && !b.dmg && FOCUS_TAB[b.id]) tabs.push(FOCUS_TAB[b.id]);
  let body = '';
  switch (G.ui.tab) {
    case 'halle': body = castleHall(); break;
    case 'gefolge': body = partyView(true); break;
    case 'ruest': body = shopView(site); break;
    case 'markt': body = marketTable(site); break;
    default: {
      const note = con && con.plot === i ? conNote(con) : con ? `<div class="notice"><p>Die Bauleute sind gerade anderswo beschäftigt. Erst danach kann hier gebaut werden.</p></div>` : '';
      if (!b) {
        const ids = PLOT_BUILDINGS.filter((id) => !(OUTER_ONLY[id] && p.inner) && (id === 'hafen') === !!p.harbor);
        const here = ids.filter((id) => STACKABLE[id] || !plots.some((q) => q && q.id === id));
        body = `${note}<p class="muted">${p.inner ? 'Ein Platz im Hof, 2 × 2 Felder, geschützt hinter der Mauer: Was hier steht, arbeitet auch während einer Belagerung.' : 'Ein Platz vor der Mauer, 3 × 3 Felder: Platz für Äcker, Weiden, Holzfäller und Steinbruch. Bei einer Belagerung ruht hier die Arbeit, und manches geht in Flammen auf.'}</p>
          <div class="bgrid">${here.map((id) => buildCard(id, i)).join('')}</div>`;
      } else {
        const dmg = b.dmg ? `<div class="notice bad"><p>Abgebrannt: ${esc(BUILDINGS[b.id].name)} arbeitet erst wieder, wenn es ausgebessert ist.</p><div class="chips">${costChips(repairCost(i))}<span class="chip">1 Tag</span></div><button class="btn primary" data-act="repair" data-plot="${i}" ${con ? 'disabled' : ''}>Ausbessern</button></div>` : '';
        body = `${note}${dmg}<div class="bgrid one">${buildCard(b.id, i)}</div>
          <div class="row"><button class="btn" data-act="demolish" data-plot="${i}" ${con && con.plot === i ? 'disabled' : ''}>Abreißen</button><button class="btn" data-act="castleall">Ganze Burg</button></div>`;
      }
      if (!b) body += '<div class="row"><button class="btn" data-act="castleall">Ganze Burg</button></div>';
    }
  }
  return { title: b ? BUILDINGS[b.id].name : 'Freier Bauplatz', sub: `Burg ${esc(homeName())} · ${where}${b ? ` · Stufe ${b.lv}/3${b.dmg ? ' · abgebrannt' : ''}` : ''}`, tabs, body,
    after: G.ui.tab === 'gefolge' ? () => puppeZeichnen(selectedUnit()) : null };
}

// Burgtor: von Hand öffnen und schließen
function gateAction() {
  if (!hasHomeGate()) return `<div class="actions gate"><div class="action"><div><b>Burgtor</b><p>Die Ruine hat noch kein Tor. Ab der Holzburg kannst du es schließen.</p></div></div></div>`;
  const closed = homeGateClosed();
  const txt = closed
    ? 'Niemand kommt durchs Tor, du selbst gehst durch die Pforte (E), oder du klickst einfach ein Ziel an. Verteidigung +10, aber Händler bleiben draußen: kein Marktgeld.'
    : 'Ein geschlossenes Tor hält Räuber und Plünderer ab: Verteidigung +10. Dafür bleiben Händler draußen, das Marktgeld fällt weg. In der Nähe der Burg schaltet auch die Taste B das Tor.';
  return `<div class="actions gate"><div class="action"><div><b>Burgtor: ${closed ? 'geschlossen' : 'offen'}</b><p>${txt}</p></div><button class="btn${closed ? '' : ' primary'}" data-act="tor">${closed ? 'Öffnen' : 'Schließen'}</button></div></div>`;
}

// Karte eines Burggebäudes: was es jetzt leistet, was die nächste Stufe bringt und kostet
function buildCard(id, i = null) {
  const info = buildInfo(id, i);
  const def = BUILDINGS[id];
  const isBurg = id === 'burg' || id === 'aussenring';
  const name = isBurg ? `${def.levels[info.cur].name}` : def.name;
  const now = isBurg ? def.levels[info.cur].eff : info.cur ? def.levels[info.cur].eff : 'Noch nicht errichtet';
  const nextName = isBurg && info.lv ? `Ausbau zur ${info.lv.name}` : 'Nächste Stufe';
  const btnLabel = info.ok ? (info.cur || isBurg ? 'Ausbauen' : 'Errichten') : esc(info.reasons[0]);
  return `<article class="bcard${info.cur ? ' built' : ''}">
    <header><b>${esc(name)}</b><span class="lvl">${isBurg ? `Stufe ${info.cur}/${def.levels.length - 1}` : `${info.cur}/3`}</span></header>${!isBurg && STACKABLE[id] ? '<p class="muted small">Mehrfach baubar: Die Erträge addieren sich.</p>' : ''}${!isBurg && OUTER_ONLY[id] ? '<p class="muted small">Nur vor der Mauer.</p>' : ''}
    ${def.desc ? `<p class="muted">${esc(def.desc)}</p>` : ''}
    <p><span class="label">Jetzt</span> ${esc(now)}</p>
    ${info.lv ? `<p><span class="label">${nextName}</span> ${esc(info.lv.eff)}</p>
    <div class="chips">${costChips(info.lv.cost)}<span class="chip">${info.lv.days} ${info.lv.days === 1 ? 'Tag' : 'Tage'}</span>${info.lv.need && info.lv.need.renown ? `<span class="chip ${G.s.renown >= info.lv.need.renown ? 'ok' : 'miss'}">${info.lv.need.renown} Ruhm</span>` : ''}${info.lv.need && info.lv.need.allies ? `<span class="chip ${alliesCount() >= info.lv.need.allies ? 'ok' : 'miss'}">${info.lv.need.allies} Verbündete</span>` : ''}</div>
    <button class="btn${info.ok ? ' primary' : ''}" data-act="build" data-id="${id}"${i !== null ? ` data-plot="${i}"` : ''} ${info.ok ? '' : 'disabled'}>${btnLabel}</button>` : '<p class="muted">Vollständig ausgebaut.</p>'}
  </article>`;
}

function castleBuild() {
  const c = G.s.castle;
  const bal = dailyBalance();
  const inc = bal.income.reduce((a, [, v]) => a + v, 0), cost = bal.costs.reduce((a, [, v]) => a + v, 0);
  const con = c.construction;
  const conText = conNote(con) + (homeBesieged() ? '<div class="notice bad"><p>Feinde lagern vor der Burg: Vor der Mauer ruht die Arbeit, nur der Hof erzeugt noch etwas. Kein Händler kommt durch.</p><div class="row"><button class="btn primary" data-act="spanel">Belagerungstafel</button></div></div>' : '');
  const st = c.storage;
  return `${conText}
    <div class="summary">
      <div><span class="label">${begriff('Tagesbilanz', 'tagesbilanz')}</span><b class="${inc - cost >= 0 ? 'pos' : 'neg'}">${inc - cost >= 0 ? '+' : ''}${inc - cost} Gold</b><span class="muted">${bal.income.map(([n, v]) => `${n} +${v}`).join(', ')}${bal.costs.length ? '; ' + bal.costs.map(([n, v]) => `${n} −${v}`).join(', ') : ''}${bal.taxDay || G.s.taxOwed ? `. Abgaben an den Vogt: ${bal.taxDay} Gold am Tag werden angeschrieben, offen sind ${Math.round(G.s.taxOwed || 0)} Gold. Sein Steuereintreiber holt sie einmal im Vierteljahr.` : ''}</span></div>
      ${seatSite() ? `<div><span class="label">Grafschaft</span><b>${esc(SHIRES[seatSite().id].name)}</b><span class="muted">${fmt(shireTax(seatSite().id))} Gold Abgaben am Tag. ${esc(SHIRES[seatSite().id].text)}</span></div>`
    : `<div><span class="label">Burgsiedlung</span><b>${villageHouses()} Häuser</b><span class="muted">${G.s.castle.level < 3 ? `Mit der nächsten Burgstufe ziehen weitere Familien nach ${esc(homeName())}.` : `${esc(homeName())} ist ein blühender Ort.`}</span></div>`}
      <div><span class="label">${begriff('Burglager', 'burglager')}</span><b>${st.holz || 0} Holz · ${st.stein || 0} Stein · ${st.eisen || 0} Eisen</b><span class="muted">${prodText(bal.prod)} Baustoffe in deiner Ladung zählen mit.</span></div>
      <div><span class="label">${begriff('Verpflegung', 'ration')}</span><b class="${bal.food.short ? 'neg' : 'pos'}">${foodStock()} Rationen</b><span class="muted">${st.brot || 0} Brot, ${st.fleisch || 0} Fleisch, ${(st.hering || 0) + (st.stockfisch || 0)} Fisch im Lager, dazu ${st.getreide || 0} Getreide: Die Burgküche backt daraus bis zu ${bakeCap()} am Tag zu Brot (Zehntscheune und Mühle bei den Feldern mehr). ${foodNeed()} ${foodNeed() === 1 ? 'Mund' : 'Münder'} am Tisch: Täglich ${foodNeed()} ${foodNeed() === 1 ? 'Ration' : 'Rationen'}.${bal.food.short ? ` Es fehlen ${bal.food.short}, die für je ${FOOD_PRICE} Gold zugekauft werden.` : ''} Felder, Schafzucht und Jagd füllen die Vorräte.</span></div>
      <div class="row"><button class="btn" data-act="rest">Rasten</button></div>
    </div>
    <h3>Bergfried</h3>
    <div class="bgrid one">${buildCard('burg')}</div>
    ${seatSite() ? '' : `<h3>Äußerer Ring</h3><div class="bgrid one">${buildCard('aussenring')}</div>`}
    ${castleTypeSection()}
    ${plotList(true)}
    ${plotList(false)}`;
}

// Burgart: Mauerring und Aufteilung der Plätze
function castleTypeSection() {
  const cur = castleType(), con = G.s.castle.construction;
  const cards = TYPE_IDS.map((t) => {
    const d = CASTLE_TYPES[t], here = t === cur;
    const cost = typeChangeCost(t), lost = here ? [] : typeChangeLosses(t);
    const free = !G.s.castle.level;
    const can = !here && !con && Object.entries(cost).every(([k, v]) => (k === 'gold' ? G.s.gold : (G.s.castle.storage[k] || 0) + (G.s.cargo[k] || 0)) >= v);
    return `<article class="bcard${here ? ' built' : ''}">
      <header><b>${esc(d.name)}</b><span class="lvl">${d.inner} im Hof · ${d.outer} davor</span></header>
      <p class="muted">${esc(d.desc)}</p>
      <p><span class="label">${begriff('Verteidigung', 'verteidigung')}</span> ${d.def ? `+${d.def} (ab der Holzburg)` : 'keine zusätzliche'}</p>
      ${here ? '<p class="muted">So ist deine Burg angelegt.</p>' : `${free ? '<p class="muted">Solange nur die Ruine steht, ist das bloß ein Plan und kostet nichts.</p>' : `<div class="chips">${costChips(cost)}<span class="chip">${typeChangeDays(t)} Tage</span></div>`}
      ${lost.length ? `<p class="warn">Kein Platz mehr für: ${esc(lost.map((x) => BUILDINGS[x.id].name).join(', '))}</p>` : ''}
      <button class="btn${can ? ' primary' : ''}" data-act="settype" data-type="${t}" ${can ? '' : 'disabled'}>${free ? 'So anlegen' : 'Umbauen'}</button>`}
    </article>`;
  }).join('');
  return `<h3>Burgart: ${esc(castleTypeName())}</h3><p class="muted">Eine große Burg hat weniger Plätze, aber mehr davon geschützt im Hof; eine kleine hat mehr Land davor, das bei einer Belagerung brachliegt oder abbrennt.</p><div class="bgrid">${cards}</div>`;
}
// Liste der Plätze im Hof oder vor der Mauer
function plotList(inner) {
  const plots = castlePlots(), lay = castleLayout().filter((p) => p.inner === inner);
  const used = lay.filter((p) => plots[p.i]).length, con = G.s.castle.construction;
  const rows = lay.map((p) => {
    const b = plots[p.i], building = con && con.plot === p.i;
    const label = b ? `${esc(BUILDINGS[b.id].name)} · Stufe ${b.lv}${b.dmg ? ' · <span class="neg">abgebrannt</span>' : ''}` : building ? `${esc(BUILDINGS[con.id].name)} · im Bau` : '<span class="muted">frei</span>';
    return `<button class="plotrow${b ? '' : ' free'}" data-act="plot" data-plot="${p.i}"><span>${label}</span><span class="muted">${b ? 'Ausbau' : 'Bauen'} ›</span></button>`;
  }).join('');
  return `<h3>${inner ? 'Im Hof' : 'Vor der Mauer'} <span class="muted">${used} von ${lay.length} belegt</span></h3><div class="plotlist">${rows || '<p class="muted">Keine Plätze.</p>'}</div>`;
}

function unitStatsLine(u) {
  return `${begriff('LP', 'leben')} ${u.st.maxHp} · ${begriff('Angriff', 'angriff')} ${Math.round(u.st.atk)} · ${begriff('Schutz', 'schutz')} ${Math.round(u.st.def)}${u.st.ranged ? ` · ${begriff('Reichweite', 'reichweite')} ${u.st.range}` : ''}`;
}

// Anwärter als Karte (Rittersaal, Waldlager, Söldner im Ort); act: Aktion beim Anwerben
function recruitCard(u, i, act) {
  return `<article class="recruit">
    <header><b>${esc(u.name)}</b><span class="muted">${u.title ? `${esc(u.title)} · ` : ''}${CLASSES[u.cls].name} · Stufe ${u.level}</span></header>
    <p>${unitStatsLine(u)}</p>
    <p class="muted"><i>${esc(wesenEindruck(unitWesen(u)))}.</i></p>
    <p class="muted">${SLOTS.filter((s) => u.eq[s]).map((s) => ITEMS[u.eq[s]].name).join(', ') || 'ohne Ausrüstung'}</p>
    <div class="chips">${u.cost ? goldChip(u.cost) : '<span class="chip">ohne Handgeld</span>'}<span class="chip">Sold ${u.wage}/Tag</span></div>
    <button class="btn primary" data-act="${act}" data-i="${i}" ${G.s.gold >= u.cost ? '' : 'disabled'}>Anwerben</button>
  </article>`;
}

// Lager im Wald: Ware an der Quelle kaufen, im Waldlager Söldner anheuern
function campPanel() {
  const c = G.ui.arg;
  const goods = campGoods(c), rec = campRecruits(c);
  const rows = goods.map((r) => `<tr><th scope="row">${GOODS[r.good].name}</th><td class="num">${r.stock}</td><td class="num">${r.price}</td>
    <td class="btns"><button class="btn sm" data-act="campbuy" data-good="${r.good}" data-n="1" ${r.stock ? '' : 'disabled'}>+1</button><button class="btn sm" data-act="campbuy" data-good="${r.good}" data-n="5" ${r.stock ? '' : 'disabled'}>+5</button><button class="btn sm" data-act="campbuy" data-good="${r.good}" data-n="999" ${r.stock ? '' : 'disabled'}>alles</button></td>
    <td class="num strong">${G.s.cargo[r.good] || 0}</td></tr>`).join('');
  const body = `<p class="lede">${esc(CAMP_TEXT[c.camp] || '')}</p>
    ${rows ? `<p class="meta">Ladung <b>${cargoUsed()}/${cargoCap()}</b> · Gold <b>${fmt(G.s.gold)}</b></p>
    <div class="table-wrap"><table class="market"><thead><tr><th>Ware</th><th${tipAttr('vorrat')}>Vorrat</th><th${tipAttr('kauf')}>Preis</th><th></th><th${tipAttr('ladungSp')}>Ladung</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="hint">Was heute weg ist, kommt morgen nach.</p>` : ''}
    ${rec.length ? `<h3>Anwerben</h3><p class="meta">Im Feld ${partyMembers().length}/${partyCap()}</p><div class="rgrid">${rec.map((u, i) => recruitCard(u, i, 'camphire')).join('')}</div>` : ''}`;
  return { title: c.name, sub: 'Lager im Wald', tabs: [], body };
}

// Söldner der Herren im Ort (Normannen, Sachsen)
function townMercActions(site) {
  const l = townMercs(site);
  if (!l) return '';
  return `<h3>Söldner</h3>${l.length ? `<div class="rgrid">${l.map((u, i) => recruitCard(u, i, 'mercHire')).join('')}</div>` : '<p class="muted">Heute bietet sich niemand an. In ein paar Tagen wieder.</p>'}`;
}

function castleHall() {
  if (!bLevel('halle')) return '<div class="notice"><p>Ohne Rittersaal meldet sich niemand, der dir dienen will. Errichte ihn unter „Ausbau“.</p></div>';
  const rec = G.s.castle.recruits;
  const next = Math.max(0, G.s.castle.recruitDay + 2 - G.s.day);
  const cards = rec.map((u, i) => `<article class="recruit">
    <header><b>${esc(u.name)}</b><span class="muted">${CLASSES[u.cls].name} · Stufe ${u.level}</span></header>
    <p>${unitStatsLine(u)}</p>
    <p class="muted">${SLOTS.filter((s) => u.eq[s]).map((s) => ITEMS[u.eq[s]].name).join(', ') || 'ohne Ausrüstung'}</p>
    <div class="chips">${goldChip(u.cost)}<span class="chip">Sold ${u.wage}/Tag</span></div>
    <button class="btn primary" data-act="hire" data-i="${i}" ${G.s.gold >= u.cost && !homeBesieged() ? '' : 'disabled'}>Anwerben</button>
  </article>`).join('');
  return `<p class="meta">Im Feld ${partyMembers().length}/${partyCap()} · In der Garnison ${G.s.companions.filter((c) => c.status === 'garnison').length} · Neue Anwärter ${next ? `in ${next} ${next === 1 ? 'Tag' : 'Tagen'}` : 'morgen'}</p>
    ${homeBesieged() ? '<div class="notice bad"><p>Feinde liegen vor der Burg: Solange sie nicht abziehen, meldet sich niemand.</p></div>' : ''}
    ${cards ? `<div class="rgrid">${cards}</div>` : '<p class="muted">Heute hat sich niemand gemeldet.</p>'}
    <p class="hint">Wer nicht mehr ins Gefolge passt, bleibt in der Garnison und verteidigt ${esc(homeName())}.${isAlly('waldleute') ? '' : ' Langbogenschützen kommen nur, wenn die Waldleute dir vertrauen.'}</p>`;
}

// Feste und Turniere auf der eigenen Burg (feste.js, tournament.js)
// ---------------------------------------------------------------- Leute deiner Herrschaften (stimmung.js)
function leuteFarbe(v) { return v < 20 ? '#a3362c' : v < 35 ? '#c06a2b' : v < 50 ? '#b5953a' : v < 65 ? '#8c9a4c' : '#4f8a3c'; }
function leuteBalken(v) {
  return `<span class="leute-bar" style="display:inline-block;width:140px;height:9px;border-radius:5px;background:rgba(60,40,20,.18);vertical-align:middle;overflow:hidden"><i style="display:block;height:100%;width:${Math.round(v)}%;background:${leuteFarbe(v)}"></i></span>`;
}
function leuteView() {
  const hs = leuteHerrschaften();
  if (!hs.length) return '<p class="muted">Du hast noch keine Leute, die dir Abgaben schulden.</p>';
  const intro = `<p class="muted">Die Bauern, Pächter und Bürger deiner Herrschaften. Zufriedene Leute arbeiten fleißiger und zahlen mehr, wer sie zu lange drückt, bekommt einen Aufstand. Abgaben bringen Gold, der Frondienst Korn, Holz und Waren vom Herrenland.</p>`;
  return intro + hs.map((h) => {
    const k = h.key, v = leuteWert(k), la = leuteLasten(k), auf = leuteAufstand(k), { z, gr } = leuteZiel(h);
    const fl = Math.round(leuteFleiss(k) * 100);
    const knopf = (art, i, name, cur) => `<button class="btn${cur === i ? ' primary' : ''}" data-act="leutelast" data-k="${esc(k)}" data-art="${art}" data-n="${i}" ${cur === i ? 'disabled' : ''}>${esc(name)}</button>`;
    const gruende = gr.length ? `<ul class="small">${gr.sort((a, b) => a[0] - b[0]).map(([n, t]) => `<li><span class="${n < 0 ? 'neg' : 'pos'}">${n > 0 ? '+' : '−'}${Math.abs(n)}</span> ${esc(t)}</li>`).join('')}</ul>` : '';
    let aufH = '';
    if (auf) {
      const kost = leuteFreikaufKosten(k), nw = leuteNiederGrund(k), s = G.world.sites.find((x) => x.id === auf.site);
      aufH = `<div class="notice bad"><p><b>Aufstand seit ${G.s.day - auf.seit} ${G.s.day - auf.seit === 1 ? 'Tag' : 'Tagen'}.</b> Keine Abgaben, kein Frondienst. ${nw && nw.startsWith('Der Haufen') ? `Der Bauernhaufen steht bei ${esc(s ? s.name : h.name)}: Zieh selbst hin und schlag ihn nieder.` : ''}</p>
        <div class="row">
          <button class="btn" data-act="leutenach" data-k="${esc(k)}" ${tipText('Nachgeben', 'Milde Abgaben, geringer Frondienst. Die Leute gehen zufrieden heim (Stimmung steigt deutlich).')}>Nachgeben</button>
          <button class="btn" data-act="leutekauf" data-k="${esc(k)}" ${G.s.gold < kost ? 'disabled' : ''} ${tipText('Beschwichtigen', `Korn und Silber für ${kost} Gold. Die Lasten bleiben, wie sie sind.`)}>Beschwichtigen (${fmt(kost)} Gold)</button>
          ${nw && nw.startsWith('Der Haufen') ? '' : `<button class="btn" data-act="leutenieder" data-k="${esc(k)}" ${nw ? `disabled title="${esc(nw)}"` : ''} ${tipText('Niederschlagen', 'Deine Truppen treiben den Haufen auseinander. Für eine Weile Ruhe, aber der Groll bleibt.')}>Niederschlagen lassen</button>`}
        </div></div>`;
    }
    return `<article class="bcard">
      <header><b>${esc(h.heim ? `${h.name} (Burg und Pächter)` : `Grafschaft ${h.name}`)}</b><span class="lvl">${h.heim ? '' : `${h.sites.length} ${h.sites.length === 1 ? 'Ort' : 'Orte'}`}</span></header>
      ${aufH}
      <p><span class="label"${tipAttr('stimmung')}>Stimmung</span> ${leuteBalken(v)} <b style="color:${leuteFarbe(v)}">${Math.round(v)}</b> ${esc(leuteWort(v))} <span class="muted small">(strebt zu ${Math.round(z)})</span></p>
      <p><span class="label">Fleiß</span> ${fl} % <span class="muted small">${auf ? 'im Aufstand ruht die Arbeit' : fl > 100 ? 'mehr Abgaben und Waren als üblich' : fl < 100 ? 'weniger Abgaben und Waren als üblich' : ''}</span></p>
      <p><span class="label">Abgaben</span> ${LEUTE_ABGABE.map((a, i) => knopf('a', i, a.name, la.a)).join(' ')} <span class="muted small">×${LEUTE_ABGABE[la.a].k} Gold</span></p>
      <p><span class="label">Frondienst</span> ${LEUTE_FRON.map((a, i) => knopf('f', i, a.name, la.f)).join(' ')} <span class="muted small">×${LEUTE_FRON[la.f].k} Waren</span></p>
      ${gruende}
    </article>`;
  }).join('');
}
// Eine Zeile in der Tafel eines eigenen Orts; wer die Tafel öffnet, steht vor ihnen (Besuch des Herrn)
function leuteZeile(site) {
  const k = leuteKeyOf(site);
  if (!k) return '';
  leuteBesuch(site);
  const v = leuteWert(k), auf = leuteAufstand(k);
  return `<dt${tipAttr('stimmung')}>Deine Leute</dt><dd><span style="color:${leuteFarbe(v)}">${esc(leuteWort(v))} (${Math.round(v)})</span>, Fleiß ${Math.round(leuteFleiss(k) * 100)} %${auf ? ' · <b class="neg">Aufstand!</b>' : ''}</dd>`;
}

function festeView(site) {
  const f = G.s.fest;
  const plan = f ? `<div class="notice"><p><b>${esc(FEST_ARTEN[f.size].name)} am Tag ${f.day}${f.day === G.s.day ? ' (heute Abend)' : ''}.</b> ${f.names.length ? `Geladen: ${esc(f.names.join(', '))}. Sie reiten mit ihrem Gefolge zur Burg und bleiben bis zum Morgen danach.` : 'Ihr feiert unter euch.'} Sei am Abend in der Burg, sonst feiert der Kastellan ohne dich.</p></div>` : '';
  const festCards = Object.entries(FEST_ARTEN).map(([k, c]) => {
    const why = f ? '' : festSperre(k), kost = festKosten(k), wer = festGaeste(k);
    return `<article class="bcard">
      <header><b>${esc(c.name)}</b><span class="lvl">in ${c.days} Tagen</span></header>
      <p class="muted">${esc(c.text)}</p>
      <p><span class="label">Gäste</span> ${wer.length ? esc(wer.map((x) => x.name).join(', ')) : 'Niemand ist nah genug; du feierst mit deinen Leuten.'}</p>
      <div class="chips">${goldChip(c.gold)}${costChips(c.waren)}</div>
      ${kost.extra ? `<p class="muted small">Was im Lager fehlt, kaufen deine Leute für ${fmt(kost.extra)} Gold dazu.</p>` : ''}
      ${why ? `<p class="muted small">${esc(why)}</p>` : ''}
      <button class="btn${why || f ? '' : ' primary'}" data-act="fest" data-size="${k}" ${why || f ? 'disabled' : ''}>Gäste laden</button>
    </article>`;
  }).join('');
  const tr = site && tourneyAt(site);
  const ht = G.s.hostedTourney;
  const tjCards = tr ? tourneyAction(site) : ht && site && ht.site === site.id && ht.day >= G.s.day
    ? `<div class="notice"><p>Deine Herolde haben das Turnier ausgerufen: am Tag ${ht.day} vor ${esc(site.name)}. Die Ritter sind schon unterwegs.</p></div>` : `<div class="bgrid">${Object.entries(TJ_AUSRICHTEN).map(([k, c]) => {
    const why = hostTourneyBlock(k);
    return `<article class="bcard">
      <header><b>${esc(c.name)}</b><span class="lvl">in ${c.days} Tagen</span></header>
      <p class="muted">${site && site.realm === 'an' ? `Reiterspiele vor deiner Burg: Bahn mit Zielscheibe, Tribüne und Zelte. Acht Reiter, darunter ${c.herren} Herren der Gegend; Zielwurf im Galopp und Rohrspeerspiel.` : `Schranken, Tribüne und Zelte vor deiner Burg. Acht Ritter, darunter ${c.herren} Herren der Gegend.`} Du zahlst Preisgeld und Ausrichtung, die Startgelder (${c.fee} Gold je Ritter) bekommst du. Danach Ruhm +${c.renown}. Du kannst selbst ohne Startgeld mitreiten.</p>
      <div class="chips">${goldChip(c.prize + c.cost)}<span class="chip">Preis ${fmt(c.prize)}</span></div>
      ${why ? `<p class="muted small">${esc(why)}</p>` : tourneyErsetztText() ? `<p class="muted small">${esc(tourneyErsetztText())}</p>` : ''}
      <button class="btn${why ? '' : ' primary'}" data-act="hosttj" data-size="${k}" ${why ? 'disabled' : ''}>Turnier ausrufen</button>
    </article>`;
  }).join('')}</div>`;
  return `${hochzeitView()}<h3>Fest geben</h3>${plan}<div class="bgrid">${festCards}</div>
    <h3>Turnier ausrichten</h3>${tjCards}
    <p class="hint">Gäste kommen nur, wenn sie rechtzeitig da sein können: Beim Hausfest die nächsten Nachbarn, zum Hoftag auch Grafen und Bischöfe von weiter her.</p>`;
}

function prodText(prod) {
  const parts = Object.entries(prod).filter(([, v]) => v).map(([k, v]) => `+${v} ${GOODS[k].name}`);
  return parts.length ? `Täglich ${parts.join(', ')}.` : 'Noch keine eigene Erzeugung.';
}

function castleStore() {
  const c = G.s.castle;
  const rows = GOOD_IDS.filter((g) => !GOODS[g].fern || c.storage[g] || G.s.cargo[g]).map((g) => {
    const st = c.storage[g] || 0, cg = G.s.cargo[g] || 0;
    return `<tr><th scope="row">${wareIcon(g)}${GOODS[g].name}</th><td class="num">${st}</td><td class="num">${cg}</td>
      <td class="btns"><button class="btn sm" data-act="store" data-good="${g}" data-n="all" ${cg ? '' : 'disabled'}>einlagern</button><button class="btn sm" data-act="load" data-good="${g}" data-n="10" ${st ? '' : 'disabled'}>10 aufladen</button></td></tr>`;
  }).join('');
  return `<p class="meta">Ladung ${cargoUsed()}/${cargoCap()}</p>
    <div class="table-wrap"><table class="market"><thead><tr><th>Ware</th><th${tipAttr('lagerSp')}>Lager</th><th${tipAttr('ladungSp')}>Ladung</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="row"><button class="btn" data-act="storeall">Ganze Ladung einlagern</button></div>
    <p class="hint">Das Lager wird bei Überfällen geplündert, wenn die Verteidigung nicht reicht.</p>`;
}

// ---------------------------------------------------------------- Gefolge
function selectedUnit() {
  const id = G.ui.sel;
  if (id === G.s.player.id) return G.s.player;
  return G.s.companions.find((c) => c.id === id) || G.s.player;
}

function rosterButton(u) {
  const sel = selectedUnit() === u;
  const hp = Math.round((u.hp / u.st.maxHp) * 100);
  const tr = u.status === 'reise' ? travelerTrip(u) : null;
  const where = tr ? ` · unterwegs ${esc(towardText(tripPos(tr).to))}` : u.status === 'kastellan' ? ` · Kastellan in ${esc((siteById(u.seat) || {}).name || '?')}` : u.status === 'verwundet' ? ` · verwundet (${u.woundedDays} T.)` : u.status === 'gefangen' && u.captive ? ` · gefangen in ${esc((siteById(u.captive.at) || {}).name || '?')}` : ` · ${hp} %`;
  return `<button class="ros${sel ? ' sel' : ''}" data-act="sel" data-u="${u.id}"><b>${esc(u.name)}${u.kind === 'companion' ? wesenPunkt(unitWesen(u), `u:${u.id}`) : ''}</b><span>${CLASSES[u.cls].name} · Stufe ${u.level}${where}</span></button>`;
}

const SLOT_SYM = { waffe: 'schwert', ruestung: 'ruestung', schild: 'schild', pferd: 'pferd' };
// ---------------------------------------------------------------- Strohpuppe und Lebenslauf (Gefolge-Tafel, Taste I)
// Eine Übungspuppe aus Stroh von vorn trägt die Ausrüstung der gewählten Person beispielhaft: Rüstung (mit Helm),
// Waffe in der rechten Hand, Schild am linken Arm, Wappenfarbe und Wappen der Person (render.js strohpuppeMalen).
function puppeHtml(u) {
  const dinge = SLOTS.filter((s) => u.eq[s] && s !== 'pferd').map((s) => ITEMS[u.eq[s]].name);
  const pferd = u.eq.pferd ? ITEMS[u.eq.pferd].name : '';
  return `<figure class="puppe-bild">
    <canvas id="puppe-cv" width="440" height="480" role="img" aria-label="Übungspuppe mit der Ausrüstung von ${esc(u.name)}: ${esc(dinge.join(', ') || 'ohne Ausrüstung')}"></canvas>
    <figcaption class="muted">${dinge.length ? esc(dinge.join(' · ')) : 'ohne Ausrüstung'}${pferd ? `<br>${sym('pferd')}${esc(pferd)}` : ''}</figcaption>
  </figure>`;
}
function puppeZeichnen(u, versuch = 0) {
  const cv = byId('puppe-cv');
  if (!cv) return;
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  let ok = false;
  try { ok = strohpuppeMalen(c, u); } catch (e) { ok = false; }
  // Bilder noch unterwegs: kurz darauf noch einmal
  if (!ok && versuch < 40) setTimeout(() => { if (byId('puppe-cv') === cv) puppeZeichnen(u, versuch + 1); }, 150);
}
// Lebenslauf: was der Held oder ein Gefährte erlebt hat
function laufHtml(u) {
  const L = laufVon(u), isP = u.kind === 'player';
  const n = (k) => L[k] || 0;
  const zeile = (s, label, wert, extra = '') => `<div><dt>${sym(s)}${label}</dt><dd><b>${fmt(wert)}</b>${extra ? ` <span class="muted">${extra}</span>` : ''}</dd></div>`;
  const davon = (k) => (n(k) ? `(${fmt(n(k))} gewonnen)` : '');
  const turnierSiege = isP ? Math.max(n('turnierSiege'), (G.s.flags && G.s.flags.champion) || 0) : 0;
  const rows = [
    zeile('banner', 'Feldschlachten', n('schlachten'), davon('schlachtSiege')),
    zeile('turm', 'Belagerungen', n('belagerungen'), davon('belagerungSiege')),
    zeile('angriff', 'Gefechte gewonnen', n('gefechte')),
    zeile('schwert', 'Gegner niedergestreckt', n('besiegt')),
    zeile('auftrag', 'Aufträge erfüllt', n('auftraege'), isP && n('heimlich') ? `(${fmt(n('heimlich'))} heimlich)` : ''),
    isP ? zeile('lorbeer', 'Turniere geritten', n('turniere'), turnierSiege ? `(${fmt(turnierSiege)} gewonnen)` : '') : zeile('wagen', 'Reisen für dich', n('reisen')),
    zeile('leben', 'Schwer verwundet', n('verwundet')),
  ];
  const tage = (d) => (d === 1 ? '1 Tag' : `${fmt(d)} Tage`);
  const dienst = L.seit ? Math.max(0, G.s.day - L.seit) : 0;
  const seit = isP ? `${G.s.day === 1 ? 'Am ersten Tag' : `Seit ${fmt(G.s.day)} Tagen`} unterwegs · Ruhm ${fmt(G.s.renown)}` : L.seit ? `Im Dienst seit Tag ${fmt(L.seit)}${dienst ? ` (${tage(dienst)})` : ', also erst seit heute'}` : '';
  return `<section class="lauf"><h4>Lebenslauf</h4>${seit ? `<p class="muted">${esc(seit)}</p>` : ''}<dl class="lauf-werte">${rows.join('')}</dl></section>`;
}
function partyView(atCastle) {
  const party = partyMembers();
  const gar = G.s.companions.filter((c) => c.status === 'garnison');
  const wnd = G.s.companions.filter((c) => c.status === 'verwundet');
  const cas = G.s.companions.filter((c) => c.status === 'kastellan');
  const away = G.s.companions.filter((c) => c.status === 'reise');
  const u = selectedUnit();
  const isPlayer = u.kind === 'player';
  const slots = SLOTS.map((s) => {
    const id = u.eq[s];
    return `<div class="slot"><span class="label">${sym(SLOT_SYM[s] || 'schwert')}${SLOT_NAME[s]}</span>${id ? `<div><b>${ITEMS[id].name}</b><span class="muted">${itemStats(id)}</span></div><button class="btn sm" data-act="unequip" data-slot="${s}">ablegen</button>` : '<div class="muted">leer</div>'}</div>`;
  }).join('');
  const chest = G.s.inventory.map((id, i) => {
    const d = previewEquip(u, id);
    const parts = [];
    if (Math.abs(d.atk) >= 0.5) parts.push(`${d.atk > 0 ? '+' : ''}${Math.round(d.atk)} Angriff`);
    if (Math.abs(d.def) >= 0.5) parts.push(`${d.def > 0 ? '+' : ''}${Math.round(d.def)} Schutz`);
    const cls = d.atk + d.def > 0.4 ? 'pos' : d.atk + d.def < -0.4 ? 'neg' : '';
    return `<div class="item"><div><b>${ITEMS[id].name}</b><span class="muted">${SLOT_NAME[ITEMS[id].slot]} · ${itemStats(id)}</span>${parts.length ? `<span class="${cls}">${parts.join(', ')}</span>` : ''}</div><button class="btn sm" data-act="equip" data-i="${i}">anlegen</button></div>`;
  }).join('');
  let moves = '';
  if (!isPlayer) {
    if (u.status === 'party') moves = '<button class="btn" data-act="status" data-s="garnison">In die Garnison schicken</button>';
    if (u.status === 'garnison') moves = atCastle ? '<button class="btn primary" data-act="status" data-s="party">Ins Gefolge holen</button>' : `<span class="muted">Ins Gefolge holen kannst du sie nur in ${esc(homeName())}.</span>`;
    if (u.status === 'kastellan') moves = `<span class="muted">Abberufen kannst du den Kastellan in seiner Burg ${esc((siteById(u.seat) || {}).name || '')}.</span>`;
    if (u.status === 'reise') moves = `<span class="muted">${esc(u.name)} ist auf Reisen (Reiter „Reisen &amp; Handel“).</span>`;
    else moves += ` <button class="btn danger" data-act="dismiss">Entlassen</button>`;
  }
  const xp = `${u.xp}/${xpNeeded(u.level)} ${begriff('EP', 'ep')}`;
  return `<div class="party">
    <aside class="roster">
      <h4${tipAttr('gefolge')}>Im Feld (${party.length}/${partyCap()})</h4>
      ${rosterButton(G.s.player)}${party.map(rosterButton).join('')}
      ${gar.length ? `<h4${tipAttr('garnison')}>Garnison</h4>${gar.map(rosterButton).join('')}` : ''}
      ${wnd.length ? `<h4>Verwundet</h4>${wnd.map(rosterButton).join('')}` : ''}
      ${cas.length ? `<h4${tipAttr('kastellan')}>Kastellane</h4>${cas.map(rosterButton).join('')}` : ''}
      ${away.length ? `<h4>Unterwegs</h4>${away.map(rosterButton).join('')}` : ''}
      ${G.s.companions.some((c) => c.status === 'gefangen') ? `<h4>In Gefangenschaft</h4>${G.s.companions.filter((c) => c.status === 'gefangen').map(rosterButton).join('')}` : ''}
    </aside>
    <div class="detail">
      <header><h3>${esc(u.name)}</h3><span class="muted">${CLASSES[u.cls].name} · ${begriff('Stufe', 'stufe')} ${u.level} · ${xp}${u.wage ? ` · ${begriff('Sold', 'sold')} ${u.wage}/Tag` : ''}</span></header>
      <p class="stats">${unitStatsLine(u)} · Lebenskraft ${Math.ceil(u.hp)}</p>
      <div class="puppe">${puppeHtml(u)}${laufHtml(u)}</div>
      ${isPlayer ? '' : `<p class="muted"><b>Charakter:</b> ${esc(persText(persOf(u)))}. Als Bannerführer ${esc(persHint(persOf(u)))}.</p>
      <p class="muted wesen"><b>Wesen:</b> ${wesenPunkt(unitWesen(u), `u:${u.id}`)}${esc(wesenText(unitWesen(u), `u:${u.id}`, { sie: u.female }))}</p>`}
      <div class="slots">${slots}</div>
      ${moves ? `<div class="row">${moves}</div>` : ''}
      <h4>Aus der Truhe anlegen</h4>
      ${chest ? `<div class="items">${chest}</div>` : '<p class="muted">Die Truhe ist leer. Ausrüstung gibt es bei Händlern, in deiner Rüstkammer und als Beute.</p>'}
    </div>
  </div>`;
}

function partyPanel() {
  const atCastle = isHomeBase(G.nearSite);
  const n = trips().length;
  const men = troopList().filter((u) => !u.dead).length;
  const tabs = [['gefolge', 'Gefolge'], ['banner', `Banner & Truppen${men ? ` (${men})` : ''}`], ['ladung', `Ladung (${cargoUsed()}/${cargoCap()})`], ['reisen', `Reisen & Handel${n ? ` (${n})` : ''}`]];
  if (!tabs.some(([t]) => t === G.ui.tab)) G.ui.tab = 'gefolge';
  return {
    title: G.ui.tab === 'reisen' ? 'Reisen & Handel' : G.ui.tab === 'banner' ? 'Banner & Truppen' : G.ui.tab === 'ladung' ? 'Ladung & Vorräte' : 'Gefolge & Ausrüstung',
    sub: `Gold ${fmt(G.s.gold)} · Befehl: ${{ folgen: 'Folgen', halten: 'Stellung halten', angriff: 'Angriff', rueckzug: 'Rückzug' }[G.s.order]}`,
    tabs, body: G.ui.tab === 'reisen' ? travelView() : G.ui.tab === 'banner' ? bannerView() : G.ui.tab === 'ladung' ? ladungView(atCastle) : partyView(atCastle),
    after: G.ui.tab === 'gefolge' ? () => puppeZeichnen(selectedUnit()) : null,
  };
}

// ---------------------------------------------------------------- Ladung: was der Zug mitführt
const LADUNG_ART = [['nahrung', 'Nahrung'], ['rohstoff', 'Rohstoffe und Baustoffe'], ['ware', 'Handwerksware'], ['luxus', 'Kostbares']];
function ladungView(atCastle) {
  const used = cargoUsed(), cap = cargoCap(), sup = supplyState();
  const have = GOOD_IDS.filter((g) => (G.s.cargo[g] || 0) > 0);
  const rat = sup.cargo, tage = sup.need ? Math.floor(rat / sup.need) : null;
  const essen = sup.field
    ? `${sup.field} Mann im Feld ${sup.field === 1 ? 'isst' : 'essen'} ${sup.need === 1 ? 'eine Ration' : `${sup.need} Rationen`} am Tag (je ${MEN_PER_RATION} Mann eine). In der Ladung ${rat === 1 ? 'liegt eine Ration' : `liegen ${rat} Rationen`}${tage != null ? `, das reicht <b class="${tage < 3 ? 'neg' : 'pos'}">${tage === 1 ? 'einen Tag' : `${tage} Tage`}</b>` : ''}.`
    : `Keine Truppen im Feld, niemand isst aus der Ladung. Darin ${rat === 1 ? 'liegt eine Ration' : `liegen ${rat} Rationen`}.`;
  const zeile = (g) => {
    const n = G.s.cargo[g] || 0, ration = FOOD_GOODS.includes(g);
    return `<tr><th scope="row">${wareIcon(g)}${GOODS[g].name}${ration ? ' <span class="tag">Ration</span>' : ''}</th><td class="num strong">${n}</td><td class="num">${fmt(GOODS[g].base * n)}</td>
      ${atCastle ? `<td class="btns"><button class="btn sm" data-act="store" data-good="${g}">Ins Lager</button></td>` : ''}</tr>`;
  };
  const gruppen = LADUNG_ART.map(([cat, name]) => {
    const l = have.filter((g) => (GOODS[g].cat || 'ware') === cat);
    return l.length ? `<tr class="grp"><th colspan="${atCastle ? 4 : 3}">${name}</th></tr>${l.map(zeile).join('')}` : '';
  }).join('');
  const rest = have.filter((g) => !LADUNG_ART.some(([c]) => c === (GOODS[g].cat || 'ware')));
  const wert = have.reduce((a, g) => a + GOODS[g].base * (G.s.cargo[g] || 0), 0);
  const teile = cargoCapTeile();
  return `<p class="meta">Ladung <b>${used}/${cap}</b> · frei <b>${Math.max(0, cap - used)}</b> · Gold <b>${fmt(G.s.gold)}</b></p>
    <div class="bar ladung-bar" role="img" aria-label="Ladung ${used} von ${cap}"><i style="width:${cap ? Math.min(100, Math.round((100 * used) / cap)) : 0}%"></i></div>
    <h3>Verpflegung</h3><p>${essen}${sup.field && rat < sup.need ? ' <span class="neg">Kauf Brot, Fleisch oder Hering auf einem Markt, sonst kaufen deine Leute teuer am nächsten Markt oder hungern.</span>' : ''}</p>
    <h3>Mitgeführt</h3>
    ${have.length ? `<div class="table-wrap"><table class="market ladung"><thead><tr><th>Ware</th><th>Menge</th><th${tipAttr('wert')}>Wert</th>${atCastle ? '<th></th>' : ''}</tr></thead>
      <tbody>${gruppen}${rest.map(zeile).join('')}</tbody></table></div>
      <p class="muted">Schätzwert nach dem gewöhnlichen Preis: ${fmt(wert)} Gold. Was du wirklich bekommst, hängt vom Markt ab.</p>
      ${atCastle ? '<p><button class="btn" data-act="storeall">Alles ins Burglager</button></p>' : ''}`
    : '<p class="muted">Die Ladung ist leer. Auf jedem Markt kaufst du Nahrung und Ware, in deiner Burg holst du Vorräte aus dem Lager.</p>'}
    <h3>Platz</h3><dl class="facts">${teile.map(([t, k]) => `<dt>${esc(t)}</dt><dd>${k}</dd>`).join('')}<dt>Zusammen</dt><dd><b>${cap}</b></dd></dl>
    <p class="hint">Mehr Platz bringen ein größerer Stall, mehr Gefährten, Truppen im Feld, Karren und Wagen (auf Märkten und in Städten) und Saumpferde.</p>`;
}

// ---------------------------------------------------------------- Reisen & Handel (travels.js)
function dayClock(t) { const d = Math.floor(t); return `Tag ${d}, ${clockText((t - d) * DAY_LEN)}`; }
function pct(x) { return `${Math.round(x * 100)} %`; }
function whoOptions(sel, allowNone = false, exclude = []) {
  const list = travelCandidates().filter((u) => !exclude.includes(String(u.id)));
  return `${allowNone ? '<option value="">niemand</option>' : ''}${list.map((u) => `<option value="${u.id}" ${String(sel) === String(u.id) ? 'selected' : ''}>${esc(u.name)} (${esc(CLASSES[u.cls].name)}, Stufe ${u.level}, ${u.status === 'party' ? 'im Gefolge' : 'Garnison'})</option>`).join('')}`;
}
function planNote(pl, kind) {
  if (!pl.legs) return pl.why ? `<p class="muted">${esc(pl.why)}</p>` : '';
  const MN = { reiter: 'zu Pferd', fuss: 'zu Fuß', wagen: 'mit dem Wagen' };
  const ak = pl.ankunft;
  const anf = ak ? `<p class="${ak.spaet ? 'warn' : ''}">Am Ziel (${esc(ak.name)}) ${esc(dayClock(ak.at))}, ${MN[pl.mode] || ''}${ak.deadline != null ? `; Frist bis Tag ${ak.deadline}${ak.spaet ? ': <b>zu spät</b>, dann gilt der Auftrag nicht mehr' : ''}` : ''}.${pl.ohnePferd && pl.ohnePferd.length ? ` ${esc(pl.ohnePferd.join(', '))} ${pl.ohnePferd.length > 1 ? 'haben' : 'hat'} kein Pferd, darum gehen alle zu Fuß.` : ''}</p>` : '';
  const heim = pl.legs[pl.legs.length - 1].to;
  const parts = [ak ? `Danach heim nach ${esc(heim)}, dort etwa ${esc(dayClock(nowDay() + pl.days))}` : `Zurück in etwa ${fmtDays(pl.days)} (${pl.legs.map((l) => esc(l.to)).join(' → ')})`, `Zehrgeld ${fmt(pl.cost)} Gold`];
  parts.push(`Überfall unterwegs ${pct(pl.risk.p)}, dann Sieg ${pct(pl.risk.win)}`);
  let more = '';
  if (pl.fight) more = `<p>Kampf: deine Leute ${pl.fight.us} gegen ${pl.fight.them}, Aussicht auf Sieg etwa ${pct(pl.fight.win)}.</p>`;
  if (pl.preview) {
    const pv = pl.preview, home = Object.entries(pv.home).map(([g, k]) => `${k} ${GOODS[g].name}`).join(', ');
    more = `<p>Nach heutigen Preisen: ${pv.sold ? `Verkauf ${fmt(pv.sold)} Gold` : 'nichts zu verkaufen'}${pv.bought ? `, Einkauf ${pv.bought} Stück` : ''}. Zurück kämen ${fmt(pv.gold)} Gold${home ? ` und ${home}` : ''}${pl.plan.budget ? ` (mitgegeben ${fmt(pl.plan.budget)})` : ''}.</p>`;
  }
  return `${anf}<p class="muted">${parts.join(' · ')}.</p>${more}${pl.why ? `<p class="muted">${esc(pl.why)}</p>` : ''}`;
}
function tripRow(t) {
  const pos = tripPos(t), us = t.who.map((id) => G.s.companions.find((c) => c.id === id)).filter(Boolean);
  const carry = [...Object.entries(t.cargo).filter(([, n]) => n > 0).map(([g, n]) => `${n} ${GOODS[g].name}`), ...(t.gold > 0 ? [`${fmt(t.gold)} Gold`] : [])];
  const heading = pos.to.act === 'heim' ? `auf dem Heimweg nach ${esc(homeName())}` : `unterwegs ${esc(towardText(pos.to))}`;
  return `<div class="action"><div><b>${esc(us.map((u) => u.name).join(', '))}</b><p>${esc(t.label)}${t.repeat ? ' · <b>feste Route</b>' : ''}</p>
    <p class="muted">${heading}, Ankunft ${dayClock(t.t1)}${carry.length ? ` · dabei: ${carry.join(', ')}` : ''}</p>
    <div class="progress"><span style="width:${Math.round(pos.k * 100)}%"></span></div></div>
    <div class="row">${t.repeat ? `<button class="btn sm" data-act="tstop" data-t="${t.id}">Route beenden</button>` : ''}${pos.to.act !== 'heim' ? `<button class="btn sm" data-act="trecall" data-t="${t.id}">Zurückrufen</button>` : ''}</div></div>`;
}
function questForm(q) {
  const f = (G.ui.qf = G.ui.qf || {})[q.id] || (G.ui.qf[q.id] = {});
  const cand = travelCandidates();
  if (f.who === undefined || !cand.some((u) => String(u.id) === String(f.who))) f.who = cand[0] ? String(cand[0].id) : '';
  // Wer inzwischen verwundet oder fort ist, fällt aus der Auswahl
  for (const k of ['e1', 'e2']) if (f[k] && (f[k] === f.who || !cand.some((u) => String(u.id) === String(f[k])))) f[k] = '';
  if (f.e2 && f.e2 === f.e1) f.e2 = '';
  const fightQ = q.type !== 'bote' && q.type !== 'lieferung';
  const who = [f.who, f.e1, fightQ ? f.e2 : ''].filter(Boolean);
  const pl = planTrip({ kind: 'auftrag', quest: q.id, who });
  const sel = (field, val, none, ex) => `<select data-field="q.${q.id}.${field}">${whoOptions(val, none, ex)}</select>`;
  return `<div class="trip-form">
    <label>Wer geht? ${sel('who', f.who, false, [])}</label>
    <label>Begleiter ${sel('e1', f.e1, true, [f.who])}</label>
    ${fightQ ? `<label>Zweiter Begleiter ${sel('e2', f.e2, true, [f.who, f.e1])}</label>` : ''}
    ${planNote(pl)}
    <button class="btn primary" data-act="tquest" data-q="${q.id}" ${pl.ok ? '' : 'disabled'}>Losschicken</button>
  </div>`;
}
// Sonderauftrag (travels.js): fern der Burg bauen lassen, in einem Ort ein Haus bauen, eine gehaltene Burg versorgen
const kostenText = (cost) => Object.entries(cost).filter(([, v]) => v > 0).map(([k, v]) => (k === 'gold' ? `${fmt(v)} Gold` : `${v} ${GOODS[k].name}`)).join(', ') || 'umsonst';
function sonderForm() {
  const f = (G.ui.sf = G.ui.sf || { art: 'bau' });
  const cand = travelCandidates();
  if (!f.who || !cand.some((u) => String(u.id) === String(f.who))) f.who = cand[0] ? String(cand[0].id) : '';
  if (f.e1 && (f.e1 === f.who || !cand.some((u) => String(u.id) === String(f.e1)))) f.e1 = '';
  const u = cand.find((x) => String(x.id) === String(f.who));
  const held = heldSites();
  const arten = [['bau', `In ${homeName()} bauen, ausbauen oder ausbessern lassen`], ['dorf', 'In einem Ort ein Haus bauen lassen'], ...(held.length ? [['burg', 'In einer deiner Burgen nach dem Rechten sehen']] : [])];
  if (!arten.some(([k]) => k === f.art)) f.art = 'bau';
  let fields = '';
  if (f.art === 'bau') {
    const list = fernBauListe();
    if (f.bau && !list.some((e) => e.key === f.bau && e.ok)) f.bau = '';
    if (!f.bau) { const e = list.find((x) => x.ok); f.bau = e ? e.key : ''; }
    const wo = (e) => (e.plot != null ? ` (Platz ${e.plot + 1}${castleLayout()[e.plot] && castleLayout()[e.plot].inner ? ', im Hof' : ', vor der Mauer'})` : '');
    fields = `<label>Was? <select data-field="s.bau">${list.length ? '' : '<option value="">nichts zu bauen</option>'}${list.map((e) => `<option value="${e.key}" ${f.bau === e.key ? 'selected' : ''} ${e.ok ? '' : 'disabled'}>${esc(e.label)}${wo(e)}: ${e.ok ? `${kostenText(e.cost)}, ${e.days} ${e.days === 1 ? 'Tag' : 'Tage'}` : esc(e.reasons[0])}</option>`).join('')}</select></label>`;
    const job = fernBauKey(f.bau), e = job && fernBauInfo(job);
    if (e && e.ok && u && !e.repair) { const d = fernBauTage(e.days, u); fields += `<p class="muted">Unter der Aufsicht von ${esc(u.name)} dauert der Bau ${d} ${d === 1 ? 'Tag' : 'Tage'}${d < e.days ? ` statt ${e.days}` : ''}. Bezahlt wird aus Kasse und Burglager, nicht aus deiner Ladung.</p>`; }
    const c = G.s.castle.construction, w = G.s.castle.bauWarten;
    if (c) fields += `<p class="muted">Die Baumeister sind noch bis Tag ${c.done} beschäftigt. Dein Auftrag wartet dann, bis sie frei sind${w ? '; der Auftrag, der jetzt schon wartet, entfällt' : ''}.</p>`;
  } else if (f.art === 'dorf') {
    const p = G.s.player;
    const near = G.world.sites.filter((s) => s.type !== 'spieler').map((s) => [s, Math.hypot(s.x - p.x, s.y - p.y)]).sort((a, b) => a[1] - b[1]);
    const orte = [];
    for (const [s, d] of near) { if (orte.length >= 25 || d > 1500) break; if (!isHostileFaction(s.faction) && !dorfBauGrund(s)) orte.push([s, d]); }
    if (f.site && !orte.some(([s]) => s.id === f.site)) f.site = '';
    if (!f.site && orte[0]) f.site = orte[0][0].id;
    const tage = (d) => spKomma(Math.round(d * 1.25 / REISE_FELDER.reiter * 2) / 2);
    fields = `<label>Wo? <select data-field="s.site">${orte.length ? '' : '<option value="">kein Ort in der Nähe</option>'}${orte.map(([s, d]) => `<option value="${s.id}" ${f.site === s.id ? 'selected' : ''}>${esc(s.name)} (${tage(d)} T., ${dorfBauArt(s) === 'aufbau' ? 'Wiederaufbau' : 'neues Haus'}, ${fmt(dorfBauKosten(s))} Gold)</option>`).join('')}</select></label>
      <p class="muted">Gibt es dort Brandstellen oder halbe Häuser, kommt der Wiederaufbau voran; sonst wird auf einem freien Bauplatz ein neues Haus begonnen. Ansehen bei den Leuten dort +3, bei der Kirche +1.</p>`;
  } else {
    if (!held.some((s) => s.id === f.site)) f.site = held[0].id;
    const s = siteById(f.site), arb = burgArbeiten(s);
    if (!arb.some((a) => a.was === f.was && !a.why)) { const a = arb.find((x) => !x.why); f.was = a ? a.was : ''; }
    fields = `<label>Welche Burg? <select data-field="s.site">${held.map((h) => `<option value="${h.id}" ${f.site === h.id ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select></label>
      <label>Was? <select data-field="s.was">${arb.map((a) => `<option value="${a.was}" ${f.was === a.was ? 'selected' : ''} ${a.why ? 'disabled' : ''}>${esc(a.was === 'werk' && a.label ? `Bau: ${a.label}` : BURG_ARBEIT[a.was])}: ${a.why ? esc(a.why) : `${fmt(a.gold)} Gold`}</option>`).join('')}</select></label>`;
  }
  const pl = planTrip({ kind: 'sonder', who: [f.who, f.e1].filter(Boolean), art: f.art, bau: f.bau, site: f.site, was: f.was });
  return `<div class="trip-form">
    <p class="hint">Bist du fern der Burg, erledigt ein Gefolgsmann für dich, was sonst nur vor Ort geht. Er nimmt das Gold mit; überfallen ihn Wegelagerer, ist die Hälfte fort.</p>
    <label>Wer geht? <select data-field="s.who">${whoOptions(f.who)}</select></label>
    <label>Begleiter (mehr Schutz unterwegs) <select data-field="s.e1">${whoOptions(f.e1, true, [f.who])}</select></label>
    <label>Auftrag <select data-field="s.art">${arten.map(([k, n]) => `<option value="${k}" ${f.art === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    ${fields}
    ${planNote(pl)}
    <button class="btn primary" data-act="tsonder" ${pl.ok ? '' : 'disabled'}>Losschicken</button>
  </div>`;
}
function tradeForm() {
  const f = (G.ui.form = G.ui.form || { qty: '20', budget: '0', repeat: false });
  const cand = travelCandidates();
  if (!f.who || !cand.some((u) => String(u.id) === String(f.who))) f.who = cand[0] ? String(cand[0].id) : '';
  if (f.e1 && (f.e1 === f.who || !cand.some((u) => String(u.id) === String(f.e1)))) f.e1 = '';
  const u = cand.find((x) => String(x.id) === String(f.who));
  const fromStore = !u || u.status === 'garnison' || isHomeBase(G.nearSite);
  const store = fromStore ? G.s.castle.storage : G.s.cargo;
  const goods = GOOD_IDS.filter((g) => (store[g] || 0) > 0);
  if (f.good && !goods.includes(f.good)) f.good = '';
  const markets = G.world.sites.filter((s) => !['spieler', 'lager', 'einsiedelei'].includes(s.type) && !isHostileFaction(s.faction))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  if (f.to && !markets.some((s) => s.id === f.to)) f.to = '';
  const home = homeBase();
  const dist = (s) => Math.round(Math.hypot(s.x - home.x, s.y - home.y) * 1.25 / REISE_FELDER.wagen * 2) / 2;
  const price = (s, g, buyIt) => (g ? ` · ${GOODS[g].name} ${buyIt ? buyPrice(s, g) : sellPrice(s, g)} G` : '');
  const opt = (s, sel, g, buyIt) => `<option value="${s.id}" ${sel === s.id ? 'selected' : ''}>${esc(s.name)} (${spKomma(dist(s))} T.${price(s, g, buyIt)})</option>`;
  const toSel = siteById(f.to);
  const who = [f.who, f.e1].filter(Boolean);
  const pl = planTrip({ kind: 'handel', who, good: f.good, qty: f.qty === 'alle' ? 9999 : f.qty, budget: f.budget, to: f.to, buy: f.buy, to2: f.to2, repeat: f.repeat });
  return `<div class="trip-form">
    <label>Wer fährt? <select data-field="f.who">${whoOptions(f.who)}</select></label>
    <label>Begleiter (zweiter Wagen, mehr Schutz) <select data-field="f.e1">${whoOptions(f.e1, true, [f.who])}</select></label>
    <label>Fracht aus ${fromStore ? 'dem Burglager' : 'deiner Ladung'} <select data-field="f.good"><option value="">keine</option>${goods.map((g) => `<option value="${g}" ${f.good === g ? 'selected' : ''}>${esc(GOODS[g].name)} (${store[g]})</option>`).join('')}</select></label>
    <label>Menge <select data-field="f.qty">${['10', '20', '40', 'alle'].map((k) => `<option ${f.qty === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
    <label>Geld für Einkäufe <select data-field="f.budget">${['0', '100', '250', '500', '1000'].map((k) => `<option value="${k}" ${f.budget === k ? 'selected' : ''}>${k} Gold</option>`).join('')}</select></label>
    <label>Ziel <select data-field="f.to"><option value="">wählen …</option>${markets.map((s) => opt(s, f.to, f.good, false)).join('')}</select></label>
    <label>Dort einkaufen <select data-field="f.buy"><option value="">nichts</option>${GOOD_IDS.map((g) => `<option value="${g}" ${f.buy === g ? 'selected' : ''}>${esc(GOODS[g].name)}${toSel ? ` (${buyPrice(toSel, g)} G)` : ''}</option>`).join('')}</select></label>
    <label>Danach verkaufen in <select data-field="f.to2"><option value="">nirgends, heimbringen</option>${markets.filter((s) => s.id !== f.to).map((s) => opt(s, f.to2, f.buy, false)).join('')}</select></label>
    <label class="check"><input type="checkbox" data-field="f.repeat" ${f.repeat ? 'checked' : ''}> Wiederholen: feste Route, solange Fracht und Geld reichen</label>
    ${planNote(pl)}
    <button class="btn primary" data-act="ttrade" ${pl.ok ? '' : 'disabled'}>Losschicken</button>
  </div>`;
}
function travelView() {
  const list = trips();
  const qs = G.s.quests.filter((q) => DELEGABLE[q.type] && q.state === 'aktiv');
  const cand = travelCandidates();
  const quests = qs.map((q) => {
    const t = q.agent && list.find((x) => x.id === q.agent);
    return `<article class="quest"><header><b>${esc(q.title)}</b>${swatch(q.faction)}<span class="muted">${esc(siteById(q.from).name)} · Frist Tag ${q.deadline}</span></header>
      ${t ? `<p class="muted">Unterwegs: ${esc(t.label)}.</p>` : cand.length ? questForm(q) : ''}</article>`;
  }).join('');
  return `<p class="hint">Gefährten aus dem Gefolge oder der Garnison reisen für dich: Sie bringen Briefe und Lieferungen, stellen mit Begleitern eine Bande oder fahren als Händler über Land. Wer aus der Garnison aufbricht, nimmt Ware aus dem Burglager, wer bei dir ist, aus deiner Ladung. Unterwegs lauern Wegelagerer. Zurück kommen alle in die Garnison von ${esc(homeName())}. Für Aufträge, die andere erledigen, gibt es den halben Ruhm.</p>
    <h3>Unterwegs</h3>
    ${list.length ? list.map(tripRow).join('') : '<p class="muted">Niemand ist unterwegs.</p>'}
    <h3>Aufträge abgeben</h3>
    ${!cand.length ? '<p class="muted">Niemand ist frei, alle sind unterwegs, verwundet oder Kastellane.</p>' : ''}
    ${qs.length ? `<div class="quests">${quests}</div>` : '<p class="muted">Keine Aufträge, die jemand für dich übernehmen könnte (Botengänge, Lieferungen und Banden).</p>'}
    <h3>Sonderauftrag</h3>
    ${cand.length ? sonderForm() : '<p class="muted">Niemand ist frei für einen Sonderauftrag.</p>'}
    <h3>Handelsfahrt</h3>
    ${cand.length ? tradeForm() : '<p class="muted">Niemand ist frei für eine Handelsfahrt.</p>'}
    <p class="muted">Ein Wagen lädt ${WAGON} Stück. Am ersten Ziel wird die Fracht verkauft und mit allem Geld eingekauft; ein zweites Ziel verkauft das Eingekaufte, sonst kommt es ins Burglager.</p>`;
}

// ---------------------------------------------------------------- Aufträge
// Boten auf der Burg (boten.js): Angebote, die auf dich warten
function botenHtml() {
  const an = botenAngebote();
  if (!an.length) return '';
  const pill = { partei: 'ally', ruhm: 'friend', dunkel: 'hostile' };
  const cards = an.map((a) => questCard(a.q, `<span class="pill ${pill[a.kat] || 'neutral'}">${esc(BOTEN_ART[a.kat].name)}</span><span class="muted">wartet bis Tag ${a.bis}</span><button class="btn primary" data-act="botan" data-q="${a.q.id}">Annehmen</button><button class="btn sm" data-act="botab" data-q="${a.q.id}">Ablehnen</button>`)).join('');
  return `<h3>Boten auf ${esc(homeName())}</h3><p class="hint">Wer eine Weile nichts zu tun hat, bekommt Besuch: Boten bringen Dienste für eine Partei (mehr Ansehen), Hilferufe aus der Nachbarschaft (mehr Ruhm) und heimliche Geschäfte (viel Gold, doch es kann herauskommen).</p><div class="quests">${cards}</div>`;
}

function questsPanel() {
  const p = G.s.player;
  // Im Mehrspieler gibt es keine Ziele: Jeder herrscht über seine Grafschaft und macht daraus, was er will
  const goal = G.s.mpWorld ? '' : `<div class="goal">
    <h3>Dein Ziel</h3>
    <p>Mach ${esc(homeName())} zur Festung und gewinne zwei Fraktionen als Verbündete. Dann kennt man deinen Namen von York bis Paris.</p>
    <div class="chips"><span class="chip ${G.s.castle.level >= 3 ? 'ok' : ''}">Burg: ${esc(levelName())} (${G.s.castle.level}/3)</span><span class="chip ${alliesCount() >= 2 ? 'ok' : ''}">Verbündete ${alliesCount()}/2</span><span class="chip">Ruhm ${fmt(G.s.renown)}</span><span class="chip">${G.s.stats.quests} Aufträge erfüllt</span></div>
    <p>Das große Ziel: ${allegiance() === 'john' ? 'ganz England für Prinz Johann, mit mindestens zwei Grafschaften in deiner Hand' : 'ein geeintes England unter König Richard, dazu die zurückgewonnene Normandie und die Touraine'}. Den Stand zeigt die Karte unter „Krieg“.</p>
    <div class="chips">${allegiance() ? `<span class="chip ok">Treueid: ${esc(ALLEGIANCE[allegiance()].name)}</span>` : '<span class="chip">Noch kein Treueid</span>'}${(allegiance() === 'john' ? [['england', 'john']] : [['england', 'richard'], ['normandie', 'richard']]).map(([th, sd]) => { const g = goalProgress(th, sd); return `<span class="chip ${g.have === g.of ? 'ok' : ''}">${esc(THEATERS[th].name)}: ${g.have}/${g.of}</span>`; }).join('')}</div>
  </div>`;
  const list = G.s.quests.map((q) => {
    const t = questTarget(q);
    const state = q.state === 'erfuellt' ? `<span class="pill ally">Erledigt, Belohnung in ${esc(siteById(q.from).name)} abholen</span>` : '<span class="pill neutral">Aktiv</span>';
    const tr = q.agent && trips().find((x) => x.id === q.agent);
    const send = tr ? '<span class="pill friend">Ein Gefährte ist unterwegs</span>' : DELEGABLE[q.type] && q.state === 'aktiv' ? `<button class="btn" data-act="tsend" data-q="${q.id}">Jemanden schicken</button>` : '';
    return questCard(q, `${state}<span class="muted">Ziel: ${esc(t.label)}, ${dirText(p, t)}</span><button class="btn" data-act="goto" data-q="${q.id}">Hinreisen</button>${send}<button class="btn danger sm" data-act="abandon" data-q="${q.id}">Aufgeben</button>`);
  }).join('');
  return {
    title: 'Aufträge', sub: `${G.s.quests.length} von 6 möglichen`, tabs: [],
    body: `${goal}${botenHtml()}${list ? `<h3>Deine Aufträge</h3><div class="quests">${list}</div>` : `<p class="muted">Du hast keine Aufträge. Siedlungen vergeben Arbeit an Leute, die sich nützlich machen${G.kampagneBotenSperre && G.kampagneBotenSperre() ? '.' : ', und wer eine Weile nichts zu tun hat, bekommt Besuch von Boten auf der Burg.'}</p>`}`,
  };
}

// ---------------------------------------------------------------- Politik
// Im Mehrspieler steht die Diplomatie mit den Mitspielern bei der übrigen Politik (pvpView)
const POL_TABS_SP = [['list', 'Parteien'], ['uebersicht', 'Übersicht']];
const POL_TABS_MP = [...POL_TABS_SP, ['mitspieler', 'Mitspieler']];
const polTabs = () => (G.mp ? POL_TABS_MP : POL_TABS_SP);
function politicsPanel() {
  if (G.ui.tab === 'mitspieler' && G.mp) return { title: 'Mitspieler', sub: 'Frieden, Fehde und Bündnis mit den anderen Herren der Partie.', tabs: polTabs(), body: pvpView() };
  if (G.ui.tab === 'uebersicht') return { title: 'Politik', sub: 'Wer mit wem Krieg führt, in Fehde liegt oder verbündet ist, wer wen gefangen hält, wo Landfrieden gilt', tabs: polTabs(), body: overviewView() };
  // Nahe Parteien zuerst (Entfernung zum nächsten ihrer Orte); ferne, mit denen du nichts zu tun hast, eingeklappt
  const p = G.s.player, near = {};
  for (const s of G.world.sites) if (s.faction) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (!(near[s.faction] <= d)) near[s.faction] = d; }
  const order = FACTION_IDS.slice().sort((a, b) => (near[a] ?? 1e9) - (near[b] ?? 1e9));
  const shown = (f) => ['kirche', 'gilde', 'waldleute'].includes(f) || (near[f] ?? 1e9) < 420 || Math.abs(G.s.rep[f] || 0) >= 10 || isAlly(f) || isHostileFaction(f);
  const card = (f) => {
    const F = FACTIONS[f];
    const v = G.s.rep[f];
    const pos = ((v + 100) / 200) * 100;
    const ally = isAlly(f);
    return `<article class="faction${ally ? ' is-ally' : ''}" style="--c:${F.color}">
      <header>${G.wappenMini && G.parteiWappen ? G.wappenMini(G.parteiWappen(f), 22) : ''}<b>${esc(F.name)}</b>${repPill(f)}</header>
      <div class="repbar" role="img" aria-label="Ansehen ${v} von −100 bis +100"><span class="mark hostile" style="left:${((HOSTILE_AT + 100) / 200) * 100}%"></span><span class="mark ally" style="left:${((ALLY_AT + 100) / 200) * 100}%"></span><span class="val" style="left:${pos}%"></span></div>
      <p>${esc(F.desc)}</p>
      <p class="${ally ? 'pos' : 'muted'}"><span class="label">Als Verbündete</span> ${esc(F.ally)}</p>
      ${F.rivals.length ? `<p class="muted"><span class="label">Rivalen</span> ${F.rivals.map((r) => FACTIONS[r].short).join(', ')}</p>` : ''}
    </article>`;
  };
  const rest = order.filter((f) => !shown(f));
  const cards = order.filter(shown).map(card).join('')
    + (rest.length ? `</div><details class="fernparteien"><summary>Parteien in fernen Ländern (${rest.length})</summary><div class="fgrid">${rest.map(card).join('')}</div></details><div>` : '');
  return {
    title: 'Politik', sub: `Verbündete ${alliesCount()} · Ab ${ALLY_AT} verbündet, ab ${HOSTILE_AT} feindlich`, tabs: polTabs(),
    body: `<p class="hint">Wer einer Fraktion hilft, verärgert ihre Rivalen. Überfälle auf Patrouillen, Steuereintreiber oder Händler haben Folgen, im Guten wie im Schlechten.</p><div class="fgrid">${cards}</div>`,
  };
}

// ---------------------------------------------------------------- Politik: Übersicht
// Dein Kerker: Gefangene aus deinen Feldschlachten, je Seite eine Zeile (gefangen.js)
function kerkerHtml() {
  const gr = kerkerGruppen();
  if (!gr.length) return '';
  const row = (e) => {
    const k = esc(e.key), gl = e.key === 'gesetzlos', offen = e.n - e.nein;
    const btns = `<button class="btn sm primary" data-act="kklg" data-key="${k}">${gl ? 'Dem Vogt übergeben' : 'Lösegeld fordern'} (${fmt(e.ransom)})</button>`
      + `<button class="btn sm" data-act="kkwerb" data-key="${k}"${offen > 0 && (gl || e.n > e.kn) ? '' : ' disabled'} title="Gemeine und Raubritter dienen dir, wenn sie wollen; Ritter einer Partei nie">In Dienst nehmen</button>`
      + `<button class="btn sm" data-act="kkfrei" data-key="${k}" title="${gl ? 'Sie laufen in die Wälder' : 'Ihre Seite dankt es dir, Ritterlichkeit bringt Ruhm'}">Freilassen</button>`;
    return `<div class="action"><div><b>${e.n} ${esc(e.name)}</b> <span class="muted">${e.kn ? `(davon ${e.kn} Ritter)` : ''}</span><p>${esc(e.namen.join(', '))}${e.n > e.namen.length ? ' …' : ''}. Seit Tag ${e.day}; ${gl ? 'der Vogt holt sie' : 'ihre Seite zahlt von selbst'} nach 7 Tagen.${e.nein ? ` ${e.nein} wollen dir nicht dienen.` : ''}</p></div><div class="btns">${btns}</div></div>`;
  };
  return `<h3>Dein Kerker</h3><p class="hint">Gefangene aus deinen Feldschlachten. Jeder kostet 1 Gold am Tag für Brot, manche entkommen.</p><div class="captives">${gr.map(row).join('')}</div>`;
}

// Kriege der Parteien, Landfrieden, deine Fehden und Feinde, Bündnisse und Eide, Gefangene und Geiseln
const KIND_LABEL = { heerfuehrer: 'Heerführer', herr: 'Herr', gefaehrte: 'dein Gefährte', held: 'du selbst', kind: 'dein Kind', mensch: 'ein Mitspieler' };
const capFirst = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function overviewView() {
  const p = G.s.player, a = allegiance();
  const li = (t) => `<li>${t}</li>`;
  const sw = (f) => (FACTIONS[f] ? `<span class="swatch" style="--c:${FACTIONS[f].color}"></span>` : '');
  // Kriege der Heere
  const seen = new Set(), wars = [];
  for (const h of HOST_IDS) for (const e of hostEnemies(h)) { const k = [h, e].sort().join('|'); if (seen.has(k) || !HOSTS[e]) continue; seen.add(k); wars.push([h, e]); }
  const warRows = wars.map(([x, y]) => li(`${sw(HOSTS[x].faction)}${esc(HOSTS[x].title)} <b>gegen</b> ${sw(HOSTS[y].faction)}${esc(HOSTS[y].title)}`)).join('');
  const sieges = commanders().filter((c) => c.st === 'belagerung' && c.tgt).map((c) => li(`${esc(cmdName(c))} belagert ${esc((siteById(c.tgt) || {}).name || '?')}.`)).join('');
  // Landfrieden
  const lf = landfriedenList();
  const lfRows = lf.filter((q) => q.active || q.breaches || q.war).map((q) => li(`${q.active ? `<b>Landfrieden ${esc(q.in)}</b>, ausgerufen von ${esc(q.king)}, bis Tag ${q.until}.` : `${esc(capFirst(q.name))}: kein Landfrieden mehr.`}${q.breaches ? ` Deine Brüche: ${q.breaches} von ${LF_WAR_AT}.` : ''}${q.war ? ` <b>${esc(capFirst(q.king))} hat dir den Krieg erklärt.</b>` : ''}`)).join('');
  // Fehden und Feinde
  const feuds = [];
  for (const pl of pvpPlayers()) if (pl.st === 'fehde') feuds.push(li(`Du liegst in Fehde mit <b>${esc(pl.name)}</b>.`));
  for (const f of FACTION_IDS) if (isHostileFaction(f)) feuds.push(li(`${sw(f)}Die ${esc(FACTIONS[f].name)} sind dir feind.`));
  // Fehden der Herren, Acht und Bann (fehden.js)
  const fl = G.fehdenListe ? G.fehdenListe() : { fehden: [], meine: [], frei: [], acht: null, bann: null };
  let stand = '';
  if (fl.acht) stand += `<div class="action"><div><b>Du stehst in der Acht ${esc(fl.acht.in)}</b> (bis Tag ${fl.acht.bis})<p>Du bist dort vogelfrei: Die Herren des Reichs und die Leute von ${esc(fl.acht.king)} greifen dich an, wo sie dich treffen. Sühne zahlst du bei einem Sheriff oder Grafen des Reichs (${fmt(fl.acht.vorOrt)} Gold) oder durch Boten an den König.</p></div><button class="btn primary" data-act="fhacht"${G.s.gold < fl.acht.preis ? ' disabled' : ''}>Boten schicken (${fmt(fl.acht.preis)} Gold)</button></div>`;
  if (fl.bann) stand += `<div class="action"><div><b>Du stehst im Kirchenbann</b> (bis Tag ${fl.bann.bis})<p>Jeder weltliche Herr darf dich angreifen. Bischöfe und Äbte nehmen deine Buße an (${fmt(fl.bann.preis)} Gold): Sprich einen an, wenn du ihm begegnest.</p></div></div>`;
  for (const m of fl.meine) stand += `<div class="action"><div><b>Fehde mit ${esc(m.name)}</b> (seit Tag ${m.seit}${m.vonHeld ? ', von dir angesagt' : ''})<p>Seine Leute greifen dich an, wo sie dich treffen, und du darfst ihn und sein Gefolge ohne Folgen angreifen.</p></div><button class="btn" data-act="fhsuehne" data-id="${esc(m.id)}"${G.s.gold < m.preis ? ' disabled' : ''}>Sühne anbieten (${fmt(m.preis)} Gold)</button></div>`;
  const herrenRows = fl.fehden.map((f) => li(`<b>${esc(capFirst(f.a))}</b> liegt in Fehde mit <b>${esc(f.b)}</b> (seit Tag ${f.seit}).`)).join('')
    + fl.frei.map((f) => li(`<b>${esc(capFirst(f.name))}</b> ist vogelfrei: ${esc(f.stand)}. Wer ihn angreift, tut kein Unrecht, und auf seinen Kopf steht ein Preis.`)).join('');
  // Bündnisse und Eide
  const allies = [];
  if (a) allies.push(li(`Du hast <b>${esc(ALLEGIANCE[a].name)}</b> den Treueid geschworen.`));
  for (const f of FACTION_IDS) if (isAlly(f)) allies.push(li(`${sw(f)}Die ${esc(FACTIONS[f].name)} sind deine Verbündeten.`));
  for (const l of meineVasallen()) allies.push(li(`<b>${esc(capFirst(herrDisplayName(l)))}</b> ist dein Vasall.`));
  for (const l of meineVerbuendeten()) allies.push(li(`<b>${esc(capFirst(herrDisplayName(l)))}</b> ist dein Verbündeter.`));
  for (const pl of pvpPlayers()) if (pl.st === 'buendnis') allies.push(li(`Bündnis mit <b>${esc(pl.name)}</b>.`));
  const others = [];
  if (G.mp) {
    const mine = G.mp.seat ? `p:${G.mp.seat}` : null;
    for (const [k, h] of Object.entries(humanOaths())) if (k !== mine && h && ALLEGIANCE[h.side]) { const info = G.mpSeatInfo ? G.mpSeatInfo(k.slice(2)) : null; others.push(li(`${esc(info ? info.name : k.slice(2))} hat ${esc(ALLEGIANCE[h.side].name)} geschworen.`)); }
  }
  // Gefangene und Geiseln
  const caps = captiveList();
  const capRow = (q) => {
    const site = siteById(q.at), where = site ? site.name : 'unbekannt';
    const near = site && Math.hypot(site.x - p.x, site.y - p.y) < 30;
    const btn = (act, label, dis = false, cls = '') => `<button class="btn sm ${cls}" data-act="${act}" data-k="${q.kind}" data-r="${esc(String(q.ref))}"${dis ? ' disabled' : ''}>${label}</button>`;
    let acts = '';
    if (q.mine && q.kind !== 'held') {
      acts += btn('cpay', `Lösegeld ${fmt(q.ransom)}`, G.s.gold < q.ransom, 'primary');
      const swp = swapCandidate(q.by);
      if (swp) acts += btn('cswap', `Tauschen gegen ${esc(swp.name)}`);
      acts += near ? btn('cbreak', 'Kerker stürmen', false, 'danger') : btn('cgo', 'Hinreisen');
    } else if (q.held) {
      if (q.offer) acts += btn('chgold', `Lösegeld nehmen (${fmt(q.offer)})`, false, 'primary');
      acts += btn('chfree', 'Freilassen');
    } else if (!q.mine && !q.by.startsWith('p:')) {
      acts += btn('cbuy', `Freikaufen (${fmt(q.ransom)})`, G.s.gold < q.ransom);
      acts += near ? btn('cbreak', 'Kerker stürmen', false, 'danger') : btn('cgo', 'Hinreisen');
    }
    const who = q.held ? `deine Geisel in ${esc(where)}` : `gefangen bei ${esc(holderName(q.by, 'dat'))} in ${esc(where)}`;
    const when = `${q.since ? `seit Tag ${q.since}` : ''}${q.until && q.until < 1e8 ? `, Lösegeld erwartet um Tag ${q.until}` : ''}`;
    return `<div class="action"><div><b>${esc(q.name)}</b> <span class="muted">(${KIND_LABEL[q.kind]}${q.kind === 'heerfuehrer' && FACTIONS[q.ownerF] ? `, ${esc(FACTIONS[q.ownerF].name)}` : ''})</span><p>${capFirst(who)}${when ? `, ${when}` : ''}.</p></div><div class="btns">${acts}</div></div>`;
  };
  const block = (title, rows, empty) => `<h3>${title}</h3>${rows ? `<ul class="warnews">${rows}</ul>` : `<p class="muted">${empty}</p>`}`;
  return `<p class="hint">Gefangene kommen gegen Lösegeld frei, im Austausch oder durch Flucht (jeden Tag gewürfelt). Wer einen fremden Gefangenen freikauft oder befreit, gibt ihn zurück oder behält ihn als Geisel; beides wirkt auf die Beziehungen.</p>
    <h3>Gefangene und Geiseln</h3>${caps.length ? `<div class="captives">${caps.map(capRow).join('')}</div>` : '<p class="muted">Niemand ist gerade in Gefangenschaft.</p>'}
    ${kerkerHtml()}
    ${block('Kriege', warRows + sieges, 'Kein Krieg.')}
    ${block('Landfrieden', lfRows, 'Nirgends gilt gerade Landfrieden. Die Könige rufen ihn von Zeit zu Zeit aus; wer ihn bricht, verliert ihr Wohlwollen, und wer es dreimal tut, bekommt Krieg.')}
    ${stand ? `<h3>Acht, Bann und Fehden mit Herren</h3><div class="captives">${stand}</div>` : ''}
    ${block('Deine Fehden und Feinde', feuds.join(''), stand ? 'Sonst liegst du mit niemandem in Fehde.' : 'Du liegst mit niemandem in Fehde.')}
    ${block('Fehden der Herren und Vogelfreie', herrenRows, 'In deiner Gegend liegt kein Herr in Fehde, und niemand ist vogelfrei. Wer beim Turnier verliert, grollt dem Sieger; wächst der Groll, sagen Nachbarn einander die Fehde an.')}
    ${block('Deine Bündnisse und Eide', allies.join(''), 'Noch hast du keine Verbündeten und keinen Treueid.')}
    ${others.length ? block('Wer zu wem hält', others.join(''), '') : ''}`;
}

// Abzug erkaufen: Führt ein Mitspieler die Belagerer, entscheidet er selbst und bekommt das Gold (mpwelt.js)
function bribeText(sg, info) {
  const m = G.siegeGegner && G.siegeGegner(sg, 'freikauf');
  return m ? `${esc(m)} führt die Belagerer: Er entscheidet selbst (eine Minute Bedenkzeit), und das Gold geht an ihn. Nur bezahlt, wenn er annimmt.`
    : `Hungernde, kranke, mutlose Heere nehmen Gold und ziehen heim. Aussicht heute: etwa ${pct(info.bribeP)}. Nur bezahlt, wenn sie annehmen.`;
}
// Der Kerker: Wer gefangen ist, kann nichts tun als warten, sich freikaufen oder tauschen (gefangen.js)
function kerkerPanel() {
  const k = G.s.captive;
  if (!k) return { title: 'Frei', sub: '', tabs: [], body: '<p>Du bist frei.</p>' };
  const site = siteById(k.at) || {}, days = G.s.day - k.since, ch = Math.round((k.chance || 0.05) * 100);
  const swp = swapCandidate(k.by);
  // Bei einem Mitspieler (gefangen.js): Das Lösegeld geht an ihn, spätestens nach einem Tag ist man frei
  if (k.mensch) {
    const rest = Math.max(0, (k.bis || 0) - (G.s.day * DAY_LEN + (G.s.time || 0))), std = Math.ceil(rest / DAY_LEN * 24);
    const wer = holderName(k.by, 'dat');
    const mbody = `<div class="notice bad"><p>Du sitzt im Kerker von <b>${esc(site.name || '?')}</b>, gefangen von ${esc(wer)}. Solange du hier sitzt, kannst du nichts tun. Dein Gefolge und deine Banner warten in ${esc(homeName())} und halten dort Wache.</p></div>
    <div class="action"><div><b>Freikaufen</b><p>Lösegeld: ${fmt(k.ransom)} Gold, es geht an ${esc(wer)}. Dein Verwalter zahlt aus der Burgkasse (${fmt(G.s.gold)} Gold).</p></div><button class="btn primary" data-act="kfrei"${G.s.gold < k.ransom ? ' disabled' : ''}>${fmt(k.ransom)} Gold</button></div>
    <div class="action"><div><b>Abwarten</b><p>${esc(capFirst(wer))} kann dich jederzeit freilassen. Spätestens in ${std} Stunde${std === 1 ? '' : 'n'} lässt man dich laufen; jeden Morgen ergibt sich vielleicht eine Gelegenheit zur Flucht (etwa ${ch} %). Danach bringt man dich heim, und eine Minute lang kann dir niemand etwas anhaben.</p></div></div>`;
    return { title: 'Im Kerker', sub: `${site.name || ''} · gefangen von ${wer}`, tabs: [], body: mbody };
  }
  const body = `<div class="notice bad"><p>Du sitzt ${days ? `seit ${days} Tag${days === 1 ? '' : 'en'}` : 'seit heute'} im Kerker von <b>${esc(site.name || '?')}</b>, gefangen von ${esc(holderName(k.by, 'dat'))}. Solange du hier sitzt, kannst du nichts tun: kein Gefolge führen, nicht reisen, nicht kämpfen. Dein Gefolge wartet in ${esc(homeName())}.</p></div>
    <div class="action"><div><b>Freikaufen</b><p>Lösegeld: ${fmt(k.ransom)} Gold. Dein Verwalter zahlt aus der Burgkasse (${fmt(G.s.gold)} Gold).</p></div><button class="btn primary" data-act="kfrei"${G.s.gold < k.ransom ? ' disabled' : ''}>${fmt(k.ransom)} Gold</button></div>
    ${swp ? `<div class="action"><div><b>Austausch</b><p>Du hältst ${esc(swp.name)}. ${esc(capFirst(holderName(k.by)))} würden ihn gegen dich tauschen.</p></div><button class="btn" data-act="kswap">Tauschen</button></div>` : ''}
    ${G.mp ? `<p class="muted">Die Tage vergehen mit der Partie. Jeden Morgen ergibt sich vielleicht eine Gelegenheit zur Flucht (etwa ${ch} %).</p>`
    : `<div class="action"><div><b>Abwarten</b><p>Jeden Tag ergibt sich vielleicht eine Gelegenheit zur Flucht (etwa ${ch} %), und je länger du sitzt, desto eher findest du eine Lücke.</p></div><div class="btns"><button class="btn" data-act="kwait" data-d="1">Einen Tag</button><button class="btn" data-act="kwait" data-d="7">Eine Woche</button></div></div>`}`;
  return { title: 'Im Kerker', sub: `${site.name || ''} · gefangen von ${holderName(k.by, 'dat')}`, tabs: [], body };
}
const capRef = (d) => (d.k === 'gefaehrte' ? Number(d.r) : d.r);

// ---------------------------------------------------------------- Karte
// Laufende Ereignisse mit Richtung und „Hinreisen“
function eventTargets() {
  const out = [], p = G.s.player;
  const sg = G.siege;
  if (sg) {
    const st = siegeStatus();
    const own = isOwnSite(sg.site);
    const t = own || sg.stage === 'anmarsch' ? { x: sg.site.x, y: sg.site.y + 1 } : { x: sg.camp.x, y: sg.camp.y + 1.5 };
    out.push({ k: 'siege', t, camp: !own && sg.stage !== 'anmarsch', text: `<b>Belagerung von ${esc(st.name)}</b> (${{ anmarsch: 'Anmarsch', belagerung: 'Beschuss', sturm: 'Sturm' }[sg.stage]}), ${dirText(p, sg.site)}` });
  }
  // Laufende Messen (wirtschaft.js)
  for (const f of fairsNow()) out.push({ k: `fair_${f.site.id}`, t: { x: f.site.x, y: f.site.y + 1 }, site: f.site, text: `<b>${esc(f.name)}</b> in ${esc(f.site.name)}, ${dirText(p, f.site)}` });
  const tr = G.s.tourney;
  if (tr && !tr.done) {
    const host = G.world.sites.find((x) => x.id === tr.site);
    const when = tr.day === G.s.day ? 'heute' : tr.day === G.s.day + 1 ? 'morgen' : `am Tag ${tr.day}`;
    out.push({ k: 'tourney', t: { x: host.x, y: host.y + 0.6 }, site: host, text: `<b>${tourneyArt(tr) === 'reiter' ? 'Reiterspiele' : 'Turnier'} in ${esc(host.name)}</b> ${when}, ${dirText(p, host)}` });
  }
  return out;
}
function eventList() {
  const ev = eventTargets();
  if (!ev.length) return '';
  return `<div class="events">${ev.map((e) => `<div class="action"><div><p>${e.text}</p></div><button class="btn sm" data-act="goevent" data-k="${e.k}">Hinreisen</button></div>`).join('')}</div>`;
}

let mapView = null;
// zoom 1 zeigt die ganze Karte; bis 2,4 die Reiche, bis 6 die Grafschaften, darüber Orte, Herren und Heere (mapLod)
const MAP_ZOOM_MAX = 40;
const mapState = { zoom: 7, cx: null, cy: null, layer: 'auto', info: null };
const MAP_LAYERS = [['auto', 'Nach Zoom', 'Weit draußen die Reiche, näher die Grafschaften und Herrschaften von 1194'], ['reiche', 'Reiche', 'Die Königreiche und großen Machtbereiche um 1194'],
  ['grafschaften', 'Grafschaften', 'Grafschaften, Herzogtümer, Bistümer, Kronländer und Stadtrepubliken um 1194'], ['besitz', 'Besitz', 'Wer die Burgen und ihre Grafschaften im Spiel hält (Krieg und Abgaben)']];
const LOD_NAMES = ['', 'Reiche', 'Grafschaften', 'Orte, Herren und Heere'];
// Kärtchen zu einem Gebiet (Klick auf die Karte, solange keine Orte zu sehen sind)
function mapInfoHtml() {
  const g = mapState.info;
  if (!g) return '<p class="muted">Ein Klick auf ein Land zeigt, wer dort um 1194 herrscht. Ganz nah herangezoomt reist ein Klick zum Ort.</p>';
  const r = reichKurz(g.block);
  return `<div class="mapinfo-card"><div><b>${esc(g.name)}</b> <span class="muted">· ${esc(artName(g.art))} · ${esc(r.name)}</span></div>
    <div>Herr: <b>${esc(g.herr)}</b></div>${g.text ? `<p>${esc(g.text)}</p>` : ''}
    <div class="row"><button class="btn sm" data-act="mapgebiet">Heranzoomen</button><button class="btn sm" data-act="mapreise">Dorthin reisen</button></div></div>`;
}
// ---------------------------------------------------------------- Grafschaften
function ownerSwatch(o) { return `<span class="swatch" style="--c:${ownerColor(o)}"></span>`; }
function shireCard(id, withSeat = false) {
  const seat = G.world.sites.find((s) => s.id === id), sh = SHIRES[id], own = shireOwner(id);
  const places = shireSites(id).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const placeList = places.length ? places.map((s) => `${esc(s.name)} <span class="muted">(${esc(siteTypeName(s))})</span>`).join(', ') : 'keine weiteren Orte';
  const home = id === ((G.s && G.s.seat) || HOME_SHIRE);
  return `<div class="shire${home ? ' home' : ''}${own === 'spieler' ? ' mine' : ''}">
    <div class="shire-head"><b>${esc(sh.name)}</b>${withSeat && seat ? `<span class="muted">Sitz: ${esc(seat.name)}</span>` : ''}<span>${ownerSwatch(own)}Herr: ${esc(ownerName(own))}</span></div>
    <p>${esc(sh.text)}</p>
    <p class="muted">Orte: ${placeList}. Abgaben für den Herrn: ${shireTax(id)} Gold am Tag.</p>
    ${own === 'spieler' ? wegeZeile(id) : ''}
    ${seat && isHeld(seat) ? `<p class="goal">${esc(seat.name)}: ${esc(holdingLine(seat))}</p>` : ''}
    ${home && own !== 'spieler' && !G.s.seat ? `<p class="goal">Dein Erbe ${esc(homeName())} liegt in dieser Grafschaft. Erobere ${esc(seat ? seat.name : 'den Sitz')} zurück, dann gehört das West Riding dir.</p>` : ''}
  </div>`;
}
// Je Ort (strassen.js): welche Straßen abgehen, neue Straßen zu Nachbarorten, die Wege um den Ort ausbauen
function ortWegeView(site) {
  const von = strassenVon(site);
  let h = `<p class="lede">Von ${esc(site.name)} ${von.length === 1 ? 'führt eine Straße' : `führen ${von.length} Straßen`} ab${von.length ? `: nach ${esc(von.map((o) => o.name).join(', '))}` : ''}.</p>`;
  if (!ortEigen(site)) return h + '<div class="notice"><p>Straßen bauen und Wege ausbauen kannst du in deinen eigenen Grafschaften und um deine Burg.</p></div>';
  const info = ortWegBauInfo(site), st = info.stufe, km = Math.round(ORT_R * 0.2);
  const wirkung = (x) => `deine Leute dort ${Math.round((WEG_TEMPO[x] - 1) * 100)} % schneller, Überfälle ${Math.round((1 - WEG_SCHUTZ[x]) * 100)} % seltener`;
  h += `<h3>Wege um ${esc(site.name)}</h3><p class="meta">${begriff('Straßen', 'strassen')} im Umkreis von ${km} km: <b>${esc(WEG_STUFE[st])}</b>${st ? ` (${wirkung(st)})` : ''}</p>`;
  if (info.bau) h += `<p class="meta">Im Bau: ${esc(WEG_STUFE[info.bau.ziel])}, ${bauProzent(info.bau)} % geschafft, fertig in etwa ${bauRestTage(info.bau)} T. Der Bautrupp arbeitet sich von der Ortsmitte nach außen.</p>`;
  else if (st < 3 && info.kosten) {
    const k = info.kosten;
    h += `<div class="action"><div><b>Ausbauen zu ${esc(WEG_STUFE[st + 1])}</b><p>${k.km} km Wege rund um den Ort. Ein Bautrupp arbeitet sich von der Mitte nach außen, hinter ihm sieht man den neuen Belag: ${wirkung(st + 1)}. Gut ${k.tage} Tage, danach ${ORT_UNTERHALT[st + 1]} Gold Unterhalt am Tag.</p>${info.ok ? '' : `<p class="hint">${esc(info.why || '')}</p>`}</div><button class="btn" data-act="ortweg" data-o="${esc(site.id)}" ${info.ok ? '' : 'disabled'}>${k.gold} Gold, ${k.holz} Holz${k.stein ? `, ${k.stein} Stein` : ''}</button></div>`;
  }
  h += '<h3>Neue Straße bauen</h3>';
  for (const r of strassenImBau(site)) {
    const o = G.world.sites.find((x) => x.id === (r.a === site.id ? r.b : r.a));
    h += `<p class="meta">Im Bau: Straße nach ${esc(o ? o.name : '?')}, ${bauProzent(r)} % geschafft, fertig in etwa ${bauRestTage(r)} T.</p>`;
  }
  const ziele = strassenZiele(site, 3);
  if (!ziele.length) h += '<p class="muted">In jede Richtung führt schon eine Straße, oder kein Ort liegt nah genug.</p>';
  for (const z of ziele) {
    const why = strasseBauBlock(site, z.ziel);
    h += `<div class="action"><div><b>Nach ${esc(z.ziel.name)}</b><p>${esc(siteTypeName(z.ziel))} im ${esc(z.richtung)}, etwa ${z.km} km Weg, gut ${z.tage} Tage Bauzeit${z.trupps > 1 ? ' mit zwei Trupps, einer von jedem Ende' : ''}. Holz kommt aus dem Burglager.</p>${why ? `<p class="hint">${esc(why)}</p>` : ''}</div><button class="btn" data-act="strbau" data-o="${esc(site.id)}" data-z="${esc(z.ziel.id)}" ${why ? 'disabled' : ''}>${z.gold} Gold, ${z.holz} Holz</button></div>`;
  }
  return h;
}

// Straßen einer eigenen Grafschaft ausbauen (strassen.js)
function wegeZeile(id) {
  const info = wegBauInfo(id), st = info.stufe;
  const wirkung = (s) => `deine Leute auf der Straße ${Math.round((WEG_TEMPO[s] - 1) * 100)} % schneller, Überfälle ${Math.round((1 - WEG_SCHUTZ[s]) * 100)} % seltener, Wegegeld ${wegZoll(id, s)} Gold, Unterhalt ${WEG_UNTERHALT[s]} Gold am Tag${WEG_NEU[s] ? `, bis zu ${WEG_NEU[s]} neue Verbindungen zwischen den Orten` : ''}`;
  const jetzt = st ? `<b>${esc(WEG_STUFE[st])}</b> (${wirkung(st)})` : esc(WEG_STUFE[0]);
  let knopf = '';
  if (info.bau) knopf = `<p class="meta">Im Bau: ${esc(WEG_STUFE[info.bau.ziel])}, ${bauProzent(info.bau)} % geschafft, fertig in etwa ${bauRestTage(info.bau)} T.</p>`;
  else if (st < 3 && info.kosten) {
    const k = info.kosten;
    knopf = `<div class="row"><button class="btn sm" data-act="wegbau" data-id="${esc(id)}" title="${esc(`${k.km} km Straße, ${k.trupps === 1 ? 'ein Bautrupp' : `${k.trupps} Bautrupps`}, die Bauern helfen im Frondienst. Danach: ${wirkung(st + 1)}`)}" ${info.ok ? '' : 'disabled'}>Ausbauen zu ${esc(WEG_STUFE[st + 1])}: ${k.gold} Gold, ${k.holz} Holz${k.stein ? `, ${k.stein} Stein` : ''}, gut ${k.tage} Tage</button></div>${info.ok ? '' : `<p class="hint">${esc(info.why || '')}</p>`}`;
  }
  return `<p class="meta">${begriff('Straßen', 'strassen')}: ${jetzt}</p>${knopf}`;
}
function shiresList() {
  const realmRank = { en: 0, wa: 1, sc: 2, ir: 3, nd: 4, fr: 5, fl: 6, aq: 7, ok: 8, rh: 9, ko: 10, de: 11, dk: 12, pl: 13, pr: 14, nl: 15, se: 16, no: 17, at: 18, ch: 19, hu: 20,
    it: 21, si: 22, ka: 23, le: 24, ar: 25, na: 26, pt: 27, an: 28 };
  const ids = Object.keys(SHIRES).filter((id) => G.world.sites.some((s) => s.id === id));
  const seatOf = (id) => G.world.sites.find((s) => s.id === id);
  ids.sort((a, b) => (a === HOME_SHIRE ? -1 : b === HOME_SHIRE ? 1 : 0) || (shireOwner(a) === 'spieler' ? -1 : 0) - (shireOwner(b) === 'spieler' ? -1 : 0) || realmRank[seatOf(a).realm] - realmRank[seatOf(b).realm] || SHIRES[a].name.localeCompare(SHIRES[b].name, 'de'));
  return `<div class="shires">${ids.map((id) => shireCard(id, true)).join('')}</div>`;
}
function homeShireNote() {
  // Mehrspieler: Die Grafschaft gehört dir mit ihrer Burg, einen Vogt gibt es nicht
  const own = seatSite();
  if (own) return SHIRES[own.id] ? shireCard(own.id) : '';
  if (shireOwner(HOME_SHIRE) === 'spieler') return '';
  const seat = G.world.sites.find((s) => s.id === HOME_SHIRE);
  return `<div class="notice"><p>${esc(homeName())} liegt in der Grafschaft <b>${esc(SHIRES[HOME_SHIRE].name)}</b>. Ihr Sitz ${esc(seat ? seat.name : '')} ist ${esc(ownerPhrase(shireOwner(HOME_SHIRE)))}, und Prinz Johns Vogt verlangt Abgaben von dir. Erobere die Burg zurück, dann gehören dir die Grafschaft, ihre Abgaben und ihre Wolle.</p></div>`;
}

// Warenbilder: WAREN_BILD steht in data.js (auch für die Zunftschilder der eigenen Betriebe in render.js)
function wareIcon(g) { return WAREN_BILD[g] ? `<img class="ware-bild" src="${WAREN_BILD[g]}" alt="" loading="lazy">` : '<span class="ware-bild"></span>'; }

// ---------------------------------------------------------------- Herren und Lehen (herrpolitik.js, lehen.js)
// Jeder Herr der Karte 1194 hält Land (Burgbezirke) als Lehen seines Königs, hat eine Hausmacht aus seinem Einkommen
// und ein Verhältnis zu dir. Die Audienz an seinem Sitz ersetzt die der sechs Barone bis 0.8.42.
const HV_STUFE = ['', 'kleiner Herr', 'Graf', 'großer Fürst'];
const hvSite = (id) => G.world.sites.find((s) => s.id === id) || null;
// Wer einen Ort als Lehen hält, wenn es nicht die Partei selbst ist (Kopfzeile der Orts-Tafel)
function hvLehen(site) {
  const h = ortHalter(site);
  if (!isHerrHalter(h) || !herrDa(h)) return '';
  return ` · Lehen von <b>${esc(capFirst(halterName(h)))}</b>`;
}
function hvAmt(l) {
  const s = hvSite(l.seat), sn = s ? s.name : '';
  if (l.kind === 'abt') return `Abt, Herr von ${l.gebietName || sn}`;
  if (l.kind === 'bischof') return `${l.title} in ${sn}`;
  if (l.kind === 'sheriff') return `der Mann des Königs in ${l.gebietName}`;
  return `${l.female ? 'Herrin' : 'Herr'} von ${l.gebietName || sn}`;
}
// Eine Zeile je Herr (Reiter „Herren und Lehen“)
function hvZeile(l) {
  const id = l.id, o = herrState(l), k = herrKasse(l), s = hvSite(l.seat), p = herrPol(id);
  const nm = capFirst(herrDisplayName(l, o)), bez = herrBezirke(l);
  const cls = herrInFehde(id) ? 'bad' : herrBund(id) || herrVasallVonDir(id) ? 'good' : '';
  const wap = G.herrWappen ? G.herrWappen(l, o) : null;
  const zug = p.march ? ` · zieht gegen ${esc((hvSite(p.march.target) || {}).name || 'dich')}` : '';
  const gef = herrGefangen(id) ? ' · in deiner Gefangenschaft' : '';
  const haus = hausText(l);
  return `<div class="baron">
      <span class="arms-mini">${wap ? armsSVG(wap, 28, nm) : ''}</span>
      <div class="baron-main">
        <div class="baron-head"><b>${esc(nm)}${wesenPunkt(herrWesen(l), `l:${id}`)}</b><span class="muted">${esc(hvAmt(l))}${s ? ` · Sitz ${esc(s.name)}` : ''}</span><span class="baronrel ${cls}">${esc(herrStatus(id))}</span></div>
        <div class="baron-facts">${herrGeistlich(l) ? 'Kirchenfürst' : esc(HV_STUFE[herrStufe(l)])} · ${k.men} Mann · etwa ${fmt(herrEinkommen(l))} Gold am Tag · ${bez.length ? `${bez.length} Burgbezirk${bez.length === 1 ? '' : 'e'}` : 'kein Burgbezirk'} · ${esc(herrLehnsText(l))}${zug}${gef}</div>
        ${haus ? `<div class="baron-facts">${esc(haus)}</div>` : ''}
      </div>
      <button class="btn sm" data-act="herrgo" data-b="${esc(id)}">Hinreisen</button>
    </div>`;
}
function herrenView() {
  const pl = G.s.player, d = difficulty();
  const lebend = herren().filter((l) => herrDa(l.id));
  const vas = meineVasallen(), bund = meineVerbuendeten(), fehde = lebend.filter((l) => herrInFehde(l.id));
  const schon = new Set([...vas, ...bund, ...fehde].map((l) => l.id));
  const nah = lebend.filter((l) => !schon.has(l.id)).map((l) => { const s = hvSite(l.seat); return { l, d: s ? Math.hypot(s.x - pl.x, s.y - pl.y) : Infinity }; })
    .sort((a, b) => a.d - b.d).slice(0, 12).map((x) => x.l);
  const block = (titel, list, leer) => `<h3>${titel}</h3>${list.length ? `<div class="barons">${list.map(hvZeile).join('')}</div>` : `<p class="muted">${leer}</p>`}`;
  const a = allegiance();
  const eid = a && ALLEGIANCE[a] ? `<p>Du hast <b>${esc(ALLEGIANCE[a].name)}</b> den Treueid geschworen. ${vasallenVon(a).length} Herren halten ihr Land von ${esc(ALLEGIANCE[a].name)}.</p>` : '<p>Noch hast du niemandem den Treueid geschworen: Du bist frei und keinem König Heerfolge schuldig.</p>';
  return `<div class="notice"><p><b>Schwierigkeit: ${esc(d.name)}.</b> ${esc(d.text)}</p>${eid}</div>
    ${hvHeerfolge(vas)}
    ${hvBitten()}
    ${block('Deine Vasallen', vas, 'Noch hält niemand sein Land von dir. Nimmst du einem Herrn eine Burg, beugt er das Knie und wird dein Vasall: Er zahlt Tribut und schickt Männer.')}
    ${block('Deine Verbündeten', bund, 'Du hast mit keinem Herrn ein Bündnis. Ab einem freundlichen Verhältnis schlägt mancher ein (Audienz an seinem Sitz).')}
    ${block('In Fehde mit dir', fehde, 'Kein Herr liegt mit dir in Fehde.')}
    ${block('Herren in deiner Nähe', nah, 'In deiner Nähe sitzt kein Herr.')}
    ${hvLage()}
    <p class="hint">Besuche einen Herrn an seinem Sitz (E an seiner Burg, Halle oder Stadt): Dort kannst du ihm Geschenke machen, ein Fest geben, ihn zum Zweikampf fordern, ein Bündnis schließen, um ein Kind seines Hauses werben, ihm die Fehde ansagen oder Sühne zahlen. Wie er antwortet, hängt von seinem Wesen ab. Seine Hausmacht wächst mit seinem Land: Wer mehr Burgbezirke hält, kann mehr Männer besolden.</p>`;
}
// Bitten der Herren um Beistand (herrsinn.js)
function hvBitten() {
  const out = [];
  for (const id of Object.keys(G.s.hPol || {})) {
    const b = herrBitte(id), l = herrById(id);
    if (!b || !l) continue;
    const why = bitteBlock(id), nm = capFirst(herrDisplayName(l)), feind = herrById(b.gegen);
    out.push(`<div class="action"><div><b>${esc(nm)} bittet um Beistand</b><p>Gegen ${esc(feind ? herrDisplayName(feind) : 'seinen Feind')}. Sagst du ${l.female ? 'ihrem' : 'seinem'} Feind die Fehde an, ${b.gold >= 10 ? `zahlt ${l.female ? 'sie' : 'er'} dir ${fmt(b.gold)} Gold` : `steht ${l.female ? 'sie' : 'er'} in deiner Schuld`}. Die Bitte gilt bis Tag ${b.until}.</p></div>
      <div class="row"><button class="btn" data-act="bitteja" data-b="${esc(id)}" ${why ? `disabled title="${esc(why)}"` : ''}>Beistand zusagen</button><button class="btn" data-act="bittenein" data-b="${esc(id)}">Ablehnen</button></div></div>`);
  }
  return out.length ? `<h3${tipAttr('haeuser')}>Bitten der Herren</h3>${out.join('')}` : '';
}
// Was zwischen den Herren geschieht (haeuser.js): Heerzüge, Heiraten, Erbfälle, Bündnisse, Aufstände
function hvLage() {
  const home = castleSite(), list = lageImLand(home ? home.realm : null, 10);
  return `<h3${tipAttr('haeuser')}>Lage im Land</h3>${list.length ? `<ul class="warnews">${list.map((e) => `<li><span class="muted">Tag ${e.day}:</span> ${esc(e.t)}</li>`).join('')}</ul>` : '<p class="muted">Von den Herren hört man gerade nichts Neues: keine Heerzüge, keine Hochzeiten, keine Erbfälle.</p>'}`;
}
// Heerfolge (heerfolge.js): Ladung deines Herrschers, sein Heerbann, deine Vasallen rufen
function hvHeerfolge(vas) {
  const a = allegiance(), L = ladung(), c = ladungCmd(), out = [];
  const btn = (act, label, why, cls = '') => `<button class="btn ${cls}" data-act="${act}" ${why ? `disabled title="${esc(why)}"` : ''}>${label}</button>`;
  if (L && L.st === 'offen') {
    out.push(`<div class="notice warn"><p><b${tipAttr('heerfolge')}>Ladung zum Heerbann.</b> Stoße bis Tag ${L.until} mit mindestens ${L.men} Mann zu ${c ? esc(cmdName(c, 'dat')) : 'dem Heerführer deines Herrn'}${c ? ` (${esc(dirText(G.s.player, c))})` : ''}. Du hast ${hfMeineLeute()} Mann im Feld. Oder zahle ${fmt(schildgeld())} Gold Schildgeld. Bleibst du aus, verlierst du Ansehen; beim dritten Mal entzieht dir dein Herr seine Huld.</p>
      <div class="row">${c ? `<button class="btn" data-act="cmdgo" data-x="${Math.round(c.x)}" data-y="${Math.round(c.y)}">Hinreisen</button>` : ''}${btn('ladungan', 'Antreten', antretenBlock())}${btn('ladunggeld', `Schildgeld (${fmt(schildgeld())})`, schildgeldBlock())}</div></div>`);
  } else if (L && L.st === 'dabei') {
    out.push(`<div class="notice good"><p><b>Heerfolge.</b> Du stehst mit deinen Männern ${c ? `bei ${esc(cmdName(c, 'dat'))}` : 'bei deinem Herrn'} im Feld, bis Tag ${L.dienstBis}.</p></div>`);
  } else if (a) {
    const h = Object.keys(HOSTS).find((x) => hfHerrscher(x) === a && aufgebotVon(x));
    const rec = h && aufgebotVon(h);
    out.push(`<p class="muted"${tipAttr('heerfolge')}>Ruft dein Herr den Heerbann, schuldest du ihm ${hfSchuld()} Mann für einige Tage im Feld oder Schildgeld.${rec ? ` Gerade stehen ${rec.men} Mann seiner Vasallen im Feld, bis Tag ${rec.until}.` : ''}</p>`);
  }
  if (vas.length) {
    const frei = vas.filter((l) => !vasallenRufBlock(l)).length, da = lehnsleuteBeiDir();
    out.push(`<div class="action"><div><b>Deine Vasallen aufbieten</b><p>Jeder Vasall schickt dir die Hälfte seiner Hausmacht (bis ${12} Mann) für ${HF_TAGE} Tage in deine Banner, ohne Sold. Wer dir grollt, findet Ausreden. ${frei} von ${vas.length} können kommen.${da ? ` Jetzt stehen ${da} Lehnsleute bei dir.` : ''}</p></div>${btn('vasruf', 'Aufbieten', frei ? null : 'Gerade kann keiner deiner Vasallen Leute schicken.')}</div>`);
  }
  return out.length ? `<h3>Heerfolge</h3>${out.join('')}` : '';
}
// Audienz an seinem Sitz
function hvAudienz(site, l) {
  const id = l.id, o = herrState(l), p = herrPol(id), k = herrKasse(l);
  const nm = herrDisplayName(l, o), Nm = capFirst(nm), er = l.female ? 'sie' : 'er', ihn = l.female ? 'sie' : 'ihn', sein = l.female ? 'ihrem' : 'seinem';
  const w = herrWesen(l), wk = `l:${id}`;
  // Eine Audienz ist eine Begegnung: Wer ihn öfter besucht, durchschaut ihn (wesen.js)
  wesenBegegnung(wk, 0.75, Nm, w);
  const geist = herrGeistlich(l), fehde = herrInFehde(id), rel = herrHeldRel(id), vas = herrVasallVonDir(id), bund = herrBund(id);
  const btn = (act, label, why, cls = '') => `<button class="btn ${cls}" data-act="${act}" data-b="${esc(id)}" ${why ? `disabled title="${esc(why)}"` : ''}>${esc(label)}</button>`;
  const wap = G.herrWappen ? G.herrWappen(l, o) : null;
  const bez = herrBezirke(l), burgen = herrBurgen(l), part = herrPartei(l);
  const offer = fehde && p.offer && p.offer.until >= G.s.day ? p.offer : null;
  const cls = fehde ? ' bad' : bund || vas ? ' good' : '';
  return `<h3>Audienz bei ${esc(nm)}</h3>
    <div class="notice${cls}">
      <div class="baron-audience">${wap ? `<span class="arms-mini">${armsSVG(wap, 44, Nm)}</span>` : ''}<p>${esc(Nm)}, ${esc(hvAmt(l))}${geist ? '' : `, ${esc(HV_STUFE[herrStufe(l)])}`}.</p></div>
      <dl class="facts">
        <dt>Verhältnis zu dir</dt><dd>${esc(herrStatus(id))} (${rel > 0 ? '+' : ''}${rel})</dd>
        <dt>Lehen</dt><dd>${esc(capFirst(herrLehnsText(l)))}${part && FACTIONS[part] ? ` · ${swatch(part)}${esc(FACTIONS[part].short)}` : ''}</dd>
        <dt>Land</dt><dd>${bez.length ? esc(bez.join(', ')) : 'kein Burgbezirk'}${burgen.length ? ` · ${burgen.length} Burg${burgen.length === 1 ? '' : 'en'}` : ''} · ${halterOrte(id).length} Orte</dd>
        ${hausText(l) ? `<dt${tipAttr('haeuser')}>Haus</dt><dd>${esc(capFirst(hausText(l)))}</dd>` : ''}
        <dt${tipAttr('hausmacht')}>Hausmacht</dt><dd>${k.men} Mann · etwa ${fmt(herrEinkommen(l))} Gold am Tag${vas ? ' (ein Viertel davon als Tribut an dich)' : ''}, davon Sold ${fmt(Math.round(k.men * LH_SOLD))}${wesenBekannt(`l:${id}`) ? ` · Schatz etwa ${fmt(Math.round(k.gold / 10) * 10)} Gold` : ''}</dd>
        <dt>Wesen</dt><dd>${wesenPunkt(w, wk)}${esc(wesenText(w, wk, { sie: !!l.female }))}</dd>
      </dl>
    </div>
    ${wesenBekannt(wk) ? '' : `<div class="action"><div><b>Kundschafter (${KUNDSCHAFTER_PREIS} Gold)</b><p>Er hört sich an ${sein} Hof und in ${sein} Lager um. Danach weißt du, wie ${er} denkt und womit man ${ihn} gewinnt.</p></div>${btn('herrspy', 'Aushorchen', kundschafterBlock(wk))}</div>`}
    ${offer ? `<div class="action"><div><b>Friedensangebot</b><p>${offer.gold > 0 ? `${esc(Nm)} zahlt dir ${fmt(offer.gold)} Gold` : offer.gold < 0 ? `${esc(Nm)} will ${fmt(-offer.gold)} Gold` : 'Ohne Sühne und ohne Tribut'}, wenn die Fehde endet. Das Angebot gilt bis Tag ${offer.until}.</p></div>${btn('herrangebot', 'Annehmen', angebotBlock(id))}</div>` : ''}
    <div class="action"><div><b>Geschenk (${HERR_GABE} Gold)</b><p>Silber, ein guter Falke, ein Fass Wein: Das Verhältnis steigt, je nach Wesen mehr oder weniger. Einmal am Tag.</p></div>${btn('herrgabe', 'Schenken', gabeBlock(id))}</div>
    <div class="action"><div><b>Fest zu ${l.female ? 'ihren' : 'seinen'} Ehren (${HERR_FEST} Gold)</b><p>Spielleute, Braten, Wein und ein Lanzenstechen im Hof. Wer gern gesehen wird, vergisst dabei manchen Streit; andere finden es verschwendet. Einmal in der Woche.</p></div>${btn('herrfest', 'Fest ausrichten', festBlock(id))}</div>
    ${geist ? '' : `<div class="action"><div><b>Zweikampf</b><p>Ein Waffengang mit stumpfen Waffen vor ${sein} Hof (Aussicht etwa ${Math.round(duellChance(id) * 100)} %). Mancher Herr achtet nur den, der ihn bezwingt${fehde ? '; in der Fehde gilt der Sieg manchem als Gottesurteil' : ''}. Wer unterliegt, trägt Prellungen davon.</p></div>${btn('herrduell', 'Fordern', duellBlock(id), 'danger')}</div>`}
    ${geist || vas ? '' : bund ? `<div class="action"><div><b>Bündnis kündigen</b><p>Ihr seid verbündet. Kündigst du, kühlt das Verhältnis ab (−15), und du darfst ${sein === 'ihrem' ? 'ihre' : 'seine'} Burgen wieder belagern.</p></div>${btn('herrkuend', 'Kündigen', null)}</div>`
      : `<div class="action"><div><b>Bündnis anbieten</b><p>Ab einem Verhältnis von etwa ${bundNoetig(id)}: ${capFirst(er)} schickt Männer, wenn du eine Burg belagerst, und sagt dir keine Fehde an.</p></div>${btn('herrbund', 'Bündnis', bundBlock(id))}</div>`}
    ${fehde ? `<div class="action"><div><b>Sühne zahlen</b><p>${esc(Nm)} verlangt ${fmt(herrSuehnePreis(id))} Gold. Oder du nimmst ${l.female ? 'ihre' : 'seine'} Burg: Dann zahlt ${er} Lösegeld und wird dein Vasall.</p></div>${btn('herrfrieden', 'Sühne zahlen', friedenBlock(id))}</div>`
      : geist || vas ? '' : `<div class="action"><div><b>Fehde ansagen</b><p>Dann darfst du ${l.female ? 'ihre' : 'seine'} Burgen belagern, ohne als Räuber zu gelten. ${capFirst(er)} wird ${sein === 'ihrem' ? 'ihrerseits' : 'seinerseits'} mit ${sein === 'ihrem' ? 'ihrer' : 'seiner'} Hausmacht gegen deine Burgen ziehen.</p></div>${btn('herrfehde', 'Fehde', fehdeBlock(id), 'danger')}</div>`}
    ${hvFamilie(l)}`;
}

// ---------------------------------------------------------------- Krieg (war.js)
// Die Heerführer der Parteien (heerfuehrer.js): Name, Mannstärke, was sie gerade tun, wo sie stehen
function cmdRows(hosts) {
  const all = commanders();
  return hosts.map((h) => {
    const H = HOSTS[h];
    const rows = all.filter((c) => c.host === h).map((c) => {
      const l = leaderDef(c.id), off = c.st === 'gefangen';
      const fill = Math.round((c.men / MEN_MAX) * 100);
      const cw = cmdWesen(c.id), ck = `h:${c.id}`;
      return `<div class="cmdrow${off ? ' off' : ''}" title="${esc(l.text)} ${esc(wesenText(cw, ck))}">
        <div class="cmdmain"><b>${esc(cmdName(c))}${wesenPunkt(cw, ck)}</b> <span class="muted">${esc(TRAITS[l.trait].name)}${wesenBekannt(ck) ? ` · ${esc(wesenName(cw))}` : ''}</span>
          <p>${esc(statusText(c))}${off ? '' : ` · ${dirText(G.s.player, c)}`}${c.lehn ? ` · davon ${c.lehn} Lehnsleute` : ''}${c.wins || c.losses ? ` · ${c.wins || 0} Siege, ${c.losses || 0} Niederlagen` : ''}</p></div>
        <div class="cmdmen" aria-label="${c.men} von ${MEN_MAX} Mann"><span class="cmdbar"><i style="width:${fill}%;background:${FACTIONS[H.faction].color}"></i></span><span>${c.men}</span></div>
        <button class="btn sm" data-act="cmdgo" data-x="${Math.round(c.x)}" data-y="${Math.round(c.y)}" ${off ? 'disabled' : ''}>Hinreisen</button>
        ${wesenBekannt(ck) ? '' : `<button class="btn sm" data-act="cmdspy" data-c="${c.id}" ${kundschafterBlock(ck) ? `disabled title="${esc(kundschafterBlock(ck))}"` : `title="Ein Kundschafter hört sich in seinem Lager um (${KUNDSCHAFTER_PREIS} Gold)"`}>Aushorchen</button>`}
      </div>`;
    }).join('');
    return `<div class="cmdhost"><div class="warside"><span class="swatch" style="--c:${FACTIONS[H.faction].color}"></span><b>${esc(H.title)}</b>${kroneZeile(h)}</div>${rows}</div>`;
  }).join('');
}

// Kronkasse (lehen.js): Einnahmen aus Krongut, Lehnszins und Zöllen gegen den Sold der Heerführer
function kroneZeile(h) {
  if (G.mp && G.mp.role === 'guest') return '';
  const K = kroneKasse(h), e = kroneEinkommen(h), sold = kronSold(h);
  const tip = `Krongut ${e.gut}, Lehnszins von ${e.vas} Vasallen ${e.zins}, Zölle und Münze ${e.grund} Gold am Tag. Sold der Heerführer ${sold} Gold am Tag.`;
  return ` <span class="muted" title="${esc(tip)}"${tipAttr('kronkasse')}>· Kronkasse ${fmt(Math.round(K.gold))} Gold, ${e.sum >= sold ? '+' : ''}${fmt(e.sum - sold)} am Tag</span>${K.pleite ? ' <span class="neg">· leer: Es wird nicht geworben, Leute laufen fort</span>' : ''}`;
}
function warView() {
  const w = war(), a = allegiance();
  // Kriegsschauplätze ohne Burgen in dieser Welt (die kleine Kampagne hat nur England und Wales) entfallen
  const theaters = THEATER_IDS.filter((th) => theaterSeats(th).length).map((th) => {
    const T = THEATERS[th], sides = Object.keys(T.sides);
    const st = sides.map((sd) => sideStrength(th, sd)), tot = st.reduce((x, y) => x + y, 0) || 1;
    const rows = sides.map((sd, k) => {
      const g = goalProgress(th, sd), mo = w.morale[sd] || 0;
      return `<div class="warside"><span class="swatch" style="--c:${sideColor(th, sd)}"></span><b>${esc(sideTitle(th, sd))}</b><span class="muted">${g.have} von ${g.of} Zielburgen · Stärke ${st[k]}${mo ? ` · Kriegsglück ${mo > 0 ? '+' : ''}${mo}` : ''}${a === sd ? ' · <b>deine Seite</b>' : ''}</span></div>`;
    }).join('');
    const bar = `<div class="warbar" role="img" aria-label="Kräfteverhältnis">${sides.map((sd, k) => `<span style="width:${(st[k] / tot) * 100}%;background:${sideColor(th, sd)}"></span>`).join('')}</div>`;
    const seats = theaterSeats(th).map((s) => { const sd = sideOfSeat(th, s), own = shireOwner(s.id); return `<span class="seat">${ownerSwatch(own)}${esc(s.name)}${sd ? '' : own === 'spieler' ? ' <span class="muted">(dein, ohne Treueid)</span>' : ''}</span>`; }).join('');
    // Feldzüge aus älteren Spielständen, die noch unterwegs sind
    const camps = w.campaigns.filter((c) => c.th === th).map((c) => {
      const t = siteById(c.target);
      return `<div class="action"><div><b>${esc(GROUP_TYPES[c.army].nom)}</b><p>zieht gegen ${esc(t.name)} (${esc(shireName(c.target))}), Ankunft Tag ${c.arrive}. ${dirText(G.s.player, t)}.</p></div><button class="btn sm" data-act="wargo" data-s="${t.id}">Hinreisen</button></div>`;
    }).join('') + cmdRows(HOST_IDS.filter((h) => HOSTS[h].th === th));
    const end = warEnded(th);
    const goal = th === 'england' ? 'Ziel: alle Grafschaften Englands und Wales' : 'Ziel: Caen, Falaise, Évreux, Gisors, Chinon und Loches';
    return `<article class="theater"><header><h3>${esc(T.name)}</h3><span class="muted">${esc(goal)}</span></header>
      ${bar}${rows}
      <p class="seats">${seats}</p>
      ${end ? `<p class="goal">Entschieden: ${esc(sideTitle(th, end))} ${th === 'england' ? 'hält ganz England' : 'hält die Normandie und die Touraine'}. Verliert die Seite eine Burg, geht der Krieg weiter.</p>` : ''}
      ${camps || '<p class="muted">Gerade ist hier kein Heer unterwegs.</p>'}
    </article>`;
  }).join('') + (G.world.england ? '' : `<article class="theater"><header><h3>Weitere Kriegsherren</h3><span class="muted">Schottland, Irland, das Reich, Dänemark, Polen und das Baltikum</span></header>
      ${cmdRows(HOST_IDS.filter((h) => !HOSTS[h].th))}</article>`);
  // Geschworen wird den Herren deines Landes (war.js, oathChoices): in England Richard oder Johann, in Polen Krakau
  // oder Mieszko, in Dänemark König Knut ...
  let oath;
  const choices = oathChoices(), war2 = a && isWarSide(a);
  if (a) {
    const sup = supportActive();
    oath = `<div class="notice good"><p>Du hast <b>${esc(ALLEGIANCE[a].name)}</b> den Treueid geschworen. ${war2 ? `Deine Grafschaften zählen für ihn${a === 'john' ? ' (in England)' : ''}, seine Feinde ziehen auch gegen deine Burgen, und dein Ruhm stärkt seine Seite.` : 'Seine Leute sehen dich gern, seine Feinde sind die deinen, und mit Heerfolge stärkst du seine Heerführer.'}</p></div>
      <div class="action"><div><b>Heerfolge leisten</b><p>Söldner und Gold für ${esc(ALLEGIANCE[a].name)}: ${war2 ? 'Eine Woche lang kämpft seine Seite stärker (+20).' : '40 Mann stoßen zu seinen Heerführern, am meisten zum schwächsten.'}${sup ? ` Deine Männer stehen noch bis Tag ${sup.until} im Feld.` : ''}</p></div><button class="btn primary" data-act="warsupport" ${sup || G.s.gold < supportCost() ? 'disabled' : ''}>${fmt(supportCost())} Gold</button></div>
      ${choices.filter((k) => k !== a).map((k) => `<div class="action"><div><b>Eid brechen, zu ${esc(ALLEGIANCE[k].name)} wechseln</b><p>Ruhm −20, Ansehen bei deinen bisherigen Freunden −30.</p></div><button class="btn danger" data-act="warswear" data-side="${k}">Wechseln</button></div>`).join('')}`;
  } else {
    const intro = choices.some(isWarSide) && ['richard', 'john'].every((k) => choices.includes(k))
      ? 'Noch hast du niemandem die Treue geschworen. Ohne Eid zählen deine Grafschaften für keine Seite, und keine Seite kann ohne sie ganz England einen.'
      : choices.length > 1 ? `Noch hast du niemandem die Treue geschworen. In ${oathLand()} streiten ${choices.map((k) => oathNom(k)).join(' und ')} um die Herrschaft; schwören kannst du einem von ihnen.`
      : `Noch hast du niemandem die Treue geschworen. In ${oathLand()} ist ${oathNom(choices[0])} Herr des Landes.`;
    oath = `<p>${esc(intro)}</p>
      ${choices.map((k) => [k, ALLEGIANCE[k]]).map(([k, al]) => `<div class="action"><div><b>Treueid: ${esc(al.name)}</b><p>${esc(al.text)} Ansehen: ${Object.entries(al.rep).map(([f, v]) => `${FACTIONS[f].short} ${v > 0 ? '+' : ''}${v}`).join(', ')}.</p></div><button class="btn primary" data-act="warswear" data-side="${k}">Schwören</button></div>`).join('')}`;
  }
  // Mehrspieler: wem die anderen Menschen geschworen haben (jeder nur einem Herrn)
  if (G.mp) {
    const mine = G.mp.seat ? `p:${G.mp.seat}` : null;
    const others = Object.entries(humanOaths()).filter(([k, h]) => k !== mine && h && ALLEGIANCE[h.side]).map(([k, h]) => {
      const info = G.mpSeatInfo ? G.mpSeatInfo(k.slice(2)) : null;
      return `<li>${esc(info ? info.name : k.slice(2))} hat ${esc(ALLEGIANCE[h.side].name)} den Treueid geschworen${h.side === a ? ' (wie du)' : ''}.</li>`;
    }).join('');
    oath += others ? `<ul class="warnews">${others}</ul>` : '<p class="muted">Von deinen Mitspielern hat noch keiner einen Treueid geschworen.</p>';
  }
  const news = w.log.slice(-10).reverse().map((e) => `<li><span class="muted">Tag ${e.day}</span> ${esc(e.text.replace(/^Kriegsnachricht: /, ''))}</li>`).join('');
  return `<div class="theaters">${theaters}</div>
    <h3>Deine Rolle</h3>${oath}
    <h3>Kriegsnachrichten</h3>${news ? `<ul class="warnews">${news}</ul>` : '<p class="muted">Noch ist es ruhig.</p>'}`;
}

const MAP_TABS = [['map', 'Karte'], ['krieg', 'Krieg'], ['grafschaften', 'Grafschaften'], ['herren', 'Herren und Lehen']];
const mapTabs = () => MAP_TABS;
// Mehrspieler: Diplomatie mit den anderen Menschen (pvp.js)
const PVP_TEXT = {
  frieden: 'Ihr lasst einander in Ruhe. Weder ihr noch euer Gefolge greift den anderen an.',
  fehde: 'Ihr dürft einander angreifen, Held gegen Held und Gefolge gegen Gefolge. Wer fällt, verliert einen Teil seines Goldes und erwacht in seiner Burg.',
  buendnis: 'Ihr seid verbündet. Kündigt einer das Bündnis, gilt wieder Frieden.',
};
function pvpView() {
  const list = pvpPlayers();
  if (!list.length) return '<p class="muted">Gerade ist niemand sonst in der Partie.</p>';
  const rows = list.map((p) => {
    const btn = (act, label, cls = '', extra = '') => `<button class="btn sm ${cls}" data-act="${act}" data-seat="${esc(p.seat)}"${extra}>${esc(label)}</button>`;
    const acts = [];
    if (p.offer) acts.push(btn('pvpja', p.offer === 'frieden' ? 'Frieden annehmen' : 'Bündnis annehmen', 'primary'), btn('pvpnein', 'Ablehnen'));
    if (p.st === 'fehde') acts.push(btn('pvpfrieden', 'Frieden anbieten', 'primary'));
    else acts.push(btn('pvpfehde', 'Fehde erklären', 'danger'));
    if (p.st === 'frieden' && p.offer !== 'buendnis') acts.push(btn('pvpbund', 'Bündnis anbieten'));
    if (p.st === 'buendnis') acts.push(btn('pvplos', 'Bündnis kündigen'));
    const gifts = GIFTS.map((g) => `<button class="btn sm" data-act="pvpgold" data-seat="${esc(p.seat)}" data-g="${g}" ${G.s.gold >= g ? '' : 'disabled'}>${g} Gold</button>`).join('');
    return `<div class="baron pvp ${p.st}">
      <span class="arms-mini">${p.arms ? armsSVG(p.arms, 28, p.name) : `<span class="dot" style="background:${esc(p.color || '#888')}"></span>`}</span>
      <div class="baron-main">
        <div class="baron-head"><b>${esc(p.name)}</b><span class="muted">${esc(seatName(p.seat))}</span><span class="baronrel ${p.st === 'fehde' ? 'bad' : p.st === 'buendnis' ? 'good' : ''}">${esc(PVP_NAMES[p.st])}${p.since ? ` seit Tag ${p.since}` : ''}</span></div>
        <div class="baron-facts">${esc(PVP_TEXT[p.st])}${p.offer ? ` <b>${esc(p.name)} bietet dir ${p.offer === 'frieden' ? 'Frieden' : 'ein Bündnis'} an.</b>` : ''}</div>
        <div class="row">${acts.join('')}</div>
        <div class="row"><span class="label">Geschenk</span>${gifts}</div>
      </div>
    </div>`;
  }).join('');
  return `<div class="barons">${rows}</div>
    <p class="hint">Eine Fehde erklärst du allein, sie gilt sofort. Frieden nach einer Fehde und ein Bündnis bietest du an; der andere nimmt an oder lehnt ab. In einer Fehde darfst du seine Burgen belagern: eine eroberte wird deine, seine Heimburg plünderst du. Banden, Heere und Belagerungen sehen alle gleich; Beute bekommt, wer den letzten Schlag führt, ein Auftrag gehört dem, der ihn angenommen hat.</p>`;
}
// Mehrspieler: du und die Mitspieler in ihren Farben (Ländereien, Helden, Gefolge)
function mpLegend() {
  const me = `<span><span class="swatch" style="--c:${esc(playerColor())}"></span><b>${esc(G.s.player.name)} (du)</b></span>`;
  return me + pvpPlayers().map((p) => `<span><span class="swatch" style="--c:${esc(p.color || '#888')}"></span><b>${esc(p.name)}</b> · ${esc(PVP_NAMES[p.st] || '')}</span>`).join('');
}
function mapPanel() {
  if (G.ui.tab === 'grafschaften') {
    return { title: 'Grafschaften', sub: 'Wer die Burg einer Grafschaft hält, beherrscht sie: Abgaben ihrer Orte und ein Vorzug, der zu ihrer Geschichte passt.', tabs: mapTabs(), body: shiresList() };
  }
  if (G.ui.tab === 'herren') return { title: 'Herren und Lehen', sub: 'Jeder Herr hält sein Land als Lehen seines Königs und besoldet davon seine Leute. Hier siehst du deine Vasallen, Verbündeten und Feinde und die Herren in deiner Nähe.', tabs: mapTabs(), body: herrenView() };
  if (G.ui.tab === 'krieg') return { title: 'Der Krieg um England und Frankreich', sub: 'Die Parteien erobern einander die Grafschaften. Jede hat drei Heerführer, die Männer anwerben, einander zur Schlacht stellen und Burgen belagern.', tabs: mapTabs(), body: warView() };
  return {
    title: 'Die Karte des Abendlandes', sub: 'Mausrad oder + und − zoomen, Ziehen verschiebt. Weit draußen siehst du die Reiche, näher die Grafschaften und Herrschaften von 1194, ganz nah die Orte, Herren und Heere; dann reist ein Klick zum Ort. Übers Meer geht es nur mit dem Schiff. Fähnchen: die Heerführer mit Mannstärke, gestrichelt ihr Ziel.', tabs: mapTabs(),
    body: `<div class="maplayer" role="group" aria-label="Färbung der Karte"><span class="label">Färbung</span>${MAP_LAYERS.map(([k, n, t]) => `<button class="btn sm${mapState.layer === k ? ' primary' : ''}" data-act="maplayer" data-l="${k}" title="${esc(t)}" aria-pressed="${mapState.layer === k}">${n}</button>`).join('')}<span class="muted maplod" id="maplod"></span></div>
      <div class="mapwrap"><div class="mapbox"><canvas id="bigmap" width="720" height="720" aria-label="Karte des Abendlandes"></canvas>
      <div class="mapzoom"><button class="btn sm" data-act="mapzoom" data-d="1" title="Hineinzoomen" aria-label="Hineinzoomen">${sym('naeher')}</button><button class="btn sm" data-act="mapzoom" data-d="-1" title="Herauszoomen" aria-label="Herauszoomen">${sym('weiter')}</button><button class="btn sm" data-act="mapzoom" data-d="home" title="Zu dir springen" aria-label="Zu dir springen">${sym('hier')}</button><button class="btn sm" data-act="mapzoom" data-d="alles" title="Ganz Europa zeigen" aria-label="Ganz Europa zeigen">${sym('welt')}</button></div></div></div>
      <p class="legend">${G.mp ? mpLegend() : ''}${FACTION_IDS.map((f) => `<span>${swatch(f)}${FACTIONS[f].short}</span>`).join('')}<span><span class="swatch" style="--c:#ffd65a"></span>${esc(homeName())}</span><span><span class="ring"></span>Auftrag</span><span><span class="ev"></span>Belagerung, Schlacht</span><span><span class="ev gold"></span>Turnier</span>${trips().length ? `<span><span class="swatch" style="--c:${esc(playerColor())};border-radius:50%"></span>Gefährten unterwegs</span>` : ''}<span><span class="dash"></span>Fähre</span></p><p class="legend ortsarten" aria-label="Kartenzeichen der Orte">${ORTSZEICHEN.map(([a, n]) => `<span><canvas class="oz" data-oz="${a}" width="36" height="36" aria-hidden="true"></canvas>${esc(n)}</span>`).join('')}</p><div class="mapinfo" id="mapinfo">${mapInfoHtml()}</div>${eventList()}`,
    after: () => {
      const cv = byId('bigmap');
      const wrap = cv.closest('.mapwrap');
      const w = Math.max(240, Math.min(760, wrap.clientWidth || 720, Math.round(window.innerHeight * 0.66)));
      cv.width = w * 2; cv.height = w * 2;
      cv.style.width = `${w}px`; cv.style.height = `${w}px`;
      const c = cv.getContext('2d');
      c.scale(2, 2);
      const p = G.s.player;
      if (mapState.cx === null) { mapState.cx = p.x; mapState.cy = p.y; }
      // Legende der Ortsarten mit denselben Zeichen wie auf der Karte
      const legende = () => {
        for (const oc of document.querySelectorAll('canvas.oz')) {
          const ox = oc.getContext('2d'); ox.clearRect(0, 0, 36, 36);
          drawOrtszeichen(ox, oc.dataset.oz, 18, 19, 7, oc.dataset.oz === 'einsiedelei' ? '#d8f0a8' : '#c9b48a');
        }
      };
      legende();
      const lodEl = byId('maplod');
      const draw = () => {
        mapView = drawMap(c, w, w, { big: true, zoom: mapState.zoom, cx: mapState.cx, cy: mapState.cy, layer: mapState.layer });
        if (lodEl) lodEl.textContent = `Zu sehen: ${LOD_NAMES[mapLod(mapState.zoom)]}`;
        // Mitte auf den tatsächlich gezeigten Ausschnitt setzen (am Rand begrenzt)
        const mid = miniToWorld(w / 2, w / 2, mapView);
        mapState.cx = mid.x; mapState.cy = mid.y;
      };
      draw();
      G.ui.redrawMap = draw;
      // Gemalte Kartenzeichen nachziehen, sobald sie geladen sind
      ozVorladen().then(() => { if (!cv.isConnected) return; legende(); draw(); });
      const at = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      // Ziehen verschiebt, Mausrad zoomt um den Mauszeiger, ein Klick ohne Ziehen reist
      let drag = null;
      cv.onpointerdown = (e) => { drag = { ...at(e), cx: mapState.cx, cy: mapState.cy, moved: false }; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = (e) => {
        if (!drag) {
          // Mauszeiger über einem Ort: Name und Art als Hinweis (ab der Stufe mit Städten und Burgen)
          const q = at(e);
          let best = null, bd = 10;
          if (mapLod(mapState.zoom) >= 2) {
            const wp = miniToWorld(q.x, q.y, mapView), rad = bd / mapView.s;
            for (const s of G.world.sites) {
              if (Math.abs(s.x - wp.x) > rad || Math.abs(s.y - wp.y) > rad) continue;
              const d = Math.hypot(s.x - wp.x, s.y - wp.y) * mapView.s;
              if (d < bd) { bd = d; best = s; }
            }
          }
          const wq = miniToWorld(q.x, q.y, mapView);
          const lmTip = mapLod(mapState.zoom) >= 3 && (G.lagerMarken || []).find((m) => Math.hypot(m.x - wq.x, m.y - wq.y) * mapView.s < Math.min(9, bd));
          const tip = lmTip ? `Lagerplatz vor ${lmTip.site.name} · Klick: hinziehen und belagern` : best ? `${best.name} · ${best.klein ? 'Weiler' : siteTypeName(best)}` : '';
          if (cv.title !== tip) cv.title = tip;
          return;
        }
        const q = at(e), dx = q.x - drag.x, dy = q.y - drag.y;
        if (Math.hypot(dx, dy) > 5) drag.moved = true;
        if (drag.moved) { mapState.cx = drag.cx - dx / mapView.s; mapState.cy = drag.cy - dy / mapView.s; draw(); }
      };
      cv.onpointerup = (e) => {
        const d = drag; drag = null;
        if (!d || d.moved) return;
        const q = at(e);
        const wp = miniToWorld(q.x, q.y, mapView);
        // Solange die Orte nicht zu sehen sind, zeigt ein Klick das Land (wer dort herrscht) statt zu reisen
        if (mapLod(mapState.zoom) < 3) {
          mapState.info = herrschaftAt(wp.x, wp.y);
          mapState.infoAt = wp;
          const box = byId('mapinfo');
          if (box) box.innerHTML = mapInfoHtml();
          return;
        }
        let target = wp, site = null, best = 7 / Math.max(1, mapView.s);
        best = Math.max(best, 4);
        for (const s of G.world.sites) { const dd = Math.hypot(s.x - wp.x, s.y - wp.y); if (dd < best) { best = dd; site = s; target = s; } }
        // Ein Lagerplatz (Zelt vor einer feindlichen Burg, W3) liegt näher als jeder Ort: dorthin, dann gleich die Tafel
        const dSite = site ? Math.hypot(site.x - wp.x, site.y - wp.y) : Infinity;
        const lm = (G.lagerMarken || []).find((m) => { const dl = Math.hypot(m.x - wp.x, m.y - wp.y); return dl < dSite && dl * mapView.s < 10; });
        if (lm && setPlayerPath(lm.x, lm.y)) {
          G.pendingSite = null; G.pendingLager = { site: lm.site, x: lm.x, y: lm.y };
          log(`Du ziehst zum Lagerplatz vor ${lm.site.name}.`);
          closePanel();
          return;
        }
        travelTo(target, site);
      };
      cv.onwheel = (e) => {
        e.preventDefault();
        const q = at(e), before = miniToWorld(q.x, q.y, mapView);
        mapState.zoom = Math.max(1, Math.min(MAP_ZOOM_MAX, mapState.zoom * (e.deltaY < 0 ? 1.25 : 0.8)));
        draw();
        const after = miniToWorld(q.x, q.y, mapView);
        mapState.cx += before.x - after.x; mapState.cy += before.y - after.y;
        draw();
      };
    },
  };
}

// Reise über die Karte. Liegt das Ziel jenseits des Meeres, geht es zum passenden Hafen.
function travelTo(target, site) {
  if (cheatOn('reise')) { teleport(target, site); closePanel(); return; }
  const p = G.s.player, W = G.world;
  // Kleine Kampagne: Jenseits der Grenze (Schottland, Irland, das Festland) ist kein Ziel
  if (!inEngland(W, target.x, target.y)) { log('Dorthin führt dich diese Fahrt nicht: Die kleine Kampagne spielt in England und Wales.', 'bad'); return; }
  const here = landAt(W, p.x, p.y), there = landAt(W, target.x, target.y);
  if (there && here && there !== here) {
    const ports = W.sites.filter((s) => s.port && s.land === here && ferryRoutes(s.id).some((r) => siteById(r.to).land === there));
    ports.sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y));
    // Bester Hafen: kurzer Weg dorthin und vom Zielhafen weiter, kurze Überfahrt
    const score = (s) => Math.min(...ferryRoutes(s.id).filter((r) => siteById(r.to).land === there).map((r) => { const d = siteById(r.to); return Math.hypot(s.x - p.x, s.y - p.y) + Math.hypot(d.x - target.x, d.y - target.y) + r.hours * 2; }));
    ports.sort((x, y) => score(x) - score(y));
    const port = ports[0];
    if (port && setPlayerPath(port.x, port.y)) {
      G.pendingSite = port;
      log(`Nach ${site ? site.name : 'dort'} führt kein Landweg. Du reist zum Hafen von ${port.name} und nimmst dort ein Schiff.`);
      closePanel();
    } else log('Dorthin führt kein Landweg. Du brauchst ein Schiff.', 'bad');
    return;
  }
  if (setPlayerPath(target.x, target.y + (site && site.type === 'spieler' ? 2.6 : 0))) {
    G.pendingSite = site;
    log(site ? `Du reist nach ${site.name}.` : 'Du brichst auf.');
    closePanel();
  } else log('Dorthin führt kein Weg.', 'bad');
}

// ---------------------------------------------------------------- Menü & Hilfe
function menuPanel() {
  const info = G.saveInfo ? G.saveInfo() : null;
  return {
    title: 'Menü', sub: info ? `Letzter Spielstand: ${esc(info)}` : 'Noch kein Spielstand gespeichert', tabs: [],
    body: `<div class="menu">
      <button class="btn primary" data-act="resume">Weiterspielen</button>
      <button class="btn" data-act="save">Speichern</button>
      <button class="btn" data-act="loadgame" ${info ? '' : 'disabled'}>Spielstand laden</button>
      <button class="btn" data-act="optionen">Optionen</button>
      ${mpMenu()}
      <button class="btn" data-act="help">Steuerung & Tipps</button>
      <button class="btn" data-act="chronik">Chronik</button>
      <button class="btn" data-act="bericht" title="Beschreibung und Protokoll an den Entwickler schicken">Fehler melden</button>
      <button class="btn" data-act="protokoll" title="Fehler, Ladezeiten und Mehrspieler-Messwerte dieses Spielstarts">Protokoll öffnen</button>
      ${NUR_ENGLAND ? '' : '<button class="btn" data-act="cheats">Testmodus (Cheats)</button>'}
      <button class="btn danger" data-act="newgame">Neues Spiel</button>
    </div>
    <p class="hint">Das Spiel speichert jeden Morgen von selbst, als Datei auf diesem PC.</p>
    <p class="hint">Occidens – Europe 1194 · ${esc(versionText())}</p>
    <p class="hint">${protokollPfad() ? `Protokoll dieses Starts: ${esc(protokollPfad())}` : 'Protokoll: „Protokoll öffnen“ lädt die letzten Zeilen als Datei herunter.'} Bei Fehlern bitte mitschicken.</p>`,
  };
}

// Fehler melden (protokoll.js fehlerBericht): Beschreibung eintippen, dann Datei mit Protokoll, Mail und Ordner
function berichtPanel() {
  const vorher = G.ui.berichtText || '';
  return {
    title: 'Fehler melden', sub: `Geht an ${esc(BERICHT_AN)}`, tabs: [],
    body: `<p>Beschreib kurz, was passiert ist: wo du warst, was du getan hast, was du erwartet hättest. Ein Bildschirmfoto kannst du der Mail selbst anhängen.</p>
      <textarea id="bericht-text" rows="7" maxlength="4000" style="width:100%;box-sizing:border-box;font:inherit" placeholder="Zum Beispiel: In Danzig nachts zum Hafen geritten, dann blieb das Bild stehen …">${esc(vorher)}</textarea>
      <div class="menu"><button class="btn primary" data-act="berichtsenden">Bericht erstellen und Mail öffnen</button>${G.ui.berichtAusMenue ? '<button class="btn" data-act="menu">Zurück</button>' : '<button class="btn" data-act="close">Schließen</button>'}</div>
      <p class="hint">Das Spiel schreibt eine Datei mit deiner Beschreibung und dem Protokoll dieses Starts${protokollPfad() ? ' in den Protokollordner und zeigt ihn dir' : ' (Download)'}. Dann öffnet sich dein Mailprogramm mit Empfänger und Text; die Datei hängst du dort an. Ohne dein Senden geht nichts hinaus.</p>`,
  };
}

// Optionen: Grafik (Stil, Auflösung, Vollbild), Ton, Anzeige (Lebensbalken, Trefferzahlen, Meldungen, Schlachtleiste).
// Gilt für diesen Browser bzw. diese Desktop-App (optionen.js), nicht für den Spielstand.
function optionenPanel() {
  const o = opts(), seg = (act, list, cur, attr = 'v') => list.map(([v, n, t]) => `<button class="btn sm${String(cur) === String(v) ? ' primary' : ''}" data-act="${act}" data-${attr}="${v}" aria-pressed="${String(cur) === String(v)}"${t ? ` title="${esc(t)}"` : ''}>${esc(n)}</button>`).join('');
  const onoff = (k) => seg('opt', [['1', 'an'], ['0', 'aus']], o[k] ? '1' : '0').replaceAll('data-act="opt"', `data-act="opt" data-k="${k}"`);
  const v = G.view, px = `${Math.round(v.w * v.dpr)} × ${Math.round(v.h * v.dpr)}`;
  const fs = !!document.fullscreenElement;
  return {
    title: 'Optionen', sub: 'Gilt für dieses Gerät, nicht für den Spielstand', tabs: [],
    body: `<div class="menu optionen">
      <h3>Sprache · Język · Language</h3>
      <div class="gfx" role="group" aria-label="Sprache" data-noi18n><span class="label">Sprache · Język · Language</span>${seg('sprache', SPRACHEN, spracheWahl())}</div>
      <p class="hint">${spracheWahl() === 'auto' ? `Automatisch: ${spracheName()} (beim Setup gewählt oder die Sprache von Windows). ` : ''}Die Sprache gilt sofort, auch für Spielstände; gespeichert wird sprachneutral.</p>
      <h3>Grafik</h3>
      <div class="gfx" role="group" aria-label="Stil"><span class="label">Stil</span>
        ${[['klar', 'Klar'], ['pixel', 'Pixel'], ['retro', 'Retro']].map(([m, n]) => `<button class="btn sm${G.gfx === m ? ' primary' : ''}" data-act="gfx" data-mode="${m}" aria-pressed="${G.gfx === m}">${n}</button>`).join('')}</div>
      <div class="gfx wrap" role="group" aria-label="Auflösung"><span class="label">Auflösung (Breite)</span>
        ${seg('res', AUFLOESUNGEN, o.aufloesung)}</div>
      <p class="hint">${esc((AUFLOESUNGEN.find(([k]) => k === String(o.aufloesung)) || AUFLOESUNGEN[0])[2])}. Gezeichnet wird jetzt mit ${px} Bildpunkten. Mehr Bildpunkte sind schärfer, kosten aber Rechenzeit; auf einem großen oder breiten Bildschirm lohnt WQHD, UltraWide oder 4K, auf einem schwachen Laptop eine kleinere Breite.</p>
      <div class="gfx" role="group" aria-label="Häuser"><span class="label">Häuser</span>${seg('optv', HAUSSTILE, o.haeuser).replaceAll('data-act="optv"', 'data-act="optv" data-k="haeuser"')}</div>
      <p class="hint">${esc((HAUSSTILE.find(([k]) => k === o.haeuser) || HAUSSTILE[0])[2])}. Zum Vergleichen: Testfeld „Bauweisen“ im Startmenü.</p>
      <div class="gfx" role="group" aria-label="Grafikkarte"><span class="label">Über die Grafikkarte zeichnen</span>${onoff('grafikkarte')}</div>
      <p class="hint">Die Welt wird mit WebGL2 auf der Grafikkarte gezeichnet (unter Windows über Direct3D). Das ist viel schneller. Aus nur, wenn Bildfehler auftreten: Dann zeichnet der Prozessor wie früher.${G.glAn === false && opts().grafikkarte !== false ? ' Gerade nicht möglich: Dein Rechner bietet kein WebGL2 an, es zeichnet der Prozessor.' : ''}</p>
      <div class="gfx" role="group" aria-label="3D-Figuren in der Nähe"><span class="label">3D-Figuren beim Heranzoomen</span>${onoff('nah3d')}</div>
      <p class="hint">Zoomst du nah heran (ab Zoom 3), sind die Figuren zu Fuß echte 3D-Modelle: stufenlos gedreht und bewegt statt acht Richtungen und acht Bilder. Kostet etwas Grafikleistung; aus, wenn es ruckelt.</p>
      <div class="gfx" role="group" aria-label="3D-Figuren in jeder Zoomstufe"><span class="label">3D-Figuren in jeder Zoomstufe</span>${onoff('masse3d')}</div>
      <p class="hint">Auch weit herausgezoomt sind alle Figuren echte 3D-Modelle; die Grafikkarte zeichnet sie alle auf einmal. Aus: nur nah herangezoomt in 3D, weiter weg die gemalten Bilder. Aus, wenn große Schlachten ruckeln.</p>
      <div class="gfx" role="group" aria-label="Helle Blitze"><span class="label">Helle Blitze im Gewitter</span>${onoff('blitze')}</div>
      <p class="hint">Bei jedem Blitz leuchtet das ganze Bild auf und flackert. Aus: nur ein ruhiger, schwacher Schein, für alle, denen Lichtblitze nicht guttun.</p>
      <div class="gfx" role="group" aria-label="Vollbild"><span class="label">Vollbild</span>
        <button class="btn sm${fs ? ' primary' : ''}" data-act="vollbild" aria-pressed="${fs}">${fs ? 'an' : 'aus'}</button></div>
      <h3>Ton</h3>
      <div class="gfx" role="group" aria-label="Ton"><span class="label">Ton</span>
        <button class="btn sm${G.musicOn && G.musicOn() ? ' primary' : ''}" data-act="music" aria-pressed="${!!(G.musicOn && G.musicOn())}">Musik ${G.musicOn && G.musicOn() ? 'an' : 'aus'}</button>
        <button class="btn sm${G.sfxOn && G.sfxOn() ? ' primary' : ''}" data-act="sfx" aria-pressed="${!!(G.sfxOn && G.sfxOn())}">Geräusche ${G.sfxOn && G.sfxOn() ? 'an' : 'aus'}</button></div>
      ${lautRegler()}
      <p class="hint">Musik und Geräusche (Stimmen, Tiere, Arbeit, Wetter und der Klang der Gegend) stellst du getrennt ein. Die Einstellung gilt auch im Startmenü.</p>
      <h3>Anzeige im Spiel</h3>
      <div class="gfx" role="group" aria-label="Lebensbalken"><span class="label">Lebensbalken</span>${onoff('lebensbalken')}</div>
      <div class="gfx" role="group" aria-label="Trefferzahlen"><span class="label">Trefferzahlen</span>${onoff('trefferzahlen')}</div>
      <div class="gfx" role="group" aria-label="Bildrate"><span class="label">Bildrate (F3)</span>${onoff('fps')}</div>
      <div class="gfx" role="group" aria-label="Zwischensequenzen"><span class="label">Gespräche als Szene mit Sprechblasen</span>${onoff('zwischen')}</div>
      <h3>Kampf</h3>
      <div class="gfx" role="group" aria-label="Held wehrt sich selbst"><span class="label">Held geht auf nahe Gegner los</span>${onoff('selbstwehr')}</div>
      <p class="hint">Aus (Standard): Dein Held kämpft nur, wenn du einen Gegner anklickst oder die Leertaste drückst. An: Er stellt sich Gegnern in seiner Nähe und schlägt zu, sobald einer in Reichweite ist.</p>
      <h3>Hilfen</h3>
      <div class="gfx" role="group" aria-label="Erklärungen in Tafeln"><span class="label">Erklärung beim ersten Öffnen einer Tafel</span>${onoff('erklaer')}</div>
      <div class="gfx" role="group" aria-label="Ratgeber"><span class="label">Ratgeber „Erste Schritte“</span>${onoff('ratgeber')}</div>
      <p class="hint">Die Erklärung einer Tafel holst du jederzeit mit dem Knopf <b>?</b> oben in der Tafel zurück. Fährst du über einen Wert oder einen unterstrichenen Begriff, erscheint eine kurze Erklärung; auf dem Tablet genügt Antippen.</p>
      <div class="row"><button class="btn sm" data-act="hilfereset">Alle Erklärungen wieder zeigen</button></div>
      <h3>Schlachten</h3>
      <div class="gfx wrap" role="group" aria-label="Schlachtgröße"><span class="label">Schlachtgröße</span>${seg('optv', SCHLACHTGROESSEN, o.schlacht).replaceAll('data-act="optv"', 'data-act="optv" data-k="schlacht"')}</div>
      <p class="hint">${esc((SCHLACHTGROESSEN.find(([k]) => k === o.schlacht) || SCHLACHTGROESSEN[0])[2])}. So viele Figuren stehen leibhaftig im Feld, wenn Heere aufeinandertreffen. Die Bildrate (F3) zeigt, was dein Rechner schafft.</p>
      <p class="hint">Ohne Balken und Zahlen siehst du es den Kämpfern an: Wer die Hälfte seines Lebens verloren hat, ist blutig und verdreckt, wer kaum noch steht, noch mehr. Dein eigenes Leben steht immer oben in der Leiste.</p>
      <div class="gfx" role="group" aria-label="Meldungen"><span class="label">Meldungen (V)</span>${seg('logm', [['alle', 'alle'], ['wichtig', 'nur wichtige'], ['aus', 'aus']], logMode())}</div>
      <div class="gfx" role="group" aria-label="Schlachtleiste"><span class="label">Schlachtleiste (Tab)</span>${seg('bbs', [['voll', 'voll'], ['klein', 'klein'], ['aus', 'aus']], battleBarSize())}</div>
      <div class="gfx wrap" role="group" aria-label="Ort der Schlachtleiste"><span class="label">Ort der Schlachtleiste</span>${seg('bbo', BB_ORTE, battleBarPlace())}</div>
      <p class="hint">In der Schlacht kannst du die Leiste auch am Griff ⠿ ganz links (oder an einer freien Stelle) packen und hinziehen, wo sie dich nicht stört; das Spiel merkt sich den Platz.</p>
      <h3>Felder der Oberfläche</h3>
      <div class="gfx" role="group" aria-label="Felder verschieben"><span class="label">Felder</span>${seg('felder', [['frei', 'verschiebbar'], ['fest', 'festgesetzt']], oberflaecheFest() ? 'fest' : 'frei')}</div>
      <p class="hint">Ratgeber, Minikarte, Meldungen und Tafeln ziehst du dorthin, wo sie dich nicht stören: den Ratgeber an seiner Kopfzeile, die Minikarte an jeder Stelle, die Meldungen am Knopf „Meldungen“, eine Tafel an ihrem Titel. Die Knöpfe der Befehlsleiste ziehst du seitwärts in eine andere Reihenfolge. Ein kurzer Klick bleibt ein Klick. Festgesetzt lässt sich nichts verschieben, auch die Schlachtleiste nicht. Das Spiel merkt sich alles auf diesem Rechner.</p>
      <div class="row"><button class="btn sm" data-act="felderreset"${felderVerschoben() ? '' : ' disabled'}>Alles an den alten Platz</button></div>
      <button class="btn" data-act="menu">Zurück zum Menü</button>
    </div>`,
  };
}

// Mehrspieler im Menü: Partie eröffnen (die laufende) oder die Mitspieler, Chat und Verlassen
// Steam-Partie: Gastgeber lädt auch während des Spiels noch Freunde ein (Overlay oder Code)
function steamInGame(mp) {
  if (mp.kind !== 'steam' || mp.role !== 'host' || !G.mpSteam) return '';
  return `<p class="hint">Freunde treten über die Steam-Freundesliste bei oder mit dem Lobby-Code <b class="mp-code">${esc(G.mpSteam.id)}</b>.</p>
      <div class="row"><button class="btn sm" data-act="steamcode">Code kopieren</button><button class="btn sm" data-act="steaminvite">Freunde einladen</button></div>`;
}
function mpMenu() {
  const mp = G.mp;
  if (!mp && NUR_ENGLAND) return '';
  if (!mp) return `<div class="mp-box"><span class="label">Mehrspieler</span>
      <p class="hint">Eine Partie mit anderen beginnt im Startmenü unter „Mehrspieler …“: Dort wählt jeder Ritter, Wappen und Grafschaft.</p></div>`;
  const rows = mpRoster().map((r) => `<li><span class="dot" style="background:${esc(r.color || '#888')}"></span>${esc(r.name)}${r.you ? ' (du)' : ''}${r.host ? ' · Gastgeber' : ''} <span class="muted">${r.seat ? esc(seatName(r.seat)) : ''}</span></li>`).join('');
  return `<div class="mp-box"><span class="label">Partie „${esc(mp.room)}“ (${mp.kind === 'steam' ? 'Steam' : mp.kind === 'relais' ? 'Relais' : 'dieser Rechner'})</span>${steamInGame(mp)}
      <ul class="mp-roster">${rows}</ul>
      <p class="hint">Mit <kbd>Enter</kbd> sprichst du zu allen in der Partie.</p>
      <div class="row"><button class="btn sm" data-act="pvpopen">Diplomatie</button><button class="btn sm danger" data-act="mpleave">Partie verlassen</button></div></div>`;
}

// Testmodus: Schalter und Knöpfe für Ereignisse
function cheatPanel() {
  const c = G.s.cheat || {};
  const toggles = Object.entries(CHEATS).map(([k, label]) => `<button class="btn${c[k] ? ' primary' : ''}" data-act="cheat" data-c="${k}" aria-pressed="${!!c[k]}">${c[k] ? '✓ ' : ''}<span>${esc(label)}</span></button>`).join('');
  const grp = (title, items) => `<h3>${title}</h3><div class="cheat-btns">${items.map(([id, label]) => `<button class="btn sm" data-act="cheatdo" data-do="${id}">${esc(label)}</button>`).join('')}</div>`;
  return {
    title: 'Testmodus', sub: 'Cheats zum Ausprobieren. Taste F9 öffnet und schließt diese Tafel.', tabs: [],
    body: `<div class="cheat-toggles">${toggles}</div>
      ${grp('Zeit und Wetter', [['h6', '+6 Stunden'], ['tag', '+1 Tag'], ['saison', 'Nächste Jahreszeit'], ['klar', 'Klar'], ['regen', 'Regen'], ['gewitter', 'Gewitter'], ['nebel', 'Nebel'], ['schnee', 'Schneefall'], ['snow0', 'Kein Schnee'], ['snow50', 'Halbe Schneedecke'], ['snow100', 'Volle Schneedecke']])}
      ${grp('Ereignisse', [['turnier', 'Turnier heute'], ['galgen', 'Hinrichtung jetzt'], ['feuer', 'Feuer in der Nähe'], ['belagerung', 'Belagerung starten'], ['schlacht', 'Schlacht starten'], ['grafschaft', 'Grafschaft hier übernehmen']])}
      ${grp('Proben: Heer, Feldschlacht, Belagerung', [['heer', 'Heer mit Zubehör aufstellen'], ['feldschlacht', 'Feldschlacht gegen dich'], ['belagertwerden', 'Deine Burg wird belagert'], ['belagern', 'Du belagerst eine Burg']])}
      ${grp('Held und Burg', [['ausruestung', 'Beste Ausrüstung'], ['stufe', 'Stufe +1 (alle)'], ['ruhm', 'Ruhm +50'], ['burg', 'Burg voll ausbauen'], ['repplus', 'Ansehen +25 (alle)'], ['repminus', 'Ansehen −25 (alle)']])}
      <p class="hint">Mit Sofortreise bringt dich ein Klick auf der Karte (M) sofort ans Ziel, auch übers Meer. Der Testmodus wird mit dem Spielstand gespeichert.</p>`,
  };
}

// Chronik: alle Meldungen nach Tagen, die neuesten oben, wahlweise nur Kampf, nur Erfolge oder das Übrige
const CHRONIK_FILTER = { alle: () => true, kampf: (m) => m.kind === 'bad', erfolge: (m) => m.kind === 'good' || m.kind === 'gold', sonst: (m) => m.kind !== 'bad' && m.kind !== 'good' && m.kind !== 'gold' };
function chronikPanel() {
  const all = G.s.chronik || [];
  const list = all.filter(CHRONIK_FILTER[G.ui.tab] || CHRONIK_FILTER.alle).reverse();
  let html = '', day = null;
  for (const m of list) {
    if (m.day !== day) {
      if (day !== null) html += '</ol>';
      day = m.day;
      html += `<h3 class="chronik-tag">Tag ${m.day} · ${SEASONS[seasonIndex(m.day)]} ${yearOf(m.day)}</h3><ol class="chronik">`;
    }
    html += `<li class="msg ${m.kind}"><time>${clockText(m.time)}</time><span>${msgSym(m.kind)}${esc(m.text)}</span></li>`;
  }
  if (day !== null) html += '</ol>';
  return {
    title: 'Chronik', sub: `${all.length} Einträge, die neuesten oben`,
    tabs: [['alle', 'Alles'], ['kampf', 'Kampf und Gefahr'], ['erfolge', 'Erfolge'], ['sonst', 'Übriges']],
    body: html || '<p class="muted">Noch nichts verzeichnet.</p>',
  };
}

// Hilfe: Erste Schritte (Ziel, Leisten, Ratgeber), Steuerung nach Gruppen, Tipps und das Lexikon aller Begriffe
const KEYS = [
  ['stiefel', 'Bewegen', [['Klick', 'Gehen, Gegner angreifen, Orte ansteuern'], ['Shift + Klick', 'Laufen statt gehen'], ['Z', 'Umschalten zwischen Gehen und Laufen (bleibt, bis du wieder Z drückst)'], ['Num', 'Autolauf: geradeaus weiter, lenken mit W A S D'], ['W A S D', 'Direkt laufen; auf See die Schiffe steuern (ein Klick aufs Wasser setzt Kurs)'], ['R', 'Auf- und absitzen'], ['E', 'Siedlung oder Burg betreten, durch die Pforte eines geschlossenen Tors; an Bord deiner Schiffe gehen und auf See anlegen'], ['B', 'Burgtor deiner Burg schließen oder öffnen (in der Nähe, ab der Holzburg)'], ['T', 'Zeitraffer auf Reisen']]],
  ['schwert', 'Kampf', [['Leertaste', 'Nächsten Feind angreifen, beim Tjost die Lanze senken'], ['F oder 1 2 3', 'Gefolge: folgen, Stellung halten, angreifen'], ['Klick auf Tier', 'Mit dem Bogen jagen: Fleisch und Felle'], ['Klick auf Bettler', 'Almosen geben (3 Gold)'], ['Tab', 'Schlachtleiste: voll, klein oder aus']]],
  ['tafel', 'Tafeln', [['I', 'Gefolge & Ausrüstung'], ['J', 'Aufträge'], ['P', 'Politik'], ['M', 'Karte'], ['N', 'Chronik: alle Meldungen zum Nachlesen'], ['H', 'Diese Hilfe'], ['Esc', 'Tafel schließen, Menü']]],
  ['auge', 'Anzeige und Ton', [['Mausrad, + −', 'Zoomen'], ['V', 'Meldungen: alle, nur wichtige oder aus'], ['G', 'Grafik wechseln: klar, Pixel, Retro (Amiga-Stil)'], ['L', 'Musik an und aus'], ['K', 'Geräusche an und aus'], ['F3', 'Bildrate anzeigen'], ['Enter', 'Im Mehrspieler zu allen sprechen'], ['F9', 'Testmodus mit Cheats']]],
];
const HUD_ERKL = [
  ['gold', 'c-gold', 'Gold', 'Dein Geld für Sold, Bauten und Einkäufe.'],
  ['ruhm', 'c-ruhm', 'Ruhm', 'Wie bekannt du bist. Öffnet Belagerungen und höhere Burgstufen.'],
  ['leben', 'c-leben', 'Lebenskraft', 'Deine Lebenspunkte, jetzt und höchstens.'],
  ['gefolge', 'c-gefolge', 'Gefolge', 'Gefährten im Feld und deine Plätze.'],
  ['ladung', 'c-ladung', 'Ladung', 'Mitgetragene Waren und deine Tragkraft.'],
];
function helpStart() {
  const st = ratgeberState();
  const steps = SCHRITTE.map((x) => `<li class="${ratgeberDone(x.id) ? 'ok' : ''}">${sym(ratgeberDone(x.id) ? 'haken' : x.s)}<div><b>${x.t}</b><p>${x.x}</p></div></li>`).join('');
  return `<div class="hilfe-start">
    <p class="lede">Du kehrst aus dem Heiligen Land heim. Von deinem Erbe ist nur ein Burgstall geblieben. Baue ${esc(homeName())} aus, sammle Gefolge, Gold und Ruhm, gewinne Verbündete und erobere Grafschaften.${G.mp ? '' : ' Steht deine Festung und hast du zwei mächtige Verbündete, ist dein Haus gerettet.'}</p>
    <div class="cols">
      <div><h3>${sym('tafel')}Die Kopfleiste</h3><ul class="hud-erkl">${HUD_ERKL.map(([k, c, n, x]) => `<li${tipAttr(k)}><i class="ico ${c}">${sym(k)}</i><b>${n}</b><span>${x}</span></li>`).join('')}</ul>
        <p class="hint">Fahre mit der Maus über einen Wert oben (oder tippe ihn an), dann erklärt er sich mit den Zahlen von jetzt. Gold zeigt deine Tagesbilanz.</p>
        <h3>${sym('menue')}Die Befehlsleiste</h3><p>Unten stehen alle Tafeln und Befehle. Jeder Knopf erklärt sich beim Überfahren und nennt seine Taste. Ist das Fenster schmal, bleiben nur die Symbole.</p>
        <h3>${sym('info')}Tafeln</h3><p>Oben rechts in jeder Tafel öffnet <b>?</b> eine kurze Erklärung. Punktiert unterstrichene Begriffe erklären sich beim Überfahren.</p></div>
      <div><h3>${sym('kompass')}Erste Schritte</h3><ol class="rg-list gross">${steps}</ol>
        ${st && st.aus ? '<button class="btn sm" data-act="ratgeberan">Ratgeber wieder einblenden</button>' : ''}</div>
    </div></div>`;
}
function helpKeys() {
  return `<div class="keygroups">${KEYS.map(([s, t, rows]) => `<section><h3>${sym(s)}${t}</h3><dl class="keys">${rows.filter(([k]) => !(NUR_ENGLAND && k === 'F9')).map(([k, d]) => `<dt>${esc(k)}</dt><dd>${esc(d)}</dd>`).join('')}</dl></section>`).join('')}</div>`;
}
function helpLexikon() {
  const list = Object.entries(LEX).sort((x, y) => x[1].t.localeCompare(y[1].t, 'de')).map(([k, e]) => {
    const x = typeof e.x === 'function' ? e.x() : e.x;
    return `<article class="lex-e" data-s="${esc(`${e.t} ${String(x).replace(/<[^>]+>/g, ' ')}`.toLowerCase())}"><h4>${e.s ? sym(e.s) : ''}${esc(e.t)}</h4>${x}</article>`;
  }).join('');
  return `<label class="lex-such">${sym('lupe')}<input id="lex-such" type="search" placeholder="Begriff suchen, etwa Ansehen oder Sold" autocomplete="off" spellcheck="false" value="${esc(G.ui.lexQ || '')}"></label><div class="lex">${list}</div><p class="muted lex-leer" hidden>Nichts gefunden.</p>`;
}
function helpPanel() {
  const tabs = [['start', 'Erste Schritte'], ['steuerung', 'Steuerung'], ['tipps', 'Tipps'], ['lexikon', 'Lexikon']];
  if (!tabs.some(([t]) => t === G.ui.tab)) G.ui.tab = 'start';
  const t = G.ui.tab;
  return {
    title: 'Hilfe', sub: 'Erste Schritte, Tasten, Tipps und alle Begriffe erklärt', tabs,
    body: t === 'steuerung' ? helpKeys() : t === 'lexikon' ? helpLexikon() : t === 'tipps' ? `<div class="tipps"><ol class="tips">
        <li>In ${esc(homeName())} zuerst ein <b>Holzfällerlager</b> und einen <b>Rittersaal</b> errichten. Dann zur <b>Holzburg</b> ausbauen.</li>
        <li>In deiner Burg öffnet ein Klick auf ein <b>Gebäude</b> oder einen <b>Bauplatz</b> nur dieses Gebäude, der Bergfried (oder <kbd>E</kbd>) die ganze Burg. Ein Klick auf den Boden dazwischen führt dich einfach dorthin, etwa um hinter den Mauern Schutz zu suchen. Häuser, Kirchen und Burggebäude kann niemand durchschreiten.</li>
        <li>Siedlungen vergeben <b>Aufträge</b>. Sie bringen Gold, Ruhm und Ansehen.</li>
        <li><b>Handel</b> lohnt sich: Was ein Ort erzeugt, ist dort billig und anderswo gefragt. Stein und Eisen brauchst du für den Burgbau.</li>
        <li>Rüste dein Gefolge in der Gefolge-Tafel mit besseren Waffen und Rüstungen aus. Bogenschützen bleiben auf Abstand.</li>
        <li>Wer einer Fraktion hilft, verärgert ihre Rivalen. Ab +${ALLY_AT} wird eine Fraktion zum Verbündeten und gewährt Vorteile.</li>
        <li>Mit einem Bogen kannst du <b>Hirsche und Enten jagen</b>. Fleisch und Felle lagerst du in ${esc(homeName())} ein oder verkaufst sie in Städten, die danach fragen. Wilderei sehen die Normannen nicht gern, und Vieh gehört den Dörfern.</li>
        <li>Feinde überfallen ${esc(homeName())}. Wachtürme und eine Garnison halten sie ab. Die Türme schießen auf jeden Feind in Reichweite, und <b>innerhalb deiner Mauern</b> kämpfst du mit jeder Burgstufe besser.</li>
        <li>Du und dein Gefolge braucht jeden Tag eine <b>Ration</b> pro Kopf aus dem Burglager: Getreide oder Fleisch. <b>Felder</b>, die <b>Schafzucht</b> und die Jagd füllen die Vorräte, sonst wird teuer zugekauft. Verwundete pflegt das <b>Hospiz</b>.</li>
        <li>Die Fraktionen <b>bekämpfen einander</b>: Banden überfallen Händler, Sachsen und Normannen gehen aufeinander los. Trupps einer Fraktion, die dich mag, kommen dir im Kampf zu Hilfe, verfeindete schließen sich deinen Angreifern an.</li>
        <li>Nach <b>Frankreich und Flandern</b> geht es nur per Schiff: von Dover nach Calais, von Portsmouth nach Barfleur oder von London nach Brügge. Drüben warten Paris, Rouen, die Messe von Troyes und die Krone Frankreichs.</li>
        <li>Der <b>Kompass</b> unten rechts zeigt, wo Norden liegt. In der Schrägansicht ist das rechts oben.</li>
        <li>Ab und zu ziehen zwei <b>Heere</b> heran und schlagen sich. Du kannst zusehen oder eingreifen: Wer ein Heer zerschlägt, gewinnt viel Ruhm und die Gunst der Gegenseite. Bei <b>Belagerungen</b> schließen sich die Tore, die Besatzung bezieht Stellung hinter der Mauer, und das Trebuchet schlägt eine <b>Bresche</b>. Durch sie stürmen die Angreifer. Danach bauen die Bewohner wieder auf, und die Toten werden auf dem Friedhof begraben. Sind dir Normannen oder Sachsen feindlich, ziehen sie auch gegen deine Burg. Durch die <b>Pforte</b> am Tor (<kbd>E</kbd>) kommst du hinein.</li>
        <li>Ab der Holzburg kannst du das <b>Burgtor</b> selbst schließen: in der Burgtafel unter Ausbau oder mit <kbd>B</kbd> in der Nähe der Burg. Geschlossen gibt es +10 Verteidigung, aber kein Marktgeld. Du selbst gehst durch die Pforte, ein Klick aufs Ziel genügt.</li>
        <li>Belagerungen, Schlachten und Turniere sind auf der Karte <b>markiert</b>, ein Pfeil am Bildrand zeigt die Richtung. Im <b>Feldlager</b> der Belagerer (<kbd>E</kbd>) oder in der belagerten Stadt wählst du deine Seite: den Verteidigern beistehen (durch die Pforte hinein, gemeinsam die Bresche halten, die Stadt dankt dir) oder den Belagerern dienen (du gibst das Zeichen zum Sturm und bekommst einen Beuteanteil).</li>
        <li><b>Burgen erobern:</b> Vor jeder Grafschaftsburg kannst du ein <b>Aufgebot</b> zusammenrufen (ab Ruhm 15): 12, 20 oder 30 Söldner mit Trebuchet, dazu dein Gefolge und Männer deiner Verbündeten, wenn sie mit den Herren der Burg verfeindet sind. Im Feldlager gibst du das Zeichen zum Sturm. Fällt die Burg, gehören dir Burg und Grafschaft, und die überlebenden Söldner bleiben als Besatzung. Zuerst wohl <b>Pontefract</b>: Dann gehört dir das West Riding, und der Vogt verlangt nichts mehr.</li>
        <li><b>Eroberte Burgen halten:</b> Setz einen Gefolgsmann als <b>Kastellan</b> ein (sonst führt ein gedungener Burgvogt die Burg, schlechter und gegen Lohn) und gib ihm eine Vorgabe: <i>Ausgewogen</i>, <i>Burg ausbauen</i> (Graben, Wehrgang, Torhaus, zuletzt ein Donjon, der die Burg zur Festung macht), <i>Holz erzeugen</i> (Fuhren nach Hause) oder <i>Verteidigung</i> (bis 30 Mann). Die früheren Herren greifen von Zeit zu Zeit an, und ihre Heere werden stärker. Bist du in der Nähe, kommt es zur Belagerung, bei der du hilfst; sonst entscheiden Mauern, Besatzung und Kastellan. Fällt die Burg, ist die Grafschaft fort, und der Kastellan schlägt sich verwundet heim.</li>
        <li><b>Gefährten auf Reisen</b> (Gefolge, Reiter „Reisen &amp; Handel“, oder „Jemanden schicken“ bei einem Auftrag): Gefährten aus Gefolge oder Garnison bringen Briefe und Lieferungen, stellen mit bis zu zwei Begleitern eine Bande oder fahren als <b>Händler</b>: Fracht aus dem Burglager an einem Ort verkaufen, dort mit allem Geld einkaufen, das Eingekaufte heimbringen oder an einem zweiten Ort verkaufen. Mit „Wiederholen“ wird daraus eine <b>feste Route</b>. Unterwegs lauern Wegelagerer; die Tafel nennt Dauer, Zehrgeld, Gefahr und Aussicht. Erledigte Aufträge bringen Gold und Ansehen, aber nur den halben Ruhm. Alle kehren in die Garnison zurück; auf der Karte siehst du, wo sie gerade sind.</li>
        <li><b>Der Krieg</b> (Karte, Reiter „Krieg“): In England kämpfen Richards Getreue gegen Prinz Johns Barone, in Frankreich (Normandie, Loiretal, Aquitanien) das normannische Aufgebot gegen König Philipp. Jede Kriegspartei hat drei bekannte <b>Heerführer</b> (Fähnchen auf der Karte, Liste im Reiter „Krieg“). Sie ziehen von Ort zu Ort, werben bis zu 200 Mann an, stellen feindliche Heerführer zur Feldschlacht und belagern Burgen und Städte der Gegenseite; fällt eine Grafschaftsburg, wechselt die Grafschaft den Herrn. In deiner Nähe stehen die Heere leibhaftig im Land, und es wird wirklich gekämpft und belagert, sonst entscheiden Mannstärke, Kriegsglück und Mauern. Fällt ein Heerführer im Kampf, ist er für einige Tage aus dem Spiel. Gewonnene Feldschlachten bringen Kriegsglück. Auch Schotten, Iren, Kaiser, Welfen, Dänen, die beiden polnischen Parteien und die Pruzzen haben ihre Heerführer. Schwör einer Seite den <b>Treueid</b>: Dann zählen deine Grafschaften für sie, ihre Feinde ziehen auch gegen dich, und mit <b>Heerfolge</b> stärkst du sie eine Woche lang. Ziel: ein geeintes England unter Richard und die zurückgewonnene Normandie mit Chinon und Loches, oder ganz England für Johann.</li>
        <li>Die Welt baut ständig: Auf Bauplätzen wachsen neue Häuser, anderswo brennt eines ab oder wird abgerissen und neu errichtet. Bricht in deiner Nähe ein <b>Feuer</b> aus, laufen alle mit Eimern herbei. Du kannst den <b>Wiederaufbau stiften</b>.</li>
        <li>Wer einen Ort <b>überfällt</b>, plündert Gold und Waren, doch danach liegt der Ort darnieder: Lange wird dort nichts gebaut, die Leute haben Angst, und wer Bewohner erschlägt, macht es schlimmer. Mit <b>Sühne</b> lässt sich das wiedergutmachen.</li>
        <li>Herolde kündigen <b>Turniere</b> an. Mit Pferd und Startgeld reitest du mit: Senke die Lanze (Leertaste oder Klick), wenn die Marke im goldenen Feld steht. Der Sieger gewinnt Gold und viel Ruhm.</li>
        <li>Diebe und Wilderer werden am <b>Galgen</b> vor der Stadt gehängt. Wer den Verurteilten befreit, hat die Wachen am Hals, aber die Waldleute auf seiner Seite.</li>
        <li><b>Bettler</b> sitzen vor den Stadttoren und Kirchen. Almosen freuen die Kirche, und manchmal weiß ein Bettler etwas Nützliches.</li>
        <li>Das <b>Wetter</b> wechselt: Regen, Nebel und im Winter Schnee, der nach und nach liegen bleibt und im Frühling taut. Bei Regen bleiben viele Leute drinnen.</li>
        <li>Im <b>Gasthaus</b> übernachtest du mit deinem Gefolge: voll geheilt, bis zum Abend ausgeruht (+10 % Angriff und Abwehr, +15 % Erfahrung), und der Wirt erzählt Gerüchte.</li>
      </ol></div>` : helpStart(),
    after: t !== 'lexikon' ? null : () => {
      const inp = byId('lex-such');
      if (!inp) return;
      const filter = () => {
        const q = inp.value.trim().toLowerCase();
        G.ui.lexQ = inp.value;
        let n = 0;
        for (const el of document.querySelectorAll('#panel-body .lex-e')) { const hit = !q || el.dataset.s.includes(q); el.hidden = !hit; if (hit) n++; }
        const leer = document.querySelector('#panel-body .lex-leer');
        if (leer) leer.hidden = n > 0;
      };
      inp.addEventListener('input', filter);
      filter();
      if (!matchMedia('(pointer: coarse)').matches) inp.focus();
    },
  };
}

function victoryPanel() {
  const v = G.ui.arg;
  if (v && v.th) {
    const T = THEATERS[v.th];
    return {
      title: v.th === 'england' ? (v.side === 'richard' ? 'Ein geeintes England' : 'England unter Johann') : 'Die Normandie und die Touraine', tabs: [],
      body: `<div class="victory"><p class="lede">${v.th === 'england' ? (v.side === 'richard' ? 'Keine Burg in England hält mehr zu Prinz Johann. König Richard reitet in Westminster ein, und als er an dir vorbeikommt, zügelt er sein Pferd und nennt dich beim Namen.' : 'Ganz England gehorcht Prinz Johann, und du sitzt an seiner Tafel. Die Getreuen des Königs sind zerstreut, ihre Burgen gehören seinen Baronen und dir.') : 'Von Caen bis Gisors und von Chinon bis Loches weht wieder das Banner des Herzogs der Normandie. König Philipp ist hinter den Vexin zurückgeworfen, und in Rouen läuten die Glocken für die Sieger.'}</p>
        <p>${esc(T.name)} ist entschieden. Du hast in ${G.s.day} Tagen ${fmt(G.s.renown)} Ruhm gesammelt und hältst ${Object.keys(SHIRES).filter((id) => shireOwner(id) === 'spieler').length} Grafschaften.</p>
        <button class="btn primary" data-act="resume">Weiterregieren</button></div>`,
    };
  }
  return {
    title: `${G.s.player.female ? 'Herrin' : 'Herr'} von ${homeName()}`, tabs: [],
    body: `<div class="victory"><p class="lede">Die Festung ${esc(homeName())} steht, und zwei mächtige Verbündete stehen hinter dir. Als die Nachricht kommt, dass König Richard frei ist und nach England zurückkehrt, reiten Boten aus ganz England und aus der Normandie zu deinem Tor.</p>
      <p>Du hast in ${G.s.day} Tagen ${G.s.stats.quests} Aufträge erfüllt und ${fmt(G.s.renown)} Ruhm gesammelt.</p>
      <button class="btn primary" data-act="resume">Weiterregieren</button></div>`,
  };
}

// ---------------------------------------------------------------- Aktionen
function questById(id) { return G.s.quests.find((q) => q.id === Number(id)); }

// Handel auf einem Markt, im Lager, auf See (für den Ratgeber)
const TRADE_ACTS = new Set(['buy', 'sell', 'sellstore', 'sellstoreall', 'kbuy', 'ksell', 'osbuy', 'ossell', 'campbuy']);
const ACTIONS = {
  close: () => closePanel(),
  tafelhilfe: () => { G.ui.hilfe = !G.ui.hilfe; },
  hilfezu: () => { G.ui.hilfe = false; },
  resume: () => closePanel(),
  mpleave: () => { if (G.mpLeaveNow) G.mpLeaveNow(); refreshPanel(); },
  steamcode: () => {
    const id = G.mpSteam && G.mpSteam.id;
    if (!id) return;
    try { navigator.clipboard.writeText(id).then(() => log(`Lobby-Code ${id} kopiert.`, 'info'), () => log(`Lobby-Code: ${id}`, 'info')); } catch (e) { log(`Lobby-Code: ${id}`, 'info'); }
  },
  steaminvite: () => {
    const S = window.ritterDesktop && window.ritterDesktop.steam;
    const r = S ? S.einladen() : { ok: false, error: 'Steam gibt es nur in der Desktop-App.' };
    if (!r.ok) log(r.error, 'info');
  },
  pvpopen: () => openPanel('politics', null, 'mitspieler'),
  pvpfehde: (d) => confirmDialog(`${(pvpPlayers().find((p) => p.seat === d.seat) || {}).name || 'Ihm'} die Fehde erklären? Dann dürft ihr einander angreifen, auch euer Gefolge.`, 'Fehde', () => pvpDeclareFeud(d.seat)),
  pvpfrieden: (d) => pvpOffer(d.seat, 'frieden'),
  pvpbund: (d) => pvpOffer(d.seat, 'buendnis'),
  pvplos: (d) => { pvpEndAlliance(d.seat); },
  pvpja: (d) => { pvpAccept(d.seat); refreshPanel(); },
  pvpnein: (d) => { pvpDecline(d.seat); refreshPanel(); },
  pvpgold: (d) => { pvpGift(d.seat, Number(d.g)); refreshPanel(); },
  tab: (d) => { const r = fokusSperre(`reiter:${G.ui.panel}:${d.tab}`); if (r) { log(r, 'info'); return; } truhenKlang(G.ui.panel, G.ui.tab, d.tab); G.ui.tab = d.tab; G.ui.keepRaum = null; G.ui.keepStufe = null; refreshPanel(); const pb = byId('panel-body'); pb.scrollTop = 0; pb.classList.remove('wechsel'); void pb.offsetWidth; pb.classList.add('wechsel'); },
  chronik: () => openPanel('chronik'),
  gift: () => giveGift(G.ui.arg),
  herrgabe: (d) => { herrGeschenk(d.b); refreshPanel(); },
  ladungan: () => { ladungAntreten(); refreshPanel(); },
  ladunggeld: () => { ladungZahlen(); refreshPanel(); },
  vasruf: () => { vasallenRufen(); refreshPanel(); },
  herrfest: (d) => { herrFestGeben(d.b); refreshPanel(); },
  herrduell: (d) => confirmDialog(`${capFirst(herrName(d.b))} zum Zweikampf fordern? Stumpfe Waffen, aber harte Schläge.`, 'Fordern', () => { const won = herrDuell(d.b); if (won !== null) log(won ? `Du bezwingst ${herrName(d.b)} im Zweikampf!` : `${capFirst(herrName(d.b))} wirft dich in den Staub.`, won ? 'gold' : 'bad'); refreshPanel(); }),
  herrangebot: (d) => { herrAngebotAnnehmen(d.b); refreshPanel(); },
  bitteja: (d) => { herrBitteAnnehmen(d.b); refreshPanel(); },
  bittenein: (d) => { herrBitteAblehnen(d.b); refreshPanel(); },
  herrspy: (d) => { const l = herrById(d.b); if (l) sendKundschafter(`l:${d.b}`, capFirst(herrDisplayName(l)), herrWesen(l)); refreshPanel(); },
  herrbund: (d) => { herrBundAnbieten(d.b); refreshPanel(); },
  herrkuend: (d) => confirmDialog(`Das Bündnis mit ${herrName(d.b)} kündigen? Das Verhältnis kühlt ab.`, 'Kündigen', () => { herrBundKuendigen(d.b); refreshPanel(); }),
  hheirat: (d) => { marryHerr(d.b); refreshPanel(); },
  hpfand: (d) => { sendWard(Number(d.c), d.b); refreshPanel(); },
  hverlob: (d) => { betroth(Number(d.c), d.b); refreshPanel(); },
  fmarry: (d) => { marryHouse(d.f); refreshPanel(); },
  gsend: (d) => G.gesandt && G.gesandt.sendGesandtschaft(d.z, Number(d.w), d.g === '1'),
  frecall: (d) => { recallWard(Number(d.c)); refreshPanel(); },
  hknappe: (d) => { sendKnappe(Number(d.c), d.b); refreshPanel(); },
  fknappe: (d) => { if (d.b) sendKnappe(Number(d.c), d.b); refreshPanel(); },
  fkloster: (d) => { if (d.s) confirmDialog(`${family().children.find((c) => c.id === Number(d.c))?.name || 'Das Kind'} ins Kloster geben? Nach den Gelübden bleibt es ein Leben lang dort.`, `Gabe ${KLOSTER_GABE} Gold`, () => { sendKloster(Number(d.c), d.s); refreshPanel(); }); },
  pflegeja: () => { pflegeAnnehmen(); refreshPanel(); },
  pflegenein: () => { pflegeAblehnen(); refreshPanel(); },
  pflegeheim: (d) => confirmDialog('Den Knappen vor der Schwertleite heimschicken? Sein Vater nimmt es übel (Verhältnis −12).', 'Heimschicken', () => { pflegeHeimschicken(Number(d.p)); refreshPanel(); }),
  room: (d) => { startRoom(d.r); refreshPanel(); },
  kraum: (d) => { G.ui.keepRaum = d.r; G.ui.keepStufe = null; refreshPanel(); byId('panel-body').scrollTop = 0; },
  kstufe: (d) => { G.ui.keepStufe = +d.n; refreshPanel(); },
  kzurueck: () => { G.ui.keepRaum = null; G.ui.keepStufe = null; refreshPanel(); },
  herrfehde: (d) => confirmDialog(`${capFirst(herrName(d.b))} die Fehde ansagen? Die Hausmacht zieht gegen deine Burgen, und gilt dort Landfrieden, brichst du ihn.`, 'Fehde', () => { herrFehdeAnsagen(d.b); refreshPanel(); }),
  herrfrieden: (d) => { herrFriedenKaufen(d.b); refreshPanel(); },
  herrgo: (d) => { const l = herrById(d.b), s = l && hvSite(l.seat); if (s) { closePanel(); travelTo({ x: s.x, y: s.y + 6 }, null); } },
  donate: () => donate(G.ui.arg),
  tjoin: () => joinTourney(),
  sdef: () => joinSiege('def'),
  satt: () => {
    const sg = G.siege;
    if (!sg) return;
    confirmDialog(`Wirklich gegen ${sg.site.name} ziehen? ${parteiLeute(sg.site.faction, 'werden', 'wird')} dir das übel nehmen (Ansehen −8 sofort, −6, wenn die Stadt fällt), und die Besatzung greift dich an.`, 'Dienen', () => { joinSiege('att'); refreshPanel(); });
  },
  ssturm: () => callStorm(),
  swork: (d) => { buildSiegeWork(d.id); refreshPanel(); },
  stalk: () => { siegeTalk(); if (G.siege) refreshPanel(); else closePanel(); },
  sbribe: () => { siegeBribe(); if (G.siege) refreshPanel(); else closePanel(); },
  sherald: (d) => { const yes = d.y === '1'; if (yes) confirmDialog('Die Burg wirklich übergeben? Die Feinde nehmen Gold und Vorräte, brennen aber nichts nieder.', 'Übergeben', () => { answerHerald(true); closePanel(); }); else { answerHerald(false); refreshPanel(); } },
  ssally: () => { siegeSally(); refreshPanel(); },
  ssallyout: () => { if (sallyOut()) closePanel(); },
  shelp: () => { siegeAskHelp(); refreshPanel(); },
  swait: () => { passHours(24); if (G.siege) refreshPanel(); else closePanel(); },
  spanel: () => openPanel('siege'),
  bngarnison: (d) => { setGarrison(Number(d.b), d.on === '1'); refreshPanel(); },
  bnmauer: (d) => { setMauer(Number(d.b), d.on === '1'); refreshPanel(); },
  mauerAlle: () => { mauerAlle(); refreshPanel(); },
  quartier: (d) => { quartier(d.on === '1'); refreshPanel(); },
  tor: () => {
    const sg = G.siege;
    if (homeGateClosed() && sg && sg.site.type === 'spieler' && sg.stage !== 'anmarsch') {
      confirmDialog('Das Tor mitten in der Belagerung öffnen? Dann können die Angreifer durchs Tor herein.', 'Öffnen', () => { setHomeGate(false); refreshPanel(); });
      return;
    }
    setHomeGate(!homeGateClosed());
  },
  lease: () => leaseMine(G.ui.arg),
  hrat: () => hermitAdvice(G.ui.arg),
  hsegen: () => hermitBless(G.ui.arg),
  hspende: () => hermitGift(G.ui.arg),
  atone: () => atone(G.ui.arg),
  raid: () => {
    const site = G.ui.arg, f = site.faction;
    confirmDialog(`${site.name} wirklich überfallen? ${parteiLeute(f, 'werden', 'wird')} dich hassen (Ansehen −25${site.type === 'abtei' ? ', bei einer Abtei −35' : ''})${f === 'kirche' ? '' : ', die Kirche ebenso'}. Wer Bewohner erschlägt, macht es schlimmer. Hier wird danach lange nichts mehr gebaut.`, 'Überfallen', () => { closePanel(); startRaid(site); });
  },
  sail: (d) => { if (sail(G.ui.arg.id, d.to)) closePanel(); },
  nsail: (d) => { const from = G.s.abroad ? G.s.abroad.at : G.ui.arg.id; if (!G.s.abroad) closePanel(); if (!voyage(from, d.to) && !G.s.abroad) openPanel('town', siteById(from)); else G.ui.tab = 'markt'; },
  nhome: (d) => { sailHome(d.to); },
  osbuy: (d) => { const r = osBuy(d.good, Number(d.n)); if (r.bought) log(`Gekauft: ${r.bought} ${GOODS[d.good].name} für ${fmt(r.spent)} Gold.`); },
  ossell: (d) => { const r = osSell(d.good, d.n === 'all' ? 9999 : Number(d.n)); if (r.sold) log(`Verkauft: ${r.sold} ${GOODS[d.good].name} für ${fmt(r.earned)} Gold.`, 'gold'); },
  kbuy: () => buyKogge(G.ui.arg),
  fkauf: (d) => { flotteKaufen(G.ui.arg, d.art); refreshPanel(); },
  fverk: (d) => { flotteVerkaufen(G.ui.arg, +d.i); refreshPanel(); },
  fbord: () => { if (flotteEinschiffen()) closePanel(); else refreshPanel(); },
  ksell: () => { const site = G.ui.arg; confirmDialog(`Deine Kogge für ${KOGGE.sell} Gold verkaufen?`, 'Verkaufen', () => { sellKogge(site); refreshPanel(); }); },
  kstow: () => { const n = stowAll(); if (n) log(`${n} Ladungen an Bord gebracht.`); },
  kunload: () => { const n = unloadAll(); log(n ? `${n} Ladungen ausgeladen.` : 'Im Gepäck ist kein Platz mehr.', n ? '' : 'bad'); },
  kcoast: (d) => { if (sailCoast(G.ui.arg.id, d.to)) closePanel(); },
  mapzoom: (d) => {
    if (d.d === 'home') { mapState.cx = G.s.player.x; mapState.cy = G.s.player.y; mapState.zoom = Math.max(mapState.zoom, 7); }
    else if (d.d === 'alles') mapState.zoom = 1;
    else mapState.zoom = Math.max(1, Math.min(MAP_ZOOM_MAX, mapState.zoom * (d.d === '1' ? 1.5 : 1 / 1.5)));
    if (G.ui.redrawMap) G.ui.redrawMap();
  },
  maplayer: (d) => {
    mapState.layer = d.l;
    document.querySelectorAll('.maplayer [data-act="maplayer"]').forEach((b) => { const on = b.dataset.l === d.l; b.classList.toggle('primary', on); b.setAttribute('aria-pressed', String(on)); });
    if (G.ui.redrawMap) G.ui.redrawMap();
  },
  // Kärtchen eines Gebiets: heranzoomen bis zu den Orten oder zum nächsten Ort im Gebiet reisen
  mapgebiet: () => {
    const g = mapState.info;
    if (!g) return;
    mapState.cx = g.lab[0]; mapState.cy = g.lab[1]; mapState.zoom = Math.max(7, mapState.zoom);
    if (G.ui.redrawMap) G.ui.redrawMap();
  },
  mapreise: () => {
    const g = mapState.info;
    if (!g) return;
    const at = mapState.infoAt || gebietSitz(g);
    let best = null, bd = Infinity;
    for (const s of G.world.sites) {
      if (s.type === 'mine' || s.type === 'einsiedelei') continue;
      const h = herrschaftAt(s.x, s.y), dd = Math.hypot(s.x - at.x, s.y - at.y) * (h === g ? 1 : 3);
      if (dd < bd) { bd = dd; best = s; }
    }
    if (best) travelTo(best, best);
  },
  inn: () => {
    const site = G.ui.arg, cost = innCost();
    if (G.s.gold < cost) return;
    G.s.gold -= cost;
    if (G.sfx) { G.goldStill = true; G.sfx('TAV-008', 0.7); G.sfx('MEN-011', 0.6); }
    const h = hourOf();
    passHours(((7 - h + 24) % 24) || 24);
    const p = G.s.player;
    p.hp = p.st.maxHp;
    for (const c of partyMembers()) c.hp = c.st.maxHp;
    G.s.buff = { day: G.s.day };
    log(`Ihr übernachtet im ${site.tavern.name} und seid ausgeruht bis zum Abend. Der Wirt raunt: „${rumor(site)}“`, 'good');
    closePanel();
  },
  rest: () => {
    const zeit = passHours(4);
    const p = G.s.player;
    p.hp = p.st.maxHp;
    for (const c of partyMembers()) c.hp = c.st.maxHp;
    log(zeit === false ? 'Ihr rastet und kommt wieder zu Kräften.' : 'Ihr rastet vier Stunden und kommt wieder zu Kräften.', 'good');
  },
  hosttj: (d) => hostTourney(d.size),
  fest: (d) => planFest(d.size),
  leutelast: (d) => leuteLastSetzen(d.k, d.art, +d.n),
  leutenach: (d) => leuteNachgeben(d.k),
  leutekauf: (d) => leuteFreikaufen(d.k),
  leutenieder: (d) => leuteNiederschlagen(d.k),
  hztag: (d) => hzTagWahl(+d.day),
  hzstufe: (d) => hzStufeWahl(d.stufe),
  hzgast: (d) => hzGastWahl(d.id),
  hzzukauf: () => hzZukaufWahl(),
  hzladen: () => hzEinladen(),
  buy: (d) => { const site = G.ui.panel === 'castle' ? castleSite() : G.ui.arg; buy(site, d.good, Number(d.n)); },
  sell: (d) => { const site = G.ui.panel === 'castle' ? castleSite() : G.ui.arg; sell(site, d.good, d.n === 'all' ? 9999 : Number(d.n)); },
  buyitem: (d) => { const site = G.ui.panel === 'castle' ? castleSite() : G.ui.arg; buyItem(site, d.id); },
  betrkauf: (d) => { kaufeBetrieb(G.ui.arg, d.art); },
  betrausbau: (d) => { betriebAusbau(Number(d.id)); },
  betrschalt: (d) => { betriebSchalter(Number(d.id), d.was); },
  betranliefern: (d) => { betriebAnliefern(Number(d.id)); },
  betrfuhre: (d) => { betriebFuhre(Number(d.id)); },
  betrmit: (d) => { betriebMitnehmen(Number(d.id)); },
  betrverkauf: (d) => { betriebVerkaufen(Number(d.id)); },
  betrauf: (d) => confirmDialog('Den Betrieb aufgeben? Haus und Werkzeug bringen gut ein Drittel dessen, was du hineingesteckt hast; was im Lager liegt, geht zum Marktpreis weg.', 'Aufgeben', () => { betriebAufgeben(Number(d.id)); refreshPanel(); }),
  buyfuhr: (d) => { const site = G.ui.panel === 'castle' ? castleSite() : G.ui.arg; buyFuhr(site, d.art); },
  sellfuhr: (d) => { const site = G.ui.panel === 'castle' ? castleSite() : G.ui.arg; sellFuhr(Number(d.i), site); },
  wegbau: (d) => { wegAusbauen(d.id); },
  ortweg: (d) => { const o = G.world.sites.find((x) => x.id === d.o); if (o) ortWegAusbauen(o); refreshPanel(); },
  strbau: (d) => { const o = G.world.sites.find((x) => x.id === d.o), z = G.world.sites.find((x) => x.id === d.z); if (o && z) strasseBauen(o, z); refreshPanel(); },
  parkfuhr: (d) => { parkFuhr(Number(d.i), d.heim === '1'); },
  pickorder: () => { const site = G.ui.panel === 'castle' ? castleSite() : G.ui.arg; pickOrder(site); },
  sellitem: (d) => sellItem(Number(d.i)),
  campbuy: (d) => buyAtCamp(G.ui.arg, d.good, Number(d.n)),
  camphire: (d) => hireAtCamp(G.ui.arg, Number(d.i)),
  mercHire: (d) => hireInTown(G.ui.arg, Number(d.i)),
  thire: (d) => hireTroops(G.ui.panel === 'castle' ? castleSite() : G.ui.arg, d.id, Number(d.n), Number(G.ui.bnTo) || bannerList()[0].id),
  bnnew: (d) => newBanner(d.u),
  bndisband: (d) => confirmDialog('Das Banner auflösen? Seine Truppen gehen zu deinem Banner, soweit dort Platz ist.', 'Auflösen', () => { disbandBanner(d.b); refreshPanel(); }),
  bnmove: (d) => moveTroops(d.b, d.t, Number(d.n), 'next'),
  bndismiss: (d) => dismissTroops(d.b, d.t, Number(d.n)),
  probe: (d) => { closePanel(); probeBattle(d.k); },
  drill: () => { if (drillTroops(true, bLevel('kaserne'))) passHours(8); },
  bnpromote: (d) => promoteTroops(d.b, d.t, Number(d.n)),
  bnbearer: (d) => setBearer(d.b, d.u),
  xbuy: (d) => buyExtra(G.ui.panel === 'castle' ? castleSite() : G.ui.arg, d.k),
  xrelic: (d) => buyRelic(G.ui.panel === 'castle' ? castleSite() : G.ui.arg, d.gift === '1'),
  xset: (d) => assignExtra(d.b, Number(d.i), d.u),
  xclear: (d) => clearSlot(d.b, Number(d.i)),
  xchapel: (d) => setChapelRelic(d.u),
  xunchapel: () => { G.s.chapelRelic = null; },
  xdismiss: (d) => confirmDialog('Entlassen? Er geht seiner Wege, das Handgeld ist verloren.', 'Entlassen', () => { dismissExtra(d.u); refreshPanel(); }),
  sellstore: (d) => { const site = G.ui.panel === 'castle' ? castleSite() : G.ui.arg; if (!site || !(isOwnSite(site) || G.ui.panel === 'castle')) return; const r = sellStored(site, d.good, 9999); if (r.sold) log(`Aus dem Lager verkauft: ${r.sold} ${GOODS[d.good].name} für ${fmt(r.earned)} Gold.`, 'gold'); },
  sellstoreall: () => {
    const site = G.ui.panel === 'castle' ? castleSite() : G.ui.arg;
    if (!site || !(isOwnSite(site) || G.ui.panel === 'castle')) return;
    let n = 0, gold = 0;
    for (const g of GOOD_IDS) { const r = sellStored(site, g, 9999, storeKeep(g)); n += r.sold; gold += r.earned; }
    if (n) log(`Das Lager ist verkauft: ${n} Waren für ${fmt(gold)} Gold (Vorrat für sieben Tage behalten).`, 'gold');
  },
  accept: (d) => acceptQuest(G.ui.arg.id, Number(d.q)),
  deliver: (d) => { const q = questById(d.q); if (q) deliverQuest(q); },
  claim: (d) => { const q = questById(d.q); if (q) claimQuest(q); },
  letter: (d) => { const q = questById(d.q); if (q) deliverLetter(q); },
  abandon: (d) => { const q = questById(d.q); if (q) confirmDialog(`Den Auftrag „${q.title}“ aufgeben? Das kostet etwas Ansehen.`, 'Aufgeben', () => { abandonQuest(q); refreshPanel(); }); },
  goevent: (d) => {
    const e = eventTargets().find((x) => x.k === d.k);
    if (!e) return;
    if (setPlayerPath(e.t.x, e.t.y)) {
      G.pendingSite = e.site || null;
      G.pendingCamp = !!e.camp;
      closePanel();
    } else log('Dorthin führt kein Weg.', 'bad');
  },
  goto: (d) => {
    const q = questById(d.q);
    if (!q) return;
    const t = questTarget(q);
    if (setPlayerPath(t.x, t.y)) {
      const site = G.world.sites.find((s) => Math.hypot(s.x - t.x, s.y - t.y) < 1);
      G.pendingSite = site || null;
      closePanel();
    } else log('Dorthin führt kein Weg.', 'bad');
  },
  build: (d) => startBuild(d.id, d.plot !== undefined ? +d.plot : null),
  plot: (d) => { G.ui.arg = { focus: 'plot', plot: +d.plot }; G.ui.tab = 'ausbau'; byId('panel-body').scrollTop = 0; },
  repair: (d) => startRepair(+d.plot),
  demolish: (d) => { const b = castlePlots()[+d.plot]; if (b) confirmDialog(`${BUILDINGS[b.id].name} abreißen? Das Gebäude ist dann fort, es gibt nichts zurück.`, 'Abreißen', () => { demolish(+d.plot); refreshPanel(); }); },
  settype: (d) => {
    const lost = typeChangeLosses(d.type), t = CASTLE_TYPES[d.type];
    const go = () => { startTypeChange(d.type); refreshPanel(); };
    if (lost.length) confirmDialog(`Zur ${t.name} umbauen? Kein Platz mehr für: ${lost.map((x) => BUILDINGS[x.id].name).join(', ')}. Diese Gebäude werden abgerissen.`, 'Umbauen', go);
    else go();
  },
  castleall: () => { G.ui.arg = null; G.ui.tab = 'ausbau'; byId('panel-body').scrollTop = 0; },
  hire: (d) => hire(Number(d.i)),
  besiege: (d) => {
    // Aus der Ortstafel kommt der Ort, vom Lagerplatz (W3) Ort und Lagerstelle
    const a = G.ui.arg, site = a && a.site ? a.site : a, camp = a && a.camp ? a.camp : null, n = Number(d.n);
    // Hat sich seit dem Öffnen der Tafel etwas geändert (Kampf in der Nähe, Gold), sagt es die Tafel deutlich
    const block = besiegeBlock(site, n);
    if (block) { log(block, 'bad'); refreshPanel(); return; }
    const bh = burgHerr(site);
    confirmDialog(bh ? `${site.name} mit ${n} Söldnern belagern? Das kostet ${levyCost(n)} Gold. Fällt die Burg, zahlt ${herrName(bh)} Lösegeld und wird dein Vasall.${herrInFehde(bh) ? '' : ' Ohne Fehdebrief gilt das als Überfall: Er sagt dir die Fehde an.'}` : `${site.name} mit ${n} Söldnern belagern? Das kostet ${levyCost(n)} Gold, und die ${FACTIONS[site.faction].short} werden dir das nicht verzeihen (Ansehen −25 sofort).`, 'Belagern', () => { if (startOwnSiege(site, n, camp)) closePanel(); else refreshPanel(); });
  },
  sabort: () => confirmDialog('Die Belagerung aufgeben? Die Söldner ziehen ab, das Handgeld ist fort.', 'Aufgeben', () => { abortOwnSiege(); closePanel(); }),
  warswear: (d) => {
    const al = ALLEGIANCE[d.side];
    confirmDialog(allegiance() ? `Den Eid brechen und zu ${al.name} wechseln? Das kostet Ruhm und Freunde.` : `${al.name} den Treueid schwören? Seine Feinde werden auch deine.`, allegiance() ? 'Wechseln' : 'Schwören', () => { swearTo(d.side); refreshPanel(); });
  },
  warsupport: () => sendSupport(),
  // Gefangenschaft (gefangen.js)
  kfrei: () => { ransomOwn('held', 'held'); },
  kswap: () => { exchangeFor('held', 'held'); },
  kwait: (d) => { const n = Math.max(1, Math.min(7, Number(d.d) || 1)); for (let i = 0; i < n && G.s.captive; i++) passHours(24); if (G.s.captive) refreshPanel(); },
  cpay: (d) => { ransomOwn(d.k, capRef(d)); refreshPanel(); },
  kklg: (d) => { kerkerLoesegeld(d.key); refreshPanel(); },
  kkwerb: (d) => { kerkerWerben(d.key); refreshPanel(); },
  kkfrei: (d) => { kerkerFrei(d.key); refreshPanel(); },
  fhacht: () => { if (G.achtSuehne) G.achtSuehne(); },
  fhsuehne: (d) => { if (G.fehdeSuehne) G.fehdeSuehne(d.id); },
  cswap: (d) => { exchangeFor(d.k, capRef(d)); refreshPanel(); },
  cbuy: (d) => { buyOther(d.k, capRef(d)); refreshPanel(); },
  cbreak: (d) => confirmDialog('Den Kerker stürmen? Die Wache stellt sich dir, und wer dort herrscht, wird dir das übelnehmen. Gilt Landfrieden, brichst du ihn.', 'Stürmen', () => { if (breakOut(d.k, capRef(d))) closePanel(); }),
  cgo: (d) => { const it = captiveList().find((q) => q.kind === d.k && String(q.ref) === String(d.r)), s = it && siteById(it.at); if (s) { closePanel(); travelTo({ x: s.x, y: s.y + (s.clear || 6) + 2 }, null); } },
  chgold: (d) => { releaseHeld(d.k, capRef(d), true); refreshPanel(); },
  chfree: (d) => { releaseHeld(d.k, capRef(d), false); refreshPanel(); },
  wargo: (d) => { const s = siteById(d.s); if (s) travelTo({ x: s.x, y: s.y + 6 }, null); },
  cmdspy: (d) => { const c = commander(d.c); if (c) sendKundschafter(`h:${c.id}`, cmdName(c), cmdWesen(c.id)); refreshPanel(); },
  cmdgo: (d) => { const x = +d.x, y = +d.y; if (Number.isFinite(x) && Number.isFinite(y)) travelTo({ x, y: y + 4 }, null); },
  botan: (d) => { botenAnnehmen(d.q); refreshPanel(); },
  botab: (d) => { botenAblehnen(d.q); refreshPanel(); },
  tquest: (d) => { const f = (G.ui.qf || {})[d.q] || {}; startTrip({ kind: 'auftrag', quest: Number(d.q), who: [f.who, f.e1, f.e2].filter(Boolean) }); },
  ttrade: () => { const f = G.ui.form || {}; if (startTrip({ kind: 'handel', who: [f.who, f.e1].filter(Boolean), good: f.good, qty: f.qty === 'alle' ? 9999 : f.qty, budget: f.budget, to: f.to, buy: f.buy, to2: f.to2, repeat: f.repeat })) { G.ui.form = { qty: f.qty, budget: f.budget, repeat: false }; } },
  tsonder: () => { const f = G.ui.sf || {}; if (startTrip({ kind: 'sonder', who: [f.who, f.e1].filter(Boolean), art: f.art, bau: f.bau, site: f.site, was: f.was })) G.ui.sf = { art: f.art }; },
  tsend: () => { openPanel('party', null, 'reisen'); },
  tstop: (d) => stopRoute(d.t),
  trecall: (d) => recallTrip(d.t),
  hcast: (d) => { const u = G.s.companions.find((c) => c.id === Number(d.u)); if (u) appointCastellan(G.ui.arg, u); },
  hrecall: () => recallCastellan(G.ui.arg),
  horder: (d) => setHoldingOrder(G.ui.arg, d.o),
  hrepair: () => repairHolding(G.ui.arg),
  hrecruit: () => recruitHolding(G.ui.arg),
  hwork: () => payWork(G.ui.arg),
  sel: (d) => { G.ui.sel = Number(d.u); },
  equip: (d) => equip(selectedUnit(), Number(d.i)),
  unequip: (d) => unequip(selectedUnit(), d.slot),
  status: (d) => { const u = selectedUnit(); if (u.kind !== 'player') setCompanionStatus(u, d.s); },
  dismiss: () => {
    const u = selectedUnit();
    if (u.kind === 'player') return;
    confirmDialog(`${u.name} aus dem Dienst entlassen?`, 'Entlassen', () => { dismiss(u); G.ui.sel = G.s.player.id; refreshPanel(); });
  },
  store: (d) => storeCargo(d.good, 9999),
  load: (d) => loadCargo(d.good, Number(d.n)),
  storeall: () => { for (const g of GOOD_IDS) storeCargo(g, 9999); },
  save: () => { if (G.saveGame) G.saveGame(false); },
  loadgame: () => { if (G.loadGame) confirmDialog('Den letzten Spielstand laden? Nicht gespeicherter Fortschritt geht verloren.', 'Laden', () => { closePanel(); if (G.loadFromMenu) G.loadFromMenu(); else G.loadGame(); }); },
  help: () => openPanel('help'),
  protokoll: () => protokollZeigen(),
  bericht: () => { G.ui.berichtAusMenue = true; openPanel('bericht'); },
  berichtsenden: () => {
    const ta = byId('bericht-text'), text = ta ? ta.value.trim() : '';
    G.ui.berichtText = text;
    const r = fehlerBericht(text, versionText(), tr);
    log(`Fehlerbericht erstellt: ${r.name}. Häng die Datei an die Mail an und schick sie ab.`, 'good');
    G.ui.berichtText = '';
  },
  cheats: () => { if (!NUR_ENGLAND) openPanel('cheat'); },
  cheat: (d) => { toggleCheat(d.c); updateHUD(); },
  cheatdo: (d) => { cheatDo(d.do); updateHUD(); },
  music: () => { if (G.toggleMusic) G.toggleMusic(); },
  sfx: () => { if (G.toggleSfx) G.toggleSfx(); },
  gfx: (d) => { if (G.setGfx) G.setGfx(d.mode); if (G.ui.panel === 'optionen') renderPanel(); },
  optionen: () => openPanel('optionen'),
  menu: () => openPanel('menu'),
  res: (d) => { setOpt('aufloesung', d.v); renderPanel(); },
  opt: (d) => { setOpt(d.k, d.v === '1'); renderPanel(); },
  ratgeberan: () => { const st = ratgeberState(); if (st) { st.aus = false; st.zu = false; } setOpt('ratgeber', true); },
  hilfereset: () => { try { localStorage.removeItem('ritter-tafelhilfe'); } catch (e) { /* ohne Speicher */ } ratgeberReset(); log('Die Erklärungen erscheinen wieder beim ersten Öffnen jeder Tafel.', 'good'); },
  optv: (d) => { setOpt(d.k, d.v); renderPanel(); },
  sprache: (d) => { setSprache(d.v); renderPanel(); if (G.onSprache) G.onSprache(); },
  vollbild: () => { if (G.toggleFullscreen) G.toggleFullscreen(); setTimeout(() => { if (G.ui.panel === 'optionen') renderPanel(); }, 400); },
  logm: (d) => { while (logMode() !== d.v) cycleLogMode(); renderPanel(); },
  bbs: (d) => { while (battleBarSize() !== d.v) cycleBattleBar(); renderPanel(); },
  bbo: (d) => { setBattleBarPlace(d.v); renderPanel(); },
  felder: (d) => { setOberflaecheFest(d.v === 'fest'); renderPanel(); },
  felderreset: () => { anordnungZuruecksetzen(); renderPanel(); },
  newgame: () => confirmDialog('Ein neues Spiel beginnen? Der aktuelle Fortschritt geht verloren, wenn du nicht gespeichert hast.', 'Neues Spiel', () => { closePanel(); if (G.toTitle) G.toTitle(); else if (G.showTitle) G.showTitle(); }),
};

export function initUI() {
  G.onLog = renderLog;
  // Felder verschieben oder festsetzen (anordnung.js)
  initAnordnung();
  // Symbole und Erklärblasen (symbole.js, erklaer.js)
  symInstall();
  symFill();
  initTips();
  initRatgeber();
  initKampagne();
  // Kunde: wichtige Nachricht (Geburt, Rückkehr von einer Reise); bleibt stehen, bis man klickt (höchstens 30 Sekunden)
  const kunde = byId('kunde');
  if (kunde) kunde.addEventListener('click', () => { kunde.hidden = true; });
  let kundeT = null;
  G.onAusblick = ausblickZeigen;
  byId('ausblick-weiter')?.addEventListener('click', ausblickZu);
  byId('ausblick-wunsch')?.addEventListener('click', () => steamWunsch('ausblick-bald'));
  G.onKunde = (titel, text, opt = null) => {
    if (!kunde) return;
    // Gespräch mit Sprechern (kampagne.js): als Zwischensequenz mit Sprechblasen (zwischen.js), sonst im Kasten
    if (!(opt && opt.bild) && String(text).includes('\n') && zwischenStart(titel, text)) return;
    byId('kunde-titel').textContent = titel; byId('kunde-text').textContent = text; kunde.hidden = false;
    // Mit Bild (Hochzeit): bleibt länger stehen
    const cv = byId('kunde-bild'), bild = opt && opt.bild;
    if (cv) { cv.hidden = !bild; if (bild === 'hochzeit') hochzeitBild(cv); }
    kunde.classList.toggle('mit-bild', !!bild);
    // Gespräch (kampagne.js): eine Zeile je Sprecher, links ausgerichtet, länger zum Lesen
    const gespraech = !bild && String(text).includes('\n');
    kunde.classList.toggle('gespraech', gespraech);
    clearTimeout(kundeT); kundeT = setTimeout(() => { kunde.hidden = true; }, bild ? 60000 : gespraech ? 50000 : 30000);
  };
  // Schlachtleiste (banner.js): sofort beim Drücken, weil sie sich laufend erneuert
  const bar = byId('battlebar');
  if (bar) bar.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    if (e.target.closest('.grip') || !e.target.closest('button, .bchip, [data-bact]')) { if (!oberflaecheFest()) dragBattleBar(bar, e); return; }
    const b = e.target.closest('[data-bact]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const a = b.dataset.bact;
    if (a === 'form') bannerFormKey(b.dataset.f);
    else if (a === 'order') { if (b.dataset.o === 'verfolgen') bannerOrder('verfolgen'); else if (G.setOrder) G.setOrder(b.dataset.o); }
    else if (a === 'sel') bannerSelect(b.dataset.id, e.shiftKey || e.ctrlKey || e.metaKey);
    else if (a === 'all') bannerSelectAll();
    else if (a === 'pause') log(bannerPause() ? 'Die Zeit steht still. Befehle gehen trotzdem; weiter mit Q.' : 'Die Schlacht geht weiter.', 'gold');
    else if (a === 'slow') log(bannerSlow() ? 'Zeitlupe: Die Schlacht läuft halb so schnell.' : 'Die Schlacht läuft wieder in voller Zeit.', 'gold');
    else if (a === 'plan') bannerCyclePlan(b.dataset.id);
    else if (a === 'show') bannerShow();
    else if (a === 'mini') G.ui.bbMini = !G.ui.bbMini;
    else if (a === 'size') { cycleBattleBar(); return; }
    else if (a === 'auf') { if (G.aufstellen) G.aufstellen(); }
    renderBattleBar(true);
  });
  // Freier Platz der Schlachtleiste: bei anderer Fenstergröße neu begrenzen
  window.addEventListener('resize', () => { if (bar && !bar.hidden) placeBattleBar(); });
  // Ein Klick auf eine Meldung öffnet die Chronik
  byId('log').addEventListener('click', (e) => { if (e.target.closest('[data-logmode]')) { cycleLogMode(); return; } if (e.target.closest('.msg') && G.started) openPanel('chronik'); });
  G.rumor = rumor;
  byId('panel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const f = ACTIONS[b.dataset.act];
    if (!f) return;
    f(b.dataset);
    if (TRADE_ACTS.has(b.dataset.act)) ratgeberMark('handel');
    if (b.dataset.act !== 'close' && G.ui.panel) refreshPanel();
  });
  // Lautstärke (Optionen): beim Ziehen gleich hörbar, ohne die Tafel neu zu zeichnen
  byId('panel').addEventListener('input', (e) => { if (e.target.closest('[data-vol]')) lautSetzen(e.target); });
  // Formulare in Tafeln (Reisen & Handel): Auswahl merken und die Schätzung neu rechnen
  byId('panel').addEventListener('change', (e) => {
    const el = e.target.closest('[data-field]');
    if (!el) return;
    const parts = el.dataset.field.split('.');
    const val = el.type === 'checkbox' ? el.checked : el.value;
    if (parts[0] === 'f') (G.ui.form = G.ui.form || {})[parts[1]] = val;
    else if (parts[0] === 's') { const sf = (G.ui.sf = G.ui.sf || {}); sf[parts[1]] = val; if (parts[1] === 'art') { sf.site = ''; sf.was = ''; } }
    // Banner (banner.js): Ziel beim Werben, Plan und Formation
    else if (parts[0] === 'bn') { if (parts[1] === 'to') G.ui.bnTo = val; else if (parts[1] === 'plan') setBannerPlan(parts[2], val); else if (parts[1] === 'form') setBannerForm(parts[2], val); }
    else if (parts[0] === 'q') { const qf = (G.ui.qf = G.ui.qf || {}); (qf[parts[1]] = qf[parts[1]] || {})[parts[2]] = val; }
    refreshPanel();
  });
  byId('dialog-yes').addEventListener('click', () => closeDialog(true));
  byId('dialog-no').addEventListener('click', () => closeDialog(false));
  byId('dialog-alt').addEventListener('click', () => { const a = dialogAlt; dialogAlt = null; dialogYes = null; dialogNo = null; byId('dialog').hidden = true; if (a && a.fn) a.fn(); });
}

