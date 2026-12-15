// Banner: Truppen werben, unter Bannern sammeln und Banner gegen Banner kämpfen lassen.
//
// Werben (Reiter „Truppen werben“ in Orten): In Dörfern, Marktflecken und Hallen das Bauernaufgebot und Dorfbogner, in
// Städten Söldner und Fachleute (Speerknechte mit Langschild, Schwertknechte, Armbrustschützen, Pavesenträger), in Abteien
// ein Feldgeistlicher, auf Burgen berittene Sergeanten und selten ein Ritter (TROOPS in data.js). Jeder Mann dient in einem
// Banner (G.s.troops, Feld banner). Dein eigenes Banner führst du selbst, jedes weitere ein Gefährte aus deinem Gefolge.
//
// Charakter: Jeder Gefährte hat Ruhmsucht (ruhm), Kühnheit (mut) und Gehorsam (zucht), fest aus seiner Kennung. Wer
// ruhmsüchtig und eigensinnig ist, prescht in der Schlacht auch ohne Befehl vor und will Gefangene machen; Zaghafte weichen
// früh zurück; Gehorsame halten sich an den Plan, den du ihnen gibst (Mitte, linke oder rechte Flanke, Rückhalt, Sturm).
//
// Schlacht (G.bb): Trifft dein Heer auf eine Gruppe, die dich angreift, stellen sich alle in Bannern auf; der Gegner teilt
// sich nach Fußvolk, Schützen und Reitern. Jedes Banner hat eine Formation (FORMS: Linie, Schildwall, Keil, Lockere
// Ordnung) und Moral. Die Formation wirkt nur, solange die Männer an ihren Plätzen stehen (Zusammenhalt):
//   Schildwall schlägt Reiter und Schützen (Schilde decken einander, ein Ansturm von vorn prallt ab, Speere stoßen zurück),
//   Keil schlägt Schildwall und Linie (bricht die Deckung auf, der Aufprall erschüttert), Reiter schlagen Keil, lockere
//   Ordnung und Schützen (von der Seite, in den Rücken), Schützen schlagen dichte Haufen ohne Schilde, lockere Ordnung
//   lässt Pfeile vorbeigehen, hält aber keinen Ansturm. Große Schilde (Langschild, Pavese) fangen mehr ab als kleine.
// Moral sinkt mit jedem Gefallenen, mit Hieben in Flanke und Rücken, mit dem Ansturm der Reiter, dem Fall des Führers; unter
// 35 wankt ein Banner, unter 18 flieht es. Ein Führer sammelt es wieder, wenn kein Feind mehr nah ist. Die Kämpfe laufen
// langsam (BN_PACE), und mit Q hält die Zeit an (Befehle gehen trotzdem), mit X läuft sie in Zeitlupe.
// Im Mehrspieler läuft die Zeit weiter (sie läuft für alle): Befehle gehen live über die Schlachtleiste. Beim Gast
// sind die Feinde Gruppen des Gastgebers (g.mirror): Sie stehen als Schattenbanner (b.shadow) in der Schlacht, mit
// Fahne, Stärke und Lage, doch was sie tun, rechnet der Gastgeber; Treffer gehen in der Gangart der Schlacht hinüber.

import { G, log, playerColor } from './state.js';
import { TROOPS, TROOP_IDS, FORMS, ITEMS, GROUP_TYPES, FACTIONS, LIVERY, T, RANKS, BANNER_RANKS, VET_EPITHETS, NAMES_M, dirText } from './data.js';
import { rand, randInt, pick, clamp } from './rng.js';
import {
  makeUnit, makeNpc, placeNear, unitSpeed, rebuildUnits, partyMembers, attack, chaseTo, followSlot, faceDir, moveToward, duelStep,
  nearestEnemy, isEnemy, engageGroup, spawnGroup, removeGroup, victorySpoils, groupHostile, inCombat, WALK, computeStats, groupsFeud, laufFeld,
  notwehrFeind, folgeFeind, rueckzugZiel, rueckzugGehen, nachlaufen, imBild, gruppenName,
} from './units.js';
import { findPath } from './world.js';
import { isWalkable, tileAt, landAt } from './world.js';
import { endTactics } from './tactics.js';
import { addRenown, changeRep, isAlly } from './politics.js';
import { siegeStatus, hofPlatz } from './siege.js';
import { castleSite, bLevel, homeBesieged, BELAGERT_NEIN } from './castle.js';
import { ringR, outerR } from './plots.js';
import { mauerPosten } from './render.js';
import { nearestWalkable } from './world.js';
import { cmdOfGroup, leaderDef, cmdWesen } from './heerfuehrer.js';
import { herrById, herrDisplayName } from './herren.js';
import { herrWesen, herrFarbe } from './lehen.js';
import { unitWesen, wesenAusPers, persAusWesen, wesenWert, wesenAnteil, wesenHaupt, omenFuer, WESEN_WERTE, wesenLerne, wesenNeu, wesenBekannt, wesenName } from './wesen.js';
import { vuName, leuteVorname } from './justice.js';
import { sfx, sfxAt } from './audio.js';
import { klangNach, klangSchlachtfeld } from './klangbett.js';
import { siteById } from './economy.js';
import { extrasMorale, enemyDread, woundBonus, woundDaysCut, flagLossMul, canRally, afterBattle, extrasWages, bannerExtras, dismissExtra } from './reliquien.js';

export const BN_MAX = 24;         // so viele Männer stehen in einem Banner
export const BN_BANNERS = 12;     // so viele Banner kann ein Herr noch führen
const BN_PACE = 0.3;              // Schaden in der Bannerschlacht (zu COMBAT_PACE): eine Schlacht dauert Minuten
G.bannerPace = BN_PACE;           // für Treffer über die Rechner (pvp.js)
// Beim Gast: eine Gruppe, die der Gastgeber rechnet (mpwelt.js), steht als Schattenbanner in der Schlacht
const bnGuestMirror = (g) => !!(g && g.mirror && G.mp && G.mp.role === 'guest');
const BN_CD = 1.25;               // und zwischen zwei Hieben vergeht etwas mehr Zeit als im Handgemenge
const BN_THINK = 0.6;             // so oft entscheidet ein Bannerführer neu (Sekunden)
const BN_START_R = 26;            // so nah muss ein feindlicher Haufen sein, damit die Banner entrollt werden
export const PLANS = {
  mitte: { name: 'Mitte', text: 'steht neben deinem Banner und rückt mit dir vor' },
  links: { name: 'Linke Flanke', text: 'deckt die linke Seite und greift dort an' },
  rechts: { name: 'Rechte Flanke', text: 'deckt die rechte Seite und greift dort an' },
  reserve: { name: 'Rückhalt', text: 'wartet hinter dir und hilft, wo eine Reihe wankt' },
  halten: { name: 'Stellung halten', text: 'bleibt stehen, wo es steht' },
  sturm: { name: 'Sturm', text: 'greift sofort den nächsten Feind an' },
};
export const PLAN_IDS = Object.keys(PLANS);
const MODE_TEXT = {
  folgen: 'folgt dir', halten: 'hält', stellung: 'stellt sich auf', vorruecken: 'rückt vor', sturm: 'stürmt',
  flanke: 'umgeht die Flanke', rueckzug: 'weicht zurück', abstand: 'schießt',
};

// ---------------------------------------------------------------- Spielstand
export function bannerList() {
  const s = G.s;
  if (!s.banners || !s.banners.length) s.banners = [{ id: 1, lead: 'held', form: 'linie', plan: 'mitte' }];
  return s.banners;
}
export function troopList() { return G.s.troops || (G.s.troops = []); }
// Einsatzbereit (Verwundete liegen im Tross und zählen nicht)
export function troopsOf(bid) { return troopList().filter((u) => u.banner === bid && !u.dead); }
// Alle Männer eines Banners, auch die Verwundeten
export function troopsAll(bid) { return troopList().filter((u) => u.banner === bid && (!u.dead || u.wounded)); }
export function bannerById(id) { return bannerList().find((b) => b.id === Number(id)) || null; }
// Führer: du, ein Gefährte oder ein Hauptmann aus den eigenen Reihen (capt: Kennung des Veteranen)
export function bannerLeader(b) {
  if (b.lead === 'held') return G.s.player;
  if (b.chief) return null;
  if (b.lead === 'capt') return troopList().find((u) => u.id === b.capt && !u.dead) || null;
  return G.s.companions.find((c) => c.id === b.lead && c.status === 'party') || null;
}
export function bannerName(b) {
  if (b.lead === 'held') return 'Dein Banner';
  if (b.chief) return `Banner von ${b.chief.name}`;
  const l = b.lead === 'capt' ? troopList().find((u) => u.id === b.capt) : G.s.companions.find((c) => c.id === b.lead);
  return l ? `Banner von ${l.name}` : 'Banner ohne Führer';
}
// Rang eines Mannes nach Erfahrung, Rang eines Banners nach seinen Schlachten
export function troopRank(u) { const x = u.xp || 0; let r = 0; for (let i = 1; i < RANKS.length; i++) if (x >= RANKS[i].xp) r = i; return r; }
export function bannerRank(sb) { const x = (sb && sb.xp) || 0; let r = 0; for (let i = 1; i < BANNER_RANKS.length; i++) if (x >= BANNER_RANKS[i].xp) r = i; return r; }
// Waffenbrüder: Anteil der Männer, die schon eine Schlacht in diesem Banner geschlagen haben
export function bannerBond(bid) {
  const l = troopsOf(bid);
  return l.length ? l.filter((u) => (u.bnBattles || 0) >= 1).length / l.length : 0;
}
// Sold aller Truppen am Tag
export function troopWages() { return troopList().reduce((a, u) => a + (u.probe ? 0 : u.wage || 0), 0) + extrasWages(); }

// Für den Spielstand (save.js): Truppen ohne Laufzeitdaten, Leihtruppen der Probeschlacht bleiben weg
export function troopSaveData(unitData) {
  return troopList().filter((u) => !u.probe && (!u.dead || u.wounded)).map((u) => ({
    ...unitData(u), tt: u.tt, banner: u.banner, wounded: u.wounded || 0, vname: !!u.vname, issued: u.issued || null, bnBattles: u.bnBattles || 0, kills: u.kills || 0, deeds: u.deeds || 0,
    // Lehnsleute eines Vasallen (heerfolge.js): wem sie gehören und bis wann sie bleiben
    ...(u.lehn ? { lehn: u.lehn, lehnBis: u.lehnBis } : {}),
    // Versprengt auf dem Weg zur Burg oder dort wartend (troopVersprengt)
    ...(u.versprengt ? { vsp: 1 } : {}),
  }));
}
export function bannerSaveData() {
  return bannerList().filter((b) => !b.probe).map((b) => ({ id: b.id, lead: b.lead, capt: b.capt || null, form: b.form, plan: b.plan, xp: b.xp || 0, honors: b.honors || [], bearer: b.bearer || null, battles: b.battles || 0, wins: b.wins || 0, garnison: !!b.garnison, quartier: !!b.quartier, mauer: !!b.mauer, belagertMauer: !!b.belagertMauer, slots: b.slots || null, kraenk: b.kraenk || 0 }));
}
export function restoreTroops(list) {
  return (list || []).filter((d) => TROOPS[d.tt]).map((d) => {
    const u = makeUnit({ ...d, kind: 'soldat' });
    // Ältere Stände: Beförderte hießen noch nach der alten Truppe, das Aufgebot trug Speer und Holzschild
    if (!d.vname && u.name !== TROOPS[d.tt].one && TROOP_ONES.has(u.name)) u.name = TROOPS[d.tt].one;
    if (d.tt === 'aufgebot' && u.eq.waffe === 'speer' && !(d.issued && d.issued.length)) { u.eq.schild = null; troopWaffe(u, TROOPS.aufgebot); }
    troopDress(u, d.tt);
    u.banner = d.banner || 1;
    u.xp = d.xp || 0; u.vname = !!d.vname; u.issued = d.issued || null; u.bnBattles = d.bnBattles || 0; u.kills = d.kills || 0; u.deeds = d.deeds || 0;
    if (d.pers) u.pers = d.pers;
    if (d.wesen) u.wesen = d.wesen;
    if (d.wounded) { u.wounded = d.wounded; u.dead = true; }
    if (typeof d.lehn === 'string') { u.lehn = d.lehn; u.lehnBis = +d.lehnBis || 0; }
    if (d.vsp) u.versprengt = { t: -99 };
    return u;
  });
}
// Truppen mit gemischtem Gerät (Bauernaufgebot): jeder bringt mit, was er hat, verteilt nach seiner Nummer
function troopWaffe(u, t) {
  if (!t.waffen) return false;
  u.eq.waffe = t.waffen[(u.id || 0) % t.waffen.length];
  if (ITEMS[u.eq.waffe] && ITEMS[u.eq.waffe].twoHanded) u.eq.schild = null;
  computeStats(u);
  return true;
}
// Gattungsnamen der Truppen (Bauer, Speerknecht …): wer keinen eigenen Namen hat, heißt nach seiner Truppe
const TROOP_ONES = new Set(Object.values(TROOPS).map((t) => t.one));
function troopDress(u, id) {
  const t = TROOPS[id];
  u.tt = id; u.team = 'player'; u.livery = playerColor(); u.mounted = !!u.st.horse;
  if (t.sidearm) u.sidearm = t.sidearm;
  if (t.priest) u.priest = true;
}

// ---------------------------------------------------------------- Charakter
// Die Züge eines Bannerführers (Ruhmsucht, Kühnheit, Gehorsam) folgen aus seiner Wesensart (wesen.js) und wachsen danach
// mit seinen Schlachten (bnExperience); die Farben selbst bleiben
export function persOf(u) {
  if (!u) return { ruhm: 0.4, mut: 0.5, zucht: 0.7 };
  if (u.pers && u.pers.ruhm >= 0 && u.pers.mut >= 0 && u.pers.zucht >= 0) return u.pers;
  u.pers = persAusWesen(unitWesen(u));
  return u.pers;
}
// Wesensart eines Hauptmanns ohne eigene Figur (Probeschlacht)
function chiefWesen(ch) { return ch ? ch.wesen || (ch.wesen = wesenAusPers(ch.pers || { ruhm: 0.4, mut: 0.5, zucht: 0.6 }, `chief:${ch.name}`)) : null; }
// Wesensart hinter einem Banner deines Gefolges
export function bannerWesen(sb) {
  if (!sb || sb.lead === 'held') return null;
  if (sb.chief) return chiefWesen(sb.chief);
  const lead = bannerLeader(sb);
  return lead ? unitWesen(lead) : null;
}
export function persText(p) {
  const w = [];
  if (p.ruhm > 0.65) w.push('ruhmsüchtig'); else if (p.ruhm < 0.3) w.push('bescheiden');
  if (p.mut > 0.68) w.push('kühn'); else if (p.mut < 0.32) w.push('zaghaft');
  if (p.zucht > 0.68) w.push('gehorsam'); else if (p.zucht < 0.32) w.push('eigensinnig');
  return w.length ? w.join(', ') : 'ausgeglichen';
}
export function persHint(p) {
  const s = [];
  if (p.ruhm > 0.55 && p.zucht < 0.5) s.push('prescht in der Schlacht auch ohne Befehl vor und will Gefangene machen');
  else if (p.ruhm > 0.65) s.push('sucht im Kampf die Ritter des Gegners, um sie gefangen zu nehmen');
  if (p.mut < 0.35) s.push('weicht zurück, wenn es schlecht steht');
  else if (p.mut > 0.7) s.push('hält auch aus, wenn die Reihen sich lichten');
  if (p.zucht > 0.68) s.push('hält sich an deinen Plan');
  else if (p.zucht < 0.32) s.push('hält sich nicht immer an deinen Plan');
  return s.length ? s.join('; ') : 'tut, was man von einem Bannerführer erwartet';
}

// ---------------------------------------------------------------- Werben
// Deine eigene Burg: das Aufgebot aus deinen Dörfern, ab der zweiten Ausbaustufe Sergeanten, ab der dritten Ritter
// Heimburg: Wer bei dir dient, hängt am Ausbau. Burgstufe (0 Ruine, 1 Holzburg, 2 Steinburg, 3 Festung) und ein heiles
// Gebäude der nötigen Stufe; die Unterkunft füllt dazu den Vorrat (je Stufe die Hälfte mehr). Regionale Leute
// (Langbogner, Axtkämpfer, Speerwerfer und die Leute der Gegend aus W7: Wehrleute, Galloway-Krieger, Birkebeiner,
// Almogavaren, Bogenreiter, Stadtreiter, Dienstmannen, Drużyna, Hirdmannen) nur, wo sie zu Hause sind. In al-Andalus
// dienen dir keine christlichen Truppen (ohne), dafür die Leute des Kalifen
const HEIM_TRUPPEN = [
  { id: 'aufgebot', lv: 0 }, { id: 'dorfbogner', lv: 0 },
  { id: 'schleuderer', lv: 1 }, { id: 'speerwerfer', lv: 1 }, { id: 'axtkaempfer', lv: 1 }, { id: 'langbogner', lv: 1 },
  { id: 'wehrleute', lv: 1 }, { id: 'fusssergeant', lv: 1 }, { id: 'galloway', lv: 1 }, { id: 'birkebeiner', lv: 1 }, { id: 'almogavar', lv: 1 },
  { id: 'almohade_speer', lv: 1, bau: ['kaserne', 1] }, { id: 'szekler', lv: 1, bau: ['stall', 1] }, { id: 'pruzzenreiter', lv: 1, bau: ['stall', 1] },
  { id: 'andalus_bogen', lv: 2, bau: ['schmiede', 1] }, { id: 'berber_reiter', lv: 2, bau: ['stall', 1] }, { id: 'stadtreiter', lv: 2, bau: ['stall', 1] },
  { id: 'druzyna', lv: 2, bau: ['stall', 1] }, { id: 'hirdmann', lv: 2, bau: ['kaserne', 2] }, { id: 'ministeriale', lv: 2, bau: ['stall', 2] },
  { id: 'andalus_reiter', lv: 3, bau: ['stall', 2] },
  { id: 'speerknecht', lv: 1, bau: ['kaserne', 1] },
  { id: 'priester', lv: 1, bau: ['kapelle', 1] },
  { id: 'schwertknecht', lv: 2, bau: ['schmiede', 1] },
  { id: 'sergeant', lv: 2, bau: ['stall', 1] },
  { id: 'armbruster', lv: 2, bau: ['schmiede', 2] },
  { id: 'pavesier', lv: 2, bau: ['kaserne', 2] },
  { id: 'ritter', lv: 3, bau: ['stall', 2] },
];
const HEIM_BAU_NAME = { kaserne: 'Unterkunft', kapelle: 'Kapelle', schmiede: 'Schmiede', stall: 'Stallungen' };
const isHeim = (site) => site.type === 'spieler' || site === homeSiteOf();
// Bestes heiles Gebäude dieser Art in deiner Burg (castle.js lässt sich hier nicht einbinden)
function heimBau(id) { let L = 0; for (const p of (G.s.castle && G.s.castle.plots) || []) if (p && p.id === id && !p.dmg && p.lv > L) L = p.lv; return L; }
// Was fehlt noch für diese Truppe in deiner Burg? (null: nichts)
function heimFehlt(id) {
  const e = HEIM_TRUPPEN.find((x) => x.id === id);
  if (!e) return null;
  const lv = G.s.castle ? G.s.castle.level : 0, need = [];
  if (lv < e.lv) need.push(['Ruine', 'Holzburg', 'Steinburg', 'Festung'][e.lv]);
  if (e.bau && heimBau(e.bau[0]) < e.bau[1]) need.push(`${HEIM_BAU_NAME[e.bau[0]]}${e.bau[1] > 1 ? ` Stufe ${e.bau[1]}` : ''}`);
  const brand = e.bau && (G.s.castle.plots || []).some((p) => p && p.id === e.bau[0] && p.dmg && p.lv >= e.bau[1]);
  return need.length ? `Dafür braucht deine Burg: ${need.join(' und ')}.${brand ? ` ${HEIM_BAU_NAME[e.bau[0]]} ist abgebrannt: erst ausbessern.` : ''}` : null;
}
export function siteTroopKinds(site) {
  if (isHeim(site)) return HEIM_TRUPPEN.map((e) => e.id).filter((id) => { const t = TROOPS[id]; return (!t.realms || t.realms.includes(site.realm)) && !(t.ohne && t.ohne.includes(site.realm)); });
  // ohne: in diesen Reichen gibt es sie nicht (in al-Andalus keine Ritter, Sergeanten und Speerknechte der Christen)
  return TROOP_IDS.filter((id) => { const t = TROOPS[id]; return t.where.includes(site.type) && (!t.realms || t.realms.includes(site.realm)) && !(t.ohne && t.ohne.includes(site.realm)); });
}
// Was ein Ort an Truppen bietet (null: hier nicht). Der Vorrat füllt sich jede Woche neu.
// Auch im Mehrspieler: jeder wirbt in seiner eigenen Welt (Bestand je Ort und Woche in seinem Stand)
export function troopOffers(site) {
  if (!site) return null;
  const kinds = siteTroopKinds(site);
  if (!kinds.length) return null;
  const town = G.s.towns[site.id] || (G.s.towns[site.id] = {});
  const week = Math.floor((G.s.day - 1) / 7);
  let st = town.troops;
  if (!st || st.week !== week) st = town.troops = { week, n: {} };
  // Neue Leute (auch mitten in der Woche, wenn ein Ausbau sie gerade erst möglich macht); daheim füllt die Unterkunft nach
  const mul = isHeim(site) ? 1 + 0.5 * heimBau('kaserne') : 1;
  for (const id of kinds) {
    if (id in st.n) continue;
    const t = TROOPS[id];
    st.n[id] = t.chance && Math.random() > t.chance ? 0 : Math.round(randInt(t.stock[0], t.stock[1]) * mul);
  }
  return kinds.map((id) => ({ id, t: TROOPS[id], n: st.n[id] || 0, cost: troopCost(id, site), why: troopBlock(id, site) }));
}
function homeSiteOf() { return G.s && G.s.seat ? G.world.sites.find((x) => x.id === G.s.seat) || null : null; }
function troopCost(id, site) {
  // Die eigenen Leute dienen billiger
  if (site.type === 'spieler' || site === homeSiteOf()) return Math.round(TROOPS[id].cost * 0.8);
  const rep = site.faction ? G.s.rep[site.faction] || 0 : 0;
  return Math.round(TROOPS[id].cost * (rep >= 50 ? 0.85 : rep >= 25 ? 0.93 : 1));
}
function troopBlock(id, site) {
  const t = TROOPS[id];
  // W35: Liegen Feinde vor der eigenen Burg, wirbt dort niemand
  if (isHeim(site) && homeBesieged()) return `${BELAGERT_NEIN}: Jetzt wirbt hier niemand.`;
  if (isHeim(site)) return heimFehlt(id);
  if (t.rep && site.faction && (G.s.rep[site.faction] || 0) < t.rep) return `${t.cls === 'ritter' && !t.realms ? 'Ritter' : t.name} dienen dir erst, wenn du bei den ${FACTIONS[site.faction].short} mindestens ${t.rep} Ansehen hast.`;
  return null;
}
// Platz im Banner: Es zählen nur die Kampfbereiten. Verwundete im Tross halten keinen Platz frei; wer genest und keinen
// Platz mehr findet, geht in ein anderes Banner (dailyTroops, genesenPlatz)
export function bannerRoom(bid) { return BN_MAX - troopsOf(bid).length; }

export function makeTroop(id, opts = {}) {
  const t = TROOPS[id];
  const level = opts.level ?? randInt(t.lv[0], t.lv[1]);
  const u = makeUnit({ kind: 'soldat', cls: t.cls, name: t.one, level, eq: { ...t.eq }, look: t.look, wage: t.wage, cost: t.cost });
  troopWaffe(u, t);
  troopDress(u, id);
  u.banner = opts.banner ?? 1;
  if (opts.probe) u.probe = true;
  if (opts.site) u.herkunft = opts.site.id;
  return u;
}

export function hireTroops(site, id, n, bid) {
  const offers = troopOffers(site) || [], o = offers.find((x) => x.id === id), b = bannerById(bid) || bannerList()[0];
  if (!o) return 0;
  if (o.why) { log(o.why, 'bad'); return 0; }
  if (G.bb) { log('Mitten in der Schlacht wirbt niemand.', 'bad'); return 0; }
  const stock = G.s.towns[site.id].troops.n;
  let k = 0, spent = 0;
  while (k < n) {
    if ((stock[id] || 0) <= 0) { if (!k) log(`In ${site.name} ist niemand mehr, der dienen will.`, 'bad'); break; }
    if (bannerRoom(b.id) <= 0) { if (!k) log(`${bannerName(b)} ist voll (${BN_MAX} kampfbereite Mann). Wirb für ein anderes Banner oder gib einem Gefährten ein eigenes.`, 'bad'); break; }
    if (G.s.gold < o.cost) { if (!k) log('Nicht genug Gold für das Handgeld.', 'bad'); break; }
    G.s.gold -= o.cost; spent += o.cost; stock[id]--;
    const u = makeTroop(id, { banner: b.id, site });
    placeNear(u, G.s.player.x, G.s.player.y, 2.2);
    troopList().push(u);
    k++;
  }
  if (k) {
    const t = TROOPS[id];
    // Wer in den eigenen Dörfern wirbt, nimmt den Familien die Arbeitskraft (stimmung.js)
    if (G.leuteSchock) G.leuteSchock(site, -Math.ceil(k / 4));
    log(`${k === 1 ? `Ein ${t.one}` : `${k} ${t.pl || t.name}`} ${k === 1 ? 'folgt' : 'folgen'} jetzt ${b.lead === 'held' ? 'deinem Banner' : bannerName(b).replace('Banner von', 'dem Banner von')}. Handgeld ${spent} Gold, Sold ${k * t.wage} Gold am Tag.`, 'good');
    rebuildUnits();
  }
  return k;
}

// ---------------------------------------------------------------- Banner verwalten
// Gefährten im Gefolge, die noch kein Banner führen
export function freeCaptains() {
  const used = new Set(bannerList().map((b) => b.lead));
  return partyMembers().filter((c) => !used.has(c.id));
}
// Veteranen, die als Hauptmann ein eigenes Banner führen könnten (aus den eigenen Reihen aufgestiegen)
export function freeVeterans() {
  const capts = new Set(bannerList().filter((b) => b.lead === 'capt').map((b) => b.capt));
  const l = troopList().filter((u) => !u.dead && !u.probe && !u.priest && troopRank(u) >= 2 && !capts.has(u.id)).sort((a, b) => (b.xp || 0) - (a.xp || 0));
  for (const u of l) vetName(u);
  return l;
}
// cid: Kennung eines Gefährten oder 'u' + Kennung eines Veteranen
export function newBanner(cid) {
  if (bannerList().filter((b) => !b.probe && !b.garnison).length >= BN_BANNERS) { log(`Mehr als ${BN_BANNERS} Banner kann niemand im Getümmel führen. Leg eines in die Garnison deiner Burg.`, 'bad'); return null; }
  const id = Math.max(1, ...bannerList().map((b) => b.id)) + 1;
  let b;
  if (String(cid).startsWith('u')) {
    const v = freeVeterans().find((u) => u.id === Number(String(cid).slice(1)));
    if (!v) { log('Nur ein Veteran kann Hauptmann werden.', 'bad'); return null; }
    b = { id, lead: 'capt', capt: v.id, form: 'linie', plan: v.st.ranged ? 'halten' : v.st.horse ? 'rechts' : 'mitte', xp: 0, honors: [] };
    bannerList().push(b);
    v.banner = id; v.bnBattles = 0;
    log(`${v.name} steigt aus den Reihen auf und führt als Hauptmann ein eigenes Banner. Charakter: ${persText(persOf(v))}.`, 'good');
    return b;
  }
  const c = freeCaptains().find((u) => u.id === Number(cid));
  if (!c) { log('Nur ein Gefährte aus deinem Gefolge oder ein Veteran kann ein Banner führen.', 'bad'); return null; }
  const plan = c.st.ranged ? 'halten' : c.st.horse ? 'rechts' : 'mitte';
  b = { id, lead: c.id, form: 'linie', plan, xp: 0, honors: [] };
  bannerList().push(b);
  log(`${c.name} führt jetzt ein eigenes Banner. Charakter: ${persText(persOf(c))}.`, 'good');
  return b;
}
export function disbandBanner(bid) {
  const b = bannerById(bid);
  if (!b || b.lead === 'held') return;
  const own = bannerList()[0];
  let moved = 0, gone = 0;
  for (const u of troopsAll(b.id)) {
    if (bannerRoom(own.id) > 0) { u.banner = own.id; u.bnBattles = 0; moved++; } else { troopDismiss(u); gone++; }
  }
  G.s.banners = bannerList().filter((x) => x !== b);
  log(`${bannerName(b)} ist aufgelöst.${moved ? ` ${moved} Mann gehen zu deinem Banner.` : ''}${gone ? ` ${gone} Mann gehen heim, weil dein Banner voll ist.` : ''}`);
  rebuildUnits();
}
// Truppen einer Art in ein anderes Banner verlegen (to: Kennung oder 'next')
export function moveTroops(bid, tt, n, to) {
  const list = bannerList(), i = list.findIndex((b) => b.id === Number(bid));
  if (i < 0) return;
  const dest = to === 'next' ? list[(i + 1) % list.length] : bannerById(to);
  if (!dest || dest.id === list[i].id) return;
  let k = 0;
  for (const u of troopsOf(list[i].id).filter((x) => x.tt === tt)) {
    if (k >= n || bannerRoom(dest.id) <= 0) break;
    if (u.id === list[i].capt || (list[i].bearer === u.id)) continue;
    u.banner = dest.id; u.bnBattles = 0; k++;
  }
  if (k && list[i].lead !== 'held') list[i].kraenk = (list[i].kraenk || 0) + 0.3;
  if (k) log(`${k === 1 ? `Ein ${TROOPS[tt].one} geht` : `${k} ${TROOPS[tt].pl || TROOPS[tt].name} gehen`} zu ${dest.lead === 'held' ? 'deinem Banner' : bannerName(dest).replace('Banner von', 'dem Banner von')}.`);
  else log(`${bannerName(dest)} ist voll.`, 'bad');
}
export function dismissTroops(bid, tt, n) {
  let k = 0;
  for (const u of troopsOf(Number(bid)).filter((x) => x.tt === tt)) { if (k >= n) break; troopDismiss(u); k++; }
  if (k) { log(`${k === 1 ? `Ein ${TROOPS[tt].one} ist` : `${k} ${TROOPS[tt].pl || TROOPS[tt].name} sind`} entlassen und ${k === 1 ? 'geht' : 'gehen'} heim.`); rebuildUnits(); }
}
export function setBannerPlan(bid, plan) { const b = bannerById(bid); if (b && PLANS[plan]) b.plan = plan; const r = G.bb && G.bb.banners.find((x) => x.sid === Number(bid)); if (r) { r.plan = plan; r.committed = plan === 'sturm'; } }
export function setBannerForm(bid, form) { const b = bannerById(bid); if (b && FORMS[form]) b.form = form; }

// Ein Mann verlässt das Heer (gefallen, entlassen, davongelaufen)
export function troopGone(u) {
  const L = troopList(), i = L.indexOf(u);
  if (i >= 0) L.splice(i, 1);
  u.dead = true;
  // Führte er ein Banner als Hauptmann, bleibt es ohne Führer; trug er das Banner, trägt es ein anderer
  for (const b of bannerList()) { if (b.lead === 'capt' && b.capt === u.id) b.capt = null; if (b.bearer === u.id) b.bearer = null; }
}
// Entlassen: Was du ihm gestellt hast, gibt er zurück
function troopDismiss(u) {
  if (u.issued && u.issued.length) for (const id of u.issued) if (ITEMS[id]) G.s.inventory.push(id);
  troopGone(u);
}

// ---------------------------------------------------------------- Garnison
// Bis zu drei Banner bleiben als Garnison auf deiner Burg, zusätzlich zu den zehn im Feld. Sie ziehen nicht mit, halten
// Wache im Hof und verteidigen die Burg bei einer Belagerung auf den Posten hinter der Mauer (siege.js).
export const BN_GARRISON = 3;
// In der Burg: Garnison (bleibt dauerhaft) oder einquartiert (W2: die Banner des Feldes, solange du sie dort lässt)
export function inBurg(b) { return !!(b && (b.garnison || b.quartier)); }
export function garrisonBanners() { return bannerList().filter(inBurg); }
export function isGarrisonTroop(u) { return !!u && !!u.banner && garrisonBanners().some((b) => b.id === u.banner); }
export function garrisonTroops() {
  const ids = garrisonBanners().map((b) => b.id);
  return ids.length ? troopList().filter((u) => !u.dead && ids.includes(u.banner)) : [];
}
function atHomeCastle() {
  const s = castleSite(), p = G.s.player;
  return !!s && Math.hypot(p.x - s.x, p.y - s.y) < ringR() + 10;
}
export function garrisonBlock(bid, on) {
  const b = bannerById(bid);
  if (!b || b.probe) return 'Dieses Banner gibt es nicht.';
  if (b.lead === 'held') return 'Dein eigenes Banner ziehst du selbst mit dir.';
  if (!castleSite() || !G.s.castle.level) return 'Ohne Burg gibt es keine Garnison.';
  if (!atHomeCastle()) return 'Banner legst du auf deiner Burg in die Garnison und holst sie dort wieder ab.';
  if (G.bb) return 'Nicht mitten in der Schlacht.';
  if (on && bannerList().filter((x) => x.garnison).length >= BN_GARRISON) return `Mehr als ${BN_GARRISON} Banner fasst deine Burg nicht.`;
  if (!on && bannerList().filter((x) => !x.probe && !x.garnison).length >= BN_BANNERS) return `Im Feld führst du schon ${BN_BANNERS} Banner.`;
  return null;
}
export function setGarrison(bid, on) {
  const why = garrisonBlock(bid, on);
  if (why) { log(why, 'bad'); return false; }
  const b = bannerById(bid), c = G.s.companions.find((x) => x.id === b.lead);
  b.garnison = !!on; b.quartier = false;
  // Ein Gefährte, der das Banner führt, bleibt mit ihm auf der Burg
  if (c) c.status = on ? 'garnison' : c.status === 'garnison' ? 'party' : c.status;
  for (const u of troopsOf(b.id)) { mauerWeg(u); u.gpost = null; u.post = null; u.holdPos = null; u.chase = null; if (!on) placeNear(u, G.s.player.x, G.s.player.y, 2.5); }
  if (!on) b.mauer = false;
  log(on ? `${bannerName(b)} bleibt als Garnison auf der Burg.` : `${bannerName(b)} verlässt die Garnison und zieht wieder mit dir.`, 'good');
  rebuildUnits();
  return true;
}
// Wache im Hof; in der Belagerung auf dem Posten (u.post, siege.js): Schützen schießen über die Mauer, Nahkämpfer
// stellen sich nur Feinden, die schon drinnen sind
function garrisonTick(u, dt, k0 = null) {
  const s = castleSite();
  if (!s) return;
  u.mounted = false;
  if (u.mauer && mauerTick(u, dt)) return;
  const sg = G.siege, inside = sg && sg.site === s && sg.walls ? sg.walls.inside : null;
  if (u.post) {
    const e = nearestEnemy(u, 16);
    if (e) {
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      if (d <= u.st.range + 0.15) { if (u.cd <= 0) attack(u, e); return; }
      if (!u.st.ranged && (!inside || inside(e.x, e.y))) { troopEngage(u, e, dt); return; }
    }
    if (Math.hypot(u.post.x - u.x, u.post.y - u.y) > 0.35) chaseTo(u, u.post.x, u.post.y, dt, 0.3, 1.1);
    return;
  }
  if (!u.gpost) {
    const k = k0 ?? Math.max(0, garrisonTroops().indexOf(u));
    const x = s.x - 2.6 + (k % 8) * 0.75, y = s.y + 2.6 + Math.floor(k / 8) * 0.75;
    const t = isWalkable(G.world, x, y) ? null : nearestWalkable(G.world, Math.floor(x), Math.floor(y), 4);
    u.gpost = isWalkable(G.world, x, y) ? { x, y } : t ? { x: t.x + 0.5, y: t.y + 0.5 } : { x: s.x, y: s.y + 2 };
  }
  if (Math.hypot(u.x - s.x, u.y - s.y) > 60) { u.x = u.gpost.x; u.y = u.gpost.y; u.path = null; return; }
  const e = nearestEnemy(u, 8);
  if (e) { troopEngage(u, e, dt); return; }
  if (Math.hypot(u.gpost.x - u.x, u.gpost.y - u.y) > 0.4) chaseTo(u, u.gpost.x, u.gpost.y, dt, 0.3);
}

// ---------------------------------------------------------------- Auf Mauer und Türmen (W2)
// Posten auf dem Wehrgang und den Türmen ohne Dach (render.js mauerPosten). Wer einen bekommt, geht zum Fuß im Hof,
// steigt hinauf (u.mz von 0 bis 1, Treppe oder Leiter) und steht dann oben: Schützen schießen weiter und frei über die
// Mauer, hinter den Zinnen prallt ein Teil der Pfeile ab (units.js applyHit), und zu Fuß erreicht sie nur, wer schon
// im Hof steht (units.js nearestEnemy). Nahkämpfer oben schlagen auf die, die unten an der Mauer stehen (Leitern).
// Wer hinauf darf: die Männer eines Banners in der Burg mit dem Befehl „Auf die Mauer“ (b.mauer), in einer Belagerung
// dazu alle Schützen der Burg und die Schützen der Verteidiger jeder belagerten Burg. Bricht die Mauer an einem
// Posten (Bresche, Fallbrücke, Leitern im Sturm: das Feld wird begehbar), steigen sie hinunter.
const MAUER_STEIG = 1.2, MAUER_WEIT = 2, MAUER_HIEB = 0.25;
let mauerT = -9;
// Posten eines Ortes: deine Burg (der äußere Ring, wenn es ihn gibt; in der Belagerung der Ring, um den es geht) oder
// eine belagerte Burg mit Mauerring
function mauerRingVon(s, sg) {
  if (!s || !G.world) return [];
  const C = G.s.castle, home = s === castleSite();
  let R;
  if (sg && sg.site === s) { if (!sg.walls || !sg.walls.R) return []; R = sg.walls.R; }
  else if (home) R = C && C.outer && outerR() ? outerR() : ringR();
  else return [];
  let lv;
  if (home) lv = C && C.outer && outerR() && R === outerR() ? (C.outer >= 2 ? 2 : 1) : C ? C.level : 0;
  else if (s.type === 'burg') lv = s.castleLevel ?? 2;
  else return [];
  return mauerPosten(s, lv, R);
}
// Steht die Mauer am Posten noch? (eine Bresche oder ein offener Einstieg macht das Feld begehbar)
const mauerHeil = (p) => !isWalkable(G.world, p.tx + 0.5, p.ty + 0.5);
export function mauerWeg(u) {
  if (!u || !u.mauer) return;
  if (u.mz > 0) { u.x = u.mauer.fx; u.y = u.mauer.fy; u.path = null; }
  u.mauer = null; u.mz = 0; u.mauerOben = null; u.mauerAb = false;
}
function mauerHinab(u) { if (u.mz > 0) { u.mauerAb = true; u.mauerOben = null; } else mauerWeg(u); }
// W36: Sind die Feinde fort, steigen die Banner, die nur für die Belagerung auf die Mauer gingen, herab und ziehen
// wieder mit dir
function mauerLoesen() {
  if (homeBesieged()) return;
  let n = 0;
  for (const b of bannerList()) {
    if (!b.belagertMauer) continue;
    b.belagertMauer = false; b.quartier = false; b.mauer = false; n++;
    for (const u of troopList()) if (u.banner === b.id) { mauerWeg(u); u.gpost = null; u.post = null; u.holdPos = null; u.chase = null; }
  }
  if (n) { log(n === 1 ? 'Die Feinde sind fort: Dein Banner steigt von der Mauer und zieht wieder mit dir.' : `Die Feinde sind fort: ${n} Banner steigen von der Mauer und ziehen wieder mit dir.`, 'good'); rebuildUnits(); }
}
// Posten verteilen (alle 0,7 s): wer schon oben ist, bleibt, solange er darf und die Mauer hält; die anderen bekommen den
// nächsten freien Posten, Nahkämpfer lieber auf der Mauer als auf einem Turm
function mauerVerteilen() {
  const home = castleSite(), sg = G.siege && G.siege.walls ? G.siege : null;
  const keep = sg && sg.L && sg.L.inKeep;
  const plan = [];
  // Deine Burg: Banner in der Burg
  if (home) {
    const hsg = sg && sg.site === home ? sg : null;
    const posts = keep && hsg ? [] : mauerRingVon(home, hsg), men = [];
    for (const u of garrisonTroops()) {
      if (u.bnr) continue;
      const b = bannerById(u.banner);
      men.push([u, posts.length > 0 && !u.priest && !u.versprengt && !!((b && b.mauer) || (hsg && u.st.ranged))]);
    }
    // In der Belagerung deiner Burg auch die Wachen der Burg (siege.js raiseDefenders)
    if (hsg && hsg.def && G.groups.includes(hsg.def)) for (const m of hsg.def.members) if (!m.dead && !m.bnr) men.push([m, posts.length > 0 && m.st.ranged]);
    plan.push([posts, men]);
  }
  // Eine andere belagerte Burg: die Schützen der Verteidiger
  if (sg && sg.site !== home && sg.def && G.groups.includes(sg.def)) {
    const posts = keep ? [] : mauerRingVon(sg.site, sg);
    plan.push([posts, sg.def.members.filter((m) => !m.dead && !m.bnr).map((m) => [m, posts.length > 0 && m.st.ranged])]);
  }
  for (const [posts, men] of plan) {
    const used = new Set(), want = [];
    for (const [u, soll] of men) {
      if (u.mauer) {
        if (soll && !u.mauerAb && posts.includes(u.mauer) && mauerHeil(u.mauer) && !used.has(u.mauer)) { used.add(u.mauer); continue; }
        if (!u.mauerAb) mauerHinab(u);
        continue;
      }
      if (soll) want.push(u);
    }
    for (const u of want) {
      let best = null, bd = Infinity;
      for (const p of posts) {
        if (used.has(p) || !mauerHeil(p)) continue;
        const d = Math.hypot(p.fx - u.x, p.fy - u.y) + (p.turm ? (u.st.ranged ? -1.5 : 4) : 0);
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) break;
      used.add(best); u.mauer = best; u.mz = 0; u.mauerAb = false; u.mauerOben = null; u.path = null;
    }
  }
}
// Ein Schritt für einen Mann mit Posten auf der Mauer; true, solange der Posten ihn beschäftigt
export function mauerTick(u, dt) {
  const p = u.mauer;
  if (!p || u.dead) return false;
  if (u.bnr) { mauerWeg(u); return false; }
  if (u.mauerAb) {
    u.mz = Math.max(0, (u.mz || 0) - dt / MAUER_STEIG);
    u.x = p.fx + (p.x - p.fx) * u.mz; u.y = p.fy + (p.y - p.fy) * u.mz; u.moving = true;
    faceDir(u, p.fx - p.x, p.fy - p.y);
    if (u.mz <= 0) mauerWeg(u);
    return true;
  }
  if (!(u.mz > 0)) {
    // Erst zum Fuß der Mauer im Hof
    if (Math.hypot(p.fx - u.x, p.fy - u.y) > 0.3) { chaseTo(u, p.fx, p.fy, dt, 0.2, 1.1); return true; }
    u.mz = 0.001;
    sfxAt('SCH-018', u.x, u.y, 0.5, 16);
  }
  if (u.mz < 1) {
    u.mz = Math.min(1, u.mz + dt / MAUER_STEIG);
    u.x = p.fx + (p.x - p.fx) * u.mz; u.y = p.fy + (p.y - p.fy) * u.mz; u.moving = u.mz < 1;
    faceDir(u, p.x - p.fx, p.y - p.fy);
    if (u.mz >= 1) u.mauerOben = p;
    return true;
  }
  // Oben: Ausschau nach außen, schießen oder hinunterschlagen
  u.x = p.x; u.y = p.y; u.moving = false; u.path = null; u.mauerOben = p;
  const reach = u.st.ranged ? u.st.range + MAUER_WEIT : u.st.range + MAUER_HIEB;
  const e = nearestEnemy(u, reach);
  if (e) { if (u.cd <= 0) attack(u, e); else faceDir(u, e.x - u.x, e.y - u.y); return true; }
  faceDir(u, -p.ix, -p.iy);
  return true;
}
G.mauerTick = mauerTick;
// W36: Liegen Feinde vor deiner Burg, darf jedes Banner auf Mauer und Palisade, das bei dir an der Burg steht (auch
// dein eigenes). Es zählt dann als einquartiert (b.belagertMauer) und zieht wieder mit dir, sobald die Feinde fort sind.
export function mauerBlock(b) {
  if (!b || b.probe) return 'Kein Banner.';
  if (inBurg(b)) return null;
  if (!homeBesieged()) return 'Auf die Mauer gehen nur Banner in der Burg (Garnison oder Quartier).';
  if (G.bb) return 'Nicht mitten in der Schlacht.';
  const s = castleSite(), R = (outerR() || ringR() || 4) + 4;
  if (!troopsOf(b.id).some((u) => Math.hypot(u.x - s.x, u.y - s.y) < R)) return 'Das Banner steht nicht bei der Burg.';
  return null;
}
// Alle Banner bei der Burg auf die Mauer (Belagerungstafel)
export function mauerAlle() {
  let n = 0;
  for (const b of bannerList()) if (!b.probe && !b.mauer && !mauerBlock(b) && setMauer(b.id, true, true)) n++;
  if (n) log(n === 1 ? 'Ein Banner besetzt Mauer und Türme.' : `${n} Banner besetzen Mauer und Türme.`, 'good');
  else log('Kein Banner steht bereit, das auf die Mauer könnte.', 'bad');
  return n;
}
// Befehl an ein Banner in der Burg: auf die Mauer oder zurück in den Hof
export function setMauer(bid, on, still = false) {
  const b = bannerById(bid);
  if (!b) return false;
  if (on && !inBurg(b)) {
    const why = mauerBlock(b);
    if (why) { log(why, 'bad'); return false; }
    b.quartier = true; b.belagertMauer = true;
    for (const u of troopsOf(b.id)) { u.gpost = null; u.post = null; u.holdPos = null; u.chase = null; }
    rebuildUnits();
  }
  if (!inBurg(b)) return false;
  b.mauer = !!on;
  if (!on) for (const u of troopsOf(b.id)) if (u.mauer) mauerHinab(u);
  mauerT = -9;
  if (!still) log(on ? `${bannerName(b)} besetzt Mauer und Türme.` : `${bannerName(b)} steigt von der Mauer und hält Wache im Hof.`, 'good');
  return true;
}
// Einquartieren (W2): Auf deiner Burg legst du alle Banner des Feldes (außer deinem) und dein Gefolge in die Burg.
// Sie bleiben dort, bis du sie wieder abholst: Wache im Hof oder auf der Mauer, Verteidigung bei einer Belagerung.
// Anders als die Garnison (höchstens drei Banner) behalten sie ihren Platz im Feld.
export function quartierBlock(on) {
  if (!castleSite() || !G.s.castle.level) return 'Ohne Burg gibt es kein Quartier.';
  if (!atHomeCastle()) return 'Einquartieren und abholen kannst du nur auf deiner Burg.';
  if (G.bb) return 'Nicht mitten in der Schlacht.';
  if (on && !bannerList().some((b) => !b.probe && !inBurg(b) && b.lead !== 'held') && !G.s.companions.some((c) => c.status === 'party')) return 'Niemand ist da, den du einquartieren könntest.';
  if (!on && !bannerList().some((b) => b.quartier) && !G.s.companions.some((c) => c.quartier && c.status === 'garnison')) return 'Niemand liegt im Quartier.';
  return null;
}
export function quartier(on) {
  const why = quartierBlock(on);
  if (why) { log(why, 'bad'); return false; }
  const p = G.s.player;
  let nb = 0, nc = 0;
  if (on) {
    for (const b of bannerList()) {
      if (b.probe || inBurg(b) || b.lead === 'held') continue;
      b.quartier = true; nb++;
      for (const u of troopsOf(b.id)) { u.gpost = null; u.post = null; u.holdPos = null; u.chase = null; }
    }
    for (const c of G.s.companions) if (c.status === 'party') { c.status = 'garnison'; c.quartier = true; nc++; }
    log(`Einquartiert: ${nb} Banner${nc ? ` und ${nc} aus deinem Gefolge` : ''}. Sie halten Wache auf ${castleSite().name || 'der Burg'}, bis du sie abholst.`, 'good');
  } else {
    for (const b of bannerList()) {
      if (!b.quartier) continue;
      b.quartier = false; b.mauer = false; nb++;
      for (const u of troopsOf(b.id)) { mauerWeg(u); u.gpost = null; u.post = null; u.holdPos = null; u.chase = null; placeNear(u, p.x, p.y, 2.5); }
    }
    for (const c of G.s.companions) if (c.quartier) { c.quartier = false; if (c.status === 'garnison') { c.status = 'party'; nc++; } }
    log(`Aus dem Quartier: ${nb} Banner${nc ? ` und ${nc} aus deinem Gefolge` : ''} ziehen wieder mit dir.`, 'good');
  }
  rebuildUnits();
  return true;
}

// Versprengt: Der Mann schlägt sich zur eigenen Burg durch (nach einer verlorenen Schlacht oder solange du gefangen
// bist) und wartet dort im Hof. Unterwegs wehrt er sich gegen Feinde, die ihm zu nahe kommen. Wo du nicht hinsiehst und
// der Weg weit ist, kommt er an, ohne dass man jeden Schritt rechnet (wie beim Nachlaufen).
function troopVersprengt(u, dt, k) {
  const s = castleSite();
  if (!s) { u.versprengt = null; return; }
  u.mounted = !!u.st.horse;
  const e = nearestEnemy(u, u.st.ranged ? u.st.range : 3);
  if (e) { troopEngage(u, e, dt); return; }
  const V = u.versprengt;
  if (!V.h) V.h = hofPlatz(k) || (() => { const n = nearestWalkable(G.world, Math.floor(s.x), Math.floor(s.y + 3), 6); return n ? { x: n.x + 0.5, y: n.y + 0.5 } : { x: s.x, y: s.y + 2 }; })();
  const h = V.h;
  const d = Math.hypot(h.x - u.x, h.y - u.y);
  if (d < 0.5) { u.moving = false; return; }
  if (d > 40 && !imBild(u.x, u.y) && !imBild(h.x, h.y)) { if (isWalkable(G.world, h.x, h.y)) { u.x = h.x; u.y = h.y; } else placeNear(u, h.x, h.y, 2); u.path = null; u.chase = null; return; }
  rueckzugGehen(u, h, dt);
}
// Versprengte wieder an dich ziehen: wenn du bei ihnen bist (an der Burg oder unterwegs) und kein Feind in der Nähe ist
function versprengtSammeln(L) {
  const p = G.s.player;
  if (p.dead || p.hidden || G.s.captive || inCombat()) return;
  let n = 0;
  for (const u of L) {
    if (!u.versprengt || u.dead) continue;
    if (G.time - u.versprengt.t < 15 && u.versprengt.t > 0) continue;
    if (Math.hypot(u.x - p.x, u.y - p.y) > 6) continue;
    u.versprengt = null; u.gpost = null; n++;
  }
  if (n) log(n === 1 ? 'Ein Versprengter reiht sich wieder bei dir ein.' : `${n} Versprengte reihen sich wieder bei dir ein.`, 'good');
}
// Für die Oberfläche: wie viele deiner Männer gerade versprengt sind
export function versprengtZahl() { return troopList().filter((u) => !u.dead && u.versprengt).length; }

// ---------------------------------------------------------------- Bannerträger
// Der Bannerträger ist ein Ehrenamt: Im Lärm der Schlacht richtet sich jeder nach dem Banner. Fällt es, wanken die
// Reihen; wird es erbeutet, ist die Ordnung dahin. Wer es trägt, bestimmst du; sonst der Erfahrenste im Banner.
export function bannerBearer(sb) {
  const l = troopsOf(sb.id).filter((u) => !u.priest && !(sb.lead === 'capt' && sb.capt === u.id));
  let u = l.find((x) => x.id === sb.bearer);
  if (!u) {
    u = l.slice().sort((a, b) => (a.st.ranged ? 1 : 0) - (b.st.ranged ? 1 : 0) || (b.xp || 0) - (a.xp || 0) || b.level - a.level)[0] || null;
    if (u) sb.bearer = u.id;
  }
  return u;
}
export function setBearer(bid, uid) {
  const sb = bannerById(bid), u = troopsOf(Number(bid)).find((x) => x.id === Number(uid));
  if (!sb || !u) return;
  sb.bearer = u.id;
  log(`${u.vname ? u.name : `Ein ${TROOPS[u.tt].one}`} trägt jetzt ${sb.lead === 'held' ? 'dein Banner' : bannerName(sb).replace('Banner von', 'das Banner von')}. Eine große Ehre.`, 'good');
}

// ---------------------------------------------------------------- Erfahrung
// Erfahrung für einen Mann; beim Aufstieg eine Stufe mehr, als Veteran ein Name, den man sich merkt
export function troopGain(u, xp, quiet = false) {
  if (!u || u.kind !== 'soldat' || u.probe) return;
  const r0 = troopRank(u);
  u.xp = (u.xp || 0) + xp;
  const r1 = troopRank(u);
  if (r1 <= r0) return;
  const k = u.hp / u.st.maxHp;
  u.level = Math.min(10, (u.level || 1) + (r1 - r0));
  computeStats(u); u.hp = Math.max(1, Math.round(k * u.st.maxHp));
  if (r1 >= 2 && !u.vname) {
    const was = TROOPS[u.tt].one;
    vetName(u);
    if (!quiet) log(`Ein ${was} hat sich in vielen Kämpfen bewährt. Man nennt ihn jetzt ${u.name}.`, 'good');
  } else if (!quiet && r1 === 3) log(`${u.name} gehört jetzt zur Kerntruppe deines Heeres.`, 'good');
}
// Veteranen heißen wie die Leute ihrer Gegend: aus dem Ort, in dem sie geworben wurden, sonst aus dem nächsten Ort.
// Manchmal trägt einer statt Vater, Handwerk oder Dorf einen Beinamen, den er sich im Feld verdient hat.
function vetOrt(u) {
  const s = u.herkunft && siteById(u.herkunft);
  if (s) return s;
  const W = G.world, x = u.x || (G.s && G.s.player.x) || 0, y = u.y || (G.s && G.s.player.y) || 0;
  if (!W) return null;
  let best = null, bd = Infinity;
  for (const o of W.sites) {
    if (Math.abs(o.x - x) > bd || Math.abs(o.y - y) > bd) continue;
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
function vetName(u) {
  if (u.vname) return;
  const s = vetOrt(u);
  u.name = !s ? `${pick(NAMES_M)} ${pick(VET_EPITHETS)}` : Math.random() < 0.35 ? `${leuteVorname(s)} ${pick(VET_EPITHETS)}` : vuName(s);
  u.vname = true;
}
// Beförderung: aus dem Bauern wird ein Speerknecht, aus dem Speerknecht ein Sergeant, aus dem Sergeant (Kerntruppe) ein
// Ritter. Die neue Ausrüstung stellst du; sie gehört dir und kommt zurück, wenn er geht.
// Wer aus einem Reich mit eigenen Truppen stammt (upIn, etwa al-Andalus), wird zu deren Leuten befördert
function upFor(u) {
  const t = TROOPS[u.tt];
  if (!t) return null;
  if (t.upIn && u.herkunft) { const s = G.world.sites.find((x) => x.id === u.herkunft); if (s && t.upIn[s.realm]) return t.upIn[s.realm]; }
  return t.up || null;
}
export function promoteInfo(u) {
  const up = upFor(u);
  if (!up) return null;
  const to = TROOPS[up.to], have = new Set(Object.values(u.eq).filter(Boolean));
  const gear = Object.values(to.eq).filter((id) => id && !have.has(id));
  // Was in deiner Truhe liegt, gibst du aus; den Rest lässt du schmieden und kaufen, zum halben Händlerpreis
  const chest = (G.s.inventory || []).slice(), fromChest = [];
  let buy = 0;
  for (const id of gear) { const i = chest.indexOf(id); if (i >= 0) { chest.splice(i, 1); fromChest.push(id); } else buy += ITEMS[id] ? Math.round(ITEMS[id].price * 0.5) : 0; }
  const cost = up.cost || Math.max(10, buy);
  return { to: up.to, rank: up.rank, gear, fromChest, cost, ready: troopRank(u) >= up.rank, knight: up.to === 'ritter' };
}
export function promoteTroops(bid, tt, n) {
  let k = 0, spent = 0;
  const names = [];
  let lastTo = null;
  for (const u of troopsOf(Number(bid)).filter((x) => x.tt === tt)) {
    if (k >= n) break;
    const pi = promoteInfo(u);
    if (!pi || !pi.ready) continue;
    if (G.s.gold < pi.cost) { if (!k) log('Nicht genug Gold für die Ausrüstung.', 'bad'); break; }
    G.s.gold -= pi.cost; spent += pi.cost;
    for (const id of pi.fromChest) { const i = G.s.inventory.indexOf(id); if (i >= 0) G.s.inventory.splice(i, 1); }
    const k0 = u.hp / u.st.maxHp, t = TROOPS[pi.to];
    lastTo = pi.to;
    u.issued = (u.issued || []).concat(pi.gear);
    u.tt = pi.to; u.eq = { ...t.eq }; u.cls = t.cls; u.look = t.look; u.wage = t.wage;
    troopWaffe(u, t);
    // Mit dem neuen Rang der neue Name: aus dem Bauer wird der Speerknecht (Veteranen behalten ihren eigenen)
    if (!u.vname) u.name = t.one;
    if (t.sidearm) u.sidearm = t.sidearm;
    if (pi.knight) { vetName(u); u.level = Math.max(u.level, 5); u.name = `Herr ${u.name}`; names.push(u.name); }
    computeStats(u); u.mounted = !!u.st.horse; u.hp = Math.max(1, Math.round(k0 * u.st.maxHp));
    k++;
  }
  if (!k) return 0;
  const t = TROOPS[tt], to = TROOPS[lastTo];
  if (names.length) log(`Du schlägst ${names.join(' und ')} zum Ritter. Fortan reitet ${names.length > 1 ? 'jeder' : 'er'} mit Lanze, Wappenschild und Schlachtross. Kosten ${spent} Gold.`, 'gold');
  else log(`${k === 1 ? `Ein ${t.one} wird` : `${k} ${t.pl || t.name} werden`} befördert: ${k === 1 ? to.one : to.pl || to.name}. Die Ausrüstung stellst du aus deiner Truhe und für ${spent} Gold aus der Schmiede.`, 'good');
  rebuildUnits();
  return k;
}
// Exerzieren auf der eigenen Burg: acht Stunden Drill bringen Erfahrung, aber höchstens bis „erprobt“
export function drillTroops(atHome, kaserne) {
  const p = G.s.player, L = troopList().filter((u) => !u.dead && !u.probe && Math.hypot(u.x - p.x, u.y - p.y) < 30);
  if (!atHome) { log('Exerzieren geht nur auf deiner Burg.', 'bad'); return 0; }
  if (!L.length) { log('Hier sind keine Truppen zum Exerzieren.', 'bad'); return 0; }
  if (G.s.drillDay === G.s.day) { log('Heute haben deine Leute schon exerziert.', 'bad'); return 0; }
  G.s.drillDay = G.s.day;
  const cap = RANKS[1].xp + 20, gain = Math.round(8 * (1 + kaserne * 0.5));
  let n = 0;
  for (const u of L) { if ((u.xp || 0) >= cap) continue; troopGain(u, Math.min(gain, cap - (u.xp || 0)), true); n++; }
  if (n) { sfx('NAH-036', 0.7); klangNach('KST-010', 1.5, 0.6); if (bLevel('kaserne') >= 2) klangNach('FRN-016', 3, 0.6); }
  log(n ? `Deine Leute exerzieren acht Stunden: Reihen schließen, Schildwall, Keil, Schwenken. ${n} Mann lernen dazu.` : 'Deine Leute können nichts mehr lernen, was man auf dem Hof lernen kann. Den Rest lehrt nur die Schlacht.', n ? 'good' : 'info');
  return n;
}
// Jeden Tag (castle.js): Verwundete im Tross genesen
export function dailyTroops() {
  let back = 0, umgesetzt = 0, voll = 0;
  // Kopie der Liste: Wer heimgeht, fällt aus troopList heraus (troopGone)
  // Hospiz (F11): Stufe 1 und 2 wie für Gefährten schneller (castle.js), der Feldscher ab Stufe 2 pflegt im Tross mit
  const hz = bLevel('hospiz'), schritt = [1, 1.5, 2, 2.5][hz] || 1;
  for (const u of [...troopList()]) {
    if (!u.wounded) continue;
    u.wounded = Math.max(0, u.wounded - schritt);
    if (u.wounded > 0) continue;
    u.wounded = 0; u.dead = false; u.hp = Math.round(u.st.maxHp * 0.7);
    // Ist sein Banner inzwischen wieder voll, findet er Platz in einem anderen, sonst geht er heim
    if (bannerRoom(u.banner) <= 0) {
      const ziel = genesenPlatz(u);
      if (!ziel) { voll++; troopGone(u); continue; }
      u.banner = ziel.id; u.bnBattles = 0; umgesetzt++;
    }
    if (isGarrisonTroop(u) && castleSite()) { u.gpost = null; placeNear(u, castleSite().x, castleSite().y + 2.5, 2); }
    else placeNear(u, G.s.player.x, G.s.player.y, 2.5);
    back++;
  }
  if (back) { log(`${back === 1 ? 'Ein Verwundeter ist' : `${back} Verwundete sind`} wieder kampfbereit.${umgesetzt ? ` ${umgesetzt} von ihnen ${umgesetzt === 1 ? 'tritt' : 'treten'} in ein anderes Banner, weil ihr altes voll ist.` : ''}`, 'good'); rebuildUnits(); }
  if (voll) { log(`${voll === 1 ? 'Ein Genesener findet' : `${voll} Genesene finden`} in keinem deiner Banner mehr Platz und ${voll === 1 ? 'geht' : 'gehen'} heim.`, 'bad'); rebuildUnits(); }
  dailyKraenkung();
}
// Ein Genesener, dessen Banner voll ist: erst ein anderes Feldbanner mit Platz (das leerste), sonst die Burgbesatzung
function genesenPlatz(u) {
  const garn = isGarrisonTroop(u);
  const frei = bannerList().filter((b) => !b.probe && b.id !== u.banner && !!b.garnison === garn && bannerRoom(b.id) > 0);
  const andere = frei.length ? frei : bannerList().filter((b) => !b.probe && b.id !== u.banner && bannerRoom(b.id) > 0);
  return andere.sort((a, c) => bannerRoom(c.id) - bannerRoom(a.id))[0] || null;
}
// Kränkung (wesen.js, Gelb verrät nur aus Kränkung): ohne Sold oder Brot nagt es an den Bannerführern, mit der Zeit
// vergeht es. Ein gelber Verräter kommt manchmal nach ein, zwei Wochen reuig zurück.
function dailyKraenkung() {
  const poor = G.s.gold <= 0 || (G.s.troopHunger || 0) > 0;
  for (const b of bannerList()) {
    if (b.lead === 'held' || b.probe) continue;
    const k0 = b.kraenk || 0;
    b.kraenk = Math.max(0, Math.round((k0 + (poor ? 0.5 : -0.12)) * 100) / 100);
    if (k0 < 2 && b.kraenk >= 2 && wesenAnteil(bannerWesen(b), 'gelb') >= 0.3) log(`${bannerName(b).replace('Banner von ', '')} murrt, man habe ihn übergangen. Ein Geschenk, Sold oder ein Platz in der ersten Reihe würden ihn versöhnen.`, 'bad');
  }
  const back = (G.s.reuig || []).filter((r) => r.day <= G.s.day);
  if (!back.length) return;
  G.s.reuig = G.s.reuig.filter((r) => r.day > G.s.day);
  for (const r of back) {
    const u = makeUnit({ ...r.u, kind: 'companion', status: 'party' });
    if (r.u.pers) u.pers = r.u.pers;
    if (r.u.wesen) u.wesen = r.u.wesen;
    placeNear(u, G.s.player.x, G.s.player.y, 2.5);
    u.lauf = { ...(u.lauf || {}), seit: G.s.day };   // Lebenslauf: im Dienst seit
    G.s.companions.push(u);
    log(`${u.name} kehrt reuig zurück, kniet vor dir nieder und bittet um Vergebung. ${u.female ? 'Sie' : 'Er'} dient dir wieder, ohne Banner und ohne Leute.`, 'gold');
  }
  rebuildUnits();
}
// Führt ein Gefährte kein Gefolge mehr an (Garnison, verwundet, entlassen), bleibt sein Banner ohne Führer
export function bannerLeaderOk(b) { return b.lead === 'held' || b.chief || !!bannerLeader(b); }

// Sold zahlen (castle.js, dailyCastle): Fehlt das Geld, läuft ein Teil davon
export function payTroopWages() {
  const w = troopWages();
  if (!w) return;
  if (G.s.gold >= w) { G.s.gold -= w; return; }
  G.s.gold = 0;
  const L = troopList().filter((u) => !u.probe);
  const n = Math.max(1, Math.ceil(L.length / 4));
  for (let k = 0; k < n && L.length; k++) troopGone(L.splice(randInt(0, L.length - 1), 1)[0]);
  log(`Kein Sold für die Truppen! ${n} Mann laufen davon.`, 'bad');
  rebuildUnits();
}
// Wirst du gefangen (gefangen.js), zerstreuen sich deine Truppen
export function troopsScatter() {
  const n = troopList().filter((u) => !u.probe).length;
  if (!n) return;
  G.s.troops = [];
  log(`Ohne ihren Herrn zerstreuen sich deine ${n} Mann Truppen.`, 'bad');
  rebuildUnits();
}
// Wirst du gefangen (gefangen.js): Deine Truppen schlagen sich zur eigenen Burg durch und sammeln sich dort, ein Teil
// läuft davon. Ohne Burg zerstreuen sie sich wie früher.
export function troopsZurBurg() {
  const L = troopList().filter((u) => !u.probe && !u.dead);
  const s = castleSite();
  if (!L.length) return;
  if (!s) { troopsScatter(); return; }
  const gar = new Set(garrisonBanners().map((b) => b.id));
  const feld = L.filter((u) => !gar.has(u.banner) && !u.versprengt);
  const weg = Math.floor(feld.length * 0.15);
  for (let k = 0; k < weg && feld.length; k++) troopGone(feld.splice(randInt(0, feld.length - 1), 1)[0]);
  // Wer weit von der Burg ist, ist schon daheim, wenn du im Kerker sitzt (dort steht die Zeit, solange die Tafel offen
  // ist, und das Bild zeigt den Kerker, nicht das Feld); wer nah an der Burg ist, läuft sichtbar hin (troopVersprengt)
  let k = garrisonTroops().length;
  const p = G.s.player;
  for (const u of feld) {
    u.versprengt = { t: G.time }; u.gpost = null; u.holdPos = null; u.path = null; u.chase = null;
    const h = hofPlatz(k++);
    if (h && Math.hypot(s.x - u.x, s.y - u.y) > 40 && Math.hypot(p.x - u.x, p.y - u.y) > 40) { u.versprengt.h = h; u.x = h.x; u.y = h.y; }
  }
  const n = troopList().filter((u) => !u.dead && u.versprengt).length;
  if (n) log(`Ohne ihren Herrn schlagen sich ${n} deiner Männer nach ${s.name} durch und sammeln sich dort${weg ? `; ${weg} sind davongelaufen` : ''}.`, 'bad');
  rebuildUnits();
}
// Wieder frei oder befreit: Die Versprengten stehen bei dir (rund um den Platz x, y)
export function troopsBeiDir(x, y) {
  for (const u of troopList()) { if (!u.versprengt || u.dead) continue; u.versprengt = null; u.gpost = null; placeNear(u, x, y, 3); }
}
// Befehl „Halten“: alle Truppen bleiben, wo sie stehen
export function troopsHold() { for (const u of troopList()) u.holdPos = { x: u.x, y: u.y }; ruheZiel.clear(); ruheMarsch.clear(); }

// ---------------------------------------------------------------- Marsch
// In Kolonne auf deinem Weg: Die Spur des Helden wird mitgeschrieben, jedes Banner zieht zu zweit (große zu dritt,
// sehr große zu viert)
// darauf hinterher, dein Banner zuerst, dann die der Gefährten mit etwas Abstand. Biegt der Weg ab, biegt die Kolonne
// dort ab, wo du abgebogen bist. Ganz fern (Fähre, Seereise, Heimkehr) stehen sie gleich wieder bei dir.
const TRAIL_STEP = 0.3, ROW_GAP = 0.9, COL_GAP = 0.8, BANNER_GAP = 1.4;
function trailUpdate(p, need) {
  let T = G.pTrail;
  const last = T && T[0];
  if (!T || !last || Math.hypot(p.x - last.x, p.y - last.y) > 8) {
    // Neu (Spielbeginn, Fähre, Heimkehr): gerade nach hinten entgegen der Blickrichtung
    const hx = p.dirX || 0.7, hy = p.dirY || 0.7, hl = Math.hypot(hx, hy) || 1;
    T = G.pTrail = [{ x: p.x, y: p.y }];
    for (let k = 1; k < 8; k++) T.push({ x: p.x - (hx / hl) * k, y: p.y - (hy / hl) * k });
  } else if (Math.hypot(p.x - last.x, p.y - last.y) >= TRAIL_STEP) T.unshift({ x: p.x, y: p.y });
  // so lang wie die Kolonne und etwas mehr
  let len = 0, i = 1;
  for (; i < T.length && len < need + 4; i++) len += Math.hypot(T[i].x - T[i - 1].x, T[i].y - T[i - 1].y);
  if (T.length > i + 1) T.length = i + 1;
  return T;
}
// Punkt und Richtung auf der Spur in der Entfernung d hinter dem Helden (über die Spur hinaus geradeaus weiter)
function trailAt(T, d, cur) {
  let acc = cur.acc, i = cur.i;
  while (i < T.length - 1) {
    const a = T[i], b = T[i + 1], seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + seg >= d && seg > 1e-6) { const t = (d - acc) / seg; cur.acc = acc; cur.i = i; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: (a.x - b.x) / seg, dy: (a.y - b.y) / seg }; }
    acc += seg; i++;
  }
  cur.acc = acc; cur.i = i;
  const a = T[Math.max(0, T.length - 2)], b = T[T.length - 1], seg = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const dx = (a.x - b.x) / seg, dy = (a.y - b.y) / seg, over = d - acc;
  return { x: b.x - dx * over, y: b.y - dy * over, dx, dy };
}
export function updateTroops(dt) {
  if (G.time - mauerT > 0.7) { mauerT = G.time; mauerLoesen(); mauerVerteilen(); }
  const L = troopList();
  if (!L.length) return;
  const gar = new Set(garrisonBanners().map((b) => b.id));
  // Sitzt der Held im Kerker (gefangen.js), schlagen sich alle Banner zur Burg durch und halten dort Wache
  if (G.s.captive && !G.bb) {
    let k = garrisonTroops().length;
    for (const u of L) if (!u.dead) { if (!gar.has(u.banner) && !u.versprengt) u.versprengt = { t: G.time }; if (gar.has(u.banner)) garrisonTick(u, dt); else troopVersprengt(u, dt, k++); }
    return;
  }
  if (gar.size) for (const u of L) if (!u.dead && gar.has(u.banner) && !u.bnr) garrisonTick(u, dt);
  // Versprengte (nach einer verlorenen Schlacht): zur Burg, bis du sie dort oder unterwegs wieder an dich ziehst
  let kv = garrisonTroops().length, nv = 0;
  for (const u of L) if (!u.dead && u.versprengt && !u.bnr && !gar.has(u.banner)) { nv++; if (!G.bb) troopVersprengt(u, dt, kv++); }
  if (G.bb) {
    let rk = partyMembers().length;
    for (const u of L) if (!u.dead && !(gar.has(u.banner) && !u.bnr)) { if (u.bnr) updateBannerMember(u, dt); else if (u.versprengt) troopVersprengt(u, dt, kv++); else troopMarch(u, null, dt, rk++); }
    return;
  }
  if (nv) versprengtSammeln(L);
  if (ruheZiel.size) ruheZielTick();
  if (ruheMarsch.size) ruheMarschTick(dt);
  let rk = partyMembers().length;
  const p = G.s.player;
  const banners = bannerList().filter((b) => !inBurg(b)).map((b) => ({ b, list: L.filter((u) => u.banner === b.id && !u.dead && !u.versprengt) })).filter((x) => x.list.length);
  const start = 1.8 + Math.ceil(partyMembers().length / 2) * 1.05;
  let need = start;
  for (const x of banners) { x.w = x.list.length > 60 ? 4 : x.list.length > 24 ? 3 : 2; need += Math.ceil(x.list.length / x.w) * ROW_GAP + BANNER_GAP; }
  const T = trailUpdate(p, need), cur = { i: 0, acc: 0 };
  let back = start;
  for (const { list, w } of banners) {
    // Reiter vorn, dann Fußvolk, Schützen, der Geistliche zuletzt (die Reihenfolge bleibt fest, kein Gedränge)
    const order = list.slice().sort((a, c) => (c.st.horse ? 1 : 0) - (a.st.horse ? 1 : 0) || (a.priest ? 1 : 0) - (c.priest ? 1 : 0) || (a.st.ranged ? 1 : 0) - (c.st.ranged ? 1 : 0) || a.id - c.id);
    order.forEach((u, i) => {
      const row = Math.floor(i / w), inRow = Math.min(w, order.length - row * w), col = (i % w) - (inRow - 1) / 2;
      const q = trailAt(T, back + row * ROW_GAP, cur);
      // quer zur Marschrichtung; liegt der Platz im Hindernis, geht er auf der Spur selbst
      let sx = q.x - q.dy * col * COL_GAP, sy = q.y + q.dx * col * COL_GAP;
      if (col && !isWalkable(G.world, sx, sy)) { sx = q.x; sy = q.y; }
      troopMarch(u, { x: sx, y: sy }, dt, rk++);
    });
    back += Math.ceil(order.length / w) * ROW_GAP + BANNER_GAP;
  }
}
function troopMarch(u, slot, dt, k = 0) {
  const p = G.s.player, order = G.s.order;
  u.mounted = !!u.st.horse;
  // Beim Rückzug in die Burg (units.js rueckzugGehen) bleiben sie dort, auch wenn der Held weiterzieht
  const heim = order === 'rueckzug' ? rueckzugZiel(u, k) : null;
  // Ganz abgehängt (Fähre, Seereise, Heimkehr): an den eigenen Platz in der Kolonne, nicht neben den Helden. Gemessen
  // wird am Platz, denn eine lange Kolonne reicht weiter als 32 Felder hinter den Helden (sonst sprangen die Letzten
  // im Zug immer wieder nach vorn und liefen zurück)
  const ref = slot || p;
  // W1: Hat das Banner ein Angriffsziel, geht jeder auf den nächsten Mann dieser Gruppe los (wer unterwegs angegriffen
  // wird, wehrt sich zuerst)
  const zg = ruheZiel.size && !G.bb && !heim ? ruheZiel.get(u.banner) : null;
  if (zg && !u.priest) {
    let e = nearestEnemy(u, u.st.range + 0.5), bd = Infinity;
    if (!e) for (const m of zg.members) { if (m.dead) continue; const d = Math.hypot(m.x - u.x, m.y - u.y); if (d < bd) { bd = d; e = m; } }
    if (e) { troopEngage(u, e, dt); return; }
  }
  if (!heim && Math.hypot(u.x - ref.x, u.y - ref.y) > 32) { nachlaufen(u, ref.x, ref.y, dt); return; }
  if (!u.priest) {
    // Beim Folgen bleiben die Truppen beim Helden, statt in jeden Feind in der Nähe zu laufen (units.js folgeFeind)
    const e = order === 'rueckzug' ? notwehrFeind(u) : order === 'halten' ? nearestEnemy(u, u.st.range + 1.5) : order === 'angriff' ? nearestEnemy(u, 14, p) || nearestEnemy(u, u.st.range + 0.5) : folgeFeind(u, p);
    if (e) { troopEngage(u, e, dt); return; }
  }
  if (heim) { rueckzugGehen(u, heim, dt); return; }
  if (order === 'halten' && u.holdPos) { chaseTo(u, u.holdPos.x, u.holdPos.y, dt, 0.3); return; }
  const s = slot || { x: p.x, y: p.y };
  const d = Math.hypot(s.x - u.x, s.y - u.y);
  u.catchUp = d > 3;
  followSlot(u, s.x, s.y, G.playerVel ? G.playerVel.x : 0, G.playerVel ? G.playerVel.y : 0, dt, d > 3 ? 1.4 : 1.1);
}
function troopEngage(u, e, dt) {
  const d = Math.hypot(e.x - u.x, e.y - u.y), r = u.st.range;
  if (u.st.ranged && d < 2.2 && r > 3) moveToward(u, u.x - (e.x - u.x), u.y - (e.y - u.y), dt, 0.05, 0.9);
  else if (d > r * 0.95) chaseTo(u, e.x, e.y, dt, r * 0.85);
  if (d <= r + 0.15 && u.cd <= 0) attack(u, e);
}

// ---------------------------------------------------------------- Schlacht: Aufstellung
function bnCenter(list) {
  let x = 0, y = 0, n = 0;
  for (const m of list) if (!m.dead) { x += m.x; y += m.y; n++; }
  return n ? { x: x / n, y: y / n } : null;
}
function bnRoleOf(list) {
  let r = 0, h = 0, n = 0;
  for (const m of list) { if (m.priest) continue; n++; if (m.st.ranged) r++; else if (m.st.horse) h++; }
  return r > n * 0.5 ? 'schuetze' : h > n * 0.5 ? 'reiter' : 'fuss';
}
function bnShieldShare(b) {
  let s = 0, n = 0;
  for (const m of b.members) { if (m.priest || m.st.ranged) continue; n++; if ((m.st.block || 0) > 0) s++; }
  return n ? s / n : 0;
}
function bnSpeeds(b) {
  let base = Infinity, range = 0;
  for (const m of b.members) {
    if (m.priest) continue;
    base = Math.min(base, m.st.speed * (m.st.horse ? 1 + m.st.horse.speed : 1));
    if (m.st.ranged) range = Math.max(range, m.st.range);
  }
  if (!isFinite(base)) base = 1.4;
  b.speed = base * WALK * FORMS[b.form].speed;
  b.runSpeed = base * 0.85;
  b.range = range || 6;
}

// Plätze in Front-Koordinaten: l quer (rechts positiv), f nach vorn. Vorn in der Mitte der Führer, dann die größten
// Schilde, dahinter das übrige Fußvolk, die Schützen und ganz hinten der Geistliche.
// Plätze in einer Formation (l quer, f nach vorn; vorderste Reihe und Mitte zuerst): für die Schlacht und für das
// Aufstellen vorher (W14)
function bnFormPts(n, form, role) {
  const F = FORMS[form] || FORMS.linie, horse = role === 'reiter' ? 1.4 : 1, pts = [];
  if (form === 'keil') {
    for (let r = 0; pts.length < n; r++) for (let j = 0; j <= 2 * r && pts.length < n; j++) pts.push({ l: (j - r) * F.col * horse, f: -r * F.row * horse });
  } else {
    // F6: Der Schildwall steht Schulter an Schulter (Abstand knapp über dem Gedränge-Abstand 0,42), drei Glieder tief
    const per = form === 'schildwall' ? 2.6 : form === 'locker' ? 2 : role === 'schuetze' ? 2 : 3;
    const w = clamp(Math.ceil(n / per), 3, role === 'schuetze' ? 14 : 12);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / w), inRow = Math.min(w, n - row * w), col = i % w;
      pts.push({ l: (col - (inRow - 1) / 2) * F.col * horse, f: -row * F.row * horse });
    }
  }
  pts.sort((p, q) => q.f - p.f || Math.abs(p.l) - Math.abs(q.l));
  return pts;
}
function bnLayout(b) {
  const bearer = b.flag === 'oben' && b.bearer && !b.bearer.dead && b.members.includes(b.bearer) && b.bearer !== b.lead ? b.bearer : null;
  let list = b.members.filter((m) => !m.dead && m !== bearer);
  const rank = (m) => (m === b.lead ? -100 : m.priest ? 100 : m.st.ranged ? 50 : -(m.st.block || 0) * 40 - (m.st.armorDef || 0));
  list.sort((a, c) => rank(a) - rank(c));
  if (bearer) list.push(bearer);
  const n = list.length, pts = bnFormPts(n, b.form, b.role);
  // Der Bannerträger steht in der zweiten Reihe in der Mitte: gut zu sehen, nicht als Erster im Getümmel
  if (bearer) {
    list.pop();
    let idx = pts.findIndex((q) => q.f < pts[0].f - 0.05);
    if (idx < 0) idx = Math.min(1, n - 1);
    list = list.slice(0, idx).concat([bearer], list.slice(idx));
  }
  // Dein Banner steht hinter dir: Du bist die Spitze
  const back = b.key === 'eigen' ? 1.1 : 0;
  let hw = 0, dp = 0;
  list.forEach((m, i) => { const s = pts[i]; m.bslot = { l: s.l, f: s.f - back }; hw = Math.max(hw, Math.abs(s.l)); dp = Math.max(dp, -s.f + back); });
  b.halfW = hw; b.depth = dp;
  bnSpeeds(b);
}
function bnSlotPos(b, m) {
  const s = m.bslot || { l: 0, f: 0 };
  const x = b.ax - b.fy * s.l + b.fx * s.f, y = b.ay + b.fx * s.l + b.fy * s.f;
  // Ohne neues Objekt je Bild und Mann (bei 1000 Mann spürbar für die Speicherbereinigung)
  if (isWalkable(G.world, x, y)) { if (m._bs) { m._bs.x = x; m._bs.y = y; } else m._bs = { x, y }; return m._bs; }
  return m._bs || { x: b.ax, y: b.ay };
}

// Mut zu Beginn: Führer, Güte und Rang der Leute, Segen, Ritter, Bauern; dazu Waffenbrüder (wer schon zusammen gekämpft
// hat), der Ruf des Banners und seine Siegesehren
function bnMoraleStart(b) {
  let lv = 0, n = 0, peas = 0, kn = 0, rk = 0, bond = 0;
  for (const m of b.members) {
    n++; lv += m.level || 1; if (m.cls === 'bauer') peas++; if (m.cls === 'ritter') kn++;
    if (m.kind === 'soldat') { rk += troopRank(m); if ((m.bnBattles || 0) >= 1) bond++; }
  }
  let mo = 52 + (b.lvl || 1) * 3 + (n ? (lv / n) * 2.5 : 0) + (b.priest ? 15 : 0) + (kn > n * 0.4 ? 8 : 0) - (peas > n * 0.5 ? 10 : 0);
  if (n) mo += (rk / n) * 4 + (bond / n) * 8;
  if (b.sb) mo += bannerRank(b.sb) * 4 + Math.min(10, (b.sb.honors || []).length * 2);
  if (b.key === 'eigen') mo += 5;
  // Zubehör (Reliquie, Prachtbanner, Hornbläser), Feldkaplan, Vorzeichen und Hunger (reliquien.js)
  if (b.side === 0 && (b.key === 'eigen' || b.key === 'gefolge')) mo += extrasMorale(b.sb, true);
  else if (b.side === 1) mo -= enemyDread();
  return clamp(Math.round(mo), 30, 100);
}

function bnMake(bb, o) {
  const b = {
    id: bb.banners.length + 1, side: o.side, key: o.key, sid: o.sid || null, name: o.name, leadName: o.leadName || o.name,
    color: o.color, arms: o.arms || null, lead: o.lead || null, members: o.members.slice(), form: o.form || 'linie', order: o.order || 'folgen',
    mode: o.mode || 'stellung', plan: o.plan || 'mitte', pers: o.pers || { ruhm: 0.5, mut: 0.5, zucht: 0.6 }, wesen: o.wesen || null, lvl: o.lvl || 1,
    group: o.group || null, ax: 0, ay: 0, fx: 1, fy: 0, vx: 0, vy: 0, hx: 0, hy: 0, coh: 1, err: 0, thinkT: Math.random() * BN_THINK,
    state: 'bereit', tgt: null, said: {}, hitT: -99, arrowT: -99, fightT: 0, committed: false, selfWill: false, gone: false,
    sb: o.sb || null, group: o.group || null, flag: 'oben', bearer: null, kills: 0,
  };
  b.priest = b.members.some((m) => m.priest);
  b.role = bnRoleOf(b.members);
  b.start = b.members.length;
  b.startIds = new Set(b.members.map((m) => m.id));
  for (const m of b.members) { mauerWeg(m); m.bnr = b; m.tgt = null; m._bs = null; m.inForm = false; }
  if (!b.lead || !b.members.includes(b.lead)) {
    const best = b.members.filter((m) => !m.priest).sort((p, q) => (q.cmdLead ? 99 : 0) - (p.cmdLead ? 99 : 0) || q.level - p.level)[0];
    if (!(b.key === 'eigen')) b.lead = best || b.members[0];
  }
  // Der Bannerträger: dein bestimmter Mann, sonst der Erfahrenste neben dem Führer
  const bt = o.bearer && b.members.includes(o.bearer) ? o.bearer : b.members.filter((m) => m !== b.lead && !m.priest && !m.st.ranged).sort((p, q) => (q.xp || 0) - (p.xp || 0) || q.level - p.level)[0];
  b.bearer = bt || b.members.find((m) => m !== b.lead && !m.priest) || b.lead || null;
  b.bearerId = b.bearer ? b.bearer.id : null;
  const c = bnCenter(b.members);
  if (c) { b.ax = c.x; b.ay = c.y; }
  if (o.form === 'schildwall' && bnShieldShare(b) < 0.5) b.form = 'linie';
  b.morale = b.mstart = bnMoraleStart(b);
  let rk = 0, bond = 0, n = 0;
  for (const m of b.members) if (m.kind === 'soldat') { n++; rk += troopRank(m); if ((m.bnBattles || 0) >= 1) bond++; }
  b.cohNeed = n ? clamp(0.5 - (bond / n) * 0.1 - (rk / n) * 0.03, 0.32, 0.5) : 0.5;
  bnLayout(b);
  bb.banners.push(b);
  return b;
}

// Wesensart eines fremden Bannerführers (wesen.js): Heerführer und Herren nach ihrer Art, Banden eher Rot und Gelb,
// Heere eher Blau und Rot, sonst gemischt (fest aus der Gruppe)
function bnFoeWesen(g) {
  // Fest vorgegeben (Messreihen je Farbe, Probeschlachten)
  if (g.wesenFix && g.wesenFix.seed != null) return g.wesenFix;
  if (g.probePers) return wesenAusPers(g.probePers, `probe:${g.label || g.type}`);
  const c = cmdOfGroup(g);
  if (c && cmdWesen(c.id)) return cmdWesen(c.id);
  const hl = bnHerr(g);
  if (hl) return herrWesen(hl);
  const wild = g.type === 'banditen' || g.type === 'raubritter';
  return wesenNeu(`g:${g.type}:${g.id}`, wild ? { rot: 3, gelb: 1.6, gruen: 0.3, blau: 1 } : g.army ? { rot: 1.6, gelb: 1, gruen: 0.6, blau: 1.8 } : null);
}
// Charakter eines fremden Bannerführers: aus seiner Wesensart, mit etwas Zufall je Schlacht
function bnFoePers(g, w) {
  if (g.probePers) return { ...g.probePers };
  const p = persAusWesen(w);
  return { ruhm: clamp(p.ruhm + rand(-0.08, 0.08), 0, 1), mut: clamp(p.mut + rand(-0.08, 0.08), 0, 1), zucht: clamp(p.zucht + rand(-0.08, 0.08), 0, 1) };
}
// Der Herr, dem ein Heer gehört (herrpolitik.js)
function bnHerr(g) { return g && g.herrHeer ? herrById(g.herrHeer) : null; }
function bnGroupColor(g) {
  const gt = GROUP_TYPES[g.type];
  const hl = bnHerr(g);
  if (hl) return herrFarbe(hl);
  return LIVERY[g.faction] || gt.livery || (g.faction && FACTIONS[g.faction] ? FACTIONS[g.faction].color : '#7a3a2a');
}
const ROLE_NAME = { fuss: 'Fußvolk', schuetze: 'Schützen', reiter: 'Reiter' };
// ---------------------------------------------------------------- Heere in Bannern (W15)
// Ein Heer (Königsheer, Heerführer, Heer eines Herrn) zieht nicht als ein Haufen, sondern in Bannern wie deine:
// Fußvolk je bis 20, Schützen bis 18, Reiter bis 14, jedes mit Hauptmann, Fahnenträger und eigener Formation. Auf dem
// Marsch ziehen die Banner in Kolonne auf dem Weg, den die Spitze genommen hat (der Feldherr voran, dann Reiter,
// Fußvolk, Schützen); steht das Heer ein paar Augenblicke, stellen sich die Banner in Schlachtordnung: Fußvolk in der
// Mitte, Reiter an den Flanken, Schützen und der Feldherr dahinter. Kommt es zur Schlacht, werden es dieselben Banner.
const ARMY_CAP = { fuss: 20, schuetze: 18, reiter: 14 };
const ARMY_FORM = { fuss: 'linie', schuetze: 'locker', reiter: 'keil' };
const ARMY_GAP = 1.8, ARMY_ROWW = 40;
function bnUnitRole(m) { return m.st.ranged ? 'schuetze' : m.st.horse ? 'reiter' : 'fuss'; }
// Die Banner einer Gruppe; neu geteilt, sobald einer fällt oder dazukommt (die Liste wird dann ersetzt oder länger)
export function groupBanners(g) {
  const ms = g.members, n = ms.length, c = g._bn;
  if (c && c.arr === ms && c.n === n) return c;
  const by = { fuss: [], schuetze: [], reiter: [] };
  for (const m of ms) by[bnUnitRole(m)].push(m);
  const blocks = [];
  for (const role of ['fuss', 'schuetze', 'reiter']) {
    const list = by[role];
    if (!list.length) continue;
    const k = Math.ceil(list.length / ARMY_CAP[role]);
    for (let j = 0; j < k; j++) {
      const part = list.filter((_, i) => i % k === j);
      const lead = part.find((m) => m.cmdLead) || part.slice().sort((p, q) => q.level - p.level)[0];
      const bearer = part.filter((m) => m !== lead && !m.priest && !m.st.ranged).sort((p, q) => (q.xp || 0) - (p.xp || 0) || q.level - p.level)[0]
        || part.find((m) => m !== lead && !m.priest) || lead;
      blocks.push({ role, j, k, members: part, lead, bearer, form: ARMY_FORM[role], chief: !!lead.cmdLead });
    }
  }
  // Das Banner des Feldherrn (oder sonst das erste Fußvolk) trägt den Namen des Heeres
  const head = blocks.find((b) => b.chief) || blocks.find((b) => b.role === 'fuss') || blocks[0] || null;
  const out = { arr: ms, n, blocks, head, colLen: 0, sList: null, mode: null };
  if (g.army) bnArmyLayout(out);
  g._bn = out;
  return out;
}
// Plätze im Heer: je Mann die Reihe in der Marschkolonne (mr) mit seitlichem Versatz (ml) und der Platz in der
// Schlachtordnung (hl seitlich, hf vor/zurück, vom Heer aus gesehen)
function bnArmyLayout(c) {
  const bl = c.blocks;
  // Marsch: Feldherr voran, dann Reiter, Fußvolk, Schützen; Reiter zu zweit, sonst zu dritt nebeneinander
  const ord = { reiter: 1, fuss: 2, schuetze: 3 };
  const col = bl.slice().sort((a, b) => (b.chief - a.chief) || ord[a.role] - ord[b.role] || a.j - b.j);
  const sList = [];
  let s = 0;
  for (const b of col) {
    const horse = b.role === 'reiter', w = horse ? 2 : 3, cs = horse ? 1.2 : 0.9, rs = horse ? 1.4 : 0.9;
    const list = [b.lead, ...(b.bearer !== b.lead ? [b.bearer] : []), ...b.members.filter((m) => m !== b.lead && m !== b.bearer)];
    const rows = Math.ceil(list.length / w);
    for (let r = 0; r < rows; r++) sList.push(s + r * rs);
    const r0 = sList.length - rows;
    list.forEach((m, i) => {
      const r = Math.floor(i / w), inRow = Math.min(w, list.length - r * w);
      m._amr = r0 + r; m._aml = ((i % w) - (inRow - 1) / 2) * cs;
    });
    s += rows * rs + ARMY_GAP;
  }
  c.sList = sList; c.colLen = s;
  // Schlachtordnung: jedes Banner in seiner Formation (wie bnLayout), der Hauptmann vorn in der Mitte, der
  // Fahnenträger in der zweiten Reihe
  for (const b of bl) {
    const list = [b.lead, ...b.members.filter((m) => m !== b.lead && m !== b.bearer)];
    const pts = bnFormPts(b.members.length, b.form, b.role);
    if (b.bearer !== b.lead) {
      let idx = pts.findIndex((q) => q.f < pts[0].f - 0.05);
      if (idx < 0) idx = Math.min(1, list.length);
      list.splice(idx, 0, b.bearer);
    }
    let hw = 0, dp = 0;
    list.forEach((m, i) => { const q = pts[i] || pts[pts.length - 1]; m._bl = q.l; m._bf = q.f; hw = Math.max(hw, Math.abs(q.l)); dp = Math.max(dp, -q.f); });
    b.hw = hw + 0.6; b.dp = dp;
  }
  // Reihen von der Mitte nach außen füllen: vorn Fußvolk, an den Flanken Reiter; dahinter Schützen und der Feldherr
  const front = bl.filter((b) => b.role === 'fuss').sort((a, b) => (b.chief - a.chief) || a.j - b.j)
    .concat(bl.filter((b) => b.role === 'reiter' && !b.chief));
  const back = bl.filter((b) => b.role === 'reiter' && b.chief).concat(bl.filter((b) => b.role === 'schuetze'));
  let f0 = 0;
  const pack = (q) => {
    while (q.length) {
      const row = [q.shift()];
      let w = row[0].hw * 2;
      while (q.length && w + q[0].hw * 2 + 2.5 <= ARMY_ROWW) { const b = q.shift(); w += b.hw * 2 + 2.5; row.push(b); }
      // Von der Mitte aus abwechselnd rechts und links anlegen
      let L = -row[0].hw, R = row[0].hw;
      row[0].cl = 0;
      for (let i = 1; i < row.length; i++) {
        const b = row[i];
        if (i % 2) { b.cl = R + 2.5 + b.hw; R = b.cl + b.hw; } else { b.cl = L - 2.5 - b.hw; L = b.cl - b.hw; }
      }
      const mid = (L + R) / 2;
      let dmax = 0;
      for (const b of row) { b.cl -= mid; b.cf = f0; dmax = Math.max(dmax, b.dp); }
      f0 -= dmax + 3;
    }
  };
  pack(front); pack(back);
  for (const b of bl) for (const m of b.members) { m._ahl = b.cl + (m._bl || 0); m._ahf = b.cf + (m._bf || 0); }
}
// Einmal je Bild und Heer: Marsch oder Stand, und die Lage jeder Kolonnenreihe auf der Spur der Spitze
function bnArmyFrame(g, c) {
  const fn = G.frameNo || 0;
  if (c.fn === fn) return;
  const dtt = Math.max(0, Math.min(1, (G.time || 0) - (c.lt ?? (G.time || 0))));
  c.fn = fn; c.lt = G.time || 0;
  // Spur der Spitze mitschreiben (ein Punkt je 0,8 Felder); ein Sprung (Fähre, Anfang) beginnt sie neu
  const tr = g._trail || (g._trail = []);
  const last = tr[tr.length - 1];
  const d = last ? Math.hypot(g.x - last.x, g.y - last.y) : 99;
  if (d > 20) { tr.length = 0; tr.push({ x: g.x, y: g.y }); } else if (d > 0.8) tr.push({ x: g.x, y: g.y });
  if (tr.length > 4 + c.colLen / 0.8 * 1.6) tr.splice(0, tr.length - Math.ceil(4 + c.colLen / 0.8 * 1.6));
  // Steht das Heer gut vier Augenblicke (oder im Lager einer Belagerung), stellt es sich in Schlachtordnung
  if (g.path) g._stillT = 0; else g._stillT = (g._stillT || 0) + dtt;
  c.mode = g._stillT > 4 ? 'stand' : 'marsch';
  if (c.mode !== 'marsch') return;
  // Jede Reihe der Kolonne: Abstand s hinter der Spitze, entlang der Spur zurück (ohne Spur gerade nach hinten)
  const S = c.sList, nR = S.length;
  if (!c.rx || c.rx.length < nR) { c.rx = new Float32Array(nR); c.ry = new Float32Array(nR); c.rdx = new Float32Array(nR); c.rdy = new Float32Array(nR); }
  const fx0 = g.fdx ?? (g.dirX || 1), fy0 = g.fdy ?? (g.dirY || 0);
  let px = g.x, py = g.y, acc = 0, i = tr.length - 1, dx = fx0, dy = fy0;
  for (let r = 0; r < nR; r++) {
    const s = S[r];
    // Bis zu dem Stück der Spur gehen, auf dem diese Reihe liegt
    while (i >= 0) {
      const q = tr[i], seg = Math.hypot(px - q.x, py - q.y);
      if (seg < 0.05) { i--; continue; }
      if (acc + seg >= s) break;
      dx = (px - q.x) / seg; dy = (py - q.y) / seg; acc += seg; px = q.x; py = q.y; i--;
    }
    const t = s - acc;
    if (i >= 0) {
      const q = tr[i], seg = Math.hypot(px - q.x, py - q.y), ux = (px - q.x) / seg, uy = (py - q.y) / seg;
      c.rx[r] = px - ux * t; c.ry[r] = py - uy * t; c.rdx[r] = ux; c.rdy[r] = uy;
    } else {
      // Hinter dem Anfang der Spur (frisch aufgebrochen) warten die übrigen Reihen dicht gedrängt, bis sie an der Reihe sind
      c.rx[r] = px - dx * t * 0.3; c.ry[r] = py - dy * t * 0.3; c.rdx[r] = dx; c.rdy[r] = dy;
    }
  }
}
// Der Platz eines Mannes im Heer (units.js): auf dem Marsch in seiner Kolonnenreihe, im Stand in der Schlachtordnung.
// Gibt null, wenn er (noch) keinen Platz hat.
const ARMY_PT = { x: 0, y: 0 };
export function armySlot(g, m) {
  const c = groupBanners(g);
  if (!c.sList || m._amr == null) return null;
  bnArmyFrame(g, c);
  if (c.mode === 'stand') {
    const fx = g.fdx ?? (g.dirX || 1), fy = g.fdy ?? (g.dirY || 0), l = m._ahl || 0, f = m._ahf || 0;
    ARMY_PT.x = g.x - fy * l + fx * f; ARMY_PT.y = g.y + fx * l + fy * f;
    return ARMY_PT;
  }
  const r = Math.min(m._amr, c.sList.length - 1), l = m._aml || 0;
  ARMY_PT.x = c.rx[r] - c.rdy[r] * l; ARMY_PT.y = c.ry[r] + c.rdx[r] * l;
  return ARMY_PT;
}
// Fahnen der Heere in deiner Nähe (bannerFlags): je Banner eine, der Feldherr mit Namen
function armyFlags(out) {
  const p = G.s.player;
  for (const g of G.groups) {
    if (!g.army || g.bb || !g.members.length || g.defender) continue;
    if (Math.abs(g.x - p.x) > 90 || Math.abs(g.y - p.y) > 90) continue;
    const c = groupBanners(g);
    const color = bnGroupColor(g), hl = bnHerr(g), gt = GROUP_TYPES[g.type] || {};
    const arms = hl && G.herrWappen ? G.herrWappen(hl) : g.faction && G.parteiWappen ? G.parteiWappen(g.faction) : null;
    const name = c.head && c.head.chief ? c.head.lead.name : (hl && hl.name) || g.label || gt.nom || '';
    for (const b of c.blocks) {
      const u = b.bearer && !b.bearer.dead ? b.bearer : b.members.find((m) => !m.dead);
      if (!u || u.hidden) continue;
      out.push({ x: u.x, y: u.y, color, arms, side: g.own ? 0 : 1, morale: null, label: b === c.head ? name : '', army: true });
    }
  }
  return out;
}
// Eine Gruppe in Banner teilen: Fußvolk (je bis 20), Schützen (bis 18), Reiter (bis 14)
function bnTakeGroup(bb, g, side) {
  if (bb.groups.some((x) => x.g === g)) return;
  if (g.tac && !g.mirror) { const f = g.feud; endTactics(g); if (f) endTactics(f); }
  const n0 = bb.banners.length;
  g.bb = bb; g.path = null;
  bb.groups.push({ g, side, startN: g.members.length });
  if (side === 1) engageGroup(g, 'ich');
  const gt = GROUP_TYPES[g.type], cmd = cmdOfGroup(g), short = g.label || (cmd && G.cmdNameOf ? G.cmdNameOf(cmd) : gruppenName(g).name);
  if (g.bbLoyal == null) g.bbLoyal = bnLoyalty(g, side);
  // Dieselben Banner wie auf dem Marsch (groupBanners): Hauptmann, Fahnenträger und bei Heeren ihre Formation
  const wesen = bnFoeWesen(g), pers = bnFoePers(g, wesen), color = bnGroupColor(g);
  const arms = bnHerr(g) && G.herrWappen ? G.herrWappen(bnHerr(g)) : g.army && g.faction && G.parteiWappen ? G.parteiWappen(g.faction) : null;
  for (const blk of groupBanners(g).blocks) {
    const { role, j, k, lead } = blk;
    const nm = `${short}: ${ROLE_NAME[role]}${k > 1 ? ` ${j + 1}` : ''}`;
    bnMake(bb, {
      side, key: side === 1 ? 'feind' : 'freund', name: nm, leadName: lead.cmdLead ? lead.name : `Der Hauptmann (${ROLE_NAME[role]})`, color, arms, lead, members: blk.members,
      bearer: blk.bearer !== lead ? blk.bearer : null,
      pers: { ruhm: clamp(pers.ruhm + rand(-0.08, 0.08), 0, 1), mut: pers.mut, zucht: clamp(pers.zucht + rand(-0.08, 0.08), 0, 1) }, wesen,
      lvl: Math.max(1, Math.round(lead.level * 0.7)), group: g, form: g.army ? blk.form : 'linie', mode: 'stellung',
    });
  }
  // Beim Gast: Was die Gruppe tut, rechnet der Gastgeber; ihre Banner stehen nur als Schatten in der Schlacht
  if (g.mirror) for (const b of bb.banners.slice(n0)) b.shadow = true;
}

// ---------------------------------------------------------------- Feldschlacht zwischen Menschen
// Zwei Herren in Fehde: Jeder rechnet seine eigenen Banner; die des anderen stehen bei ihm als Schattenbanner (b.remote:
// Mitspieler und Kennung des Banners). Wer darin steht, Formation, Lage, Moral und Fahne kommen mit den Truppenmeldungen
// (pvp.js, trupp: u.rsid und bn); wer daraus verschwindet, ist gefallen. Schläge gehen an den Besitzer, der den Schaden
// mit der Formation beider Banner rechnet (treffer mit bs und fi). Jeder entscheidet sein Ende selbst.
const PVP_CALM = 90;   // so lange nach einer Feldschlacht entrollt keiner die Banner gegen denselben Mitspieler
function bnPeerOk(q) {
  return !!(q && q.seat && q.troops && G.pvpWithSeat && G.pvpWithSeat(q.seat) === 'fehde' && !((G.pvpCalm || {})[q.id] > G.time));
}
// Mitspieler in Fehde, deren Banner nah genug stehen (mindestens vier Mann im Umkreis von 40, einer näher als BN_START_R)
function bnRemoteFoes(p) {
  const mp = G.mp, out = [];
  if (!mp || !mp.peers) return out;
  for (const q of mp.peers.values()) {
    if (!bnPeerOk(q)) continue;
    let n = 0, near = false;
    for (const u of q.troops.values()) {
      if (u.dead || u.rsid == null) continue;
      const d = Math.hypot(u.x - p.x, u.y - p.y);
      if (d < 40) n++;
      if (d < BN_START_R) near = true;
    }
    if (n >= 4 && near) out.push(q);
  }
  return out;
}
function bnRemoteName(q, meta) {
  const owner = String(q.name || 'Gast').slice(0, 24);
  if (!meta || meta.lead === 'h') return `Banner von ${owner}`;
  return `${meta.name || 'Banner'} (${owner})`;
}
function bnRemoteBanner(bb, q, sid, men, side) {
  const meta = q.bn ? q.bn.get(sid) : null, p = G.s.player;
  let lead = null;
  if (meta && meta.lead === 'h') lead = q.unit && !q.unit.dead && !q.unit.hidden && Math.hypot(q.unit.x - p.x, q.unit.y - p.y) < 60 ? q.unit : null;
  else if (meta && meta.lead) lead = men.find((u) => u.rid === meta.lead) || null;
  if (lead && !men.includes(lead)) men.unshift(lead);
  const b = bnMake(bb, {
    side, key: side === 1 ? 'feind' : 'freund', name: bnRemoteName(q, meta), leadName: meta && meta.lead === 'h' ? String(q.name || '') : lead ? lead.name : 'Der Bannerträger',
    color: q.color || '#888', arms: q.arms && typeof q.arms === 'object' ? q.arms : null, lead, members: men, lvl: meta ? meta.lvl : 1,
    form: meta && FORMS[meta.form] ? meta.form : 'linie', mode: 'stellung', bearer: men.find((u) => u.flagLbl != null) || null,
  });
  b.shadow = true; b.remote = { peer: q.id, sid };
  return b;
}
// Die Banner eines Mitspielers in die Schlacht nehmen (auch Männer, die später dazukommen)
function bnTakeRemote(bb, q, side) {
  const R = bb.remote || (bb.remote = new Map());
  if (!R.has(q.id)) R.set(q.id, { name: String(q.name || 'Gast').slice(0, 24), side });
  const p = G.s.player, by = new Map();
  for (const u of q.troops.values()) {
    if (u.dead || u.rsid == null || (u.bnr && !u.bnr.gone) || Math.hypot(u.x - p.x, u.y - p.y) > 60) continue;
    if (!by.has(u.rsid)) by.set(u.rsid, []);
    by.get(u.rsid).push(u);
  }
  let n = 0;
  for (const [sid, men] of by) {
    const b = bb.banners.find((x) => x.remote && x.remote.peer === q.id && x.remote.sid === sid && !x.gone);
    if (b) { for (const m of men) { mauerWeg(m); m.bnr = b; m.tgt = null; b.members.push(m); } b.start += men.length; continue; }
    bnRemoteBanner(bb, q, sid, men, side); n++;
  }
  return n;
}
// Schattenbanner eines Mitspielers: Lage aus den Figuren, alles andere aus seiner Meldung
function bnShadowRemote(b, bb) {
  const q = G.mp && G.mp.peers ? G.mp.peers.get(b.remote.peer) : null;
  const before = b.members.length;
  b.members = b.members.filter((m) => !m.dead && m.bnr === b && !!q && (m === q.unit ? !m.hidden : !!q.troops && q.troops.get(m.rid) === m));
  if (b.members.length < before) { bb.fallen[b.side] += before - b.members.length; b.hitT = bb.t; }
  if (!b.members.length) { b.gone = true; bnSay(b, 'weg', `${bnWho(b)} ist aufgerieben.`, b.side === 0 ? 'bad' : 'good'); return; }
  const c = bnCenter(b.members);
  if (c) { b.ax = c.x; b.ay = c.y; }
  // Seine Schlacht ist vorbei (er ist geschlagen oder hat abgebrochen) oder seine Männer sind weit fort: Das Banner
  // verlässt das Feld. Bis er selbst in der Schlacht steht, zählt nur der Abstand.
  if (q && q.vsMe) b.remote.seen = true;
  const far = bb.center && Math.hypot(b.ax - bb.center.x, b.ay - bb.center.y) > 80;
  if ((b.remote.seen && q && !q.vsMe) || far) {
    b.gone = true;
    bnSay(b, 'weg', b.state === 'flucht' ? `${bnWho(b)} ist vom Feld geflohen.` : `${bnWho(b)} verlässt das Feld.`, b.side === 0 ? 'bad' : 'good');
    return;
  }
  if (!b.bearer || !b.members.includes(b.bearer) || b.bearer.flagLbl == null) b.bearer = b.members.find((m) => m.flagLbl != null) || b.members.find((m) => m !== b.lead) || b.members[0];
  const o = bnNearestFoe(b, bb.banners.filter((x) => x.side !== b.side && bnActive(x)));
  const d = o ? bnDist(o, b) : Infinity;
  if (o) { const dx = o.ax - b.ax, dy = o.ay - b.ay, dd = Math.hypot(dx, dy) || 1; b.fx = dx / dd; b.fy = dy / dd; }
  const meta = q && q.bn ? q.bn.get(b.remote.sid) : null;
  if (meta) {
    if (FORMS[meta.form]) b.form = meta.form;
    b.morale = meta.mo; b.coh = meta.co; b.fat = meta.fa; b.lvl = meta.lvl;
    if (meta.fl === 'verloren') b.flag = 'verloren';
  }
  const was = b.state;
  b.state = meta && meta.st === 'flucht' ? 'flucht' : d < 6 ? 'kampf' : 'bereit';
  if (b.state === 'flucht' && was !== 'flucht') bnSay(b, `flucht${Math.floor(bb.t / 20)}`, `${bnWho(b)} flieht!`, b.side === 0 ? 'bad' : 'good');
  if (b.state === 'kampf') b.hitT = bb.t;
}
// Deine Banner für die Mitspieler (pvp.js, trupp): [Kennung, Name, Formation, Lage, Moral, Stufe, Führer, Fahne,
// Zusammenhalt, Müdigkeit]; Führer 'h' du, 'c…' ein Gefährte, 't…' ein Hauptmann
G.ownBannerMeta = () => {
  if (!G.s || !G.started) return [];
  const p = G.s.player, out = [], inBattle = new Map();
  if (G.bb) for (const b of G.bb.banners) if (b.side === 0 && b.sb && !b.shadow && (b.key === 'eigen' || b.key === 'gefolge')) inBattle.set(b.sb.id, b);
  for (const sb of bannerList()) {
    if (inBurg(sb) || sb.probe) continue;
    const b = inBattle.get(sb.id);
    if (!b && !troopsOf(sb.id).some((u) => !u.versprengt && Math.hypot(u.x - p.x, u.y - p.y) < 60)) continue;
    const lead = sb.lead === 'held' ? 'h' : sb.chief ? null : sb.lead === 'capt' ? `t${sb.capt}` : `c${sb.lead}`;
    const ld = sb.lead === 'held' ? p : bannerLeader(sb);
    const name = sb.lead === 'held' ? `Banner von ${p.name}` : bannerName(sb);
    out.push(b ? [sb.id, name, b.form, b.gone ? 'flucht' : b.state, Math.round(b.morale), b.lvl || 1, lead, b.flag, +(b.coh ?? 1).toFixed(2), Math.round(b.fat || 0)]
      : [sb.id, name, sb.form || 'linie', 'bereit', 60, ld ? ld.level || 1 : 1, lead, 'oben', 1, 0]);
  }
  return out;
};

// ---------------------------------------------------------------- Schlacht: Beginn
// Im Mehrspieler hält die Schlacht die Zeit nicht an (die läuft für alle weiter); sonst wie allein
function bnCanFight() {
  if (G.bb || G.tour || !G.s || G.s.abroad) return false;
  const p = G.s.player;
  if (p.dead || p.hidden) return false;
  const sg = siegeStatus();
  if (sg && Math.hypot(sg.x - p.x, sg.y - p.y) < 70 && !bnReliefOk()) return false;
  return troopList().some((u) => !u.dead && !isGarrisonTroop(u) && !u.versprengt && Math.hypot(u.x - p.x, u.y - p.y) < 40);
}
// Entsatz: Von außen darfst du mit deinen Bannern das Heer vor einer belagerten Burg angreifen (nicht aus der Burg heraus)
function bnReliefOk() {
  const sg = G.siege, p = G.s.player;
  if (!sg || sg.stage !== 'belagerung' || !sg.army || sg.lead || sg.side === 'att') return false;
  // Beim Gast: Das Heer vor der Burg rechnet der Gastgeber; als Schattenbanner lässt es sich trotzdem angreifen
  if (sg.mirror && !bnGuestMirror(sg.army)) return false;
  return !(sg.walls && sg.walls.inside(p.x, p.y));
}
let bnCheckT = 0;
function bnCheckStart(dt) {
  bnCheckT -= dt;
  if (bnCheckT > 0) return;
  bnCheckT = 0.5;
  if (!bnCanFight()) return;
  const p = G.s.player;
  const fit = (g) => (!g.mirror || bnGuestMirror(g)) && !g.defender && (!g.siege || (G.siege && g === G.siege.army && bnReliefOk())) && !g.bb && g.members.length && (!g.foes || g.foes.has('ich'));
  // Ein feindlicher Haufen in Sicht: Die Banner werden entrollt, ehe er heran ist
  if (!(G.s.safeTime > 0)) {
    for (const g of G.groups) {
      if (!fit(g) || g.engaged || g.members.length < 6 || !groupHostile(g)) continue;
      if (Math.hypot(g.x - p.x, g.y - p.y) < BN_START_R) { engageGroup(g, 'ich'); log(`${GROUP_TYPES[g.type].nom} ${GROUP_TYPES[g.type].pl ? 'stellen' : 'stellt'} sich zur Schlacht!`, 'bad'); }
    }
  }
  const foes = G.groups.filter((g) => fit(g) && g.engaged && Math.hypot(g.x - p.x, g.y - p.y) < 40);
  // Mitspieler in Fehde mit ihren Bannern in der Nähe (Feldschlacht zwischen Menschen)
  const remote = G.mp && !(G.s.safeTime > 0) ? bnRemoteFoes(p) : [];
  if (foes.reduce((a, g) => a + g.members.length, 0) < 4 && !remote.length) return;
  if (remote.length) log(`${remote.map((q) => String(q.name || 'Ein Mitspieler')).join(' und ')} ${remote.length > 1 ? 'stellen' : 'stellt'} sich mit ${remote.length > 1 ? 'ihren' : 'seinen'} Bannern zur Feldschlacht!`, 'bad');
  startBannerBattle(foes, { remote });
}

export function startBannerBattle(foes, opts = {}) {
  const p = G.s.player;
  const bb = G.bb = { t: 0, banners: [], groups: [], prisoners: [], fallen: [0, 0], probe: !!opts.probe, pause: false, slow: false, said: {}, joinT: 2, endT: 0, checkT: 0 };
  // Deine Banner: deins und die deiner Gefährten
  for (const sb of bannerList()) {
    // Die Garnison bleibt auf der Burg, außer bei einem Ausfall (siege.js)
    if (inBurg(sb) && !opts.sally) continue;
    // (Versprengte auf dem Weg zur Burg ziehen nicht mit in die nächste Schlacht)
    const men = troopsOf(sb.id).filter((u) => !u.versprengt && Math.hypot(u.x - p.x, u.y - p.y) < 45);
    if (!men.length) continue;
    const own = sb.lead === 'held', lead = bannerLeader(sb);
    const members = men.slice();
    if (lead && !own && !lead.dead && !members.includes(lead)) members.unshift(lead);
    const pers = own ? { ruhm: 0.4, mut: 0.6, zucht: 1 } : lead ? persOf(lead) : sb.chief ? sb.chief.pers : { ruhm: 0.3, mut: 0.4, zucht: 0.6 };
    const wesen = own ? null : bannerWesen(sb);
    const nb = bnMake(bb, {
      side: 0, key: own ? 'eigen' : 'gefolge', sid: sb.id, name: bannerName(sb), leadName: own ? 'Du' : lead ? lead.name : sb.chief ? sb.chief.name : 'Der Bannerträger',
      color: playerColor(), arms: G.s.arms || null, lead: own ? p : lead, members, pers, wesen, lvl: own ? p.level : lead ? lead.level : sb.chief ? sb.chief.level : 1,
      form: sb.form || 'linie', plan: sb.plan || 'mitte', mode: own ? 'folgen' : 'stellung', order: 'folgen', sb: sb.probe ? null : sb, bearer: bannerBearer(sb),
    });
    if (sb.traitorProbe) nb.traitorProbe = true;
  }
  for (const g of foes) bnTakeGroup(bb, g, 1);
  for (const q of opts.remote || []) bnTakeRemote(bb, q, 1);
  for (const g of opts.allies || []) bnTakeGroup(bb, g, 0);
  // Wer gerade mit dem Gegner im Kampf lag und dir nicht feind ist, kämpft an deiner Seite
  for (const g of foes) { const f = g.feud; if (f && !bb.groups.some((x) => x.g === f) && !groupHostile(f) && !f.mirror && f.members.length) bnTakeGroup(bb, f, 0); }
  if (!bb.banners.some((b) => b.side === 0) || !bb.banners.some((b) => b.side === 1)) { bnRelease(bb); G.bb = null; return false; }
  bnDeploy(bb);
  ruheInDieSchlacht(bb);
  const own = bb.banners.filter((b) => b.side === 0), foe = bb.banners.filter((b) => b.side === 1);
  const men = (l) => l.reduce((a, b) => a + b.members.length, 0);
  log(`Die Banner werden entrollt! ${own.length} Banner mit ${men(own)} Mann gegen ${foe.length} Banner mit ${men(foe)} Mann.`, 'bad');
  // Schlachtruf und Kriegstrommel (die Almohaden schlagen die Heerpauken); segnet ein Feldgeistlicher, antwortet das Heer
  sfx('KST-011', 0.8);
  sfx(foes.some((g) => GROUP_TYPES[g.type] && GROUP_TYPES[g.type].faction === 'almohaden') ? 'SIG-005' : 'SIG-004', 0.75);
  if (own.some((b) => b.priest)) { sfx('KIR-024', 0.7); klangNach('KIR-021', 4, 0.75); }
  for (const b of own) if (b.priest) { const pr = b.members.find((m) => m.priest); log(`Der Feldgeistliche segnet ${b.key === 'eigen' ? 'dein Banner' : b.name.replace('Banner von', 'das Banner von')}: Gott ist mit uns!`, 'good'); if (pr) pr.blessT = 4; }
  // Die Zeit steht still, bis du die Banner aufgestellt hast (im Mehrspieler nicht: sie läuft für alle weiter)
  if (G.mp) {
    log('Die Banner stellen sich auf, die Zeit läuft weiter. Formation mit 4 bis 7, Befehl mit 1 bis 3, Pläne der Gefährten in der Schlachtleiste.', 'gold');
    return true;
  }
  bb.pause = true;
  log('Die Zeit steht still. Formation mit 4 bis 7, Befehl mit 1 bis 3, Pläne der Gefährten in der Schlachtleiste. Weiter mit Q, Zeitlupe mit X.', 'gold');
  return true;
}

// Ausgangsplätze: Der Gegner stellt Fußvolk nebeneinander, Schützen dahinter, Reiter auf die Flügel; deine Gefährten
// gehen auf ihre Plätze nach Plan
function bnDeploy(bb) {
  for (const side of [0, 1]) {
    const mine = bb.banners.filter((b) => b.side === side), them = bb.banners.filter((b) => b.side !== side);
    const c = bnCenter(mine.flatMap((b) => b.members)), e = bnCenter(them.flatMap((b) => b.members));
    if (!c || !e) continue;
    const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy) || 1, fx = dx / d, fy = dy / d;
    for (const b of mine) { b.fx = fx; b.fy = fy; bnLayout(b); }
    bb.ref = bb.ref || [];
    bb.ref[side] = { ax: c.x, ay: c.y, fx, fy };
    const foot = mine.filter((b) => b.role === 'fuss' && b.key !== 'eigen' && b.key !== 'gefolge');
    const width = foot.reduce((a, b) => a + b.halfW * 2 + 2.5, 0);
    let l = -width / 2;
    for (const b of foot) { l += b.halfW + 1.25; b.spot = bnRefSpot(bb.ref[side], l, 0); l += b.halfW + 1.25; }
    const depth = Math.max(2, ...foot.map((b) => b.depth));
    mine.filter((b) => b.role === 'schuetze' && (b.key === 'feind' || b.key === 'freund')).forEach((b, i, arr) => { b.spot = bnRefSpot(bb.ref[side], (i - (arr.length - 1) / 2) * (b.halfW * 2 + 3), -(depth + 3)); });
    mine.filter((b) => b.role === 'reiter' && (b.key === 'feind' || b.key === 'freund')).forEach((b, i) => { const s = i % 2 ? 1 : -1; b.spot = bnRefSpot(bb.ref[side], s * (width / 2 + b.halfW + 5 + Math.floor(i / 2) * (b.halfW * 2 + 3)), -1); });
    for (const b of mine) { b.mode = b.key === 'eigen' ? 'folgen' : 'stellung'; b.deployT = 8; if (!b.spot) b.spot = { x: b.ax, y: b.ay }; }
  }
}
function bnRefSpot(r, l, f) {
  const x = r.ax - r.fy * l + r.fx * f, y = r.ay + r.fx * l + r.fy * f;
  return isWalkable(G.world, x, y) ? { x, y } : { x: r.ax, y: r.ay };
}

// ---------------------------------------------------------------- Schlacht: Lauf
function bnActive(b) { return !b.gone && b.state !== 'flucht' && b.members.length > 0; }
function bnRunning(o) { return !o.gone && o.state === 'flucht' && o.members.length > 0; }
// Ziel noch gültig: kämpfend, oder fliehend, wenn das Banner nachsetzen soll
function bnTgtOk(b, o) { return !!o && (bnActive(o) || (!!b.pursue && bnRunning(o))); }
// Stärke im Nahkampf: Köpfe, Mut und Atem
function bnPow(x) { return x.members.length * (0.5 + x.morale / 100) * (1.15 - (x.fat || 0) / 300); }
// Güte der Leute: Bauern wenig, Ritter viel, zu Pferd mehr
const CLS_Q = { ritter: 1, reisiger: 0.7, soldat: 0.55, knecht: 0.4, waldlaeufer: 0.4, schuetze: 0.35, armbruster: 0.4, bandit: 0.3, bauer: 0.1, zivil: 0.05 };
function bnQual(x) {
  let s = 0, n = 0;
  for (const m of x.members) { if (m.priest) continue; n++; s += Math.min(1, (CLS_Q[m.cls] ?? 0.4) + (m.st.horse ? 0.25 : 0)); }
  return n ? s / n : 0.4;
}
// Furcht vor einem Gegner (0 bis 1): schlechtere Leute gegen bessere (Bauern gegen Ritter), Übermacht, wenig Mut
function bnFear(b, tg) {
  if (!tg) return 0;
  const qd = bnQual(tg) - bnQual(b), sr = bnPow(tg) / Math.max(0.5, bnPow(b));
  return clamp((qd * 0.95 + (sr - 1) * 0.3 + (50 - b.morale) / 90) * (1.25 - b.pers.mut * 0.6), 0, 1);
}
function bnDist(a, b) { return Math.hypot(a.ax - b.ax, a.ay - b.ay); }
function bnSay(b, key, text, kind = 'info') {
  if (b.said[key]) return;
  b.said[key] = true;
  const p = G.s.player, bb = G.bb, d = Math.hypot(b.ax - p.x, b.ay - p.y);
  if (d >= 70) return;
  // Fremde Banner (Verbündete und Feinde): in großen Schlachten nur, was nahe bei dir geschieht, und höchstens eine
  // Meldung alle paar Sekunden, sonst gehen deine eigenen Banner in der Flut unter
  if (bb && b.key !== 'eigen' && b.key !== 'gefolge') {
    const many = bb.banners.length > 12;
    if ((many && d > 35) || bb.t - (bb.sayT ?? -99) < (many ? 3 : 1.2)) return;
    bb.sayT = bb.t;
  }
  log(text, kind, true);
}
function bnWho(b) { return b.key === 'eigen' ? 'Dein Banner' : b.key === 'gefolge' ? b.name.replace('Banner von ', '') + 's Banner' : b.name; }

export function updateBannerBattle(dt) {
  bnCheckStart(dt);
  const bb = G.bb;
  if (!bb) return;
  bb.t += dt;
  const p = G.s.player;
  for (const b of bb.banners) {
    if (b.gone) continue;
    if (b.shadow) { bnShadow(b, bb); continue; }
    const before = b.members.length;
    b.members = b.members.filter((m) => !m.dead && m.bnr === b);
    if (!b.members.length) { b.gone = true; bnSay(b, 'weg', `${bnWho(b)} ist aufgerieben.`, b.side === 0 ? 'bad' : 'good'); continue; }
    if (b.members.length !== before) b.dirty = true;
    if (b.dirty) { bnLayout(b); b.dirty = false; }
    b.thinkT -= dt;
    if (b.thinkT <= 0) { b.thinkT = BN_THINK; bnThink(b, bb); }
    bnMove(b, dt, bb);
  }
  bb.checkT -= dt;
  if (bb.checkT <= 0) { bb.checkT = 0.5; bnTick(bb); }
  if (!G.bb) return;
  // Verstärkung: Heere in der Nähe ziehen heran und greifen ein; Wankelmütige wechseln die Seiten
  bb.reinfT = (bb.reinfT ?? 1) - dt;
  if (bb.reinfT <= 0) { bb.reinfT = 1; bnReinforce(bb); }
  bb.switchT = (bb.switchT ?? 5) - dt;
  if (bb.switchT <= 0) { bb.switchT = 5; bnTurncoats(bb); bnOwnTraitor(bb); }
  // Neue Feinde, die sich der Schlacht anschließen
  bb.joinT -= dt;
  if (bb.joinT <= 0) {
    bb.joinT = 2;
    for (const g of G.groups) {
      if (g.bb || (g.mirror && !bnGuestMirror(g)) || g.defender || g.siege || !g.engaged || !g.members.length || (g.foes && !g.foes.has('ich'))) continue;
      if (Math.hypot(g.x - p.x, g.y - p.y) > 45) continue;
      const n0 = bb.banners.length;
      bnTakeGroup(bb, g, 1);
      for (const b of bb.banners.slice(n0)) { b.mode = 'vorruecken'; b.committed = true; }
      log(`${GROUP_TYPES[g.type].nom} ${GROUP_TYPES[g.type].pl ? 'greifen' : 'greift'} in die Schlacht ein!`, 'bad');
    }
    // Mitspieler: Wer schon dabei ist, bringt neue Männer mit; wer in Fehde dazustößt, steht auf der anderen Seite
    if (G.mp && G.mp.peers) {
      for (const q of G.mp.peers.values()) {
        const known = bb.remote && bb.remote.has(q.id);
        if (!known && (!bnPeerOk(q) || !bnRemoteFoes(p).includes(q))) continue;
        if (known && !q.troops) continue;
        const n0 = bb.banners.length, side = known ? bb.remote.get(q.id).side : 1;
        if (bnTakeRemote(bb, q, side) && !known) log(`${String(q.name || 'Ein Mitspieler')} greift mit ${bb.banners.length - n0 > 1 ? 'seinen Bannern' : 'seinem Banner'} in die Schlacht ein!`, 'bad');
      }
    }
  }
}

// Schattenbanner (beim Gast): Wer noch steht, meldet der Gastgeber; hier nur Lage, Blickrichtung, Stärke und ob es noch
// kämpft. Wer aus der Meldung verschwindet, ist gefallen.
function bnShadow(b, bb) {
  if (b.remote) { bnShadowRemote(b, bb); return; }
  const g = b.group, alive = !!g && G.groups.includes(g);
  const before = b.members.length;
  b.members = b.members.filter((m) => !m.dead && m.bnr === b && alive && g.members.includes(m));
  if (b.members.length < before) { bb.fallen[b.side] += before - b.members.length; b.hitT = bb.t; }
  if (!b.members.length) { b.gone = true; bnSay(b, 'weg', `${bnWho(b)} ist aufgerieben.`, b.side === 0 ? 'bad' : 'good'); return; }
  const c = bnCenter(b.members);
  if (c) { b.ax = c.x; b.ay = c.y; }
  if (!b.bearer || !b.members.includes(b.bearer)) b.bearer = b.members.find((m) => m !== b.lead) || b.members[0];
  const o = bnNearestFoe(b, bb.banners.filter((x) => x.side !== b.side && bnActive(x)));
  const d = o ? bnDist(o, b) : Infinity;
  if (o) { const dx = o.ax - b.ax, dy = o.ay - b.ay, dd = Math.hypot(dx, dy) || 1; b.fx = dx / dd; b.fy = dy / dd; }
  // Lässt die Gruppe beim Gastgeber vom Kampf ab und zieht sich zurück, gilt das Banner als geflohen
  b.state = !g.engaged && d > 20 ? 'flucht' : d < 6 ? 'kampf' : 'bereit';
  if (b.state === 'kampf') b.hitT = bb.t;
  b.morale = clamp(Math.round(b.mstart * (0.35 + 0.65 * b.members.length / Math.max(1, b.start))), 5, 100);
}

// Ein gefallenes Banner: Nach ein paar Augenblicken hebt es einer der Seinen auf; stehen dort nur Feinde, ist es erbeutet
function bnFlagTick(b, bb) {
  if (b.flag !== 'unten' || !b.flagAt) return;
  const at = b.flagAt;
  const near = (list, r) => list.filter((m) => !m.dead && Math.hypot(m.x - at.x, m.y - at.y) < r);
  const own = near(b.members.filter((m) => !m.priest), 3);
  const foes = bb.banners.filter((o) => o.side !== b.side && !o.gone).flatMap((o) => near(o.members, 2.2).map((m) => ({ m, o })));
  if (own.length && (!foes.length || bb.t - at.t > 6) && bb.t - at.t > 3 && b.state !== 'flucht') {
    const u = own.sort((p, q) => (q.xp || 0) - (p.xp || 0))[0];
    b.flag = 'oben'; b.bearer = u; b.flagAt = null; b.morale = Math.min(100, b.morale + 6); b.dirty = true;
    if (b.sb && u.kind === 'soldat') { b.sb.bearer = u.id; troopGain(u, 8); u.deeds = (u.deeds || 0) + 1; }
    bnSay(b, `auf${Math.floor(bb.t / 10)}`, `${u.vname || u.kind === 'companion' ? u.name : 'Einer der Seinen'} hebt ${b.key === 'eigen' ? 'dein Banner' : `das Banner (${b.name})`} wieder auf!`, b.side === 0 ? 'good' : 'bad');
    return;
  }
  if (foes.length && !own.length && bb.t - at.t > 2) {
    b.flag = 'verloren'; b.flagAt = null; bnShock(b, 16); b.mstart = Math.min(b.mstart, 60);
    const cap = foes[0].o;
    (cap.trophies || (cap.trophies = [])).push(b.name);
    if (foes[0].m.kind === 'soldat') { troopGain(foes[0].m, 15); foes[0].m.deeds = (foes[0].m.deeds || 0) + 1; }
    for (const o of bb.banners) if (o.side === b.side && o !== b && !o.gone && bnDist(o, b) < 20) o.morale -= 5;
    bnSay(b, 'verloren', b.side === 0 ? `${b.key === 'eigen' ? 'Dein Banner' : `Das Banner (${b.name})`} ist verloren! Der Feind schwenkt es als Beute.` : `Deine Leute erbeuten das Banner: ${b.name}!`, b.side === 0 ? 'bad' : 'gold');
  }
}

// ---------------------------------------------------------------- Verstärkung und Seitenwechsel
// Auf derselben großen Karte: Ein Heer in der Nähe hört von der Schlacht, zieht in Echtzeit heran und fällt dort ein, wo es
// ankommt, oft in Flanke oder Rücken. Wer wankelmütig ist (wenig Treue zu seiner Seite), wechselt mitten in der Schlacht die
// Seiten, wenn es für seine Seite schlecht steht.
const REINF_R = 110;
export function bannerCenter() {
  const bb = G.bb;
  if (!bb) return null;
  return bnCenter(bb.banners.filter((b) => !b.gone).flatMap((b) => b.members));
}
function bnSideFor(g, bb) {
  if (g.bbSide != null) return g.bbSide;
  if (groupHostile(g)) return 1;
  const foes = bb.groups.filter((x) => x.side === 1).map((x) => x.g), friends = bb.groups.filter((x) => x.side === 0).map((x) => x.g);
  const rep = g.faction ? G.s.rep[g.faction] || 0 : 0;
  // Gleiche Partei wie dein Gegner und dir nicht gewogen: Sie kommen ihren Leuten zu Hilfe
  if (g.faction && rep < 25 && foes.some((f) => f.faction === g.faction)) return 1;
  if (foes.some((f) => groupsFeud(g, f)) && rep >= 0) return 0;
  if (g.faction && isAlly(g.faction)) return 0;
  if (friends.some((f) => f.faction && f.faction === g.faction)) return 0;
  return null;
}
// Treue zur eigenen Seite (0 bis 1): Heerführer und Banden stehen fest; Verbündete nach deinem Ansehen bei ihnen; Feinde,
// deren Partei dir eigentlich gewogen ist, sind leicht zum Überlaufen zu bewegen
function bnLoyalty(g, side) {
  if (g.cmd) return 0.9;
  if (g.type === 'banditen' || g.type === 'raubritter') return 1;
  // Leute eines Herrn: Rot hält zu seiner Seite, Blau wechselt, wenn es sich rechnet (wesen.js)
  if (bnHerr(g)) return clamp(wesenWert(herrWesen(bnHerr(g)), 'treue') * 0.85 + (side === 0 ? 0.1 : 0), 0.1, 0.95);
  const rep = g.faction ? G.s.rep[g.faction] || 0 : 0;
  if (side === 0) return clamp(0.3 + rep / 100 + (isAlly(g.faction) ? 0.25 : 0), 0.1, 0.95);
  return clamp(0.9 - Math.max(0, rep) / 70, 0.1, 0.95);
}
function bnGroupName(g) { const gt = GROUP_TYPES[g.type], c = cmdOfGroup(g); return g.label || (c && G.cmdNameOf ? G.cmdNameOf(c) : gt.nom); }
// Steht ein Heerführer für die Gruppe („Graf Ranulf von Chester“), ist der Name Einzahl, auch wenn die Truppenart Mehrzahl ist
function bnGroupPl(g) { return !g.label && cmdOfGroup(g) && G.cmdNameOf ? false : !!GROUP_TYPES[g.type].pl; }
function bnReinforce(bb) {
  const c = bannerCenter();
  if (!c) return;
  const p = G.s.player;
  for (const g of G.groups) {
    if (g.bb || g.mirror || g.defender || g.siege || g.questId || g.members.length < 5) continue;
    // Unterwegs: Angekommen, greift das Heer ein
    if (g.bbMarch === bb) {
      const near = bb.banners.some((b) => !b.gone && Math.hypot(b.ax - g.x, b.ay - g.y) < 32);
      if (near) bnJoin(bb, g, g.bbSide);
      continue;
    }
    if (g.bbSeen === bb || g.bbMarch) continue;
    const d = Math.hypot(g.x - c.x, g.y - c.y);
    if (d > REINF_R) continue;
    g.bbSeen = bb;
    const side = bnSideFor(g, bb);
    if (side == null) continue;
    const rep = g.faction ? G.s.rep[g.faction] || 0 : 0;
    const chance = side === 1 ? (g.cmd ? 0.85 : 0.7) : 0.35 + clamp(rep / 150, 0, 0.4) + (g.cmd ? 0.2 : 0);
    if (Math.random() > chance) continue;
    if (d < 32) { bnJoin(bb, g, side); continue; }
    const path = findPath(G.world, g.x, g.y, c.x, c.y, 200000);
    if (!path) continue;
    g.bbMarch = bb; g.bbSide = side; g.path = path; g.pathI = 0; g.wait = 0; g.rough = false;
    if (g.bbLoyal == null) g.bbLoyal = bnLoyalty(g, side);
    log(side === 1 ? `Kundschafter melden: ${bnGroupName(g)} zieht zur Schlacht heran, ${dirText(p, g)}!` : `${bnGroupName(g)} hört vom Kampf und eilt dir zu Hilfe, ${dirText(p, g)}.`, side === 1 ? 'bad' : 'good');
  }
}
function bnJoin(bb, g, side) {
  g.bbMarch = null;
  const n0 = bb.banners.length;
  bnTakeGroup(bb, g, side);
  if (side === 0) { g.engaged = false; g.foes = null; }
  for (const b of bb.banners.slice(n0)) { b.mode = b.role === 'reiter' ? 'sturm' : 'vorruecken'; b.committed = true; b.deployT = 0; }
  const ref = bannerCenter() || g;
  G.fx.push({ kind: 'text', x: g.x, y: g.y, text: side === 0 ? 'Entsatz!' : 'Neue Feinde!', color: side === 0 ? '#ffd84a' : '#ff6a4a', t: 0, dur: 5, big: true });
  log(`${bnGroupName(g)} ${bnGroupPl(g) ? 'greifen' : 'greift'} in die Schlacht ein${side === 0 ? ' – an deiner Seite!' : '!'} (${dirText(ref, g).replace(/^\d+ Meilen /, '')})`, side === 0 ? 'gold' : 'bad');
}
function bnSidePower(bb, side) { return bb.banners.filter((b) => b.side === side && bnActive(b)).reduce((a, b) => a + b.members.length * (0.5 + b.morale / 100), 0); }
function bnTurncoats(bb) {
  for (const entry of bb.groups) {
    const g = entry.g;
    if (g.mirror || g.bbSwitched || g.probe && g.bbLoyal == null || !g.members.length) continue;
    const loyal = g.bbLoyal ?? 1;
    if (loyal >= 0.4) continue;
    const mine = bb.banners.filter((b) => b.group === g && !b.gone);
    if (!mine.length || mine.some((b) => b.state === 'flucht')) continue;
    const ratio = bnSidePower(bb, entry.side) / Math.max(1, bnSidePower(bb, 1 - entry.side));
    if (ratio > 0.7 || Math.random() > 0.45 - loyal) continue;
    // Seitenwechsel
    const to = 1 - entry.side;
    entry.side = to; g.bbSwitched = to === 0 ? 'zu dir' : 'zum feind';
    for (const b of mine) { b.side = to; b.key = to === 1 ? 'feind' : 'freund'; b.tgt = null; b.committed = true; b.mode = 'vorruecken'; b.state = 'bereit'; for (const m of b.members) m.tgt = null; }
    if (to === 1) { g.provoked = true; engageGroup(g, 'ich'); } else { g.engaged = false; g.foes = null; g.provoked = false; }
    for (const o of bb.banners) {
      if (o.gone || mine.includes(o)) continue;
      if (o.side === to) o.morale = Math.min(100, o.morale + 6);
      else if (bnDist(o, mine[0]) < 30) o.morale -= 8;
    }
    log(to === 1 ? `Verrat! ${bnGroupName(g)} ${bnGroupPl(g) ? 'wechseln' : 'wechselt'} mitten in der Schlacht die Seiten und ${bnGroupPl(g) ? 'fallen' : 'fällt'} über deine Leute her!` : `${bnGroupName(g)} ${bnGroupPl(g) ? 'laufen' : 'läuft'} mitten in der Schlacht zu dir über!`, to === 1 ? 'bad' : 'gold');
  }
}
// ---------------------------------------------------------------- Verrat in den eigenen Reihen
// Treue eines Bannerführers (0 bis 1) nach seiner Wesensart (wesen.js: Rot 0,95, Gelb 0,75, Grün 0,6, Blau 0,45); wer
// unter dir aus den Reihen aufgestiegen ist, steht fester; Siege festigen, Niederlagen, Hunger, leere Kassen und (bei
// Gelb) Kränkung nagen daran
export function bannerLoyalty(sb) {
  if (!sb || sb.lead === 'held') return 1;
  const w = bannerWesen(sb);
  let v = 0.15 + wesenWert(w, 'treue') * 0.7 + (sb.capt ? 0.08 : 0) + Math.min(0.15, (sb.wins || 0) * 0.03) - Math.min(0.15, Math.max(0, (sb.battles || 0) - (sb.wins || 0)) * 0.03);
  v -= Math.min(0.3, (G.s.troopHunger || 0) * 0.12);
  if (G.s.gold <= 0) v -= 0.1;
  v -= Math.min(0.4, (sb.kraenk || 0) * 0.12 * (0.4 + wesenAnteil(w, 'gelb')));
  return clamp(v, 0.05, 0.98);
}
// Ob er nach seiner Art überhaupt verrät: Rot nie (er sagt dir offen die Fehde an), Gelb nur aus Kränkung, Grün nur unter
// Druck (ein Feind dicht an seinem Banner), Blau, wenn es sich rechnet (die Schlacht kippt)
function bnTraitorKind(b, bb, ratio) {
  const w = b.wesen;
  if (!w) return 'blau';
  const art = wesenHaupt(w);
  if (art === 'rot') return null;
  if (art === 'gelb') return (b.sb && (b.sb.kraenk || 0) >= 2) ? 'gelb' : null;
  if (art === 'gruen') return ratio < 0.75 && bb.banners.some((o) => o.side === 1 && bnActive(o) && bnDist(o, b) < 14) ? 'gruen' : null;
  return 'blau';
}
export function loyaltyText(v) { return v >= 0.7 ? 'treu' : v >= 0.5 ? 'verlässlich' : v >= 0.35 ? 'wankelmütig' : 'unzuverlässig'; }
// Alle fünf Sekunden: Steht es schlecht, läuft ein wankelmütiger Bannerführer mit seinem Banner zum Feind über (höchstens
// einer je Schlacht). Unter den Augen seines Herrn (du stehst nahe bei seinem Banner) wagt er es nicht. In der Probe
// „Entsatz und Verrat“ tut es Hauptmann Wulfric, sobald das zweite feindliche Heer heran ist.
// Zu Wegelagerern und Raubrittern läuft keiner über: Dort winkt weder Lohn noch Gnade, nur der Galgen
const BN_GESETZLOS = new Set(['banditen', 'raubritter']);
function bnFeindLohnt(bb) {
  return bb.banners.some((o) => o.side === 1 && bnActive(o) && !(o.group && BN_GESETZLOS.has(o.group.type)));
}
// Warum ein Bannerführer wankt, in Worten (für die Warnung in der Schlacht und die Bannertafel)
export function bannerTreueGruende(sb) {
  if (!sb || sb.lead === 'held') return [];
  const r = [];
  if ((G.s.troopHunger || 0) > 0) r.push('seine Leute hungern');
  if (G.s.gold <= 0) r.push('deine Kasse ist leer, der Sold bleibt aus');
  if (Math.max(0, (sb.battles || 0) - (sb.wins || 0)) >= 2) r.push('zu viele verlorene Schlachten');
  if ((sb.kraenk || 0) >= 1) r.push('er fühlt sich übergangen');
  const w = bannerWesen(sb);
  if (w && wesenHaupt(w) === 'blau') r.push('er kämpft für Geld und rechnet nach');
  return r;
}
function bnOwnTraitor(bb) {
  if (bb.traitor || !bnFeindLohnt(bb)) return;
  const p = G.s.player, ratio = bnSidePower(bb, 0) / Math.max(1, bnSidePower(bb, 1));
  for (const b of bb.banners) {
    if (b.side !== 0 || b.key !== 'gefolge' || (!b.sb && !b.traitorProbe) || !bnActive(b) || b.state === 'flucht' || b.members.length < 3) continue;
    if (!p.dead && Math.hypot(p.x - b.ax, p.y - b.ay) < 10) continue;
    let go = false;
    // Probe: Ist das zweite feindliche Heer heran (spätestens nach 75 s), zögert Wulfric und läuft 12 s später über,
    // wenn du nicht bei ihm stehst
    const probeReady = b.traitorProbe && bb.t > 25 && (bb.banners.some((o) => o.side === 1 && o.group && o.group.label === 'Das zweite fremde Heer') || bb.t > 75);
    if (b.traitorProbe && !probeReady) continue;
    const v = b.traitorProbe ? 0 : bannerLoyalty(b.sb);
    const kind = b.traitorProbe ? 'blau' : bnTraitorKind(b, bb, ratio);
    if (b.traitorProbe) go = b.zoegerT != null && bb.t - b.zoegerT > 12;
    else if (!kind || v >= 0.45 || ratio > 0.85) continue;
    {
      // Erst ein Zeichen: Er zögert und schaut zum Feind hinüber (Grün bittet um Frieden, Gelb murrt laut)
      if (b.zoegerT == null) {
        b.zoegerT = bb.t;
        const gr = b.traitorProbe ? [] : bannerTreueGruende(b.sb);
        const warum = gr.length ? ` (Warum: ${gr.join(', ')}.)` : '';
        log((kind === 'gruen' ? `${b.leadName} zögert und ruft, man solle mit dem Feind verhandeln, ehe noch mehr Blut fließt.`
          : kind === 'gelb' ? `${b.leadName} murrt laut, er sei übergangen worden, und schaut zum Feind hinüber.`
            : `${b.leadName} zögert und schaut immer wieder zum Feind hinüber.`) + `${warum} Reite zu seinem Banner: In deiner Nähe wagt er nichts!`, 'bad');
        G.fx.push({ kind: 'text', x: b.ax, y: b.ay, text: `${b.leadName} zögert …`, color: '#ffb070', t: 0, dur: 4, big: true });
        continue;
      }
      if (!b.traitorProbe) go = bb.t - b.zoegerT > 15 && Math.random() < (0.45 - v) * 1.2;
    }
    if (go) { bnBetray(b, bb); return; }
  }
}
function bnBetray(b, bb) {
  const foes = bb.banners.filter((o) => o.side === 1 && bnActive(o));
  const foeName = foes.length ? foes[0].name.split(':')[0] : 'dem Feind';
  const who = b.leadName, n = b.members.length;
  b.side = 1; b.key = 'feind'; b.traitor = true; b.tgt = null; b.committed = true; b.mode = 'vorruecken'; b.state = 'bereit'; b.selfWill = false;
  // Deine Befehle gelten für ihn nicht mehr
  b.ord = null; b.pend = null; b.pursue = false; b.ordForm = null;
  b.color = foes.length ? foes[0].color : '#8a2a24';
  b.name = `Verräter ${who}`;
  for (const m of b.members) { m.tgt = null; m.traitor = true; m.tunic = b.color; m.livery = b.color; }
  for (const o of bb.banners) {
    if (o.gone || o === b) continue;
    if (o.side === 0) o.morale -= bnDist(o, b) < 25 ? 10 : 4; else o.morale = Math.min(100, o.morale + 6);
  }
  bb.traitor = { name: who, n, sb: b.sb };
  // Über dem Banner gut sichtbar, auch wenn die Meldungen ausgeschaltet sind
  G.fx.push({ kind: 'text', x: b.ax, y: b.ay, text: `Verrat! ${who}`, color: '#ff6a4a', t: 0, dur: 5, big: true });
  log(`Verrat! ${who} läuft mit seinem Banner (${n} Mann) zu ${foeName} über und fällt deinen Leuten in die Seite! Seine Leute tragen jetzt die Farben des Feindes.`, 'bad');
}
// Nach der Schlacht: Der Verräter und seine Leute sind fort, sein Banner und sein Zubehör auch
function bnTraitorAftermath(bb) {
  const tr = bb.traitor;
  if (!tr) return;
  for (const b of bb.banners) if (b.traitor) for (const m of b.members) m.traitor = false;
  const sb = tr.sb;
  if (bb.probe || !sb || sb.probe) { log(`${tr.name} hat dich verraten. In einer echten Schlacht wären er, seine Leute und sein Banner jetzt fort.`, 'bad'); return; }
  const gone = troopList().filter((u) => u.banner === sb.id);
  G.s.troops = troopList().filter((u) => u.banner !== sb.id);
  const cpn = typeof sb.lead === 'number' ? G.s.companions.find((c) => c.id === sb.lead) : null;
  // Gelb verrät aus Kränkung und kommt manchmal nach ein, zwei Wochen reuig zurück (dailyKraenkung)
  if (cpn && wesenHaupt(unitWesen(cpn)) === 'gelb' && Math.random() < 0.6) {
    (G.s.reuig || (G.s.reuig = [])).push({ day: G.s.day + randInt(6, 14), u: { id: cpn.id, name: cpn.name, cls: cpn.cls, level: cpn.level, xp: cpn.xp || 0, eq: { ...cpn.eq }, female: cpn.female, look: cpn.look, tunic: cpn.tunic, hair: cpn.hair, wage: cpn.wage, pers: cpn.pers || null, wesen: cpn.wesen || null } });
  }
  if (typeof sb.lead === 'number') G.s.companions = G.s.companions.filter((c) => c.id !== sb.lead);
  for (const e of bannerExtras(sb)) dismissExtra(e.uid);
  G.s.banners = bannerList().filter((x) => x !== sb);
  log(`${tr.name} hat dich verraten: Er ist mit ${gone.length} Mann zum Feind gegangen, sein Banner gibt es nicht mehr. Was er an Zubehör trug, ist verloren.`, 'bad');
}

// Unterwegs zur Schlacht (units.js, chooseDest): wohin
export function bannerMarchDest(g) { return g.bbMarch && g.bbMarch === G.bb ? bannerCenter() : null; }
// Für die Schlachtleiste: wer im Anmarsch ist
function bnMarching() {
  const bb = G.bb, c = bannerCenter();
  if (!bb || !c) return [];
  return G.groups.filter((g) => g.bbMarch === bb).map((g) => {
    const d = Math.hypot(g.x - c.x, g.y - c.y), sp = (GROUP_TYPES[g.type].speed || 1) * WALK * 0.9;
    return { name: bnGroupName(g), side: g.bbSide, men: g.members.length, eta: Math.round(Math.max(0, d - 30) / sp), color: bnGroupColor(g) };
  });
}

// Alle halbe Sekunde: Zusammenhalt, Moral, Flucht und Sammeln, Ende der Schlacht
function bnTick(bb) {
  const p = G.s.player;
  // Mitte des Schlachtfelds: Händler, Bauern und Reisende meiden es (units.js, life.js, verkehr.js)
  bb.center = bannerCenter();
  // Das Gerücht, der Herr sei gefallen (wie bei Hastings 1066): Steht es schlecht um dich, rufen es bald alle. Zeig dich
  // mit C, dann fassen sie wieder Mut; sonst verfliegt es von selbst erst nach einer Weile.
  if (!bb.rumor && !p.dead && p.hp < p.st.maxHp * 0.35 && bb.t - (bb.rumorT ?? -99) > 45 && bb.banners.some((b) => b.side === 0 && b.state === 'kampf')) {
    bb.rumorT = bb.t;
    if (Math.random() < 0.5) {
      bb.rumor = 'geruecht';
      for (const b of bb.banners) if (b.side === 0 && !b.gone && (b.key === 'eigen' || b.key === 'gefolge')) b.morale -= 10;
      log('Ein Ruf geht durch die Reihen: „Der Herr ist gefallen!“ Zeig dich (C), sonst wanken sie.', 'bad');
    }
  }
  if (bb.rumor === 'geruecht' && bb.t - bb.rumorT > 40) { bb.rumor = null; log('Das Gerücht verfliegt: Man hat dich im Getümmel gesehen.'); }
  for (const b of bb.banners) {
    if (b.gone || b.shadow) continue;
    bnFlagTick(b, bb);
    let err = 0, ok = 0, n = 0;
    for (const m of b.members) { if (m.priest) continue; const s = bnSlotPos(b, m), d = Math.hypot(s.x - m.x, s.y - m.y); err += Math.min(d, 6); n++; if (d < 1.7 || (m.tgt && d < FORMS[b.form].leash + 2)) ok++; }
    b.err = n ? err / n : 0; b.coh = n ? ok / n : 1;
    if (b.state === 'flucht') {
      const near = bb.banners.some((o) => o.side !== b.side && bnActive(o) && o.members.some((e) => b.members.some((m) => Math.abs(e.x - m.x) + Math.abs(e.y - m.y) < 12)));
      b.safeT = near ? 0 : (b.safeT || 0) + 0.5;
      const hero = b.key === 'eigen' && !p.dead && Math.hypot(p.x - b.ax, p.y - b.ay) < 10;
      const canLead = b.key === 'eigen' ? hero : b.lead && !b.lead.dead && b.members.includes(b.lead);
      // Ohne Führer sammelt sie ein Sergeant, wenn sie eine Weile außer Gefahr sind und noch genug beisammen
      const blau = b.wesen ? wesenAnteil(b.wesen, 'blau') : 0;
      // Ein Rechner (Blau) kehrt nur zurück, wenn seine Seite noch vorn liegt; sonst zieht er mit dem Rest ab
      // (geprüft, bevor er sich sammeln könnte, denn Blau sammelt sich mit Führer schon nach knapp 3 s)
      if (blau >= 0.5 && !b.sb && b.key !== 'eigen' && !b.yielded && !b.abzug && b.safeT > 2 && bnSideRatio(bb, b.side) < 1) {
        b.abzug = true;
        bnSay(b, 'abzug', `${bnWho(b)} gibt die Schlacht verloren und zieht mit ${b.members.length} Mann geordnet ab.`, b.side === 0 ? 'bad' : 'good');
      }
      if (!b.yielded && !b.abzug && ((canLead && b.safeT > (hero ? 3 : 6 - blau * 4)) || (b.members.length >= 4 && b.safeT > 12 - blau * 5 && Math.random() < 0.12))) {
        b.state = 'bereit'; b.morale = Math.max(b.morale, 32); b.mode = b.key === 'eigen' ? b.order === 'halten' ? 'halten' : 'folgen' : 'halten'; b.hx = b.ax; b.hy = b.ay; b.dirty = true;
        bnSay(b, `sammeln${Math.floor(bb.t / 30)}`, b.key === 'eigen' ? 'Dein Banner sammelt sich wieder um dich.' : `${bnWho(b)} sammelt sich wieder.`, b.side === 0 ? 'good' : 'bad');
      }
      continue;
    }
    // Ermüdung: Wer im Handgemenge steht, wird müde (nach gut 40 Sekunden ohne Pause erschöpft), außer Gefecht erholt er sich
    const quiet = bb.t - b.hitT > 6, rumor = bb.rumor && b.side === 0;
    // (nur wer wirklich schlägt oder geschlagen wird, wird müde; wer nur nahe steht, erholt sich)
    if (b.state === 'kampf' && bb.t - b.hitT < 3) b.fat = Math.min(100, (b.fat || 0) + 1.1);
    else b.fat = Math.max(0, (b.fat || 0) - (quiet ? 2.5 : 1));
    // Ein Schreck (Führer gefallen, Banner am Boden, Keil bricht ein) sinkt über ein paar Sekunden ein, nicht auf einen Schlag
    if (b.mDebt > 0) { const k = Math.min(b.mDebt, 2.5); b.morale -= k; b.mDebt -= k; }
    if (b.morale < 0) b.morale = 0;
    // Erholung, wenn eine Weile nichts trifft; der Herr in der ersten Reihe und der Segen stärken
    if (quiet && !rumor) b.morale = Math.min(b.mstart, b.morale + 1.2 + (b.wesen ? wesenAnteil(b.wesen, 'blau') * 0.6 : 0));
    if (b.key === 'eigen' && !p.dead && Math.hypot(p.x - b.ax, p.y - b.ay) < 6) b.morale = Math.min(b.mstart + 10, b.morale + 0.35);
    if (b.priest) b.morale = Math.min(b.mstart + 10, b.morale + 0.25);
    if (b.morale < 35) bnSay(b, `wankt${Math.floor(bb.t / 25)}`, `${bnWho(b)} wankt!`, b.side === 0 ? 'bad' : 'good');
    // Einmal in der Schlacht: Der Schrein wird hochgehalten
    if (b.morale < 25 && b.side === 0 && !b.rallied && canRally(b.sb)) {
      b.rallied = true; b.morale += 20;
      bnSay(b, 'reliquie', `${bnWho(b)}: Der Schrein mit der Reliquie wird hochgehalten, die Wankenden fassen wieder Mut!`, 'good');
    }
    if (b.morale < bnRoutAt(b)) {
      // Grün lässt sich, wenn die Seite unterliegt, vom Feind zum Aufgeben bewegen
      const yields = !!b.wesen && wesenAnteil(b.wesen, 'gruen') >= 0.5 && bnSideRatio(bb, b.side) < 0.7 && Math.random() < 0.6;
      bnRout(b, bb, yields);
    }
  }
  // Ende: eine Seite hat kein Banner mehr im Feld
  const act0 = bb.banners.some((b) => b.side === 0 && bnActive(b)), act1 = bb.banners.some((b) => b.side === 1 && bnActive(b));
  if (!act0 || !act1) bb.endT += 0.5; else bb.endT = 0;
  // Geflohene mit genug Leuten bekommen etwas Zeit, sich zu sammeln und zurückzukommen
  const regroup = (side) => bb.banners.some((b) => b.side === side && b.state === 'flucht' && !b.gone && b.members.length >= 4);
  if (!act1 && (bb.endT > (regroup(1) ? 22 : 6) || !bb.banners.some((b) => b.side === 1 && !b.gone))) { bnEnd(bb, 0); return; }
  if (!act0 && act1 && bb.endT > (regroup(0) ? 18 : 4)) { bnEnd(bb, 1); return; }
  if (!act0 && !act1 && bb.endT > 4) { bnEnd(bb, -1); return; }
  // Kommen die Heere nicht aneinander, ziehen sie ab
  if (bb.t > 600 && bb.t - Math.max(...bb.banners.map((b) => b.hitT)) > 60) { bnEnd(bb, -1); return; }
  // Der Herr hat das Feld weit verlassen: Die Schlacht wird ausgefochten, ohne dass du zusiehst
  const c = bnCenter(bb.banners.filter((b) => !b.gone).flatMap((b) => b.members));
  if (c && Math.hypot(c.x - p.x, c.y - p.y) > 90) bnAutoResolve(bb);
}

// Schreck, der über ein paar Sekunden auf den Mut drückt (im Takt von updateBannerBattle abgetragen)
// Reiter brechen ins Fußvolk ein (units.js, chargeImpact): Jeder, der zu Boden geht, erschreckt sein Banner; gehen
// mehrere kurz nacheinander zu Boden, wankt die Reihe (Durchbruch), und ein schwaches Banner gerät in Panik
G.onShoved = (f) => {
  const bb = G.bb, b = f.bnr && !f.bnr.gone ? f.bnr : null;
  if (!bb || !b) return;
  bnShock(b, 1);
  b.shoveN = (bb.t - (b.shoveT ?? -99) < 4 ? b.shoveN || 0 : 0) + 1; b.shoveT = bb.t;
  if (b.shoveN >= 3 && bb.t - (b.breachT ?? -99) > 10) {
    b.breachT = bb.t;
    bnShock(b, 5 + b.shoveN);
    G.fx.push({ kind: 'text', x: b.ax, y: b.ay, text: 'Durchbruch!', color: b.side === 0 ? '#ff6a4a' : '#ffd84a', t: 0, dur: 4, big: true });
    if (Math.hypot(b.ax - G.s.player.x, b.ay - G.s.player.y) < 60) log(`${b.side === 0 ? 'Die feindlichen Reiter brechen' : 'Deine Reiter brechen'} in die Reihen von ${bnWho(b)} ein! Die Männer werden umgeritten, die Reihe wankt.`, b.side === 0 ? 'bad' : 'good', true);
  }
};
function bnShock(b, n) { b.mDebt = (b.mDebt || 0) + n; }
// Wann ein Banner bricht (wesen.js): Rot hält bis 10, Gelb bis 18 (mit gutem Omen bis 8, mit bösem länger nicht), Grün
// bricht schon unter 28. Blau weicht ab 30 geordnet zurück (bnThink) und flieht erst unter 12. Ohne eigene Wesensart
// (dein Banner, Leihtruppen der Probe) wie bisher unter 14.
function bnRoutAt(b) {
  const w = b.wesen;
  if (!w) return 14;
  const v = wesenWert(w, 'weicht') - omenFuer(w) * 10 - wesenAnteil(w, 'blau') * (WESEN_WERTE.weicht[3] - 12);
  return clamp(v, 6, 32);
}
// Ab welchem Kräfteverhältnis ein Bannerführer von sich aus angreift: Rot 0,8, Gelb 1 (gutes Omen: weniger), Blau 1,5, Grün 2
function bnAttackNeed(b) { return b.wesen ? wesenWert(b.wesen, 'angriff') - omenFuer(b.wesen) * 0.35 : 1; }
function bnSideRatio(bb, side) { return bnSidePower(bb, side) / Math.max(1, bnSidePower(bb, 1 - side)); }
function bnRout(b, bb, yields = false) {
  b.state = 'flucht'; b.safeT = 0; b.tgt = null;
  if (yields) {
    b.yielded = true;
    bnSay(b, 'ergibt', `${bnWho(b)} streckt die Waffen und bittet um Gnade!`, b.side === 0 ? 'bad' : 'good');
    G.fx.push({ kind: 'text', x: b.ax, y: b.ay, text: 'Gnade!', color: b.side === 0 ? '#ff9a5a' : '#ffd84a', t: 0, dur: 4, big: true });
  } else { bnSay(b, `flucht${Math.floor(bb.t / 20)}`, `${bnWho(b)} flieht!`, b.side === 0 ? 'bad' : 'good'); sfxAt('KST-014', b.ax, b.ay, 0.8, 35); }
  for (const o of bb.banners) {
    if (o === b || o.gone || bnDist(o, b) > 16) continue;
    if (o.side === b.side) bnShock(o, 6); else o.morale += 5;
  }
}

// Fern vom Spieler: Stärke beider Seiten vergleichen, Verluste verteilen
function bnAutoResolve(bb) {
  // Schattenbanner rechnet der Gastgeber: ohne dich lösen sich die Reihen, entschieden wird dort
  if (bb.banners.some((b) => b.shadow && !b.gone)) { log('Fern von dir lösen sich die Reihen; deine Banner ziehen sich zurück.', 'info'); bnEnd(bb, -1); return; }
  const pow = (side) => bb.banners.filter((b) => b.side === side && bnActive(b)).reduce((a, b) => a + b.members.reduce((x, m) => x + m.st.atk * (m.hp / m.st.maxHp + 0.3), 0) * (b.morale / 60), 0);
  const a = pow(0) * rand(0.8, 1.25), b = pow(1) * rand(0.8, 1.25), win = a >= b ? 0 : 1;
  for (const x of bb.banners) {
    if (x.gone) continue;
    const loss = x.side === win ? rand(0.08, 0.2) : rand(0.4, 0.65);
    for (const m of x.members.slice()) if (Math.random() < loss && m.kind !== 'companion') { m.hp = 0; m.dead = true; if (m.kind === 'soldat') troopGone(m); else if (m.group) { m.group.members = m.group.members.filter((q) => q !== m); } }
  }
  for (const { g } of bb.groups) if (!g.members.length) removeGroup(g);
  log(`Fern von dir ist die Schlacht entschieden: ${win === 0 ? 'Deine Banner behaupten das Feld.' : 'Deine Banner sind geschlagen.'}`, win === 0 ? 'good' : 'bad');
  bnEnd(bb, win);
}

// ---------------------------------------------------------------- Schlacht: Entscheidungen der Bannerführer
function bnNearestFoe(b, foes) {
  let best = null, bd = Infinity;
  for (const o of foes) { const d = bnDist(o, b); if (d < bd) { bd = d; best = o; } }
  return best;
}
function bnPickTarget(b, foes, sideRef) {
  let best = null, bs = Infinity;
  for (const o of foes) {
    let s = bnDist(o, b);
    if (b.role === 'reiter') { if (o.role === 'schuetze') s -= 12; if (o.form === 'schildwall' && !b.selfWill) s += 18; if (o.state === 'kampf') s -= 6; }
    if (b.role === 'fuss' && o.role === 'reiter') s += 6;
    if (b.pursue && o.state === 'flucht') s -= 10;
    // Flankenbanner suchen sich Feinde auf ihrer Seite
    if (sideRef && (b.plan === 'links' || b.plan === 'rechts')) {
      const lat = (-(o.ax - sideRef.ax) * sideRef.fy + (o.ay - sideRef.ay) * sideRef.fx) * (b.plan === 'rechts' ? 1 : -1);
      if (lat < 0) s += 10;
    }
    if (s < bs) { bs = s; best = o; }
  }
  return best;
}
function bnSetForm(b, f, own = false) {
  if (b.form === f || !FORMS[f]) return;
  if (f === 'schildwall' && bnShieldShare(b) < 0.5) return;
  // Ein Bannerführer wechselt die Formation nicht alle paar Schritte (außer vor heranstürmenden Reitern)
  if (!own && G.bb) {
    if (b.lockForm) return;
    if (G.bb.t - (b.formT ?? -99) < 8 && !(f === 'schildwall' && b.cavNow)) return;
    b.formT = G.bb.t;
  }
  b.form = f; b.dirty = true;
  // Die Schilde schlagen aneinander, der Schildwall steht
  if (f === 'schildwall' && G.bb) sfxAt('RUE-002', b.ax, b.ay, 0.7, 30);
  if (b.key !== 'eigen' && b.formSaid !== f && G.bb) {
    b.formSaid = f;
    const p = G.s.player;
    // Höchstens eine solche Meldung alle paar Sekunden, sonst geht im großen Heer alles andere unter
    if (Math.hypot(b.ax - p.x, b.ay - p.y) < 45 && G.bb.t - (b.formSayT || -99) > 12 && G.bb.t - (G.bb.formLogT ?? -99) > (b.side === 0 ? 3 : 8)) { b.formSayT = G.bb.t; G.bb.formLogT = G.bb.t; log(`${bnWho(b)} bildet ${f === 'schildwall' ? 'einen Schildwall' : f === 'keil' ? 'einen Keil' : f === 'locker' ? 'eine lockere Ordnung' : 'eine Linie'}.`); }
  }
}
// Dein Plan für ein Gefolgsbanner: Platz neben, vor oder hinter deinem Banner
function bnPlanSpot(b, own, bb) {
  const r = own && !own.gone ? own : bb.ref && bb.ref[0] ? { ...bb.ref[0], halfW: 3, depth: 3 } : null;
  if (!r) return { x: b.ax, y: b.ay };
  const mates = bb.banners.filter((o) => o.side === 0 && o.key === 'gefolge' && o.plan === b.plan && !o.gone);
  const k = Math.max(0, mates.indexOf(b));
  const w = b.halfW * 2 + 2.5, base = (r.halfW || 3) + b.halfW + 2.5;
  let l = 0, f = 0;
  if (b.role === 'schuetze' && (b.plan === 'mitte' || b.plan === 'halten')) { l = (k % 2 ? 1 : -1) * (base + Math.floor(k / 2) * w); f = -((r.depth || 3) * 0.5 + 1.5); }
  else if (b.plan === 'mitte') { l = (k % 2 ? 1 : -1) * (base + Math.floor(k / 2) * w); }
  else if (b.plan === 'links') { l = -(base + 5 + k * w); }
  else if (b.plan === 'rechts') { l = base + 5 + k * w; }
  else if (b.plan === 'reserve') { l = (k - (mates.length - 1) / 2) * w; f = -((r.depth || 3) + 7); }
  else if (b.plan === 'halten' || b.plan === 'sturm') return b.spot || { x: b.ax, y: b.ay };
  return bnRefSpot(r, l, f);
}

function bnThink(b, bb) {
  if (b.gone) return;
  let foes = bb.banners.filter((o) => o.side !== b.side && bnActive(o));
  // Nachsetzen: Fliehende gehören zu den Zielen, aber nicht bis ans Ende der Welt
  if (b.pursue) {
    const p = G.s.player, far = Math.hypot(b.ax - p.x, b.ay - p.y) > 48;
    if (far) {
      b.pursue = false; b.tgt = null;
      if (b.key === 'eigen') b.order = 'folgen'; else { b.ord = 'folgen'; b.plan = 'mitte'; b.committed = false; }
      bnSay(b, `zurueckv${Math.floor(bb.t / 30)}`, `${bnWho(b)} lässt von der Verfolgung ab und kehrt zurück.`);
    } else foes = foes.concat(bb.banners.filter((o) => o.side !== b.side && bnRunning(o)));
  }
  if (b.state === 'flucht' || !foes.length) return;
  // W1: Ein angeklicktes Ziel gilt, solange es steht und kämpft
  if (b.befTgt && (b.befTgt.gone || b.befTgt.side === b.side || !bnActive(b.befTgt))) b.befTgt = null;
  b.tgt = b.befTgt || (b.tgt && bnTgtOk(b, b.tgt) && Math.random() < 0.8 ? b.tgt : null);
  const own = bb.banners.find((o) => o.side === 0 && o.key === 'eigen' && !o.gone) || null;
  const sideRef = b.side === 0 ? own || (bb.ref && bb.ref[0]) : bb.ref && bb.ref[1];
  if (!b.tgt) b.tgt = bnPickTarget(b, foes, sideRef);
  // Ein Befehl, den der Führer erst nicht befolgen wollte: Ab und zu fasst er sich ein Herz (oder sieht es ein)
  if (b.pend && bb.t - b.pend.t > 4) bnRetryOrder(b, bb);
  // Frontwechsel: Wer im Nahkampf angegriffen wird (auch in Flanke oder Rücken), wendet sich dem Angreifer zu
  const flanked = b.hitBy && bnActive(b.hitBy) && bb.t - (b.hitByT ?? -99) < 3 && b.role !== 'schuetze';
  if (flanked && b.hitBy !== b.tgt && b.key !== 'eigen' && !(b.befTgt && bnDist(b, b.befTgt) < 12)) {
    b.tgt = b.hitBy;
    bnSay(b, `front${b.hitBy.id}`, `${bnWho(b)} wendet sich gegen den Angriff in der Flanke.`, b.side === 0 ? 'info' : 'good');
  }
  const tg = b.tgt, P = b.pers, d = tg ? bnDist(b, tg) : 99;
  if (b.state === 'kampf' && tg && d > 14) b.state = 'bereit';
  if (b.state === 'kampf') b.fightT += BN_THINK; else b.fightT = 0;
  // Dein Banner folgt deinen Befehlen
  if (b.key === 'eigen') {
    b.mode = b.order === 'halten' ? 'halten' : b.order === 'rueckzug' ? 'rueckzug' : b.order === 'verfolgen' ? 'sturm' : b.order === 'angriff' ? (b.form === 'keil' || b.role === 'reiter' ? 'sturm' : 'vorruecken') : 'folgen';
    return;
  }
  if (b.deployT > 0) { b.deployT -= BN_THINK; if (b.key === 'gefolge') b.spot = bnPlanSpot(b, own, bb); b.mode = 'stellung'; if (b.deployT > 0 && d > 12) return; }
  const cavThreat = foes.some((o) => o.role === 'reiter' && bnDist(o, b) < 18 && (o.mode === 'sturm' || o.mode === 'flanke' || o.mode === 'vorruecken'));
  b.cavNow = cavThreat;
  // Für Prüfungen (Formationsvergleich): fest vorgegebenes Verhalten
  if (b.forceMode) { b.mode = b.forceMode; b.committed = true; if (b.forceMode === 'halten' && !b.hx) { b.hx = b.ax; b.hy = b.ay; } return; }
  const arrows = bb.t - b.arrowT < 4;
  // Ruhmsüchtige mit wenig Zucht stürmen ohne Befehl los
  // (Ritter sind ungeduldiger als Fußknechte: Wer auf Ruhm aus ist, wartet nicht gern auf ein Zeichen)
  const hot = Math.min(1, P.ruhm + (bnQual(b) > 0.75 ? 0.12 : 0));
  if (!b.committed && !b.selfWill && hot > 0.55 && P.zucht < 0.5 && d < 30 && Math.random() < hot * (1 - P.zucht) * (b.ord === 'rueckzug' ? 0.02 : b.ord === 'halten' || b.ord === 'folgen' ? 0.06 : 0.12)) {
    b.selfWill = true; b.committed = true;
    if (b.ord === 'halten' || b.ord === 'folgen' || b.ord === 'rueckzug') { const rz = b.ord === 'rueckzug'; b.ord = null; b.pend = null; bnSay(b, 'vorb', `${b.leadName} hält es nicht mehr aus und stürmt los, obwohl du ${rz ? 'den Rückzug' : 'Halten'} befohlen hast!`, 'bad'); bnTag(b, 'stürmt los!', '#ff9a5a'); }
    if (b.key === 'gefolge') bnSay(b, 'vor', `${b.leadName} prescht mit seinem Banner vor, ohne auf dich zu warten. Er will den Ruhm für sich!`, 'bad');
    else bnSay(b, 'vor', `${b.name} prescht ungestüm vor!`);
  }
  // Zaghafte weichen zurück, wenn es schlecht steht; wer wankt, zieht sich zurück und ordnet die Reihen, statt gleich zu
  // fliehen; wer erschöpft ist, holt Atem (und der Gegner, wenn er selbst müde ist, auch). Danach geht es wieder vor.
  // Wer die Oberhand hat (mehr Leute, mehr Mut, mehr Atem als sein Gegner, oder der Gegner wankt), bleibt dran: Er holt
  // nicht mitten im Sieg Atem, und Zagen und Wanken kommen nur, wenn es auch wirklich schlecht steht.
  if (b.state === 'kampf' && b.mode !== 'rueckzug' && b.role !== 'reiter') {
    const adv = tg && bnActive(tg) ? bnPow(b) / Math.max(0.5, bnPow(tg)) : 1;
    const upper = adv >= 1.25 || (adv >= 0.9 && tg && tg.morale < b.morale - 12);
    const blau = b.wesen ? wesenAnteil(b.wesen, 'blau') : 0;
    const why = upper ? null
      // Blau weicht früh, aber geordnet, und schont seine Leute
      : blau >= 0.3 && b.morale < wesenWert(b.wesen, 'weicht') + 4 && adv < 1.1 ? 'geordnet'
      : P.mut < 0.4 && b.morale < 45 && adv < 1 && Math.random() < 0.5 ? 'zaghaft'
        : b.morale < 32 && Math.random() < (0.35 + P.zucht * 0.3) * (adv < 0.8 ? 1 : 0.5) ? 'wankt'
          : (b.fat || 0) > 90 && adv < 1.1 && Math.random() < 0.45 ? 'atem' : null;
    if (why) {
      bnTag(b, why === 'atem' ? 'holt Atem' : why === 'wankt' ? 'ordnet sich' : why === 'geordnet' ? 'weicht geordnet' : 'weicht', b.side === 0 ? '#ffb070' : '#d8e8a0');
      b.mode = 'rueckzug'; b.spot = bnBackSpot(b, tg, why === 'atem' ? 7 : 10); b.state = 'bereit'; b.resting = true; b.committed = false;
      bnSay(b, `zurueck${Math.floor(bb.t / 30)}`, why === 'atem' ? `${bnWho(b)} löst sich aus dem Getümmel, um Atem zu holen.` : why === 'wankt' ? `${bnWho(b)} zieht sich zurück und ordnet die Reihen.` : why === 'geordnet' ? `${bnWho(b)} weicht geordnet zurück und schont seine Leute.` : `${bnWho(b)} weicht zurück.`, b.side === 0 ? 'bad' : 'good');
      // Ist der Gegner selbst müde, nutzt er die Pause
      if (why === 'atem' && tg && tg.key !== 'eigen' && tg.state === 'kampf' && (tg.fat || 0) > 55 && tg.role !== 'reiter') {
        tg.mode = 'rueckzug'; tg.spot = bnBackSpot(tg, b, 6); tg.state = 'bereit'; tg.resting = true; tg.committed = false;
        bnSay(tg, `atem${Math.floor(bb.t / 30)}`, `Beide Reihen lösen sich voneinander: ${bnWho(tg)} holt ebenfalls Atem.`, 'info');
      }
      return;
    }
  }
  if (b.mode === 'rueckzug' && Math.hypot(b.spot.x - b.ax, b.spot.y - b.ay) > 1.2) return;
  if (b.resting) {
    if (flanked || (b.morale >= Math.min(55 - (b.wesen ? wesenAnteil(b.wesen, 'blau') * 12 : 0), b.mstart - 5) && (b.fat || 0) < 35)) {
      b.resting = false;
      bnSay(b, `zurueckin${Math.floor(bb.t / 30)}`, `${bnWho(b)} hat sich gesammelt und geht wieder vor.`, b.side === 0 ? 'good' : 'bad');
    } else { b.mode = 'halten'; if (!b.hx || bb.t - (b.restT || -99) > 30) { b.hx = b.ax; b.hy = b.ay; b.restT = bb.t; } return; }
  }
  if (b.key === 'gefolge' && b.ord && !b.selfWill && bnFollowOrder(b, bb, own, flanked)) return;
  if (b.role === 'schuetze') return bnThinkRanged(b, bb, foes, tg, own, arrows);
  if (b.role === 'reiter') return bnThinkHorse(b, bb, foes, tg, own);
  // Fußvolk: Formation nach Lage, oder wie du sie befohlen hast (nur bei wenig Zucht und heranstürmenden Reitern
  // macht der Führer eigenmächtig einen Schildwall)
  const shields = bnShieldShare(b) >= 0.5;
  const attacking = b.mode === 'vorruecken' || b.mode === 'sturm';
  if (b.ordForm && !b.selfWill) {
    if (cavThreat && shields && b.state !== 'kampf' && b.ordForm !== 'schildwall' && P.zucht < 0.45) { if (b.form !== 'schildwall') { bnSetForm(b, 'schildwall'); bnTag(b, 'Schildwall!', '#ffd080'); } }
    else if (b.form !== b.ordForm) bnSetForm(b, b.ordForm, true);
  } else if ((cavThreat || (arrows && !attacking)) && shields && b.state !== 'kampf') bnSetForm(b, 'schildwall');
  else if (attacking && tg && tg.form === 'schildwall' && (P.mut > 0.45 || P.ruhm > 0.5)) bnSetForm(b, 'keil');
  else if (attacking && b.selfWill && P.ruhm > 0.7) bnSetForm(b, 'keil');
  else if (b.form === 'schildwall' && !cavThreat && !arrows && attacking) bnSetForm(b, 'linie');
  else if (b.form === 'locker') bnSetForm(b, 'linie');
  if (b.committed) { b.mode = b.pursue && tg && tg.state === 'flucht' ? 'sturm' : 'vorruecken'; return; }
  // Angegriffen: Der Kampf wird angenommen, gleich was der Plan sagt
  if (flanked) { b.committed = true; b.mode = 'vorruecken'; return; }
  let go = false;
  if (b.key === 'gefolge') {
    const ownFight = own && (own.state === 'kampf' || own.mode === 'vorruecken' || own.mode === 'sturm');
    const near = d < 9;
    if (b.plan === 'sturm') go = true;
    else if (b.plan === 'halten') go = d < 4;
    else if (b.plan === 'reserve') go = near || bb.banners.some((o) => o.side === 0 && !o.gone && o.state === 'kampf' && o.morale < 42) || bb.t > 180;
    else go = ownFight || near || bb.t > 100;
    // Gelb sieht ein gutes Zeichen und wartet nicht länger
    if (!go && b.wesen && b.plan !== 'halten' && b.plan !== 'reserve' && omenFuer(b.wesen) > 0.25 && bb.t > 15) { go = true; bnSay(b, 'omen', `${b.leadName} sieht ein gutes Zeichen am Himmel und greift an!`, 'good'); }
    // Zaghafte zögern, bis es wirklich ernst ist
    if (go && P.mut < 0.35 && !near && Math.random() < 0.5) go = false;
    if (!go) { b.mode = 'stellung'; b.spot = bnPlanSpot(b, own, bb); return; }
    if (b.plan === 'reserve') { const hard = bb.banners.find((o) => o.side === 0 && !o.gone && o.state === 'kampf' && o.morale < 42); if (hard && hard.tgt && bnActive(hard.tgt)) b.tgt = hard.tgt; bnSay(b, 'reserve', `${b.leadName} wirft den Rückhalt in die Schlacht.`, 'good'); }
  } else {
    // Gegner und Verbündete: Wer die stärkeren Schützen hat, lässt kommen; sonst geht es vor
    const edge = bnRangedEdge(bb, b.side);
    go = !(edge > 1.3 && d > 9 && bb.t < 45);
    // Wesensart (wesen.js): Ist die eigene Seite nach seiner Art zu schwach, wartet er ab, bis der Feind herankommt
    // (Rot greift auch unterlegen an, Blau erst mit anderthalbfacher, Grün mit doppelter Übermacht); spätestens nach
    // einer Weile geht es doch los
    if (go && bnHesitates(b, bb, d)) go = false;
    if (!go) { b.mode = 'halten'; if (!b.hx) { b.hx = b.ax; b.hy = b.ay; } return; }
  }
  b.committed = true; b.mode = 'vorruecken';
}
function bnHesitates(b, bb, d) {
  if (!b.wesen || d <= 9 || b.committed) return false;
  const need = bnAttackNeed(b);
  if (bnSideRatio(bb, b.side) >= need || bb.t >= 40 + need * 50) return false;
  if (b.side === 1 && !bb.said.zaudern) {
    bb.said.zaudern = true;
    const g = wesenHaupt(b.wesen);
    log(g === 'gruen' ? 'Der Feind zögert: Er hält seine Leute zurück und wartet, ob du ihn angreifst.' : g === 'blau' ? 'Der Feind rechnet: Er bleibt in Stellung und wartet, bis du zu ihm kommst.' : 'Der Feind wartet ab.', 'info');
  }
  return true;
}
function bnRangedEdge(bb, side) {
  const pw = (s) => bb.banners.filter((b) => b.side === s && bnActive(b)).reduce((a, b) => a + b.members.reduce((x, m) => x + (m.st.ranged ? m.st.atk / m.st.cd : 0), 0), 0);
  return (pw(side) + 0.1) / (pw(1 - side) + 0.1);
}
function bnBackSpot(b, tg, dist) {
  const ex = tg ? tg.ax : b.ax + b.fx, ey = tg ? tg.ay : b.ay + b.fy, dx = b.ax - ex, dy = b.ay - ey, d = Math.hypot(dx, dy) || 1;
  const x = b.ax + (dx / d) * dist, y = b.ay + (dy / d) * dist;
  return isWalkable(G.world, x, y) ? { x, y } : { x: b.ax, y: b.ay };
}
function bnThinkRanged(b, bb, foes, tg, own, arrows) {
  if (b.ordForm && b.ordForm !== 'schildwall') bnSetForm(b, b.ordForm, true); else bnSetForm(b, arrows ? 'locker' : 'linie');
  // Nahkämpfer zu nah: zurück hinter die eigenen Reihen
  const threat = foes.find((o) => o.role !== 'schuetze' && bnDist(o, b) < Math.max(6, o.halfW + 4));
  if (threat) { b.mode = 'rueckzug'; b.spot = bnBackSpot(b, threat, 8); return; }
  if (b.key === 'gefolge' && b.plan !== 'sturm' && own && bb.t < 6) { b.mode = 'stellung'; b.spot = bnPlanSpot(b, own, bb); return; }
  b.mode = 'abstand';
}
function bnThinkHorse(b, bb, foes, tg, own) {
  if (b.mode === 'flanke' || (b.mode === 'sturm' && b.state !== 'kampf')) return;
  // Nach dem Ansturm: zurückziehen und neu anreiten
  if (b.state === 'kampf' && b.fightT > 14 && b.morale > 40 && !b.selfWill) {
    b.mode = 'rueckzug'; b.spot = bnBackSpot(b, tg, 12); b.state = 'bereit'; b.fightT = 0; b.recharge = true;
    bnSay(b, `neu${Math.floor(bb.t / 40)}`, `${bnWho(b)} sammelt sich zum neuen Ansturm.`);
    return;
  }
  if (b.state === 'kampf') return;
  const fighting = bb.banners.some((o) => o.side === b.side && o.state === 'kampf' && !o.gone);
  const exposed = foes.some((o) => o.role === 'schuetze' && o.form !== 'schildwall');
  let go = b.recharge || b.committed || fighting || bb.t > 30 || (exposed && bb.t > 12);
  if (b.key === 'gefolge' && b.plan === 'reserve') go = go && (bb.t > 120 || bb.banners.some((o) => o.side === 0 && !o.gone && o.morale < 42));
  if (b.key === 'gefolge' && b.plan === 'halten') go = b.selfWill || bnDist(b, tg || b) < 6;
  if (b.key === 'gefolge' && b.plan === 'sturm') go = true;
  if (go && (b.key === 'feind' || b.key === 'freund') && !fighting && !b.recharge && bnHesitates(b, bb, tg ? bnDist(b, tg) : 99)) go = false;
  const of = b.ordForm && b.ordForm !== 'schildwall' ? b.ordForm : null;
  if (!go) { if (b.key === 'gefolge') { b.mode = 'stellung'; b.spot = bnPlanSpot(b, own, bb); } else b.mode = 'stellung'; bnSetForm(b, of || 'linie', !!of); return; }
  b.recharge = false; b.committed = true;
  if (!tg) return;
  bnSetForm(b, of || 'keil', !!of);
  // Hinter Fliehenden her: geradewegs, ohne Umweg über die Flanke
  if (b.pursue && tg.state === 'flucht') { b.mode = 'sturm'; return; }
  // Von vorn in einen Schildwall reitet nur, wer nach Ruhm giert; sonst um die Flanke in den Rücken
  const front = (b.ax - tg.ax) * tg.fx + (b.ay - tg.ay) * tg.fy > 0;
  if (front && (tg.form === 'schildwall' || tg.state !== 'kampf') && !(b.selfWill && b.pers.ruhm > 0.7)) {
    const lat = -(b.ax - tg.ax) * tg.fy + (b.ay - tg.ay) * tg.fx, s = b.plan === 'links' ? -1 : b.plan === 'rechts' ? 1 : lat >= 0 ? 1 : -1;
    const w = tg.halfW + 7, dp = tg.depth + 4;
    b.wp = [bnRefSpot(tg, s * w, 1), bnRefSpot(tg, s * (tg.halfW * 0.4), -dp)];
    b.wpI = 0; b.mode = 'flanke';
    bnSay(b, `flanke${Math.floor(bb.t / 40)}`, `${bnWho(b)} reitet um die Flanke!`, b.side === 0 ? 'good' : 'bad');
  } else {
    b.mode = 'sturm';
    bnSay(b, `sturm${Math.floor(bb.t / 40)}`, `${bnWho(b)} legt die Lanzen ein: Ansturm!`, b.side === 0 ? 'good' : 'bad');
    sfxAt('PFD-020', b.ax, b.ay, 0.85, 40);
  }
}

// ---------------------------------------------------------------- Schlacht: Bewegung der Banner
function bnGap(b, tg) {
  let best = Infinity;
  const lx = -b.fy, ly = b.fx;
  for (const e of tg.members) {
    const dx = e.x - b.ax, dy = e.y - b.ay, fwd = dx * b.fx + dy * b.fy, lat = dx * lx + dy * ly;
    if (Math.abs(lat) < b.halfW + 2.5 && fwd < best) best = fwd;
  }
  return best === Infinity ? bnDist(b, tg) - tg.depth : best;
}
function bnMove(b, dt, bb) {
  const p = G.s.player, ox = b.ax, oy = b.ay;
  if (b.state === 'flucht') { const c = bnCenter(b.members); if (c) { b.ax = c.x; b.ay = c.y; } b.vx = 0; b.vy = 0; return; }
  const tg = b.tgt && bnTgtOk(b, b.tgt) ? b.tgt : null;
  let want = null, mv = null, speed = b.speed;
  const toT = () => { if (!tg) return null; const dx = tg.ax - b.ax, dy = tg.ay - b.ay, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d, d }; };
  switch (b.mode) {
    case 'folgen': {
      b.ax = p.x; b.ay = p.y;
      const t = toT();
      if (t && t.d < 30) want = t; else if (p.moving && G.pHead) want = { x: G.pHead.x, y: G.pHead.y };
      if (tg && bnGap(b, tg) < 2.2) b.state = 'kampf';
      break;
    }
    case 'halten': mv = b.hx || b.hy ? { x: b.hx, y: b.hy } : null; want = toT(); if (tg && bnGap(b, tg) < 2.2) b.state = 'kampf'; break;
    case 'stellung': mv = b.spot; want = toT(); if (tg && bnGap(b, tg) < 2.2) b.state = 'kampf'; break;
    case 'abstand': {
      // Auf Schussweite heran, so dass auch die hinteren Reihen die vorderste Reihe des Ziels erreichen, und nicht näher
      const t = toT();
      if (t) {
        const gap = bnGap(b, tg), r = Math.max(2.5, b.range * 0.85 - b.depth - 0.5);
        if (gap > r + 0.8) mv = { x: b.ax + t.x * (gap - r), y: b.ay + t.y * (gap - r) };
        else if (gap < r - 2.5) mv = { x: b.ax - t.x * (r - gap), y: b.ay - t.y * (r - gap) };
        want = t;
      }
      break;
    }
    case 'vorruecken': case 'sturm': {
      const t = toT();
      if (t) {
        const gap = bnGap(b, tg);
        if (gap < 2.2) b.state = 'kampf';
        if (gap > 1.2) mv = { x: tg.ax, y: tg.ay };
        else if (gap > 0.6) { mv = { x: tg.ax, y: tg.ay }; speed *= 0.3; }
        if (b.mode === 'sturm' && gap > 1.2) speed = b.runSpeed;
        want = t;
      }
      break;
    }
    case 'flanke': {
      const wp = b.wp && b.wp[b.wpI];
      if (!wp || !tg) { b.mode = 'sturm'; break; }
      mv = wp; speed = b.runSpeed * 0.9;
      if (Math.hypot(wp.x - b.ax, wp.y - b.ay) < 2) { b.wpI++; if (b.wpI >= b.wp.length) { b.mode = 'sturm'; bnSay(b, `ruecken${Math.floor(bb.t / 40)}`, (b.side === 0 ? `${bnWho(b)} fällt dem Feind in den Rücken!` : `${bnWho(b)} fällt deinen Leuten in den Rücken!`), b.side === 0 ? 'good' : 'bad'); } }
      break;
    }
    case 'rueckzug': {
      mv = b.spot; want = toT(); speed *= 0.9;
      // Befohlener Rückzug: am Ziel stehen bleiben (nicht wieder auf Schussweite heran)
      if ((!b.spot || Math.hypot(b.spot.x - b.ax, b.spot.y - b.ay) < 1) && !bnRueckzugBefohlen(b)) { b.mode = 'halten'; b.hx = b.ax; b.hy = b.ay; if (b.role === 'schuetze') b.mode = 'abstand'; }
      break;
    }
    default: break;
  }
  if (mv) {
    const dx = mv.x - b.ax, dy = mv.y - b.ay, d = Math.hypot(dx, dy);
    // Die Reihen sollen folgen: liegt das Banner weit auseinander, wartet die Spitze
    const k = b.mode === 'sturm' || b.mode === 'flanke' ? 1 : b.err > 2.2 ? 0.25 : b.err > 1.4 ? 0.6 : 1;
    if (d > 0.05) {
      const st = Math.min(d, speed * k * dt), nx = b.ax + (dx / d) * st, ny = b.ay + (dy / d) * st;
      if (isWalkable(G.world, nx, ny)) { b.ax = nx; b.ay = ny; } else if (isWalkable(G.world, nx, b.ay)) b.ax = nx; else if (isWalkable(G.world, b.ax, ny)) b.ay = ny;
      if (!want && d > 0.5) want = { x: dx / d, y: dy / d };
    }
  }
  if (want) {
    const l = Math.hypot(want.x, want.y) || 1, kk = Math.min(1, dt * (b.form === 'schildwall' ? 0.35 : b.state === 'kampf' ? 0.25 : 0.7));
    b.fx += (want.x / l - b.fx) * kk; b.fy += (want.y / l - b.fy) * kk;
    const fl = Math.hypot(b.fx, b.fy) || 1; b.fx /= fl; b.fy /= fl;
  }
  b.vx = dt > 0 ? (b.ax - ox) / dt : 0; b.vy = dt > 0 ? (b.ay - oy) / dt : 0;
  if (Math.hypot(b.vx, b.vy) > 8) { b.vx = 0; b.vy = 0; }
}

// ---------------------------------------------------------------- Schlacht: der einzelne Mann
export function updateBannerMember(m, dt) {
  const b = m.bnr;
  if (!b || b.gone || !G.bb) { m.bnr = null; return; }
  m.bnRun = false;
  if (m.blessT > 0) { m.blessT -= dt; m.act = 'segnen'; } else if (m.act === 'segnen') m.act = null;
  if (b.state === 'flucht') { bnFlee(m, b, dt); return; }
  const s = bnSlotPos(b, m), F = FORMS[b.form], ds = Math.hypot(s.x - m.x, s.y - m.y);
  m.inForm = ds < 1.8;
  if (m.priest) {
    const e = nearestEnemy(m, 2.6);
    if (e) { m.bnRun = true; moveToward(m, m.x - (e.x - m.x) * 3, m.y - (e.y - m.y) * 3, dt, 0.05); return; }
    bnHold(m, b, s, ds, dt); return;
  }
  if (bnRueckzugBefohlen(b)) {
    // Nur wer eben getroffen wurde, wehrt sich (gegen den, der vor ihm steht); sonst geht es zurück in die Reihe
    const hb = m.hitBy;
    if (hb && !hb.dead && G.bb.t - (m.hitByT ?? -99) < 3 && isEnemy(m, hb) && Math.hypot(hb.x - m.x, hb.y - m.y) < m.st.range + 0.8) { m.tgt = hb; bnStrike(m, hb, dt); return; }
    bnHold(m, b, s, ds, dt); return;
  }
  if (m.st.ranged) {
    m.closeT = (m.closeT ?? Math.random() * 0.2) - dt;
    if (m.closeT <= 0) { m.closeT = 0.2; m.close = nearestEnemy(m, 1.8); }
    const close = m.close && !m.close.dead && Math.hypot(m.close.x - m.x, m.close.y - m.y) < 2 ? m.close : null;
    if (close && !close.st.ranged) { bnStrike(m, close, dt); return; }
    m.pickT = (m.pickT || 0) - dt;
    let t = bnKeep(m, m.st.range + 0.3);
    if (!t || m.pickT <= 0) { t = bnBestShot(m, b) || t; m.pickT = 1.2; }
    // Geschossen wird im Stand; wer marschiert, schießt nur, wenn er an seinem Platz ist
    if (t && (ds < 1.4 || b.mode === 'halten' || b.mode === 'abstand')) {
      m.tgt = t; faceDir(m, t.x - m.x, t.y - m.y);
      if (m.cd <= 0) { attack(m, t); m.cd *= BN_CD; }
      if (ds > 0.9) followSlot(m, s.x, s.y, b.vx, b.vy, dt, 1.05);
      return;
    }
    bnHold(m, b, s, ds, dt); return;
  }
  // Notwehr: Wer eben angegriffen wurde, schlägt zurück, wo immer der Angreifer steht
  const hb = m.hitBy;
  if (hb && !hb.dead && G.bb.t - (m.hitByT ?? -99) < 4 && isEnemy(m, hb) && Math.hypot(hb.x - m.x, hb.y - m.y) < m.st.range + 1.6) { m.tgt = hb; bnStrike(m, hb, dt); return; }
  let leash = F.leash + (b.state === 'kampf' ? 1.2 : 0);
  if (b.mode === 'sturm') leash += b.role === 'reiter' ? 8 : 2;
  if (b.mode === 'flanke' || b.mode === 'rueckzug') leash = 1.2;
  let t = bnKeep(m, m.st.range + leash + 1.2);
  if (t && Math.hypot(t.x - s.x, t.y - s.y) > leash + m.st.range + 0.6) { t = null; m.tgt = null; }
  // Nach einem neuen Gegner sieht sich jeder nur ein paar Mal in der Sekunde um (in großen Schlachten spart das viel)
  m.scanT = (m.scanT ?? Math.random() * 0.2) - dt;
  if (!t && m.scanT <= 0) {
    m.scanT = 0.15 + Math.random() * 0.1;
    // Ruhmsüchtige Führer suchen sich die Ritter des Gegners, um sie gefangen zu nehmen
    if (b.pers.ruhm > 0.6 && b.side === 0 && (m === b.lead || m.cls === 'ritter')) t = bnFindKnight(m, s, leash + 3);
    if (!t) { const e = nearestEnemy(m, leash + m.st.range + 0.8, s); if (e) t = e; }
  }
  if (t) { bnStrike(m, t, dt); return; }
  bnHold(m, b, s, ds, dt);
}
function bnKeep(m, r) {
  const t = m.tgt;
  if (!t || t.dead || !isEnemy(m, t) || Math.hypot(t.x - m.x, t.y - m.y) > r) { m.tgt = null; return null; }
  return t;
}
function bnFindKnight(m, s, r) {
  let best = null, bd = r;
  for (const o of G.combatants || []) {
    if (!o.bnr || o.bnr.side === m.bnr.side || o.dead || (o.cls !== 'ritter' && !o.cmdLead)) continue;
    const d = Math.hypot(o.x - s.x, o.y - s.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
function bnStrike(m, t, dt) {
  m.tgt = t; m.bnRun = true;
  const d = Math.hypot(t.x - m.x, t.y - m.y), r = m.st.range;
  if (d > r * 0.95) chaseTo(m, t.x, t.y, dt, r * 0.85);
  else duelStep(m, t, d, dt);
  if (d <= r + 0.15 && m.cd <= 0) { attack(m, t); m.cd *= BN_CD; }
}
function bnHold(m, b, s, ds, dt) {
  m.tgt = null;
  if (ds > 30) { m.bnRun = true; nachlaufen(m, s.x, s.y, dt); return; }
  m.bnRun = ds > 2.2 || b.mode === 'sturm' || b.mode === 'flanke';
  const done = followSlot(m, s.x, s.y, b.vx || 0, b.vy || 0, dt, ds > 2 ? 1.45 : 1.12);
  if (done || ds < 0.5) {
    const k = Math.min(1, dt * 3), dx = m.dirX ?? b.fx, dy = m.dirY ?? b.fy;
    faceDir(m, dx + (b.fx - dx) * k, dy + (b.fy - dy) * k);
  }
}
// Fliehen: weg von den Feinden in der Nähe (die nächsten zählen am meisten), jeder mit etwas eigener Neigung, sodass sich
// der Haufen in alle Richtungen zerstreut; versperrt ein Hindernis den Weg, nimmt er die nächste freie Richtung. Erst wer
// eine Weile niemanden mehr im Nacken hat, bleibt stehen und verschnauft (dort sammelt ihn sein Führer wieder).
// Früher lief man nur vom Mittelpunkt aller Feinde weg und blieb 22 Felder davon stehen: In großen Schlachten lag dieser
// Mittelpunkt oft weit weg, und die Fliehenden blieben mitten zwischen den Feinden stehen.
const BN_FLUCHT_R = 14;
function bnFlee(m, b, dt) {
  m.tgt = null; m.bnRun = true; m.inForm = false;
  const bb = G.bb;
  let f = m._flucht;
  // (neu anlegen auch, wenn eine neue Schlacht begonnen hat: ihre Uhr steht dann vor der gemerkten Zeit)
  if (!f || bb.t < f.t) {
    // Deine eigenen Leute (dein Banner, die deiner Gefährten) haben ein Ziel: die eigene Burg
    const h = b.side === 0 && (b.key === 'eigen' || b.key === 'gefolge') && !bb.probe ? castleSite() : null;
    f = m._flucht = { t: -1, dx: 0, dy: 0, ruhig: 0, jit: ((((m.id || 0) + 1) * 2654435761) >>> 0) % 1000 / 1000 - 0.5, hx: h ? h.x : null, hy: h ? h.y : null };
  }
  if (f.t < 0 || bb.t - f.t > 0.3) {
    const seit = f.t < 0 ? 0 : bb.t - f.t;
    f.t = bb.t;
    // Bedrohung: Summe der Richtungen von den Feinden weg, gewichtet nach Nähe
    let gx = 0, gy = 0, n = 0;
    const R2 = BN_FLUCHT_R * BN_FLUCHT_R;
    const droht = (ex, ey) => {
      const d2 = ex * ex + ey * ey;
      if (d2 >= R2) return;
      const d = Math.sqrt(d2) || 0.1, w = 1 / (d2 + 1);
      gx -= (ex / d) * w; gy -= (ey / d) * w; n++;
    };
    for (const o of bb.banners) {
      if (o.side === b.side || o.gone || o.state === 'flucht' || !o.members.length) continue;
      if (Math.abs(o.ax - m.x) + Math.abs(o.ay - m.y) > BN_FLUCHT_R * 1.6 + (o.halfW || 0) + (o.depth || 0)) continue;
      for (const e of o.members) if (!e.dead) droht(e.x - m.x, e.y - m.y);
    }
    const p = G.s.player;
    if (b.side !== 0 && p && !p.dead && !p.hidden) droht(p.x - m.x, p.y - m.y);
    // Richtung zur eigenen Burg (nur, wenn sie nicht gleich nebenan ist)
    let hx = 0, hy = 0;
    if (f.hx != null) { const d = Math.hypot(f.hx - m.x, f.hy - m.y); if (d > 6) { hx = (f.hx - m.x) / d; hy = (f.hy - m.y) / d; } }
    if (!n) {
      // Keiner mehr in der Nähe: noch ein Stück weiter, dann stehen bleiben; wer eine eigene Burg hat, geht dorthin,
      // um sich dort zu sammeln (sammelt ihn unterwegs sein Führer, kehrt er um)
      f.ruhig += seit;
      if (f.ruhig > 2.5) {
        if (hx || hy) { const ok = bnFreieRichtung(m, Math.atan2(hy, hx), f); if (!ok) { f.dx = 0; f.dy = 0; } }
        else { f.dx = 0; f.dy = 0; }
      }
    } else {
      f.ruhig = 0;
      let g = Math.hypot(gx, gy);
      // Fort vom Feind, und wenn es irgend geht, Richtung Burg: nur, wenn der Weg dorthin nicht durch die Feinde führt
      if (g > 1e-4 && (hx || hy)) {
        const ux = gx / g, uy = gy / g, dot = ux * hx + uy * hy;
        if (dot > -0.2) { gx = ux + hx * 0.6; gy = uy + hy * 0.6; g = Math.hypot(gx, gy); }
      }
      // Ringsum gleich bedrängt (g fast null): die eigene Neigung entscheidet
      const a0 = (g > 1e-4 ? Math.atan2(gy, gx) : f.jit * Math.PI * 2) + f.jit * (hx || hy ? 0.6 : 1.2);
      // Freie Richtung suchen: erst die gewünschte, dann abwechselnd links und rechts davon
      const W = G.world;
      let ok = false;
      for (let k = 0; k < 9 && !ok; k++) {
        const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
        const cx = Math.cos(a), cy = Math.sin(a);
        if (isWalkable(W, m.x + cx * 1.2, m.y + cy * 1.2) && isWalkable(W, m.x + cx * 3, m.y + cy * 3)) { f.dx = cx; f.dy = cy; ok = true; }
      }
      if (!ok) { f.dx = Math.cos(a0); f.dy = Math.sin(a0); }
    }
  }
  if (!f.dx && !f.dy) { m.moving = false; return; }
  const x0 = m.x, y0 = m.y;
  moveToward(m, m.x + f.dx * 4, m.y + f.dy * 4, dt, 0.05, 1.1);
  // Nicht vom Fleck gekommen: gleich im nächsten Bild eine andere Richtung suchen
  if (Math.abs(m.x - x0) + Math.abs(m.y - y0) < 1e-4) f.t = -1;
}
// Erste begehbare Richtung um den Winkel a0 (wie oben bei der Flucht vor dem Feind); setzt f.dx/f.dy
function bnFreieRichtung(m, a0, f) {
  const W = G.world;
  for (let k = 0; k < 9; k++) {
    const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
    const cx = Math.cos(a), cy = Math.sin(a);
    if (isWalkable(W, m.x + cx * 1.2, m.y + cy * 1.2) && isWalkable(W, m.x + cx * 3, m.y + cy * 3)) { f.dx = cx; f.dy = cy; return true; }
  }
  return false;
}
// Schützen nehmen, was ihre Geschosse am besten trifft: dichte Haufen ohne Deckung, nicht die Front eines Schildwalls
function bnBestShot(m, b) {
  const r = m.st.range, atk = m.st.atk;
  let best = null, bs = 0;
  for (const o of G.bb.banners) {
    if (o.side === b.side || o.gone) continue;
    if (Math.abs(o.ax - m.x) + Math.abs(o.ay - m.y) > r + o.halfW + o.depth + 4) continue;
    const F = FORMS[o.form];
    for (const e of o.members) {
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d > r) continue;
      let def = e.st.def, k = F.arrows * (1 - (F.dodge || 0));
      if (e.st.block && e.dirX !== undefined && ((m.x - e.x) * e.dirX + (m.y - e.y) * e.dirY) / (d || 1) >= 0.5) k *= 1 - Math.min(0.85, e.st.block * F.block);
      const sc = ((atk * atk) / (atk + def * 1.5)) * k * (1.15 - (d / r) * 0.3);
      if (sc > bs) { bs = sc; best = e; }
    }
  }
  return best;
}

// ---------------------------------------------------------------- Schlacht: Treffer (units.js, applyHit)
// Wirkung von Formation, Führer, Moral und Waffe auf einen Treffer. Gibt null zurück, wenn keiner der beiden in einem Banner
// steht. mul: Faktor auf den Schaden; blockMul: Faktor auf die Deckung des Schildes; dodge: Pfeile, die vorbeigehen;
// charge: bleibt der Ansturm (ein Schildwall bricht ihn); counter: Speere stoßen den Reiter zurück
export function bannerHit(a, t, face, ranged, charge) {
  const bb = G.bb;
  if (!bb) return null;
  const ba = a.bnr && !a.bnr.gone ? a.bnr : null, bt = t.bnr && !t.bnr.gone ? t.bnr : null;
  if (!ba && !bt) return null;
  // Die Formation hält nur, solange die Reihen stehen und das Banner zu sehen ist (Waffenbrüder und Veteranen halten
  // auch etwas lockerer zusammen)
  const Fa = ba && a.inForm && ba.coh >= (ba.cohNeed || 0.5) && ba.state !== 'flucht' && ba.flag === 'oben' ? FORMS[ba.form] : null;
  const Ft = bt && t.inForm && bt.coh >= (bt.cohNeed || 0.5) && bt.state !== 'flucht' && bt.flag === 'oben' ? FORMS[bt.form] : null;
  let mul = BN_PACE, blockMul = 1, dodge = 0, counter = false;
  if (ba) mul *= 1 + (ba.lvl || 1) * 0.02;
  if (bt) mul /= 1 + (bt.lvl || 1) * 0.015;
  // Müde Arme schlagen schwächer, müde Glieder decken schlechter
  if (ba) mul *= 1 - (ba.fat || 0) / 320;
  if (bt) mul *= 1 + (bt.fat || 0) / 500;
  // Rang des Einzelnen: Veteranen treffen besser und decken sich besser
  if (a.kind === 'soldat') mul *= 1 + troopRank(a) * 0.04;
  if (t.kind === 'soldat') mul /= 1 + troopRank(t) * 0.04;
  if (Fa) mul *= Fa.atk;
  if (ba && ba.morale < 35) mul *= 0.88;
  if (bt && bt.morale < 35) mul *= 1.12;
  if (bt && bt.state === 'flucht') mul *= 1.25;
  if (Ft) {
    mul /= Ft.def;
    blockMul = Ft.block;
    if (ranged) { mul *= Ft.arrows; dodge = Ft.dodge || 0; }
    // Der Keil bricht den Schildwall auf: die Schilde decken einander nicht mehr
    if (Fa && Fa.impact && bt.form === 'schildwall') blockMul = 1;
  }
  const wk = ITEMS[a.eq && a.eq.waffe] ? ITEMS[a.eq.waffe].kind : null, tk = ITEMS[t.eq && t.eq.waffe] ? ITEMS[t.eq.waffe].kind : null;
  // Speer gegen Reiter
  if (!ranged && t.mounted && !a.mounted && (wk === 'speer' || wk === 'lanze')) mul *= 1.5;
  if (charge && bt) {
    const spear = tk === 'speer' || tk === 'lanze';
    if (Ft && face === 1 && (Ft.brace || (bt.form === 'linie' && spear && Math.random() < 0.5))) {
      // Ein Ansturm von vorn in die Schilde und Speere: die Wucht ist hin, der Reiter läuft auf
      charge = false; mul *= 0.6; counter = spear;
      if (ba) ba.morale -= 1.2;
    } else {
      mul *= Ft ? Ft.charged : 1.2;
      bt.morale -= 1.1 * (Ft ? Ft.charged : 1.3);
    }
  }
  if (bt) {
    if (face === 0) { bt.morale -= 0.3; if (Ft && (bt.form === 'schildwall' || bt.form === 'keil')) mul *= 1.25; }
    else if (face === 0.5) { bt.morale -= 0.08; if (Ft && bt.form === 'keil') mul *= 1.2; }
    bt.hitT = bb.t; if (ranged) bt.arrowT = bb.t;
    // Nahkampf: Der Getroffene und sein Banner merken sich, wer sie angreift (Notwehr und Frontwechsel)
    if (!ranged) { t.hitBy = a.src || a; t.hitByT = bb.t; if (ba && ba.side !== bt.side) { bt.hitBy = ba; bt.hitByT = bb.t; } }
  }
  if (ba) ba.hitT = bb.t;
  // Der erste Aufprall eines Keils erschüttert die Reihe, auf die er trifft
  if (Fa && Fa.impact && bt && !ranged) {
    const done = ba.impact || (ba.impact = {});
    if (!done[bt.id]) {
      done[bt.id] = true; bnShock(bt, bt.form === 'schildwall' ? 12 : 8);
      bnSay(ba, `keil${bt.id}`, `${bnWho(ba)} bricht im Keil in ${bt.key === 'eigen' ? 'dein Banner' : bt.side === 0 ? bnWho(bt) : `die feindlichen Reihen (${bt.name})`}!`, ba.side === 0 ? 'good' : 'bad');
    }
  }
  return { mul, blockMul, dodge, charge, counter };
}

// Ein Mann im Banner fällt (units.js, unitDown). Gibt true zurück, wenn er gefangen genommen statt getötet wurde.
export function bannerDown(t, killer) {
  const b = t.bnr, bb = G.bb;
  if (!b || !bb) return false;
  let caught = false;
  const knightly = t.cls === 'ritter' || (t.mounted && t.level >= 3) || t.level >= 5;
  if (b.side === 1 && killer && knightly && !t.cmdLead && t.kind !== 'companion') {
    const kb = killer.bnr;
    const r = killer.kind === 'player' || killer.kind === 'companion' ? 0.35 : kb && kb.side === 0 ? 0.1 + kb.pers.ruhm * 0.45 : 0;
    if (Math.random() < r) caught = true;
  }
  // Erfahrung für den, der ihn niederstreckt; Gefangene zählen als Tat
  if (killer && killer.kind === 'soldat') {
    killer.kills = (killer.kills || 0) + 1;
    if (caught) killer.deeds = (killer.deeds || 0) + 1;
    troopGain(killer, t.cls === 'ritter' || t.cmdLead ? 12 : 5);
  }
  if (killer && killer.bnr) killer.bnr.kills = (killer.bnr.kills || 0) + 1;
  b.members = b.members.filter((m) => m !== t);
  if (!caught) bb.fallen[b.side]++;
  b.morale -= (34 / Math.max(6, b.start)) * (b.priest ? 0.75 : 1);
  b.dirty = true;
  if (t === b.lead) {
    bnShock(b, 14);
    const next = b.members.filter((m) => !m.priest && m !== b.bearer).sort((p, q) => q.level - p.level)[0] || null;
    const foeKey = b.key === 'feind' || b.key === 'freund';
    const who = t.kind === 'companion' ? `${t.name} ist schwer verwundet` : foeKey ? `${b.name}: ${b.leadFell ? 'Der Unterführer' : t.cmdLead ? t.name : 'Der Hauptmann'} ist gefallen` : `${b.leadFell ? `Der Unterführer (${b.name})` : b.leadName} ist gefallen`;
    b.leadFell = true;
    bnSay(b, `fuehrer${t.id}`, `${who}! Die Reihen wanken.${next ? ' Ein Unterführer übernimmt.' : ''}`, b.side === 0 ? 'bad' : 'good');
    b.lead = next;
    if (b.key !== 'eigen') { b.leadName = 'Der Unterführer'; b.lvl = Math.max(1, Math.round((b.lvl || 1) * 0.5)); }
    // Fällt ein Heerführer, geht der Ruf durch sein ganzes Heer
    if (t.cmdLead && b.group) {
      for (const o of bb.banners) if (o.group === b.group && o !== b && !o.gone) bnShock(o, 10);
      bnSay(b, 'heerfuehrer', `Ein Ruf geht durch das feindliche Heer: ${t.name} ist gefallen!`, 'good');
    }
  }
  // Das Banner fällt: Im Lärm richtet sich jeder nach ihm, jetzt sieht es keiner mehr
  if (t === b.bearer && b.flag === 'oben') {
    b.flag = 'unten'; b.flagAt = { x: t.x, y: t.y, t: bb.t };
    bnShock(b, 11 * flagLossMul(b.sb));
    bnSay(b, `fahne${Math.floor(bb.t / 20)}`, b.key === 'eigen' ? 'Dein Banner ist gefallen! Im Lärm sieht niemand mehr, wohin es geht.' : `Das Banner fällt: ${b.name}!`, b.side === 0 ? 'bad' : 'good');
    b.bearer = null;
  }
  if (caught) {
    const kn = t.cls === 'ritter', grp = b.group;
    bb.prisoners.push({ name: t.name, lvl: t.level, kn, cls: t.cls, f: grp ? grp.faction || null : null, gl: !!(grp && BN_GESETZLOS.has(grp.type)), ransom: Math.round((30 + t.level * 22) * (kn ? 2.2 : 1)) });
    const who = killer.kind === 'player' ? 'Du nimmst' : `${killer.bnr && killer.bnr.key === 'gefolge' ? killer.bnr.leadName : killer.name} nimmt`;
    log(`${who} ${t.name} gefangen!`, 'good');
  }
  t.bnr = null;
  return caught;
}

// Einer deiner Männer geht zu Boden (units.js, unitDown): oft nur verwundet, dann liegt er ein paar Tage im Tross
export function troopDown(t) {
  if (!t || t.kind !== 'soldat') return;
  const healer = troopList().some((u) => u.priest && !u.dead && u.banner === t.banner);
  if (!t.probe && Math.random() < 0.35 + (healer ? 0.1 : 0) + woundBonus(t.banner)) {
    t.wounded = Math.max(1, randInt(3, 6) - woundDaysCut(t.banner));
    if (G.bb) G.bb.wounded = (G.bb.wounded || 0) + 1;
    return;
  }
  if (t.vname) log(`${t.name} ist gefallen.`, 'bad');
  if (G.bb && t.issued && t.issued.length) (G.bb.lostGear || (G.bb.lostGear = [])).push(...t.issued);
  troopGone(t);
}

// ---------------------------------------------------------------- Schlacht: Ende
function bnRelease(bb) {
  for (const b of bb.banners) for (const m of b.members) { m.bnr = null; m.bslot = null; m._bs = null; m.tgt = null; m.inForm = false; m.bnRun = false; }
  for (const u of troopList()) { u.bnr = null; u.bslot = null; }
  for (const c of G.s.companions) c.bnr = null;
  for (const { g } of bb.groups) { g.bb = null; for (const m of g.members) { m.bnr = null; m.bslot = null; m.tgt = null; } }
}
function bnEnd(bb, win) {
  // Versprengt: Wer beim Ende der Schlacht noch flieht (bei einer Niederlage alle deine Banner), schlägt sich zur
  // eigenen Burg durch und sammelt sich dort (troopVersprengt)
  const fluechtig = new Set();
  if (win !== 0 && !bb.probe && castleSite()) {
    for (const b of bb.banners) if (b.side === 0 && (b.key === 'eigen' || b.key === 'gefolge') && (win === 1 || b.state === 'flucht')) for (const m of b.members) fluechtig.add(m);
  }
  G.bb = null;
  if (!bb.probe) { const p = G.s.player; klangSchlachtfeld(p.x, p.y); }
  bnRelease(bb);
  let nV = 0;
  for (const u of troopList()) if (!u.dead && !u.probe && fluechtig.has(u)) { u.versprengt = { t: G.time }; u.gpost = null; u.holdPos = null; nV++; }
  const p = G.s.player;
  const lost = bb.fallen[0], slain = bb.fallen[1];
  let ransom = 0;
  if (win === 0 && !bb.probe) for (const q of bb.prisoners) ransom += q.ransom;
  for (const g of G.groups.slice()) if (g.bbMarch === bb && g.probe) removeGroup(g);
  for (const { g, side, startN } of bb.groups) {
    // Gruppen des Gastgebers: Beute und Ehre schickt er selbst (mpwelt.js, sieg und erlegt)
    if (g.mirror) { g.bb = null; continue; }
    if (bb.probe && (side === 1 || g.probe)) { removeGroup(g); continue; }
    if (side === 1) {
      if (win !== 1) {
        g.engaged = false; g.foes = null; g.path = null; g.wait = rand(4, 8); g.peace = G.time + 120;
        if (g.members.length && 1 - g.members.length / startN >= 0.4 && G.groups.includes(g)) victorySpoils(g.type, g.fallen.flatMap((m) => Object.values(m.eq).filter(Boolean)).filter((id) => id !== 'knueppel' && id !== 'pilgerstab'), g.herrHeer, !!g.questId);
      } else { g.engaged = false; g.path = null; g.wait = rand(6, 10); g.peace = G.time + 60; }
    } else { g.feud = null; g.path = null; g.wait = rand(3, 6); g.peace = G.time + 30; }
  }
  if (win === 1) G.s.safeTime = 12;
  // Entsatz: Hast du das Heer vor einer belagerten Burg geschlagen, ist die Belagerung aufgehoben (siege.js)
  if (G.siege && !G.siege.mirror && G.siegeFieldResult && bb.groups.some(({ g }) => g === G.siege.army)) G.siegeFieldResult(win);
  if (win === 0 && !bb.probe) addRenown(clamp(2 + Math.round(slain / 4), 2, 25));
  // Gefangene in deinen Kerker: Lösegeld, Dienst oder Freilassen entscheidest du (gefangen.js, Politik → Übersicht)
  if (win === 0 && !bb.probe && bb.prisoners.length && G.kerkerAuf) G.kerkerAuf(bb.prisoners);
  bnExperience(bb, win);
  // Lebenslauf (Gefolge-Tafel): eine Feldschlacht mehr für den Helden und sein Gefolge
  if (!bb.probe) { laufFeld('schlachten'); if (win === 0) laufFeld('schlachtSiege'); }
  bnTraitorAftermath(bb);
  // Zubehör aufgeriebener Banner ist meist verloren; Fälschungen fliegen auf; Beute im Tross des Heerführers
  if (!bb.probe) afterBattle(bb.banners.filter((b) => b.side === 0 && b.sb && !b.sb.probe).map((b) => ({ sb: b.sb, gone: b.gone, fled: b.state === 'flucht' })), win, bb.groups.some(({ g, side }) => side === 1 && g.cmd));
  // Wer mitten in der Schlacht die Seiten gewechselt hat, wird sich daran erinnern lassen müssen
  for (const { g } of bb.groups) {
    if (!g.bbSwitched || !g.faction || bb.probe) continue;
    if (g.bbSwitched === 'zu dir') changeRep(g.faction, 10); else changeRep(g.faction, -15);
  }
  for (const g of G.groups) if (g.bbMarch === bb) { g.bbMarch = null; g.path = null; g.wait = rand(2, 5); }
  // Feldschlacht gegen Mitspieler: eine Weile Ruhe vor ihnen, und wer gesiegt hat, hört davon
  if (bb.remote && bb.remote.size) {
    const calm = G.pvpCalm || (G.pvpCalm = {}), names = [...bb.remote.values()].filter((r) => r.side === 1).map((r) => r.name);
    for (const id of bb.remote.keys()) calm[id] = G.time + PVP_CALM;
    if (names.length && !bb.probe) {
      if (win === 0) { log(`Du hast ${names.join(' und ')} im Feld geschlagen.`, 'gold'); addRenown(3); }
      else if (win === 1) log(`${names.join(' und ')} ${names.length > 1 ? 'haben' : 'hat'} dich im Feld geschlagen.`, 'bad');
    }
  }
  const pr = bb.prisoners.length;
  const head = (win === 0 ? 'Sieg! Das Feld gehört dir.' : win === 1 ? 'Die Schlacht ist verloren. Deine Banner fliehen.' : 'Die Heere trennen sich ohne Entscheidung.') +
    (nV ? ` ${nV} Versprengte schlagen sich nach ${castleSite().name} durch und sammeln sich dort; ist die Gefahr vorbei, kannst du sie unterwegs wieder an dich ziehen (geh zu ihnen).` : '');
  log(`${head} Gefallen: ${lost} der Deinen, ${slain} Feinde${pr ? `, ${pr} Gefangene${win === 0 && !bb.probe ? ` (bis ${ransom} Gold Lösegeld). Sie sitzen in deinem Kerker (Burg → Rittersaal oder Politik → Übersicht): Lösegeld, Dienst oder Freilassen entscheidest du` : ''}` : ''}.`, win === 0 ? 'gold' : 'bad');
  if (bb.probe) {
    const n = troopList().filter((u) => u.probe).length;
    G.s.troops = troopList().filter((u) => !u.probe);
    G.s.banners = bannerList().filter((b) => !b.probe);
    log(`Die Probeschlacht ist vorbei. ${n ? `Die ${n} Leihtruppen ziehen ab. ` : ''}Beute, Lösegeld und Ruhm gibt es bei einer Probe nicht.`);
  }
  // Wer weit weg ist (beim Nachsetzen), läuft zur Kolonne zurück (troopMarch → nachlaufen), statt zum Helden zu springen
  for (const u of troopList()) u.holdPos = null;
  rebuildUnits();
}
// Erfahrung nach der Schlacht: jeder Mann, der dabei war, das Banner selbst (Ruf, Siegesehren, erbeutete Fahnen), die
// Gefährten (ihr Charakter wächst mit dem, was sie erleben); eingesammelte Ausrüstung der Gefallenen
function bnExperience(bb, win) {
  if (bb.probe) return;
  const c = bnCenter(bb.banners.flatMap((b) => b.members)) || G.s.player;
  const site = G.world.sites.reduce((a, q) => (!a || Math.hypot(q.x - c.x, q.y - c.y) < Math.hypot(a.x - c.x, a.y - c.y) ? q : a), null);
  const cmdG = bb.groups.find(({ g, side }) => side === 1 && g.cmd);
  const cc = cmdG ? cmdOfGroup(cmdG.g) : null, cmdN = cc && G.cmdNameOf ? G.cmdNameOf(cc) : null;
  let ups = 0, vets = 0;
  const honored = new Set();
  for (const b of bb.banners) {
    if (b.side !== 0 || (b.key !== 'eigen' && b.key !== 'gefolge')) continue;
    for (const u of troopList()) {
      if (u.probe || !b.startIds.has(u.id) || (u.dead && !u.wounded)) continue;
      const r0 = troopRank(u);
      troopGain(u, 12 + (win === 0 ? 12 : 0) + (b.bearerId === u.id ? 6 : 0), true);
      u.bnBattles = (u.bnBattles || 0) + 1;
      if (troopRank(u) > r0) { ups++; if (troopRank(u) >= 2 && r0 < 2) vets++; }
    }
    const sb = b.sb;
    if (sb) {
      sb.battles = (sb.battles || 0) + 1;
      const r0 = bannerRank(sb);
      sb.xp = (sb.xp || 0) + 15 + (win === 0 ? 25 : 0) + Math.min(30, Math.round((b.kills || 0) / 2));
      sb.honors = sb.honors || [];
      if (win === 0) {
        sb.wins = (sb.wins || 0) + 1;
        if ((slainOf(bb) >= 12 || cmdN) && (b.kills || 0) >= 2 && site) {
          const h = `Sieg bei ${site.name}${cmdN ? ` über ${cmdN}` : ''}`;
          if (!sb.honors.includes(h)) { sb.honors.push(h); honored.add(sb); }
        }
      }
      for (const tr of b.trophies || []) { sb.honors.push(`Fahne erbeutet: ${tr}`); honored.add(sb); }
      if (b.flag === 'verloren') { sb.xp = Math.round(sb.xp * 0.75); log(`Die Schande eines verlorenen Banners: ${b.key === 'eigen' ? 'Dein Banner' : b.name} muss neu genäht werden und verliert an Ruf.`, 'bad'); }
      if (sb.honors.length > 8) sb.honors.splice(0, sb.honors.length - 8);
      if (bannerRank(sb) > r0) log(`${b.key === 'eigen' ? 'Dein Banner' : b.name} gilt jetzt als ${BANNER_RANKS[bannerRank(sb)].name}. Wer darunter kämpft, hält länger stand.`, 'good');
    }
    // Der Bannerführer wächst mit seinen Schlachten
    const cpn = b.key === 'gefolge' && b.sb && typeof b.sb.lead === 'number' ? G.s.companions.find((x) => x.id === b.sb.lead) : null;
    if (cpn) {
      const P = persOf(cpn), before = persText(P);
      if (win === 0) P.mut = clamp(P.mut + 0.05, 0, 1);
      if (b.state === 'flucht') P.mut = clamp(P.mut - 0.06, 0, 1);
      if (b.selfWill) { if (win === 0) P.ruhm = clamp(P.ruhm + 0.04, 0, 1); else P.zucht = clamp(P.zucht + 0.06, 0, 1); }
      if (bb.prisoners.length && b.pers.ruhm > 0.5) P.ruhm = clamp(P.ruhm + 0.03, 0, 1);
      for (const k of ['ruhm', 'mut', 'zucht']) P[k] = Math.round(P[k] * 100) / 100;
      const after = persText(P);
      if (after !== before) log(`${cpn.name} hat sich in der Schlacht verändert: jetzt ${after}.`, 'info');
    }
  }
  if (ups) log(`Erfahrung: ${ups} Mann steigen im Rang${vets ? `, ${vets} davon sind jetzt Veteranen mit eigenem Namen` : ''}.`, 'good');
  // Ehre für die anderen, nichts für ihn: Kränkung (wesen.js, Gelb nimmt das am schwersten)
  if (honored.size) for (const b of bb.banners) if (b.side === 0 && b.key === 'gefolge' && b.sb && !honored.has(b.sb) && !b.gone) b.sb.kraenk = (b.sb.kraenk || 0) + 0.5 + wesenAnteil(b.wesen, 'gelb');
  // Wer mit dir oder gegen dich gefochten hat, den kennst du danach etwas besser
  const met = new Set();
  for (const b of bb.banners) {
    if (b.side === 0 && b.key === 'gefolge' && b.sb && typeof b.sb.lead === 'number') {
      const c = G.s.companions.find((x) => x.id === b.sb.lead);
      if (c && !met.has(`u:${c.id}`)) { met.add(`u:${c.id}`); wesenLerne(`u:${c.id}`, 1, c.name, unitWesen(c)); }
    }
  }
  for (const { g } of bb.groups) {
    const c = cmdOfGroup(g);
    if (c && !met.has(`h:${c.id}`)) { met.add(`h:${c.id}`); wesenLerne(`h:${c.id}`, 1, G.cmdNameOf ? G.cmdNameOf(c) : c.id, cmdWesen(c.id)); }
    else if (bnHerr(g) && !met.has(`l:${g.herrHeer}`)) { met.add(`l:${g.herrHeer}`); wesenLerne(`l:${g.herrHeer}`, 1, herrDisplayName(bnHerr(g)), herrWesen(bnHerr(g))); }
  }
  // Was du den Gefallenen gestellt hast, sammeln deine Leute zum Teil wieder ein
  if (win === 0 && bb.lostGear && bb.lostGear.length) {
    const back = bb.lostGear.filter(() => Math.random() < 0.5);
    for (const id of back) G.s.inventory.push(id);
    if (back.length) log(`Vom Schlachtfeld holst du gestellte Ausrüstung zurück: ${back.map((id) => ITEMS[id].name).join(', ')}.`);
  }
}
function slainOf(bb) { return bb.fallen[1] + bb.prisoners.length; }
// Fällt der Held mitten in der Schlacht (units.js, playerDefeated): Der Ruf geht durch alle Reihen, die Banner kämpfen
// ohne ihn weiter. Er selbst wird vom Feld getragen; fern von ihm wird die Schlacht dann ausgefochten.
export function bannerHeroDown() {
  const bb = G.bb;
  if (!bb) return;
  bb.rumor = 'tot'; bb.rumorT = bb.t;
  for (const b of bb.banners) {
    if (b.side !== 0 || b.gone) continue;
    bnShock(b, 22);
    if (b.key === 'eigen') { b.key = 'gefolge'; b.plan = 'halten'; b.leadName = 'Dein Bannerträger'; b.committed = false; b.mode = 'halten'; b.hx = b.ax; b.hy = b.ay; }
  }
  log('Der Herr ist gefallen! Der Ruf geht durch alle Reihen, deine Banner wanken.', 'bad');
}
// Wohin der gefallene Held getragen wird: hinter die eigenen Reihen (units.js, playerDefeated)
export function bannerRearSpot() {
  const bb = G.bb;
  if (!bb) return null;
  const own = bb.banners.filter((b) => b.side === 0 && bnActive(b));
  const c = bnCenter(own.flatMap((b) => b.members));
  if (!c) return null;
  const fx = own.reduce((a, b) => a + b.fx, 0), fy = own.reduce((a, b) => a + b.fy, 0), l = Math.hypot(fx, fy) || 1;
  const x = c.x - (fx / l) * 16, y = c.y - (fy / l) * 16;
  const q = nearestWalkable(G.world, Math.floor(x), Math.floor(y), 8);
  return q ? { x: q.x + 0.5, y: q.y + 0.5 } : null;
}
// Wirst du gefangen (gefangen.js): Die Schlacht ist verloren
export function bannerAbort(win = 1) { if (G.bb) bnEnd(G.bb, win); }
// Taste C: Du zeigst dich (Helm ab!). Geht das Gerücht, du seist gefallen, fassen die Reihen wieder Mut; sonst sammeln
// sich die Banner in deiner Nähe um dich.
export function bannerShow() {
  const bb = G.bb, p = G.s.player;
  if (!bb || p.dead) return;
  if (bb.t - (bb.showT ?? -99) < 20) { log('Deine Leute haben dich eben erst gesehen. Noch einmal geht es gleich.', 'bad'); return; }
  bb.showT = bb.t;
  const near = (r) => bb.banners.filter((b) => b.side === 0 && !b.gone && (b.key === 'eigen' || b.key === 'gefolge') && Math.hypot(b.ax - p.x, b.ay - p.y) < r);
  if (bb.rumor === 'geruecht') {
    for (const b of near(40)) { b.morale = Math.min(100, b.morale + 18); if (b.state === 'flucht' && b.morale > 25) { b.state = 'bereit'; b.safeT = 0; b.mode = b.key === 'eigen' ? 'folgen' : 'halten'; b.hx = b.ax; b.hy = b.ay; b.dirty = true; } }
    bb.rumor = null;
    log('Du reißt dir den Helm vom Kopf: „Seht her, ich lebe!“ Die Reihen fassen wieder Mut.', 'gold');
    return;
  }
  const l = near(14);
  for (const b of l) b.morale = Math.min(100, b.morale + 6);
  log(l.length ? '„Zu mir! Sammelt euch um mein Banner!“ Die Banner in deiner Nähe fassen Mut.' : 'Kein Banner ist nah genug, um dich zu hören.', l.length ? 'good' : 'info');
}

// ---------------------------------------------------------------- Bedienung (main.js, ui.js)
function ownBanner() { return G.bb ? G.bb.banners.find((b) => b.key === 'eigen' && !b.gone) || null : null; }
// ---------------------------------------------------------------- Befehle an die Banner
// Befehlen kannst du deinem Banner und denen deiner Gefolgsleute (nicht Verbündeten anderer Herren, nicht Verrätern).
// Auswahl: ein Klick auf ein Kärtchen der Schlachtleiste oder auf eine Fahne im Feld, mit Umschalt oder Strg mehrere,
// mit 0 alle. Ohne Auswahl gilt ein Befehl deinem Banner.
function bnCmdable(b) { return !b.gone && b.side === 0 && (b.key === 'eigen' || b.key === 'gefolge') && !b.traitor; }
export function bannerSelected() {
  const bb = G.bb;
  if (!bb) return [];
  const sel = bb.sel ? bb.banners.filter((b) => bb.sel.has(b.id) && bnCmdable(b)) : [];
  if (sel.length) return sel;
  const own = ownBanner();
  return own ? [own] : bb.banners.filter(bnCmdable);
}
export function bannerSelect(id, add = false) {
  if (!G.bb) return bannerRuheSelect(id, add);
  const bb = G.bb, b = bb && bb.banners.find((x) => x.id === Number(id));
  if (!b || !bnCmdable(b)) return false;
  const cur = new Set(bannerSelected().map((x) => x.id));
  if (!add) bb.sel = new Set([b.id]);
  else { if (cur.has(b.id) && cur.size > 1) cur.delete(b.id); else cur.add(b.id); bb.sel = cur; }
  return true;
}
// Alle deine Banner wählen; ein zweites Mal: wieder nur dein eigenes
export function bannerSelectAll() {
  const bb = G.bb;
  if (!bb) return ruheSelectAll();
  const all = bb.banners.filter(bnCmdable), cur = bannerSelected();
  if (all.length > 1 && cur.length === all.length) { const own = ownBanner(); bb.sel = new Set(own ? [own.id] : [all[0].id]); log(own ? 'Befehle gehen wieder nur an dein Banner.' : `Befehle gehen an ${bnWho(all[0])}.`); return 1; }
  bb.sel = new Set(all.map((b) => b.id));
  log(`Befehle gehen an alle deine ${all.length} Banner.`);
  return all.length;
}
// ---------------------------------------------------------------- W14: Bannerleiste auch ohne Schlacht
// Die Leiste steht immer da, sobald Truppen mitziehen: Banner wählen, Formation und Plan schon vorher festlegen und die
// Banner vor dem Kampf aufstellen (Knopf „Aufstellen“ oder Rechtsklick ins Feld). Wer so steht und den Befehl „Halten“
// hat, bleibt beim Entrollen der Banner an seinem Platz; die Auswahl gilt dann auch in der Schlacht.
let ruheWahl = null;
// W1: Angriffsziel je Banner (Kennung → feindliche Gruppe) und der Marsch in Formation zum Aufstellungsort
const ruheZiel = new Map(), ruheMarsch = new Map();
function ruheMen(sb) { return troopList().filter((u) => u.banner === sb.id && !u.dead && !u.versprengt); }
function ruheBanner() { return bannerList().filter((sb) => !inBurg(sb) && !sb.probe && troopList().some((u) => u.banner === sb.id && !u.dead && !u.versprengt)); }
export function bannerRuheAktiv() { return !G.bb && ruheBanner().length > 0; }
export function bannerRuheSelected() {
  const all = ruheBanner(), sel = ruheWahl ? all.filter((sb) => ruheWahl.has(sb.id)) : [];
  if (sel.length) return sel;
  const own = all.find((sb) => sb.lead === 'held');
  return own ? [own] : all;
}
// Eigens gewählt (nicht alle): nur diese ziehen beim Rechtsklick los
export function bannerRuheWahl() {
  const all = ruheBanner(), sel = ruheWahl ? all.filter((sb) => ruheWahl.has(sb.id)) : [];
  return sel.length && sel.length < all.length ? new Set(sel.map((sb) => sb.id)) : null;
}
function ruheWer(list) { return list.length === 1 ? bannerName(list[0]) : `${list.length} Banner`; }
export function bannerRuheSelect(id, add = false) {
  const sb = ruheBanner().find((x) => x.id === Number(id));
  if (!sb) return false;
  const cur = new Set(bannerRuheSelected().map((x) => x.id));
  if (!add) ruheWahl = new Set([sb.id]);
  else { if (cur.has(sb.id) && cur.size > 1) cur.delete(sb.id); else cur.add(sb.id); ruheWahl = cur; }
  return true;
}
function ruheSelectAll() {
  const all = ruheBanner(), cur = bannerRuheSelected();
  if (!all.length) return 0;
  if (all.length > 1 && cur.length === all.length) { const own = all.find((sb) => sb.lead === 'held') || all[0]; ruheWahl = new Set([own.id]); log(`Befehle gehen wieder nur an ${own.lead === 'held' ? 'dein Banner' : bannerName(own)}.`); return 1; }
  ruheWahl = new Set(all.map((sb) => sb.id));
  log(`Befehle gehen an alle deine ${all.length} Banner.`);
  return all.length;
}
function ruheForm(f) {
  const list = bannerRuheSelected();
  if (!list.length) { const sb = bannerList()[0]; if (sb) sb.form = f; return; }
  const no = [];
  for (const sb of list) {
    const men = ruheMen(sb), role = bnRoleOf(men);
    if (f === 'schildwall' && sb.lead !== 'held' && role !== 'fuss') { no.push(`${bannerName(sb)}: ${role === 'reiter' ? 'Reiter' : 'Schützen'} bilden keinen Schildwall.`); continue; }
    if (f === 'schildwall' && bnShieldShare({ members: men }) < 0.5) { no.push(`${bannerName(sb)}: Zu wenige Schilde für einen Schildwall (die Hälfte des Fußvolks braucht einen).`); continue; }
    sb.form = f;
  }
  const ok = list.filter((sb) => sb.form === f);
  if (ok.length) log(`${ruheWer(ok)}: ${FORMS[f].name}. So ${ok.length === 1 ? 'stellt es sich' : 'stellen sie sich'} auf und so ${ok.length === 1 ? 'geht es' : 'gehen sie'} in die nächste Schlacht.`);
  for (const t of no) log(t, 'bad');
  // Stehen sie schon aufgestellt, ordnen sie sich gleich um
  for (const sb of ok) if (sb.aufgestellt && G.s.order === 'halten') ruheStellen([sb], sb.aufgestellt.x, sb.aufgestellt.y, sb.aufgestellt.fx, sb.aufgestellt.fy, true);
}
export function bannerRuhePlan(id) {
  const sb = bannerById(id);
  if (!sb || sb.lead === 'held') return;
  const order = ['mitte', 'links', 'rechts', 'reserve', 'halten', 'sturm'];
  const next = order[(order.indexOf(sb.plan || 'mitte') + 1) % order.length];
  setBannerPlan(sb.id, next);
  log(`${bannerName(sb)}: ${PLANS[next].name}. In der Schlacht ${PLANS[next].text}.`);
}
// Plätze der Männer eines Banners um seinen Mittelpunkt (x, y) mit Blick nach (fx, fy); einzeln (ruheForm) oder als
// Teil der Schlachtordnung (troopsAufstellen)
function ruheStellen(list, x, y, fx, fy, einzeln = false) {
  let n = 0;
  for (const sb of list) {
    const men = ruheMen(sb), role = bnRoleOf(men);
    let form = sb.form || 'linie';
    if (form === 'schildwall' && bnShieldShare({ members: men }) < 0.5) form = 'linie';
    const rank = (m) => (m.priest ? 100 : m.st.ranged ? 50 : -(m.st.block || 0) * 40 - (m.st.armorDef || 0));
    men.sort((a, c) => rank(a) - rank(c) || a.id - c.id);
    const pts = bnFormPts(men.length, form, role);
    const ax = einzeln ? x : sb._auf.x, ay = einzeln ? y : sb._auf.y;
    men.forEach((u, i) => {
      const q = pts[i], gx = ax - fy * q.l + fx * q.f, gy = ay + fx * q.l + fy * q.f;
      u.aufOff = { l: q.l, f: q.f };
      u.holdPos = isWalkable(G.world, gx, gy) ? { x: gx, y: gy } : isWalkable(G.world, ax, ay) ? { x: ax, y: ay } : { x: u.x, y: u.y };
      n++;
    });
    sb.aufgestellt = { x: ax, y: ay, fx, fy };
    delete sb._auf;
    ruheZiel.delete(sb.id);
    // W1: Weiter weg und freie Bahn: Das Banner zieht geschlossen in seiner Formation dorthin, statt dass jeder einzeln läuft
    // Einzelne Bäume oder Steine auf dem Weg stören nicht: Wessen Platz gerade darauf fiele, hält den letzten freien
    const c = bnCenter(men);
    if (c && Math.hypot(ax - c.x, ay - c.y) > 6 && ruheFreieBahn(c.x, c.y, ax, ay) >= 0.75) {
      const d = Math.hypot(ax - c.x, ay - c.y), mx = (ax - c.x) / d, my = (ay - c.y) / d;
      ruheMarsch.set(sb.id, { x: c.x, y: c.y, tx: ax, ty: ay, fx, fy, mx, my });
      // Die Plätze gleich am Ausgangspunkt (in Marschrichtung), sonst liefe jeder einen Augenblick lang zum Ziel
      for (const u of men) {
        const o = u.aufOff || { l: 0, f: 0 }, gx = c.x - my * o.l + mx * o.f, gy = c.y + mx * o.l + my * o.f;
        u.holdPos = isWalkable(G.world, gx, gy) ? { x: gx, y: gy } : { x: u.x, y: u.y };
      }
    } else ruheMarsch.delete(sb.id);
  }
  return n;
}
// Schlachtordnung: Die Front steht auf der Linie durch (x, y) quer zum Blick (fx, fy). Dein Banner in der Mitte, die
// Gefolgsbanner nach Plan daneben (Mitte abwechselnd links und rechts, Flanken außen), Rückhalt und Schützen der Mitte
// in einer zweiten Reihe dahinter. nur: Kennungen der Banner, die gehen (sonst alle); die übrigen halten, wo sie sind.
// Gibt die Zahl der Männer und die Tiefe der Ordnung zurück.
export function troopsAufstellen(x, y, fx, fy, nur = null) {
  const all = ruheBanner(), list = nur ? all.filter((sb) => nur.has(sb.id)) : all;
  if (!list.length) return { n: 0, tief: 0 };
  const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
  if (nur) for (const sb of all) if (!nur.has(sb.id)) for (const u of ruheMen(sb)) if (G.s.order !== 'halten' || !u.holdPos) u.holdPos = { x: u.x, y: u.y };
  const blk = list.map((sb) => {
    const men = ruheMen(sb), role = bnRoleOf(men), form = sb.form === 'schildwall' && bnShieldShare({ members: men }) < 0.5 ? 'linie' : sb.form || 'linie';
    let hw = 0, dp = 0;
    for (const q of bnFormPts(men.length, form, role)) { hw = Math.max(hw, Math.abs(q.l)); dp = Math.max(dp, -q.f); }
    const plan = sb.lead === 'held' ? 'eigen' : sb.plan || 'mitte';
    return { sb, hw: hw + 0.5, dp, plan, hinten: plan === 'reserve' || (role === 'schuetze' && (plan === 'mitte' || plan === 'halten')) };
  });
  const vorn = blk.filter((b) => !b.hinten), hinten = blk.filter((b) => b.hinten);
  const own = vorn.filter((b) => b.plan === 'eigen'), mitte = vorn.filter((b) => b.plan !== 'eigen' && b.plan !== 'links' && b.plan !== 'rechts');
  const li = vorn.filter((b) => b.plan === 'links'), re = vorn.filter((b) => b.plan === 'rechts');
  const mL = mitte.filter((b, k) => k % 2 === 0), mR = mitte.filter((b, k) => k % 2 === 1);
  // Dein Banner steht genau auf der Linie durch (x, y), die anderen daneben; ohne deins steht die Reihe mittig
  const reihe = (row, f) => {
    const w = row.reduce((a, b) => a + b.hw * 2, 0) + Math.max(0, row.length - 1) * 2.5, ls = [];
    let l = -w / 2;
    for (const b of row) { l += b.hw; ls.push(l); l += b.hw + 2.5; }
    const k = row.findIndex((b) => b.plan === 'eigen'), d = k >= 0 ? ls[k] : 0;
    row.forEach((b, i) => { const q = ls[i] - d; b.sb._auf = { x: x - fy * q + fx * f, y: y + fx * q + fy * f }; });
  };
  const front = [...li.slice().reverse(), ...mL.slice().reverse(), ...own, ...mR, ...re];
  reihe(front, 0);
  const tiefV = front.reduce((a, b) => Math.max(a, b.dp), 0);
  const fh = -(tiefV + (front.length ? 4 : 0));
  reihe(hinten, fh);
  const tief = -fh + hinten.reduce((a, b) => Math.max(a, b.dp), 0);
  return { n: ruheStellen(list, 0, 0, fx, fy), tief };
}
// Gefolge, Truppen: „Folgen“, „Angriff“ oder „Rückzug“ heben die Aufstellung auf
export function bannerAufstellungAus() { for (const sb of bannerList()) delete sb.aufgestellt; ruheZiel.clear(); ruheMarsch.clear(); }
// W1: Wie frei ist die Linie von (x0, y0) nach (x1, y1)? Anteil begehbarer Proben (alle 1,5 Felder), 0 bis 1. Wasser
// auf dem Weg (Fluss, See) sperrt ganz: Dann sucht jeder seinen Weg einzeln, über Brücke oder Furt.
function ruheFreieBahn(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 1.5));
  let frei = 0;
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    if (isWalkable(G.world, x, y)) frei++;
    else if (tileAt(G.world, x, y) === T.WATER) return 0;
  }
  return frei / n;
}
// W1: Angriffsziele prüfen: Ist die Gruppe geschlagen, geflohen oder außer Reichweite, gilt das Ziel nicht mehr; wer
// halten soll, hält dann dort, wo er steht
function ruheZielTick() {
  for (const [id, g] of ruheZiel) {
    const sb = bannerById(id), men = sb ? ruheMen(sb) : [];
    const lebt = g.members.filter((m) => !m.dead);
    const c = bnCenter(men);
    const weg = !lebt.length || !G.groups.includes(g) || (c && !lebt.some((m) => Math.hypot(m.x - c.x, m.y - c.y) < 60));
    if (sb && men.length && !weg) continue;
    ruheZiel.delete(id);
    if (!sb || !men.length) continue;
    if (G.s.order === 'halten') for (const u of men) u.holdPos = { x: u.x, y: u.y };
    log(lebt.length ? `${bannerName(sb)}: Der Feind ist außer Reichweite, sie halten an.` : `${bannerName(sb)}: Der Feind ist geschlagen.`, lebt.length ? 'info' : 'good');
  }
}
// W1: Marsch in Formation: Der Mittelpunkt zieht etwas langsamer als der langsamste Mann; hängen die Leute nach, wartet
// er. Unterwegs blicken sie in Marschrichtung, auf den letzten Feldern drehen sie sich zur befohlenen Front.
function ruheMarschTick(dt) {
  for (const [id, m] of ruheMarsch) {
    const sb = bannerById(id), men = sb ? ruheMen(sb) : [];
    if (!men.length || G.s.order !== 'halten' || ruheZiel.has(id) || !sb.aufgestellt) { ruheMarsch.delete(id); continue; }
    let v = Infinity, lag = 0;
    for (const u of men) {
      v = Math.min(v, unitSpeed(u, true));
      if (u.holdPos) lag += Math.hypot(u.holdPos.x - u.x, u.holdPos.y - u.y);
    }
    lag /= men.length;
    const k = lag > 2.5 ? 0.2 : lag > 1.4 ? 0.55 : 1;
    const d = Math.hypot(m.tx - m.x, m.ty - m.y), step = Math.min(d, v * 0.85 * k * dt);
    if (d > 1e-6) { m.x += (m.tx - m.x) / d * step; m.y += (m.ty - m.y) / d * step; }
    const rest = d - step, w = Math.min(1, rest / 4);
    let fx = m.fx * (1 - w) + m.mx * w, fy = m.fy * (1 - w) + m.my * w;
    const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
    const ende = rest < 0.05;
    if (ende) { m.x = m.tx; m.y = m.ty; fx = m.fx; fy = m.fy; }
    for (const u of men) {
      const o = u.aufOff || { l: 0, f: 0 }, gx = m.x - fy * o.l + fx * o.f, gy = m.y + fx * o.l + fy * o.f;
      if (isWalkable(G.world, gx, gy)) u.holdPos = { x: gx, y: gy };
      else if (!u.holdPos || ende) u.holdPos = { x: m.x, y: m.y };
    }
    if (ende) ruheMarsch.delete(id);
  }
}
// Beim Entrollen der Banner: die Auswahl mitnehmen; wer aufgestellt war und hält, bleibt stehen
function ruheInDieSchlacht(bb) {
  if (ruheWahl && ruheWahl.size) { const s = new Set(bb.banners.filter((b) => b.side === 0 && b.sid && ruheWahl.has(b.sid)).map((b) => b.id)); if (s.size) bb.sel = s; }
  ruheMarsch.clear();
  // W1: Ein Angriffsziel von vorher gilt weiter: das feindliche Banner, in dem die Gruppe jetzt steht
  const ziele = new Map(ruheZiel);
  ruheZiel.clear();
  for (const b of bb.banners) {
    const g = b.side === 0 && b.sid ? ziele.get(b.sid) : null;
    if (!g) continue;
    const tb = bb.banners.find((x) => x.side !== 0 && !x.gone && x.members.some((m) => m.group === g));
    if (!tb) continue;
    b.zielTgt = tb;
    if (b.key === 'eigen') bnOwnOrder(b, 'angriff'); else bnApplyOrder(b, 'angriff');
  }
  if (G.s.order !== 'halten') return;
  for (const b of bb.banners) {
    if (b.side !== 0 || !b.sb || !b.sb.aufgestellt || (b.key !== 'eigen' && b.key !== 'gefolge')) continue;
    const c = bnCenter(b.members.filter((m) => m.kind === 'soldat')) || { x: b.ax, y: b.ay };
    if (b.key === 'eigen') { b.order = 'halten'; b.mode = 'halten'; b.hx = c.x; b.hy = c.y; }
    else { b.zielPt = { x: c.x, y: c.y }; bnApplyOrder(b, 'halten'); }
    b.spot = { x: c.x, y: c.y };
  }
}
export function bannerRuheHud() {
  const p = G.s && G.s.player;
  if (G.bb || !p || p.dead || G.s.captive || G.s.abroad || G.tour) return null;
  const all = ruheBanner();
  if (!all.length) return null;
  const sel = new Set(bannerRuheSelected().map((sb) => sb.id));
  const halten = G.s.order === 'halten';
  const rows = all.map((sb) => {
    const men = ruheMen(sb), wounded = troopsAll(sb.id).length - troopsOf(sb.id).length, f = sb.form || 'linie';
    return {
      id: sb.id, key: sb.lead === 'held' ? 'eigen' : 'gefolge', name: bannerName(sb), men: men.length, wounded, formId: f, form: FORMS[f].name,
      plan: sb.plan || 'mitte', role: bnRoleOf(men), sel: sel.has(sb.id), auf: !!sb.aufgestellt && halten,
      far: men.every((u) => Math.hypot(u.x - p.x, u.y - p.y) > 45),
    };
  });
  return { banners: rows, order: G.s.order || 'folgen', selN: sel.size, cmdN: all.length, color: playerColor() };
}

// Ein kurzes Wort über dem Banner (Gehorsam, Zögern, Atem holen), damit man sieht, warum es tut, was es tut
function bnTag(b, text, color, force = false) {
  const bb = G.bb, p = G.s.player;
  if (!bb || (!force && bb.t - (b.tagT ?? -99) < 3)) return;
  if (Math.hypot(b.ax - p.x, b.ay - p.y) > 70) return;
  b.tagT = bb.t;
  const u = b.bearer && !b.bearer.dead && b.members.includes(b.bearer) ? b.bearer : null;
  G.fx.push({ kind: 'text', x: u ? u.x : b.ax, y: u ? u.y : b.ay, text, color, t: 0, dur: 2.6 });
}
// Wie wahrscheinlich ein Bannerführer gehorcht: Zucht, Mut, Ruhmsucht, Stimmung seiner Leute und ihre Furcht vor dem
// Gegner (Bauern vor Rittern). Wer schon kämpft und die Oberhand hat, lässt ungern ab; wer sich fürchtet, hält gern.
function bnObeyChance(b, o) {
  const P = b.pers, bb = G.bb;
  const tg = b.tgt && bnActive(b.tgt) ? b.tgt : bnPickTarget(b, bb.banners.filter((x) => x.side !== b.side && bnActive(x)), null);
  const fear = bnFear(b, tg), lead = b.lead && !b.lead.dead && b.members.includes(b.lead) ? 1 : 0.8;
  let p;
  if (o === 'angriff' || o === 'verfolgen') {
    if (b.selfWill || (b.state === 'kampf' && o === 'angriff')) return { p: 1, fear, tg };
    p = 0.5 + P.zucht * 0.3 + P.mut * 0.25 + P.ruhm * 0.15 + (b.morale - 50) / 120 - fear * 0.8 + (o === 'verfolgen' ? 0.15 : 0);
  } else if (o === 'folgen' || o === 'halten' || o === 'rueckzug') {
    // Wer schon kämpft und gewinnt (oder ohnehin eigenmächtig losgestürmt ist), lässt ungern ab, wenn er Ruhm sucht
    const hot = b.selfWill || (b.state === 'kampf' && b.morale > 45 && (!tg || bnPow(b) > bnPow(tg)));
    const greed = hot ? Math.min(1, P.ruhm + (bnQual(b) > 0.75 ? 0.12 : 0)) * (1 - P.zucht) : 0;
    p = 0.88 + P.zucht * 0.15 - greed * 1.3 + fear * 0.25;
    return { p: clamp(p * lead, 0.05, 0.98), fear, tg, hot: greed > 0.15 };
  } else p = 0.82 + P.zucht * 0.2 - (o === 'keil' ? fear * 0.35 : 0);
  return { p: clamp(p * lead, 0.05, 0.98), fear, tg };
}
function bnApplyOrder(b, o) {
  const bb = G.bb;
  b.pend = null; b.ord = o; b.pursue = o === 'verfolgen'; b.selfWill = false;
  b.befTgt = (o === 'angriff' || o === 'verfolgen') && b.zielTgt && !b.zielTgt.gone ? b.zielTgt : null; b.zielTgt = null;
  const z = b.zielPt; b.zielPt = null;
  if (o === 'halten') { b.plan = 'halten'; b.committed = false; b.hx = z ? z.x : b.ax; b.hy = z ? z.y : b.ay; b.spot = { x: b.hx, y: b.hy }; b.mode = 'halten'; }
  else if (o === 'rueckzug') { b.plan = 'halten'; b.committed = false; b.resting = false; b.state = 'bereit'; b.mode = 'rueckzug'; b.spot = bnRueckzugSpot(b, bb); }
  else if (o === 'folgen') { b.plan = 'mitte'; b.committed = false; b.resting = false; b.mode = 'stellung'; b.spot = bnPlanSpot(b, ownBanner(), bb); }
  else {
    b.plan = 'sturm'; b.committed = true; b.resting = false;
    // Reiter entscheiden beim nächsten Nachdenken, ob sie geradewegs oder um die Flanke reiten
    b.mode = b.role === 'reiter' ? 'stellung' : b.role === 'schuetze' ? 'abstand' : b.form === 'keil' || b.pursue ? 'sturm' : 'vorruecken';
    const foes = bb.banners.filter((x) => x.side !== b.side && (bnActive(x) || (b.pursue && bnRunning(x))));
    b.tgt = b.befTgt || bnPickTarget(b, foes, null) || b.tgt;
  }
}
// Befehl an ein Gefolgsbanner: Er kommt an, wenn das Banner steht; ob er befolgt wird, entscheidet der Führer
function bnGiveOrder(b, o) {
  const bb = G.bb;
  if (b.state === 'flucht') return { ok: false, text: `${bnWho(b)} flieht und hört keinen Befehl mehr.` };
  if (b.flag !== 'oben') return { ok: false, text: `${bnWho(b)}: Das Banner liegt am Boden, die Männer sehen kein Zeichen.` };
  const c = bnObeyChance(b, o);
  if (Math.random() < c.p) { bnApplyOrder(b, o); return { ok: true }; }
  b.pend = { o, t: bb.t, n: b.pend && b.pend.o === o ? b.pend.n : 0 };
  if (o === 'angriff' || o === 'verfolgen') {
    const knights = c.tg && bnQual(c.tg) > 0.7;
    if (c.fear > 0.6 && b.morale < 24 && Math.random() < 0.4) { b.pend = null; bnRout(b, bb); return { ok: false, text: `${bnWho(b)} sieht, gegen wen es gehen soll, und läuft davon!`, tag: 'flieht!' }; }
    if (c.fear > 0.45 && b.morale < 40 && b.role !== 'reiter') {
      b.mode = 'rueckzug'; b.spot = bnBackSpot(b, c.tg, 8); b.resting = true; b.committed = false;
      return { ok: false, text: `${bnWho(b)} wankt: Gegen ${knights ? 'die Ritter' : 'diesen Feind'} wollen die Männer nicht. Sie weichen zurück.`, tag: 'weicht zurück' };
    }
    return { ok: false, text: c.fear > 0.4 ? `${b.leadName} zögert: Seine Männer fürchten ${knights ? 'die Ritter' : 'den Feind'}.` : `${b.leadName} zögert noch.`, tag: 'zögert' };
  }
  // Halten oder Folgen verweigert nur, wer im Kampf die Oberhand wittert und Ruhm will; die anderen zögern nur
  if (c.hot) { b.selfWill = true; b.committed = true; return { ok: false, text: `${b.leadName} denkt nicht daran, jetzt abzulassen: Er will den Ruhm für sich!`, tag: 'gehorcht nicht' }; }
  return { ok: false, text: `${b.leadName} zögert: Erst will er sehen, wie es um seine Leute steht.`, tag: 'zögert' };
}
// Später noch einmal: Ein zögernder Führer fasst sich ein Herz, ein eigensinniger sieht es ein (höchstens ein paar Mal)
function bnRetryOrder(b, bb) {
  const pd = b.pend;
  pd.t = bb.t; pd.n++;
  if (pd.n > 4 || b.state === 'flucht') { b.pend = null; return; }
  const c = bnObeyChance(b, pd.o);
  if (Math.random() < c.p * 0.6 + 0.06 * pd.n) {
    bnApplyOrder(b, pd.o);
    bnSay(b, `herz${Math.floor(bb.t / 15)}`, pd.o === 'angriff' || pd.o === 'verfolgen' ? `${b.leadName} fasst sich ein Herz und führt sein Banner vor.` : `${b.leadName} gehorcht nun doch.`, 'good');
    bnTag(b, 'gehorcht', '#c8f0a0', true);
  }
}
// Ein befolgter Befehl gilt, bis ein neuer kommt (der Plan ist nur, was der Führer ohne Befehl tut)
function bnFollowOrder(b, bb, own, flanked) {
  if (b.ord === 'rueckzug') {
    b.committed = false;
    if (b.mode !== 'rueckzug') { b.mode = 'rueckzug'; b.spot = bnRueckzugSpot(b, bb); }
    return true;
  }
  if (b.ord === 'halten') {
    if (!b.hx && !b.hy) { b.hx = b.ax; b.hy = b.ay; }
    b.committed = false; b.mode = 'halten';
    return true;
  }
  if (b.ord === 'folgen') {
    // Folgen: an deiner Seite bleiben; kämpft dein Banner, kämpfen sie mit
    if ((own && own.state === 'kampf') || flanked) return false;
    b.committed = false; b.mode = 'stellung'; b.spot = bnPlanSpot(b, own, bb);
    return true;
  }
  b.committed = true;
  return false;
}
const ORDER_SAY = { folgen: 'Folgt mir!', halten: 'Stellung halten!', angriff: 'Vorwärts, greift an!', verfolgen: 'Setzt ihnen nach!', rueckzug: 'Zurück, löst euch vom Feind!' };
const ORDER_TAG = { folgen: 'Folgen', halten: 'Halten!', angriff: 'Vorwärts!', verfolgen: 'Nachsetzen!', rueckzug: 'Rückzug!' };
// Befehl „Rückzug“ (Spieltest: „direkte Bannersteuerung ist nötig und passives Verhalten von allen“): Das Banner löst
// sich vom Feind, zieht ein Stück weit von ihm weg und bleibt dort stehen. Gekämpft wird nur noch in Notwehr.
function bnRueckzugBefohlen(b) { return b.key === 'eigen' ? b.order === 'rueckzug' : b.ord === 'rueckzug' && !b.selfWill; }
function bnRueckzugSpot(b, bb) {
  let x = 0, y = 0, n = 0;
  for (const o of bb.banners) if (o.side !== b.side && bnActive(o)) { x += o.ax; y += o.ay; n++; }
  let dx = n ? b.ax - x / n : -b.fx, dy = n ? b.ay - y / n : -b.fy;
  const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  for (const k of [18, 12, 7]) { const sx = b.ax + dx * k, sy = b.ay + dy * k; if (isWalkable(G.world, sx, sy)) return { x: sx, y: sy }; }
  return { x: b.ax, y: b.ay };
}
function bnOwnOrder(b, o) {
  // Im Lärm hört keiner Befehle; man richtet sich nach dem Banner. Liegt es am Boden, kommt kein Befehl an.
  if (b.flag !== 'oben') return { ok: false, text: b.flag === 'unten' ? 'Dein Banner liegt am Boden: Im Lärm sieht niemand, was du willst. Erst wenn es wieder steht, folgen sie.' : 'Dein Banner ist verloren: Deine Leute sehen nicht mehr, wohin es geht.' };
  b.order = o; b.pursue = o === 'verfolgen';
  b.befTgt = (o === 'angriff' || o === 'verfolgen') && b.zielTgt && !b.zielTgt.gone ? b.zielTgt : null; b.zielTgt = null;
  const z = b.zielPt; b.zielPt = null;
  if (o === 'halten') { b.hx = z ? z.x : b.ax; b.hy = z ? z.y : b.ay; }
  if (o === 'rueckzug') { b.spot = bnRueckzugSpot(b, G.bb); b.state = 'bereit'; }
  b.mode = o === 'halten' ? 'halten' : o === 'rueckzug' ? 'rueckzug' : o === 'verfolgen' ? 'sturm' : o === 'angriff' ? (b.form === 'keil' || b.role === 'reiter' ? 'sturm' : 'vorruecken') : 'folgen';
  if (o === 'angriff' || o === 'verfolgen') { const foes = G.bb.banners.filter((x) => x.side === 1 && (bnActive(x) || (b.pursue && bnRunning(x)))); b.tgt = b.befTgt || bnPickTarget(b, foes, null) || b.tgt; }
  return { ok: true };
}
function bnSelWho(list) {
  const all = G.bb.banners.filter(bnCmdable).length;
  return list.length === 1 ? bnWho(list[0]) : list.length === all ? 'Alle Banner' : `${list.length} Banner`;
}
// Befehl an die gewählten Banner (1 Folgen, 2 Halten, 3 Vorrücken, 8 Verfolgen)
export function bannerOrder(o) {
  if (!G.bb || !ORDER_SAY[o]) return;
  const list = bannerSelected();
  if (!list.length) return;
  const no = [];
  for (const b of list) {
    b.zielPt = null; b.zielTgt = null;
    const r = b.key === 'eigen' ? bnOwnOrder(b, o) : bnGiveOrder(b, o);
    if (r.ok) { if (b.key !== 'eigen') bnTag(b, ORDER_TAG[o], '#f4e6a0', true); } else { no.push(r); if (r.tag) bnTag(b, r.tag, '#ffb070', true); }
  }
  if (no.length < list.length) sfx('KST-010', 0.7);
  const okN = list.length - no.length;
  log(`${bnSelWho(list)}: ${ORDER_SAY[o]}${list.length > 1 && no.length ? ` (${okN} von ${list.length} gehorchen)` : ''}`, okN ? 'info' : 'bad');
  for (const r of no) if (r.text) log(r.text, 'bad');
}
// Rechtsklick in der Schlacht: Die gewählten Banner ziehen dorthin und halten den Platz (nebeneinander, quer zum Weg)
export function bannerGoto(x, y) {
  if (!G.bb) return false;
  const list = bannerSelected();
  if (!list.length) return false;
  const c = { x: list.reduce((a, b) => a + b.ax, 0) / list.length, y: list.reduce((a, b) => a + b.ay, 0) / list.length };
  let dx = x - c.x, dy = y - c.y;
  const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  // von links nach rechts, wie sie jetzt quer zum Weg stehen
  const quer = (b) => (b.ax - c.x) * -dy + (b.ay - c.y) * dx;
  const sorted = list.slice().sort((a, b) => quer(a) - quer(b));
  const w = sorted.reduce((a, b) => a + b.halfW * 2 + 2, 0);
  let l = -w / 2;
  const no = [];
  for (const b of sorted) {
    l += b.halfW + 1;
    let tx = x - dy * l, ty = y + dx * l;
    if (!isWalkable(G.world, tx, ty)) { tx = x; ty = y; }
    l += b.halfW + 1;
    b.zielPt = { x: tx, y: ty }; b.zielTgt = null;
    const r = b.key === 'eigen' ? bnOwnOrder(b, 'halten') : bnGiveOrder(b, 'halten');
    if (r.ok) { if (b.key !== 'eigen') bnTag(b, 'Dorthin', '#f4e6a0', true); } else { no.push(r); if (r.tag) bnTag(b, r.tag, '#ffb070', true); }
  }
  const okN = list.length - no.length;
  log(`${bnSelWho(list)}: Dorthin und Stellung halten!${list.length > 1 && no.length ? ` (${okN} von ${list.length} gehorchen)` : ''}`, okN ? 'info' : 'bad');
  for (const r of no) if (r.text) log(r.text, 'bad');
  G.fx.push({ kind: 'text', x, y, text: '⚑', sym: 'halten', color: '#f4e6a0', t: 0, dur: 1.2 });
  return true;
}
// W1: Rechtsklick auf einen Feind. In der Schlacht greifen die gewählten Banner genau sein Banner an (bis es flieht oder
// fällt; ob ein Führer gehorcht, entscheidet er wie bei jedem Befehl). Ohne Schlacht ziehen die gewählten Banner gegen
// seinen Haufen, auch ohne dich; ist der Haufen geschlagen oder fort, halten sie, wo sie stehen.
export function bannerAngriffAuf(u) {
  if (!u || u.dead) return false;
  if (G.bb) {
    const tb = u.bnr && !u.bnr.gone && u.bnr.side !== 0 ? u.bnr : null;
    const list = tb ? bannerSelected() : [];
    if (!list.length) return false;
    const no = [];
    for (const b of list) {
      b.zielPt = null; b.zielTgt = tb;
      const r = b.key === 'eigen' ? bnOwnOrder(b, 'angriff') : bnGiveOrder(b, 'angriff');
      if (r.ok) { if (b.key !== 'eigen') bnTag(b, 'Angriff!', '#f4e6a0', true); } else { no.push(r); if (r.tag) bnTag(b, r.tag, '#ffb070', true); }
    }
    const okN = list.length - no.length;
    log(`${bnSelWho(list)}: Angriff auf ${tb.name}!${list.length > 1 && no.length ? ` (${okN} von ${list.length} gehorchen)` : ''}`, okN ? 'info' : 'bad');
    for (const r of no) if (r.text) log(r.text, 'bad');
    G.fx.push({ kind: 'text', x: u.x, y: u.y - 0.3, text: '⚔', sym: 'angriff', color: '#f4b080', t: 0, dur: 1.3 });
    return true;
  }
  const g = u.group;
  if (!g || !g.members || !(g.engaged || groupHostile(g))) return false;
  const list = bannerRuheSelected();
  if (!list.length) return false;
  for (const sb of list) {
    ruheZiel.set(sb.id, g); ruheMarsch.delete(sb.id); delete sb.aufgestellt;
    for (const m of ruheMen(sb)) m.holdPos = null;
  }
  const gt = GROUP_TYPES[g.type] || {}, wer = g.label || gt.acc || gt.name || 'den Feind';
  log(`${ruheWer(list)}: Angriff auf ${wer}!`, 'info');
  G.fx.push({ kind: 'text', x: u.x, y: u.y - 0.3, text: '⚔', sym: 'angriff', color: '#f4b080', t: 0, dur: 1.3 });
  return true;
}
function bnOwnForm(b, f) {
  if (b.flag !== 'oben') return { ok: false, text: 'Ohne Banner sieht niemand dein Zeichen, die Formation zu wechseln.' };
  if (f === 'schildwall' && bnShieldShare(b) < 0.5) return { ok: false, text: 'Zu wenige Schilde für einen Schildwall: Mindestens die Hälfte deines Fußvolks braucht einen.' };
  bnSetForm(b, f, true);
  if (b.mode === 'vorruecken' && f === 'keil') b.mode = 'sturm';
  return { ok: true };
}
function bnGiveForm(b, f) {
  if (b.state === 'flucht') return { ok: false, text: `${bnWho(b)} flieht und hört keinen Befehl mehr.` };
  if (b.flag !== 'oben') return { ok: false, text: `${bnWho(b)}: Das Banner liegt am Boden, die Männer sehen kein Zeichen.` };
  if (f === 'schildwall' && b.role !== 'fuss') return { ok: false, text: `${bnWho(b)}: ${b.role === 'reiter' ? 'Reiter' : 'Schützen'} bilden keinen Schildwall.` };
  if (f === 'schildwall' && bnShieldShare(b) < 0.5) return { ok: false, text: `${bnWho(b)}: Zu wenige Schilde für einen Schildwall.` };
  if (Math.random() >= bnObeyChance(b, f).p) return { ok: false, text: `${b.leadName} macht es auf seine Weise und bleibt bei ${FORMS[b.form].name === 'Linie' ? 'der Linie' : FORMS[b.form].name}.`, tag: 'eigensinnig' };
  b.ordForm = f; b.formSaid = f; b.lockForm = false;
  bnSetForm(b, f, true);
  if (b.sid) setBannerForm(b.sid, f);
  if (b.role === 'fuss' && b.mode === 'vorruecken' && f === 'keil') b.mode = 'sturm';
  return { ok: true };
}
// Formation der gewählten Banner (4 Linie, 5 Schildwall, 6 Keil, 7 Lockere Ordnung)
export function bannerForm(f) {
  const sb = bannerList()[0];
  if (!G.bb) { if (FORMS[f]) ruheForm(f); return; }
  if (!FORMS[f]) return;
  const list = bannerSelected();
  if (!list.length) return;
  const no = [];
  for (const b of list) {
    if (b.key === 'eigen' && sb) sb.form = f;
    const r = b.key === 'eigen' ? bnOwnForm(b, f) : bnGiveForm(b, f);
    if (!r.ok) { no.push(r); if (r.tag) bnTag(b, r.tag, '#ffb070', true); } else if (b.key !== 'eigen') bnTag(b, FORMS[f].name, '#f4e6a0', true);
  }
  const art = f === 'schildwall' ? 'einen Schildwall' : f === 'keil' ? 'einen Keil' : f === 'locker' ? 'eine lockere Ordnung' : 'eine Linie';
  const okN = list.length - no.length;
  if (okN) log(`${bnSelWho(list)}: ${list.length === 1 ? 'bildet' : 'bilden'} ${art}.${list.length > 1 && no.length ? ` (${okN} von ${list.length} gehorchen)` : ''} ${list.length === 1 ? FORMS[f].text : ''}`.trim());
  for (const r of no) if (r.text) log(r.text, 'bad');
}
export function bannerFormKey(k) { const f = Object.keys(FORMS).find((id) => FORMS[id].key === k); if (f) bannerForm(f); return !!f; }
// Anhalten und Zeitlupe nur allein: Im Mehrspieler läuft die Zeit für alle
const BN_MP_TIME = 'Im Mehrspieler läuft die Zeit für alle weiter: kein Anhalten und keine Zeitlupe. Befehle gehen trotzdem sofort.';
export function bannerPause() { if (G.mp) { if (G.bb) log(BN_MP_TIME); return false; } if (G.bb) { G.bb.pause = !G.bb.pause; return G.bb.pause; } return false; }
export function bannerSlow() { if (G.mp) { if (G.bb) log(BN_MP_TIME); return false; } if (G.bb) { G.bb.slow = !G.bb.slow; return G.bb.slow; } return false; }
export function bannerPaused() { return !!(G.bb && G.bb.pause && !G.mp); }
export function bannerTimeScale() { return G.bb && G.bb.slow && !G.mp ? 0.5 : 1; }
// Plan eines Gefolgsbanners in der Schlacht weiterschalten
export function bannerCyclePlan(id) {
  if (!G.bb) { bannerRuhePlan(id); return; }
  const b = G.bb && G.bb.banners.find((x) => x.id === Number(id));
  if (!b || b.key !== 'gefolge') return;
  const order = ['mitte', 'links', 'rechts', 'reserve', 'halten', 'sturm'];
  const next = order[(order.indexOf(b.plan) + 1) % order.length];
  setBannerPlan(b.sid, next);
  // Ein neuer Plan ersetzt den letzten Befehl
  b.ord = null; b.pend = null; b.pursue = false;
  b.plan = next; b.committed = next === 'sturm' || b.selfWill; if (!b.committed) b.mode = 'stellung';
  // Gehorsame tun, was du sagst; Eigensinnige nicht immer
  if (b.pers.zucht < 0.35 && b.state === 'kampf') log(`${b.leadName} hört dich, doch er denkt nicht daran, jetzt abzulassen.`, 'bad');
  else log(`${b.leadName}: ${PLANS[next].name}. Sein Banner ${PLANS[next].text}.`);
}

// Stand für die Schlachtleiste
export function bannerHud() {
  const bb = G.bb;
  if (!bb) return null;
  const sel = new Set(bannerSelected().map((b) => b.id));
  const row = (b) => ({
    id: b.id, side: b.side, key: b.key, name: b.key === 'eigen' ? 'Dein Banner' : b.name, lead: b.leadName, men: b.members.length, start: b.start,
    morale: Math.max(0, Math.round(b.morale)), form: FORMS[b.form].name, formId: b.form, plan: b.plan, coh: b.coh,
    state: b.gone ? 'aufgerieben' : b.state === 'flucht' ? 'flieht' : b.morale < 35 ? 'wankt' : b.resting ? 'sammelt sich' : b.pend ? 'zögert' : b.selfWill && b.key === 'gefolge' ? 'eigenmächtig' : (b.fat || 0) > 80 ? 'erschöpft' : b.state === 'kampf' ? 'kämpft' : b.pursue ? 'setzt nach' : MODE_TEXT[b.mode] || '',
    pers: b.key === 'gefolge' ? `${persText(b.pers)}${b.wesen && b.sb && typeof b.sb.lead === 'number' && wesenBekannt(`u:${b.sb.lead}`) ? ` · ${wesenName(b.wesen)}` : ''}` : '', color: b.color, order: b.key === 'eigen' ? b.order : b.ord || null, flag: b.flag, rank: b.sb ? bannerRank(b.sb) : 0,
    sel: sel.has(b.id), cmd: bnCmdable(b),
  });
  return { pause: bb.pause, slow: bb.slow, t: bb.t, banners: bb.banners.map(row), fallen: bb.fallen, prisoners: bb.prisoners.length, marching: bnMarching(), rumor: bb.rumor || null, selN: sel.size, cmdN: bb.banners.filter(bnCmdable).length };
}

// Mehrspieler (pvp.js): Wer trägt gerade die Fahnen deiner Banner? (Mann → Name des Führers, beim eigenen Banner leer),
// damit die anderen sie über deinen Leuten sehen
G.ownBearers = () => {
  const out = new Map();
  if (G.bb) {
    for (const b of G.bb.banners) if (b.side === 0 && !b.shadow && !b.gone && b.flag === 'oben' && b.bearer && !b.bearer.dead && (b.key === 'eigen' || b.key === 'gefolge')) out.set(b.bearer, b.key === 'eigen' ? '' : b.leadName || '');
    return out;
  }
  for (const sb of bannerList()) {
    if (inBurg(sb) || sb.probe) continue;
    const u = bannerBearer(sb);
    if (!u) continue;
    const lead = sb.lead === 'held' ? null : bannerLeader(sb);
    out.set(u, lead ? lead.name : sb.chief ? sb.chief.name : '');
  }
  return out;
};

// Fahnen über den Bannern (render.js): im Marsch über deinen Truppen, in der Schlacht über allen Bannern; im Mehrspieler
// dazu die Fahnen über den Leuten der Mitspieler (Farbe und Wappen ihres Herrn)
function remoteFlags(out) {
  for (const u of G.remoteUnits || []) {
    if (u.team !== 'remote' || u.flagLbl == null || u.dead || (G.bb && u.bnr && !u.bnr.gone)) continue;
    out.push({ x: u.x, y: u.y, color: u.flagColor || u.tunic || '#888', arms: u.flagArms || null, side: 2, morale: null, label: u.flagLbl ? `${u.flagLbl} (${u.flagOwner || ''})` : u.flagOwner || '' });
  }
  return out;
}
// Hat das Banner einen Hornbläser? Dann hängt an der Fahne ein Horn (render.js)
function hasHorn(sb) { return bannerExtras(sb).some((e) => e.kind === 'hornblaeser'); }
export function bannerFlags() {
  const out = [];
  if (G.bb) {
    const sel = new Set(bannerSelected().map((b) => b.id));
    for (const b of G.bb.banners) {
      if (b.gone || b.flag === 'verloren') continue;
      const label = b.traitor ? `Verräter ${b.leadName || ''}`.trim() : b.key === 'eigen' ? '' : b.key === 'gefolge' ? b.leadName : '';
      const arms = b.traitor && b.arms ? { ...b.arms, field: b.color } : b.arms;
      // Gefallen: Das Tuch liegt am Boden, bis es einer aufhebt
      if (b.flag === 'unten' && b.flagAt) { out.push({ x: b.flagAt.x, y: b.flagAt.y, color: b.color, arms, side: b.side, morale: b.morale / 100, down: true, label, traitor: !!b.traitor }); continue; }
      const u = b.bearer && !b.bearer.dead ? b.bearer : null;
      if (!u) continue;
      out.push({ x: u.x, y: u.y, color: b.color, arms, side: b.side, morale: b.morale / 100, flee: b.state === 'flucht', own: b.key === 'eigen', label, traitor: !!b.traitor, id: b.id, cmd: bnCmdable(b), sel: sel.has(b.id) && G.bb.banners.filter(bnCmdable).length > 1, horn: !!(b.sb && hasHorn(b.sb)) });
    }
    armyFlags(out);
    return G.mp ? remoteFlags(out) : out;
  }
  if (G.mp) remoteFlags(out);
  armyFlags(out);
  const L = troopList();
  if (!L.length) return out;
  // W1: Die Fahnen deiner Banner lassen sich auch ohne Schlacht anklicken (wählen); die gewählten sind hervorgehoben
  const rb = new Set(ruheBanner().map((sb) => sb.id)), rs = rb.size > 1 ? new Set(bannerRuheSelected().map((sb) => sb.id)) : null;
  for (const sb of bannerList()) {
    const u = sb.probe ? L.find((m) => m.banner === sb.id && !m.dead && !m.priest) : bannerBearer(sb);
    if (!u) continue;
    const lead = sb.lead === 'held' ? null : bannerLeader(sb);
    out.push({ x: u.x, y: u.y, lift: u.mauer && u.mz > 0 ? u.mauer.lift * u.mz : 0, color: playerColor(), arms: G.s.arms || null, side: 0, morale: null, own: sb.lead === 'held', label: lead ? lead.name : sb.chief ? sb.chief.name : '', horn: hasHorn(sb), id: sb.id, cmd: rb.has(sb.id), sel: !!(rs && rs.has(sb.id)) });
  }
  return out;
}

// ---------------------------------------------------------------- Probeschlacht
// Zum Ausprobieren: Leihtruppen in drei Bannern (deins, ein ruhmsüchtiger Hauptmann mit Rittern, ein besonnener mit
// Aufgebot, Bognern und Geistlichem) gegen ein fremdes Heer. kind: gemischt, reiter, schildwall
// Ein begehbarer Fleck nahe (x, y)
function bnFreeNear(x, y) {
  for (let r = 0; r < 12; r++) for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (isWalkable(G.world, px, py) && tileAt(G.world, px, py) !== T.FOREST) return { x: px, y: py };
  }
  return null;
}
// Offenes Land im Abstand rmin bis rmax von (x0, y0), mit freier Linie dorthin
export function bnOpenSpot(x0, y0, rmin, rmax, land) {
  const W = G.world;
  for (let k = 0; k < 400; k++) {
    const a = Math.random() * Math.PI * 2, r = rand(rmin, rmax), x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r;
    const t = tileAt(W, x, y);
    if ((t !== T.GRASS && t !== T.FIELD) || landAt(W, x, y) !== land) continue;
    if (W.sites.some((s) => Math.hypot(s.x - x, s.y - y) < s.clear + 5)) continue;
    let clear = true;
    for (let j = 1; j < 12 && clear; j++) { const q = j / 12; if (!isWalkable(W, x0 + (x - x0) * q, y0 + (y - y0) * q)) clear = false; }
    if (clear) return { x, y };
  }
  return null;
}

// Prüfung der Formationen (Testskript): ein Banner gegen eines, mit fester Formation und festem Befehl auf beiden Seiten.
// spec: { own: [[Truppe, Zahl]], ownForm, ownOrder ('halten' | 'angriff'), foe: [[Truppe, Zahl]], foeForm, foeMode ('sturm' |
// 'vorruecken' | 'halten' | 'abstand'), dist }
export function bannerDuel(spec) {
  if (G.bb || G.mp) return false;
  const W = G.world, p = G.s.player, land = landAt(W, p.x, p.y);
  const dist = spec.dist || 16;
  let c = null, ax = 1, ay = 0;
  for (let k = 0; k < 60 && !c; k++) {
    const q = bnOpenSpot(p.x, p.y, 20, 160, land);
    if (!q) continue;
    const a = Math.random() * Math.PI * 2; ax = Math.cos(a); ay = Math.sin(a);
    let ok = true;
    for (let j = -dist - 18; j <= dist / 2 + 6 && ok; j += 1) for (const l of [-6, 0, 6]) { const x = q.x + ax * j - ay * l, y = q.y + ay * j + ax * l; if (!isWalkable(W, x, y) || tileAt(W, x, y) === T.FOREST) { ok = false; break; } }
    if (ok) c = q;
  }
  if (!c) return false;
  G.s.troops = []; G.s.banners = [{ id: 1, lead: 'held', form: spec.ownForm || 'linie', plan: 'mitte' }];
  p.x = c.x - ax * (dist / 2 + 14); p.y = c.y - ay * (dist / 2 + 14); p.path = null; p.mounted = false;
  for (const cpn of partyMembers()) { cpn.x = p.x - ax; cpn.y = p.y - ay; }
  const ox = c.x - ax * (dist / 2), oy = c.y - ay * (dist / 2), fx = c.x + ax * (dist / 2), fy = c.y + ay * (dist / 2);
  for (const [id, n] of spec.own) for (let k = 0; k < n; k++) { const u = makeTroop(id, { banner: 1, level: TROOPS[id].lv[0] }); placeNear(u, ox, oy, 2.5); troopList().push(u); }
  const list = [];
  for (const [id, n] of spec.foe) for (let k = 0; k < n; k++) { const u = makeTroop(id, { level: TROOPS[id].lv[0] }); u.kind = 'npc'; u.tt = null; u.livery = '#8a2a24'; u.tunic = '#8a2a24'; placeNear(u, fx, fy, 2.5); list.push(u); }
  const g = spawnGroup('probe', { pos: { x: fx, y: fy }, membersUnits: list });
  if (!g) return false;
  g.provoked = true; g.probe = true; g.probePers = { ruhm: 0.5, mut: 0.6, zucht: 1 };
  rebuildUnits();
  engageGroup(g, 'ich');
  if (!startBannerBattle([g], { probe: true })) return false;
  const bb = G.bb;
  bb.pause = false;
  for (const b of bb.banners) {
    if (b.side === 0) { b.lockForm = true; bnSetForm(b, spec.ownForm || 'linie', true); }
    else { b.form = spec.foeForm || 'linie'; if (b.form === 'schildwall' && bnShieldShare(b) < 0.5) b.form = 'linie'; b.lockForm = true; b.forceMode = spec.foeMode || 'vorruecken'; b.deployT = 0; b.dirty = true; b.fx = -ax; b.fy = -ay; }
  }
  bannerOrder(spec.ownOrder || 'halten');
  const own = bb.banners.find((b) => b.key === 'eigen');
  if (own) { own.fx = ax; own.fy = ay; }
  return true;
}

const PROBE_FOES = {
  gemischt: [['soldat', 16], ['soeldner', 6], ['armbrust', 8], ['ritter_n', 5]],
  reiter: [['ritter_n', 12], ['raubritter', 4], ['soeldner', 8]],
  schildwall: [['soldat', 24], ['armbrust', 10]],
};
const PROBE_PERS = { gemischt: { ruhm: 0.5, mut: 0.6, zucht: 0.65 }, reiter: { ruhm: 0.8, mut: 0.8, zucht: 0.35 }, schildwall: { ruhm: 0.3, mut: 0.55, zucht: 0.9 } };
export function probeBattle(kind = 'gemischt') {
  if (G.mp) { log('Die Probeschlacht gibt es nur im Spiel allein.', 'bad'); return false; }
  if (G.bb || inCombat()) { log('Erst muss der jetzige Kampf vorbei sein.', 'bad'); return false; }
  const p = G.s.player, W = G.world, land = landAt(W, p.x, p.y);
  if (G.s.abroad || p.hidden) { log('Hier geht das nicht.', 'bad'); return false; }
  const spot = bnOpenSpot(p.x, p.y, 24, 30, land);
  if (!spot) { log('Hier ist kein Platz für eine Schlacht. Such dir offenes Land ohne Wald, Wasser und Häuser.', 'bad'); return false; }
  const own = bannerList()[0];
  const add = (id, n, banner) => { for (let k = 0; k < n; k++) { const u = makeTroop(id, { banner, probe: true }); placeNear(u, p.x, p.y, 3); troopList().push(u); } };
  add('speerknecht', Math.min(8, bannerRoom(own.id)), own.id);
  add('armbruster', Math.min(4, bannerRoom(own.id)), own.id);
  const b1 = { id: 901, lead: null, chief: { name: 'Hauptmann Wulfric', pers: { ruhm: 0.85, mut: 0.8, zucht: 0.25 }, level: 4 }, form: 'linie', plan: 'rechts', probe: true, traitorProbe: kind === 'entsatz' };
  const b2 = { id: 902, lead: null, chief: { name: 'Hauptmann Odo', pers: { ruhm: 0.25, mut: 0.45, zucht: 0.85 }, level: 3 }, form: 'linie', plan: 'links', probe: true };
  bannerList().push(b1, b2);
  add('ritter', 4, 901); add('sergeant', 3, 901);
  add('aufgebot', 10, 902); add('dorfbogner', 4, 902); add('priester', 1, 902);
  const list = [];
  for (const [nt, n] of PROBE_FOES[kind] || PROBE_FOES.gemischt) for (let k = 0; k < n; k++) list.push(makeNpc(nt, spot.x + rand(-2, 2), spot.y + rand(-2, 2), 0));
  const g = spawnGroup('probe', { pos: spot, membersUnits: list });
  if (!g) { G.s.troops = troopList().filter((u) => !u.probe); G.s.banners = bannerList().filter((b) => !b.probe); return false; }
  for (const m of g.members) { m.mounted = !!m.st.horse; m.tunic = '#8a2a24'; m.livery = '#8a2a24'; }
  g.provoked = true; g.probe = true; g.probePers = PROBE_PERS[kind] || PROBE_PERS.gemischt;
  rebuildUnits();
  engageGroup(g, 'ich');
  log(`Probeschlacht: ${g.members.length} Mann ziehen heran (${{ gemischt: 'Fußvolk, Armbruster und Ritter', reiter: 'vor allem Reiter', schildwall: 'Speerträger mit Langschild und Armbruster', entsatz: 'Fußvolk, Armbruster und Ritter; weitere Heere sind unterwegs' }[kind] || ''}). An deiner Seite: Hauptmann Wulfric (ruhmsüchtig, eigensinnig) mit Rittern rechts, Hauptmann Odo (besonnen, gehorsam) mit dem Aufgebot links.`, 'gold');
  if (kind !== 'entsatz') return startBannerBattle([g], { probe: true });
  // Entsatz: Graf Hugos Söldner stehen schon an deiner Seite, sind aber käuflich; ein feindliches Heer zieht dir in die
  // Flanke, ein befreundetes kommt von der anderen Seite und fällt dem Feind in die seine
  const dx = spot.x - p.x, dy = spot.y - p.y, dl = Math.hypot(dx, dy) || 1, fx = dx / dl, fy = dy / dl, lx = -fy, ly = fx;
  const mk = (type, at, list2, opt) => {
    const q = bnFreeNear(at.x, at.y);
    if (!q) return null;
    const units = list2.flatMap(([nt, n]) => Array.from({ length: n }, () => makeNpc(nt, q.x + rand(-2, 2), q.y + rand(-2, 2), 0)));
    const h = spawnGroup(type, { pos: q, membersUnits: units });
    if (!h) return null;
    Object.assign(h, opt, { probe: true });
    for (const m of h.members) { m.mounted = !!m.st.horse; m.tunic = opt.color; m.livery = opt.color; }
    return h;
  };
  const hugo = mk('probe_freund', { x: p.x + lx * 9 - fx * 2, y: p.y + ly * 9 - fy * 2 }, [['soeldner', 8], ['armbrust', 4]], { label: 'Graf Hugos Söldner', bbLoyal: 0.9, bbSide: 0, color: '#c08a2a' });
  if (!startBannerBattle([g], { probe: true, allies: hugo ? [hugo] : [] })) return false;
  const bb = G.bb;
  const foe2 = mk('probe', { x: p.x + lx * 52 + fx * 8, y: p.y + ly * 52 + fy * 8 }, [['soldat', 8], ['ritter_n', 4]], { label: 'Das zweite fremde Heer', bbSide: 1, provoked: true, probePers: { ruhm: 0.6, mut: 0.7, zucht: 0.6 }, color: '#8a2a24' });
  const friend = mk('probe_freund', { x: p.x - lx * 64 + fx * 16, y: p.y - ly * 64 + fy * 16 }, [['soldat', 16], ['ritter_n', 8], ['armbrust', 6]], { label: 'Die Getreuen des Grafen Alan', bbLoyal: 0.9, bbSide: 0, color: '#3a6a9a' });
  const c = bannerCenter() || p;
  for (const h of [foe2, friend]) {
    if (!h) continue;
    h.path = findPath(W, h.x, h.y, c.x, c.y, 200000); h.pathI = 0; h.wait = 0;
    if (h.path) h.bbMarch = bb;
  }
  rebuildUnits();
  log(`Kundschafter melden: Das zweite fremde Heer zieht heran, ${foe2 ? dirText(p, foe2) : 'irgendwo'}. Die Getreuen des Grafen Alan kommen dir zu Hilfe, ${friend ? dirText(p, friend) : 'irgendwo'}. Graf Hugos Söldner stehen an deiner Seite. Und Hauptmann Wulfric murrt, man munkelt, der Feind habe ihm Gold geboten: Behalte ihn im Auge.`, 'gold');
  return true;
}

// Musterstück einer Truppe für die Anzeige (Werte, Ausrüstung), ohne es ins Heer zu stellen
const TROOP_SAMPLE = new Map();
export function troopSample(id) {
  let u = TROOP_SAMPLE.get(id);
  if (!u) { u = makeTroop(id, { level: TROOPS[id].lv[0] }); u.dead = true; TROOP_SAMPLE.set(id, u); }
  return u;
}
