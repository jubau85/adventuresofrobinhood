// Gefangenschaft und Geiseln. Gefangen werden können:
// - Heerführer (heerfuehrer.js): von einem feindlichen Heerführer in der Feldschlacht oder von einem Menschen, der den
//   Heerführer selbst vom Pferd holt. Stand am Heerführer: c.captor (wer ihn hält), c.heldAt (wo), c.until (wann seine
//   Partei das Lösegeld zahlt; bei Menschen nie von selbst), c.offer (Lösegeld, das seine Partei einem Menschen bietet).
// - Herren (herrpolitik.js): wenn ihr Heerzug in der Fehde vor deiner Burg scheitert. Stand am Herrn (herren.js, gehört
//   zur Welt): o.captive = { by, at, since, until, ransom, offer } (bis 0.8.43 in G.s.hPol[id].captive).
//   Solange er gefangen ist, ruht seine KI.
// - Deine Gefährten: Fallen sie gegen Truppen einer Partei, eines Herrn oder gegen Wegelagerer, werden sie manchmal
//   gefangen statt verwundet (status 'gefangen', u.captive).
// - Du selbst (G.s.captive): Dann sitzt du im Kerker und kannst nicht mitspielen, bis du dich freikaufst oder fliehst; die
//   Gelegenheit zur Flucht wird jeden Tag neu gewürfelt.
// - Deine Kinder als Geiseln eines Herrn (familie.js).
// Wer hält: 'h:<Heer>' (die Partei eines Heerführers), 'f:<Partei>', die Kennung eines Herrn ('g:…', 'b:…'), 'raeuber', 'spieler' (du im
// Einzelspiel), 'p:<Grafschaft>' (ein Mensch im Mehrspieler).
// Freikommen: Lösegeld, Austausch gegen einen Gefangenen der anderen Seite, Flucht (jeden Tag gewürfelt) oder Befreiung.
// Wer einen fremden Gefangenen freikauft oder befreit, gibt ihn seinen Leuten zurück (Dank und Ansehen) oder behält ihn
// selbst als Geisel (Groll). Alles wirkt auf die Beziehungen: Ansehen bei den Parteien, Verhältnis zu den Herren.
// Im Mehrspieler rechnet der Gastgeber die Heerführer und Herren; die Gäste schicken ihm ihre Entscheidungen (Befehl
// 'geisel'). Eigene Gefährten und der eigene Held gehören jedem selbst.

import { G, log, homeName, addHook } from './state.js';
import { FACTIONS, GROUP_TYPES, TROOPS, DAY_LEN } from './data.js';
import { rand, randInt, pick, clamp } from './rng.js';
import { changeRep, addRenown } from './politics.js';
import { siteById } from './economy.js';
import { HOSTS, commanders, commander, cmdName, holdCommander, freeCommander } from './heerfuehrer.js';
import { herrById, herren, herrState } from './herren.js';
import { isHerrHalter, herrKasse } from './lehen.js';
import { changeHerrRel } from './fehden.js';
import { herrPol, herrName, herrStufe, herrHaft } from './herrpolitik.js';
const herrSitz = (id) => { const l = herrById(id); return l ? siteById(l.seat) : null; };
import { castleSite } from './castle.js';
import { spawnGroup, rebuildUnits, partyMembers, computeStats, placeNear, schutzBeginn } from './units.js';
import { nearestWalkable } from './world.js';
import { mpCommand, mpAddCommand, mpSeatOf, mpSendTo, mpOn, mpOnTick, mpPeerOfSeat } from './mp.js';
import { pvpWith } from './pvp.js';
import { hofPlatz } from './siege.js';
import { family } from './familie.js';
import { bannerAbort, troopsZurBurg, troopsBeiDir, troopGone, bannerList, bannerRoom, makeTroop, troopList } from './banner.js';

// ---------------------------------------------------------------- Wer hält, wer gehört zu wem
export function myKey() { return G.mp && G.mp.seat ? `p:${G.mp.seat}` : 'spieler'; }
export function isMine(by) { return by === 'spieler' || (!!G.mp && by === `p:${G.mp.seat}`); }
const isHuman = (by) => by === 'spieler' || (typeof by === 'string' && by.startsWith('p:'));
export function holderFaction(by) {
  if (typeof by !== 'string') return null;
  if (by.startsWith('h:')) return HOSTS[by.slice(2)] ? HOSTS[by.slice(2)].faction : null;
  if (by.startsWith('f:')) return FACTIONS[by.slice(2)] ? by.slice(2) : null;
  return null;
}
export function holderName(by, kasus = 'nom') {
  if (typeof by !== 'string') return 'Unbekannte';
  if (isMine(by)) return kasus === 'dat' ? 'dir' : 'du';
  if (by.startsWith('h:')) { const H = HOSTS[by.slice(2)], F = H && FACTIONS[H.faction]; return F ? `${kasus === 'dat' ? 'den' : 'die'} ${F.short}` : 'ein Heer'; }
  if (by.startsWith('f:')) { const F = FACTIONS[by.slice(2)]; return F ? `${kasus === 'dat' ? 'den' : 'die'} ${F.short}` : 'Fremde'; }
  if (isHerrHalter(by)) return herrById(by) ? herrName(by) : 'ein Herr';
  if (by.startsWith('p:')) { const i = G.mpSeatInfo && G.mpSeatInfo(by.slice(2)); return i ? i.name : 'ein Mitspieler'; }
  if (by === 'raeuber') return kasus === 'dat' ? 'Wegelagerern' : 'Wegelagerer';
  return 'Unbekannte';
}
// Wer einen Menschen im Mehrspieler getroffen hat (Treffer eines Mitspielers): seine Grafschaft
function humanKeyOf(u) {
  if (!u) return null;
  if (u.team === 'player') return myKey();
  if (u.team === 'remote' && u.peer && G.mp) { const seat = mpSeatOf(u.peer); return seat ? `p:${seat}` : null; }
  return null;
}
// Die Partei, die hinter einer Gruppe steht (für Gefangennahmen durch ihre Truppen)
function captorOfGroup(g) {
  if (!g) return null;
  const gt = GROUP_TYPES[g.type] || {};
  if (g.cmd) { const c = commander(g.cmd); if (c) return `h:${c.host}`; }
  if (g.herrHeer || g.herrId) return g.herrHeer || g.herrId;
  if (g.type === 'banditen' || gt.faction === 'waldleute') return 'raeuber';
  const f = g.faction || gt.faction;
  return f && FACTIONS[f] && f !== 'kirche' && f !== 'gilde' ? `f:${f}` : null;
}
// Wo jemand festgehalten wird: Burg oder Stadt des Halters in der Nähe, bei Wegelagerern ihr Lager
function prisonFor(by, x, y) {
  const W = G.world, near = (list) => list.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] || null;
  if (isHerrHalter(by)) return herrSitz(by);
  if (by === 'spieler') return castleSite();
  if (by.startsWith('p:')) return siteById(by.slice(2));
  if (by === 'raeuber') return near(W.sites.filter((s) => s.type === 'lager')) || near(W.sites.filter((s) => s.type === 'burg'));
  // Burgen und Städte der Partei; nicht die Burgen der Menschen oder deine eroberten
  const free = (s) => !s.mpHome && !(G.s.holdings && G.s.holdings[s.id]);
  const f = holderFaction(by);
  const own = W.sites.filter((s) => (s.type === 'burg' || s.type === 'stadt') && s.faction === f && free(s));
  return near(own) || near(W.sites.filter((s) => s.type === 'burg' && free(s)));
}

// ---------------------------------------------------------------- Lösegeld
export function ransomFor(kind, ref) {
  if (kind === 'held') { const p = G.s.player; return Math.min(2500, 150 + p.level * 60 + Math.round(G.s.renown || 0)); }
  if (kind === 'gefaehrte') { const u = G.s.companions.find((c) => c.id === ref); return 60 + (u ? u.level : 1) * 35; }
  if (kind === 'kind') return 250;
  if (kind === 'herr') { const l = herrById(ref); return 200 + (l ? herrStufe(l) : 1) * 150; }
  if (kind === 'heerfuehrer') { const c = commander(ref); return Math.min(700, 250 + ((c && c.wins) || 0) * 25); }
  return 200;
}
// Fluchtchance am Tag: Wegelagerer bewachen schlecht, eine Festung gut; wer lange sitzt, findet eher eine Lücke
function escapeChance(by, since, base = 0.03) {
  const site = prisonFor(by, 0, 0);
  const walls = by === 'raeuber' ? -0.02 : site && site.castleLevel >= 3 ? 0.015 : 0;
  return Math.max(0.01, Math.min(0.25, base - walls + Math.max(0, G.s.day - (since || G.s.day)) * 0.004));
}

// ---------------------------------------------------------------- Alle Gefangenen und Geiseln (für die Politik-Tafel)
// { kind, ref, name, owner (wem er gehört), by (wer hält), at (Ort), since, until, ransom, offer, mine (gehört dir),
//   held (du hältst ihn) }
export function captiveList() {
  const out = [];
  for (const c of commanders()) {
    if (c.st !== 'gefangen' || c.why !== 'gefangen' || !c.captor) continue;
    out.push({ kind: 'heerfuehrer', ref: c.id, name: cmdName(c), owner: HOSTS[c.host] ? HOSTS[c.host].title : c.host, ownerF: HOSTS[c.host] && HOSTS[c.host].faction,
      by: c.captor, at: c.heldAt, since: c.since, until: isHuman(c.captor) ? null : c.until, ransom: ransomFor('heerfuehrer', c.id), offer: c.offer || 0, held: isMine(c.captor) });
  }
  for (const l of herren()) {
    const id = l.id, k = herrHaft(id);
    if (!k) continue;
    out.push({ kind: 'herr', ref: id, name: herrName(id), owner: 'sein Haus', by: k.by, at: k.at, since: k.since, until: isHuman(k.by) ? null : k.until, ransom: k.ransom, offer: k.offer || 0, held: isMine(k.by) });
  }
  for (const u of G.s.companions) {
    if (u.status !== 'gefangen' || !u.captive) continue;
    out.push({ kind: 'gefaehrte', ref: u.id, name: u.name, owner: 'dein Gefolge', by: u.captive.by, at: u.captive.at, since: u.captive.since, ransom: u.captive.ransom, mine: true });
  }
  for (const [seat, h] of Object.entries(G.s.mpHaft || {})) out.push({ kind: 'mensch', ref: seat, name: h.name, owner: 'ein Mitspieler', by: myKey(), at: (castleSite() || {}).id, since: h.since, ransom: h.ransom, held: true });
  if (G.s.captive) out.push({ kind: 'held', ref: 'held', name: G.s.player.name, owner: 'du', by: G.s.captive.by, at: G.s.captive.at, since: G.s.captive.since, ransom: G.s.captive.ransom, mine: true });
  for (const ch of (family().children || [])) {
    if (ch.state !== 'geisel' || !ch.at) continue;
    out.push({ kind: 'kind', ref: ch.name, name: ch.name, owner: 'deine Familie', by: ch.at, at: (herrSitz(ch.at) || {}).id, since: ch.since, ransom: ransomFor('kind'), mine: true });
  }
  return out;
}

// ---------------------------------------------------------------- Gefangennahme
// Du bist gefallen: Truppen einer Partei, eines Herrn oder Wegelagerer nehmen dich manchmal gefangen (units.js)
G.onHeroDown = (killer) => {
  const p = G.s.player, g = killer && killer.group;
  // In der eigenen Burg, solange sie nicht gestürmt ist: ins Hospiz statt in Gefangenschaft (units.js)
  if (G.heimGenesungMoeglich && G.heimGenesungMoeglich()) { G.heimGenesung(); return true; }
  // F23: In der Lehrzeit der kleinen Kampagne nimmt dich keiner gefangen; deine Leute tragen dich heim (units.js playerDefeated)
  if (G.kampagneSchutz && G.kampagneSchutz()) return false;
  // Ein Mitspieler hat dich in der Fehde niedergestreckt: Du wirst sein Gefangener (nicht in der Bannerschlacht)
  if (!G.s.captive && !G.bb) { const seat = menschFaenger(killer); if (seat) { haftBeiMensch(seat); return true; } }
  // Nicht in Belagerungen, Feld- und Bannerschlachten (dort gilt der Ausgang der Schlacht: Der Held wird vom Feld getragen,
  // die Banner kämpfen weiter) und nicht gegen Menschen
  if (!g || G.s.captive || G.siege || G.battle || G.bb || (killer && killer.team === 'remote')) return false;
  const by = captorOfGroup(g);
  if (!by) return false;
  const chance = g.cmd || g.army ? 0.6 : by === 'raeuber' ? 0.35 : by.startsWith('b:') ? 0.5 : 0.4;
  if (Math.random() >= chance) return false;
  const site = prisonFor(by, p.x, p.y);
  if (!site) return false;
  G.s.captive = { by, at: site.id, since: G.s.day, ransom: ransomFor('held'), heim: partyMembers().map((c) => c.id) };
  p.dead = true; p.hidden = true; p.path = null; p.attackTarget = null; p.mounted = false;
  p.x = site.x + 0.5; p.y = site.y + 0.5;
  // Das Gefolge entkommt und schlägt sich nach Hause durch
  for (const c of partyMembers()) { c.status = 'garnison'; c.path = null; c.hp = Math.max(1, Math.round(c.st.maxHp * 0.3)); }
  // Die Bannerschlacht ist verloren; deine Truppen schlagen sich zur Burg durch und sammeln sich dort (banner.js). Von
  // dort versucht ein Gefährte, dich mit ihnen herauszuholen (befreiungsVersuch)
  if (G.bb) bannerAbort(1);
  troopsZurBurg();
  for (const o of G.groups) { o.engaged = false; o.path = null; }
  rebuildUnits();
  log(`Du bist gefangen! ${cap(holderName(by))} ${by === 'raeuber' ? 'schleppen' : 'bringen'} dich nach ${site.name}. Lösegeld: ${G.s.captive.ransom} Gold. Dein Gefolge hat sich nach ${homeName()} durchgeschlagen.`, 'bad');
  if (G.openKerker) G.openKerker();
  return true;
};
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// Ein Gefährte fällt: manchmal gefangen statt verwundet (units.js)
G.onCompanionDown = (u, killer) => {
  const g = killer && killer.group;
  if (!g || G.battle || (killer && killer.team === 'remote')) return false;
  // F23: In der Lehrzeit bleiben auch die Gefährten frei (nur verwundet)
  if (G.kampagneSchutz && G.kampagneSchutz()) return false;
  const by = captorOfGroup(g);
  if (!by || Math.random() >= 0.3) return false;
  const site = prisonFor(by, u.x, u.y);
  if (!site) return false;
  u.status = 'gefangen'; u.dead = false; u.hp = Math.max(1, Math.round(u.st.maxHp * 0.3)); u.path = null;
  u.captive = { by, at: site.id, since: G.s.day, ransom: ransomFor('gefaehrte', u.id) };
  log(`${u.name} ist ${by === 'raeuber' ? 'Wegelagerern' : holderName(by, 'dat')} in die Hände gefallen und sitzt in ${site.name} gefangen. Lösegeld: ${u.captive.ransom} Gold (Politik, Reiter „Übersicht“).`, 'bad');
  rebuildUnits();
  return true;
};

// Den Heerführer selbst hat ein Mensch vom Pferd geholt: Er wird dessen Gefangener (heerfuehrer.js liest c.capBy)
G.onCmdLeadDown = (t, killer) => {
  const g = t.group, c = g && g.cmd && commander(g.cmd);
  const by = humanKeyOf(killer);
  if (!c || !by) return;
  c.capBy = by;
};
// heerfuehrer.js: ein Heerführer ist gefangen; wo er sitzt
G.cmdPrison = (c, by) => { const s = prisonFor(by, c.x, c.y); return s ? s.id : c.home; };
G.cmdCaptured = (c, by) => {
  if (!isHuman(by)) return;
  const F = HOSTS[c.host] && HOSTS[c.host].faction;
  if (isMine(by)) {
    if (F) changeRep(F, -10);
    addRenown(8);
    log(`Du hast ${cmdName(c, 'acc')} gefangen genommen! Er sitzt jetzt in ${(siteById(c.heldAt) || {}).name || homeName()}. Seine Leute werden Lösegeld bieten (Politik, Reiter „Übersicht“).`, 'gold');
  }
};
// Ein Herr scheitert in der Fehde vor deiner Burg: manchmal gerät er in deine Gefangenschaft (herrpolitik.js)
// Im Mehrspieler setzt der Gastgeber die Gefangenschaft (Welt); der Gast meldet sie (Befehl herrFang)
G.herrMaybeCaptured = (id, site) => {
  const l = herrById(id);
  if (!l || herrHaft(id) || Math.random() >= 0.2) return false;
  const k = { by: myKey(), at: site.id, since: G.s.day, until: G.s.day + randInt(15, 25), ransom: ransomFor('herr', id) };
  herrState(l).captive = k;
  if (G.mp && G.mp.role === 'guest') mpCommand('herrFang', { id, at: site.id, ransom: k.ransom });
  herrPol(id).march = null;
  return true;
};
mpAddCommand('herrFang', (mp, from, a) => {
  const seat = mpSeatOf(from), l = a && herrById(a.id);
  if (!seat || !l || herrState(l).dead || herrHaft(l.id)) return { ok: false };
  herrState(l).captive = { by: `p:${seat}`, at: typeof a.at === 'string' ? a.at : l.seat, since: G.s.day, until: G.s.day + 20, ransom: Math.max(50, Math.min(2000, a.ransom | 0)) };
  return { ok: true };
});

// ---------------------------------------------------------------- Dein Kerker: Gefangene aus deinen Feldschlachten
// Nach einem Sieg sitzen sie in deinem Kerker, bis du entscheidest (Politik → Übersicht, banner.js bnEnd):
// - Lösegeld: Ihre Seite zahlt; Räuber und Raubritter übergibst du dem Vogt (Kopfgeld, weniger)
// - In Dienst nehmen: Gemeine und Raubritter dienen dir, wenn sie wollen; Ritter einer Partei nie
// - Freilassen: ohne Gold, ihre Seite dankt es dir, Ritterlichkeit bringt Ruhm
// Jeder kostet Brot (1 Gold am Tag), manche entkommen; nach KERKER_TAGE zahlt ihre Seite von selbst.
const KERKER_TAGE = 7;
export function kerker() { return G.s.kerker || (G.s.kerker = []); }
G.kerkerAuf = (list) => {
  const k = kerker();
  for (const q of list.slice(0, 200)) k.push({ name: String(q.name || 'Gefangener').slice(0, 40), lvl: q.lvl || 1, kn: !!q.kn, cls: q.cls || 'knecht', f: FACTIONS[q.f] ? q.f : null, gl: !!q.gl, ransom: Math.max(0, q.ransom | 0), day: G.s.day });
};
function kerkerSeite(q) { return q.gl ? 'gesetzlos' : q.f || 'fremd'; }
function kerkerPreis(q) { return q.gl ? Math.round(q.ransom * 0.4) : q.ransom; }
export function kerkerGruppen() {
  const m = new Map();
  for (const q of kerker()) {
    const key = kerkerSeite(q);
    const e = m.get(key) || { key, n: 0, kn: 0, nein: 0, ransom: 0, day: q.day, namen: [],
      name: key === 'gesetzlos' ? 'Räuber und Raubritter' : FACTIONS[key] ? `Leute der ${FACTIONS[key].short}` : 'Fremde Kriegsleute' };
    e.n++; if (q.kn) e.kn++; if (q.nein) e.nein++;
    e.ransom += kerkerPreis(q); e.day = Math.min(e.day, q.day);
    if (e.namen.length < 4) e.namen.push(q.name);
    m.set(key, e);
  }
  return [...m.values()];
}
function kerkerNehmen(key) {
  const k = kerker(), weg = k.filter((q) => kerkerSeite(q) === key);
  G.s.kerker = k.filter((q) => kerkerSeite(q) !== key);
  return weg;
}
export function kerkerLoesegeld(key, vonSelbst = false) {
  const weg = kerkerNehmen(key);
  if (!weg.length) return;
  const gold = weg.reduce((a, q) => a + kerkerPreis(q), 0);
  G.s.gold += gold;
  if (key === 'gesetzlos') log(`${vonSelbst ? 'Der Vogt holt' : 'Du übergibst'} ${weg.length} Räuber${vonSelbst ? ' aus deinem Kerker' : ' dem Vogt'}. Kopfgeld: ${gold} Gold.`, 'gold');
  else log(`${vonSelbst ? `Nach ${KERKER_TAGE} Tagen zahlt ihre Seite von selbst: ` : ''}${gold} Gold Lösegeld für ${weg.length === 1 ? 'einen Gefangenen' : `${weg.length} Gefangene`}${FACTIONS[key] ? ` der ${FACTIONS[key].short}` : ''}. Sie ziehen heim.`, 'gold');
}
function troopFuer(cls) {
  const ids = Object.keys(TROOPS);
  return ids.find((id) => TROOPS[id].cls === cls && !TROOPS[id].realms) || ids.find((id) => TROOPS[id].cls === cls) || 'aufgebot';
}
export function kerkerWerben(key) {
  const b = bannerList().find((x) => x.lead === 'held') || bannerList()[0];
  let ja = 0, nein = 0, voll = false;
  for (const q of kerker()) {
    if (kerkerSeite(q) !== key || q.nein || q.weg) continue;
    // Ritter einer Partei dienen keinem, der sie gefangen hat; Gemeine und Raubritter schon, wenn sie wollen
    if ((q.kn && !q.gl) || Math.random() > (q.gl ? 0.8 : 0.55)) { q.nein = true; nein++; continue; }
    if (!b || bannerRoom(b.id) <= 0) { voll = true; break; }
    const u = makeTroop(troopFuer(q.cls), { banner: b.id, level: Math.max(1, Math.min(7, q.lvl)) });
    placeNear(u, G.s.player.x, G.s.player.y, 2.2);
    troopList().push(u);
    q.weg = true; ja++;
  }
  G.s.kerker = kerker().filter((q) => !q.weg);
  if (ja) rebuildUnits();
  log(`${ja ? `${ja} Gefangene schwören dir und dienen jetzt in deinem Banner (Sold wie Geworbene).` : 'Keiner will dir dienen.'}${nein ? ` ${nein} weigern sich${key !== 'gesetzlos' ? ' (Ritter dienen keinem, der sie gefangen hat)' : ''}.` : ''}${voll ? ' Dein Banner ist voll.' : ''}`, ja ? 'good' : 'bad');
}
export function kerkerFrei(key) {
  const weg = kerkerNehmen(key);
  if (!weg.length) return;
  const kn = weg.filter((q) => q.kn).length;
  if (FACTIONS[key]) changeRep(key, Math.min(10, 1 + Math.floor(weg.length / 3) + kn * 2));
  if (kn && key !== 'gesetzlos') addRenown(Math.min(5, kn));
  log(key === 'gesetzlos' ? `Du lässt ${weg.length} Räuber laufen. Sie verschwinden in den Wäldern.` : `Du lässt ${weg.length} Gefangene ohne Lösegeld ziehen.${FACTIONS[key] ? ` Die ${FACTIONS[key].short} danken es dir.` : ''}${kn ? ' Man spricht von deiner Ritterlichkeit.' : ''}`, key === 'gesetzlos' ? '' : 'good');
}
function kerkerTag() {
  const k = kerker();
  if (!k.length) return;
  // Brot für die Gefangenen
  G.s.gold -= Math.min(Math.max(0, G.s.gold), k.length);
  // Flucht: aus der eigenen Burg seltener als aus dem Tross
  const raus = k.filter(() => Math.random() < (castleSite() ? 0.02 : 0.06));
  if (raus.length) {
    G.s.kerker = k.filter((q) => !raus.includes(q));
    log(`${raus.length === 1 ? `${raus[0].name} ist` : `${raus.length} Gefangene sind`} aus deinem Kerker entkommen.`, 'bad');
  }
  for (const e of kerkerGruppen()) if (G.s.day - e.day >= KERKER_TAGE) kerkerLoesegeld(e.key, true);
}

// ---------------------------------------------------------------- Tageslauf
// world: Heerführer und Herren (Einzelspiel und Gastgeber); immer: eigener Held und Gefährten
G.dailyCaptives = (world) => {
  if (world) dailyWorldCaptives();
  kerkerTag();
  // Gefährten: Flucht
  for (const u of G.s.companions) {
    if (u.status !== 'gefangen' || !u.captive) continue;
    if (Math.random() < escapeChance(u.captive.by, u.captive.since, 0.04)) {
      u.status = 'garnison'; u.captive = null; computeStats(u); u.hp = Math.round(u.st.maxHp * 0.5);
      log(`${u.name} ist aus der Gefangenschaft entkommen und wieder in ${homeName()}!`, 'good');
    }
  }
  // Du selbst: jeden Tag eine neue Gelegenheit
  const k = G.s.captive;
  if (k) {
    k.chance = escapeChance(k.by, k.since, 0.05);
    if (Math.random() < k.chance) freeHero('flucht');
    else if (!k.mensch && befreiungsVersuch(k)) { if (G.s.captive && G.openKerker) G.openKerker(); }
    else if (G.openKerker) G.openKerker();
  }
};
// Befreiung: Ein Gefährte, der sich nach Hause durchgeschlagen hat, führt deine Versprengten gegen den Ort, wo man dich
// hält, sobald sie in der Burg beisammen sind (frühestens am Tag nach der Gefangennahme, dann alle drei Tage wieder, und
// nur mit wenigstens acht Mann). Die Aussicht hängt an Zahl und Güte der Männer gegen die Mauern: Ein Räuberlager ist
// leicht, eine Stadt oder Festung schwer. Gelingt es, stehst du mit ihnen vor dem Tor; sonst kostet es Männer.
function befreiungsVersuch(k) {
  if (G.s.day - (k.since ?? G.s.day) < 1 || G.s.day < (k.befreiT || 0)) return false;
  const site = siteById(k.at), home = castleSite();
  const fuehrer = G.s.companions.filter((c) => c.status === 'garnison' && !c.captive && !c.dead).sort((a, b) => (b.level || 1) - (a.level || 1))[0];
  const men = troopList().filter((u) => !u.dead && !u.probe && u.versprengt);
  if (!site || !home || !fuehrer || men.length < 8) return false;
  k.befreiT = G.s.day + 3;
  const wehr = k.by === 'raeuber' ? 16 : site.type === 'stadt' ? 70 : (site.castleLevel || 0) >= 3 ? 80 : site.type === 'burg' ? 45 : 30;
  let kraft = 0;
  for (const u of men) kraft += ((u.st.atk || 4) * 0.6 + (u.st.def || 2) * 0.5 + (u.st.maxHp || 30) * 0.04) / 6.5;
  kraft *= 1 + Math.min(0.3, ((fuehrer.level || 1) - 1) * 0.03);
  const chance = clamp(0.1 + (kraft / wehr) * 0.35, 0.08, 0.8);
  const ok = Math.random() < chance;
  const n = men.length, fall = Math.max(1, Math.round(n * (ok ? rand(0.08, 0.18) : rand(0.2, 0.35))));
  for (let i = 0; i < fall && men.length; i++) troopGone(men.splice(randInt(0, men.length - 1), 1)[0]);
  // Wer dich hielt, nimmt den Überfall übel
  if (isHerrHalter(k.by)) changeHerrRel(k.by, -12);
  else { const f = holderFaction(k.by); if (f) changeRep(f, -4); }
  if (!ok) {
    log(`${fuehrer.name} zieht mit ${n} Mann vor ${site.name}, um dich herauszuholen, doch der Angriff scheitert an den Wachen. ${fall} Mann fallen, die übrigen sammeln sich wieder in ${home.name}. In drei Tagen wagen sie es vielleicht noch einmal.`, 'bad');
    rebuildUnits();
    return true;
  }
  const heim = k.heim || [];
  freeHero('befreit');
  const p = G.s.player;
  troopsBeiDir(p.x, p.y);
  for (const c of G.s.companions) if (c.status === 'garnison' && (c === fuehrer || heim.includes(c.id))) { c.status = 'party'; c.path = null; placeNear(c, p.x, p.y, 1.5); }
  addRenown(2);
  rebuildUnits();
  log(`${fuehrer.name} hat mit ${n} Mann ${site.name} überfallen und dich aus dem Kerker geholt! ${fall} Mann sind dabei gefallen. Jetzt fort von hier, ehe die Wachen sich sammeln.`, 'gold');
  return true;
}
function dailyWorldCaptives() {
  const list = commanders().filter((c) => c.st === 'gefangen' && c.why === 'gefangen' && c.captor);
  for (const c of list) {
    if (c.st !== 'gefangen') continue;
    // Flucht
    if (Math.random() < escapeChance(c.captor, c.since, isHuman(c.captor) ? 0.02 : 0.03)) {
      const was = c.captor;
      freeCommander(c, `${cmdName(c)} ist aus der Gefangenschaft ${was.startsWith('h:') ? `bei ${holderName(was, 'dat')}` : ''} entkommen.`);
      if (isMine(was)) log(`${cmdName(c)} ist dir entkommen!`, 'bad');
      continue;
    }
    // Ein Mensch hält ihn: Seine Partei bietet nach ein paar Tagen Lösegeld
    if (isHuman(c.captor) && !c.offer && G.s.day - (c.since || G.s.day) >= 3) {
      c.offer = ransomFor('heerfuehrer', c.id);
      if (isMine(c.captor)) log(`${HOSTS[c.host].title} bieten ${c.offer} Gold Lösegeld für ${cmdName(c, 'acc')} (Politik, Reiter „Übersicht“).`, 'gold');
    }
    // Austausch: Hält seine Partei einen Heerführer der Partei, die ihn hält, kommen beide frei
    if (c.captor.startsWith('h:')) {
      const other = list.find((o) => o !== c && o.st === 'gefangen' && o.captor === `h:${c.host}` && o.host === c.captor.slice(2));
      if (other) {
        freeCommander(c, `Austausch: ${cmdName(c)} und ${cmdName(other)} kommen frei.`);
        freeCommander(other, null);
      }
    }
  }
  for (const l of herren()) {
    const id = l.id, k = herrHaft(id);
    if (!k) continue;
    const kasse = herrKasse(l), nm = herrName(id), Nm = nm.charAt(0).toUpperCase() + nm.slice(1);
    // Hält ihn ein Mitspieler, bekommt der die Nachricht (mpherren.js)
    const an = (text, kind, rel = 0) => { if (isMine(k.by)) { log(text, kind); if (rel) changeHerrRel(id, rel); } else if (G.mpKundeAn) G.mpKundeAn(k.by, text, kind, rel ? { id, n: rel } : null); };
    if (Math.random() < escapeChance(k.by, k.since, 0.03)) { freeHerr(id, `${Nm} ist aus der Gefangenschaft entkommen.`); if (isHuman(k.by)) an(`${Nm} ist dir entkommen! Er wird dir das nicht vergessen.`, 'bad', -10); continue; }
    if (isHuman(k.by)) { if (!k.offer && G.s.day - k.since >= 3) { k.offer = Math.min(k.ransom, Math.max(50, Math.floor(kasse.gold))); an(`Das Haus von ${nm} bietet ${k.offer} Gold Lösegeld.`, 'gold'); } continue; }
    // Seine Leute zahlen, sobald das Geld beisammen ist
    if (G.s.day >= (k.until || 0) && kasse.gold >= k.ransom) { kasse.gold -= k.ransom; freeHerr(id, `${Nm} ist gegen ${k.ransom} Gold Lösegeld frei.`); }
  }
}
function freeHerr(id, text) {
  const l = herrById(id);
  if (!l) return;
  herrHaft(id);
  herrState(l).captive = null;
  if (text) log(text, 'info');
}

// Du kommst frei: durch Flucht oder Lösegeld; du stehst vor dem Tor, wo man dich hielt
export function freeHero(how) {
  const k = G.s.captive, p = G.s.player;
  if (!k) return;
  if (G.sfx) G.sfx('DRF-022', 0.7);
  if (k.mensch) { haftEnde(k, how); return; }
  const site = siteById(k.at) || castleSite();
  G.s.captive = null;
  p.dead = false; p.hidden = false;
  const at = nearestWalkable(G.world, Math.floor(site.x), Math.floor(site.y + (site.clear || 6) + 3), 14) || { x: Math.floor(site.x), y: Math.floor(site.y + 8) };
  p.x = at.x + 0.5; p.y = at.y + 0.5; p.path = null;
  p.hp = Math.max(1, Math.round(p.st.maxHp * (how === 'flucht' ? 0.35 : 0.6)));
  G.s.safeTime = 20;
  rebuildUnits();
  if (how === 'flucht') log(`Du bist aus dem Kerker von ${site.name} entkommen! Jetzt schnell fort von hier.`, 'gold');
  else if (how !== 'befreit') log(`Du bist gegen Lösegeld frei und stehst vor dem Tor von ${site.name}. Deine Männer warten in ${homeName()}.`, 'good');
  if (G.closeKerker) G.closeKerker();
}

// ---------------------------------------------------------------- Gefangen bei einem Mitspieler (Mehrspieler)
// Spieltest: „der Spieler sollte in Gefangenschaft geraten und nicht die ganze Zeit wieder spawnen“. Wer dich in der
// Fehde niederstreckt (sein Held, sein Gefolge, seine Truppen, oder das Aufgebot, mit dem er deine Burg belagert),
// nimmt dich gefangen. Du sitzt in seiner Burg, bis er dich freilässt, du Lösegeld zahlst (das Gold geht an ihn), dir
// die Flucht gelingt oder ein Tag vergangen ist. Gefolge und Banner warten derweil in deiner Burg und stehen wieder bei
// dir, wenn du freikommst; danach hast du eine Minute Schutz (units.js, schutzBeginn).
// Beim Fänger steht, wen er hält: G.s.mpHaft[Grafschaft] = { name, since, ransom }.
function haftJetzt() { return G.s.day * DAY_LEN + (G.s.time || 0); }
function menschFaenger(killer) {
  if (!G.mp || !G.mp.seat || !killer) return null;
  let seat = null;
  if (killer.team === 'remote' && killer.seat && pvpWith(killer.seat) === 'fehde') seat = killer.seat;
  // Das Aufgebot eines Mitspielers (auf dem Feld oder vor deiner Burg)
  const g = killer.group, sg = G.siege;
  if (!seat && g && g.leadSeat && pvpWith(g.leadSeat) === 'fehde') seat = g.leadSeat;
  if (!seat && g && sg && sg.leadSeat && sg.site === castleSite()) seat = sg.leadSeat;
  return seat && seat !== G.mp.seat && siteById(seat) ? seat : null;
}
function haftBeiMensch(seat) {
  const p = G.s.player, site = siteById(seat), by = `p:${seat}`, ransom = ransomFor('held');
  const heim = partyMembers().map((c) => c.id);
  G.s.captive = { by, at: site.id, since: G.s.day, ransom, mensch: true, bis: haftJetzt() + DAY_LEN, heim };
  p.dead = true; p.hidden = true; p.path = null; p.attackTarget = null; p.mounted = false;
  p.x = site.x + 0.5; p.y = site.y + 0.5;
  // Das Gefolge schlägt sich nach Hause durch; die Banner warten in der Burg (banner.js: solange du bei einem Menschen
  // sitzt, halten alle Truppen dort Wache)
  for (const c of partyMembers()) { c.status = 'garnison'; c.path = null; c.hp = Math.max(1, Math.round(c.st.maxHp * 0.3)); }
  for (const o of G.groups) if (!o.mirror) { o.engaged = false; o.path = null; }
  rebuildUnits();
  mpSendTo(mpPeerOfSeat(seat), 'haftNeu', { name: String(p.name || '').slice(0, 40), ransom });
  log(`Du bist gefangen! ${cap(holderName(by))} lässt dich nach ${site.name} bringen. Lösegeld: ${ransom} Gold (es geht an ${holderName(by, 'acc')}). Spätestens nach einem Tag lässt man dich laufen. Dein Gefolge und deine Banner warten in ${homeName()}.`, 'bad');
  if (G.openKerker) G.openKerker();
}
// Du kommst frei (Freilassung, Lösegeld, Flucht oder nach einem Tag)
function haftEnde(k, how) {
  const p = G.s.player, seat = k.by.slice(2), gold = how === 'loesegeld' ? k.ransom : 0;
  G.s.captive = null;
  p.dead = false; p.hidden = false; p.path = null; p.attackTarget = null;
  for (const c of G.s.companions) if ((k.heim || []).includes(c.id) && c.status === 'garnison') c.status = 'party';
  for (const u of troopList()) u.gpost = null;
  // Wer flieht, steht vor dem Tor des Fängers; sonst bringt man dich heim in den Hof deiner Burg
  const site = siteById(k.at), home = castleSite();
  let at = null;
  if (how === 'flucht' && site) { const n = nearestWalkable(G.world, Math.floor(site.x), Math.floor(site.y + (site.clear || 6) + 3), 14); if (n) at = { x: n.x + 0.5, y: n.y + 0.5 }; }
  if (!at) at = hofPlatz(0);
  if (!at && home) { const n = nearestWalkable(G.world, Math.floor(home.x), Math.floor(home.y + 8), 14); if (n) at = { x: n.x + 0.5, y: n.y + 0.5 }; }
  if (at) { p.x = at.x; p.y = at.y; }
  p.hp = Math.max(1, Math.round(p.st.maxHp * (how === 'flucht' ? 0.35 : 0.6)));
  for (const c of partyMembers()) placeNear(c, p.x, p.y, 1.5);
  // Wer sich in der Burg gesammelt hat, steht wieder bei dir (bringt man dich heim; nach der Flucht holst du sie ab)
  if (how !== 'flucht') troopsBeiDir(p.x, p.y);
  G.s.safeTime = 20;
  rebuildUnits();
  schutzBeginn();
  mpSendTo(mpPeerOfSeat(seat), 'haftEnde', { how, gold });
  const wer = holderName(k.by, 'dat');
  log(how === 'flucht' ? `Du bist aus dem Kerker von ${site ? site.name : '?'} entkommen! Jetzt schnell fort von hier.`
    : how === 'loesegeld' ? `Du zahlst ${gold} Gold an ${wer} und bist frei. Man bringt dich heim nach ${homeName()}.`
      : how === 'frei' ? `${cap(holderName(k.by))} lässt dich frei. Man bringt dich heim nach ${homeName()}.`
        : `Nach einem Tag im Kerker lässt man dich laufen. Du bist wieder in ${homeName()}.`, how === 'frist' ? 'info' : 'good');
  if (G.closeKerker) G.closeKerker();
}
// Der Fänger lässt seinen Gefangenen frei (Politik → Übersicht)
function menschFreilassen(seat) {
  const h = (G.s.mpHaft || {})[seat];
  if (!h) return false;
  delete G.s.mpHaft[seat];
  mpSendTo(mpPeerOfSeat(seat), 'haftFrei', {});
  addRenown(2);
  log(`Du lässt ${h.name} ohne Lösegeld frei. Großmut spricht sich herum.`, 'good');
  if (G.refreshPanel) G.refreshPanel();
  return true;
}
mpOn('haftNeu', (mp, from, d) => {
  const seat = mpSeatOf(from);
  if (!seat || !d || !G.s) return;
  const hs = G.s.mpHaft || (G.s.mpHaft = {});
  hs[seat] = { name: String(d.name || 'Ein Mitspieler').slice(0, 40), since: G.s.day, ransom: Math.max(0, Math.min(5000, d.ransom | 0)), bis: haftJetzt() + DAY_LEN + 20 };
  addRenown(3);
  log(`Du hast ${hs[seat].name} gefangen genommen! Er sitzt in deinem Kerker in ${(castleSite() || {}).name || homeName()}. Lass ihn frei (Politik, Reiter „Übersicht“), sonst kauft er sich frei oder kommt nach einem Tag von selbst frei.`, 'gold');
});
mpOn('haftFrei', (mp, from) => {
  const k = G.s && G.s.captive, seat = mpSeatOf(from);
  if (k && k.mensch && seat && k.by === `p:${seat}`) freeHero('frei');
});
mpOn('haftEnde', (mp, from, d) => {
  const seat = mpSeatOf(from), hs = G.s && G.s.mpHaft;
  if (!seat || !hs || !hs[seat]) return;
  const h = hs[seat], gold = Math.max(0, Math.min(h.ransom, (d && d.gold) | 0));
  delete hs[seat];
  if (gold) G.s.gold += gold;
  const how = d && d.how;
  log(how === 'loesegeld' ? `${h.name} hat sich freigekauft: ${gold} Gold Lösegeld gehen an dich.` : how === 'flucht' ? `${h.name} ist aus deinem Kerker entkommen!` : how === 'frist' ? `${h.name} hat seinen Tag im Kerker abgesessen und ist frei.` : `${h.name} ist frei.`, gold ? 'gold' : how === 'flucht' ? 'bad' : 'info');
  if (G.refreshPanel) G.refreshPanel();
});
// Spätestens nach einem Tag ist man frei (beim Gefangenen gerechnet: kommt der Fänger nicht wieder, sitzt niemand fest)
mpOnTick(() => {
  if (!G.started || !G.s) return;
  const k = G.s.captive;
  if (k && k.mensch && haftJetzt() >= (k.bis || 0)) freeHero('frist');
  // Beim Fänger: Wer die Partie verlassen hat, meldet sich nicht mehr ab; nach der Frist ist er aus der Liste
  const hs = G.s.mpHaft;
  if (hs) for (const [seat, h] of Object.entries(hs)) if (haftJetzt() > (h.bis || 0)) delete hs[seat];
});

// ---------------------------------------------------------------- Was du tun kannst
// Ausführen beim Gastgeber (oder im Einzelspiel): Heerführer und Herren gehören zur gemeinsamen Welt
function worldOp(who, op, kind, ref) {
  if (kind === 'heerfuehrer') {
    const c = commander(ref);
    if (!c || c.st !== 'gefangen' || !c.captor) return { ok: false, msg: 'Er ist nicht mehr gefangen.' };
    if (op === 'kaufen' || op === 'befreien') { if (isHuman(c.captor)) return { ok: false, msg: 'Ein Mensch hält ihn.' }; holdCommander(c, who, prisonFor(who, c.x, c.y)); return { ok: true }; }
    if (c.captor !== who) return { ok: false, msg: 'Du hältst ihn nicht.' };
    if (op === 'freilassen' || op === 'loesegeld' || op === 'tausch') { freeCommander(c, null); return { ok: true, gold: op === 'loesegeld' ? (c.offer || ransomFor('heerfuehrer', c.id)) : 0 }; }
  }
  if (kind === 'herr') {
    const l = herrById(ref), k = l && herrHaft(ref);
    if (!k || !l) return { ok: false, msg: 'Er ist nicht mehr gefangen.' };
    const o = herrState(l);
    if (op === 'kaufen' || op === 'befreien') { if (isHuman(k.by)) return { ok: false, msg: 'Ein Mensch hält ihn.' }; o.captive = { by: who, at: (prisonFor(who, 0, 0) || {}).id, since: G.s.day, ransom: k.ransom }; return { ok: true }; }
    if (k.by !== who) return { ok: false, msg: 'Du hältst ihn nicht.' };
    if (op === 'freilassen' || op === 'loesegeld' || op === 'tausch') { const kasse = herrKasse(l), gold = op === 'loesegeld' ? Math.max(0, Math.min(Math.floor(kasse.gold), k.offer || k.ransom)) : 0; if (gold) kasse.gold -= gold; o.captive = null; return { ok: true, gold }; }
  }
  return { ok: false, msg: 'Das geht nicht.' };
}
function run(op, kind, ref, done) {
  if (G.mp && G.mp.role === 'guest' && (kind === 'heerfuehrer' || kind === 'herr')) { mpCommand('geisel', { op, kind, ref }, (r) => done(r || { ok: false })); return; }
  done(worldOp(myKey(), op, kind, ref));
}
mpAddCommand('geisel', (mp, from, a) => {
  const seat = mpSeatOf(from);
  if (!seat || typeof a.ref !== 'string') return { ok: false };
  return worldOp(`p:${seat}`, String(a.op), String(a.kind), a.ref);
});
function ownerFaction(kind, ref) {
  if (kind === 'heerfuehrer') { const c = commander(ref); return c && HOSTS[c.host] ? HOSTS[c.host].faction : null; }
  return null;
}
function nameOf(kind, ref) { return kind === 'heerfuehrer' ? cmdName(commander(ref) || { id: ref }) : kind === 'herr' ? herrName(ref) : String(ref); }
function payTo(by, gold) { const f = holderFaction(by); if (f) changeRep(f, 2); if (isHerrHalter(by)) changeHerrRel(by, 4); G.s.gold -= gold; }

// Lösegeld für einen der Deinen (Held, Gefährte, Kind)
export function ransomOwn(kind, ref) {
  const it = captiveList().find((q) => q.kind === kind && q.ref === ref && q.mine);
  if (!it) return false;
  if (G.s.gold < it.ransom) { log(`Für das Lösegeld fehlen dir ${it.ransom - G.s.gold} Gold.`, 'bad'); return false; }
  payTo(it.by, it.ransom);
  if (kind === 'held') { freeHero('loesegeld'); return true; }
  if (kind === 'gefaehrte') { const u = G.s.companions.find((c) => c.id === ref); u.status = 'garnison'; u.captive = null; log(`Du zahlst ${it.ransom} Gold. ${u.name} kommt nach ${homeName()} zurück.`, 'good'); return true; }
  if (kind === 'kind') { const ch = family().children.find((c) => c.name === ref && c.state === 'geisel'); if (ch) { ch.state = 'daheim'; ch.at = null; log(`Du zahlst ${it.ransom} Gold. ${ch.name} ist frei und kommt heim.`, 'good'); } return true; }
  return false;
}
// Austausch: Du gibst einen deiner Gefangenen her, der zur Seite des Halters gehört, und bekommst deinen Mann zurück
export function exchangeFor(kind, ref) {
  const it = captiveList().find((q) => q.kind === kind && q.ref === ref && q.mine);
  if (!it) return false;
  const pawn = swapCandidate(it.by);
  if (!pawn) { log(`Du hältst niemanden, den ${holderName(it.by)} gegen ${it.name} tauschen würden.`, 'bad'); return false; }
  run('tausch', pawn.kind, pawn.ref, (r) => {
    if (!r.ok) { log(r.msg || 'Der Austausch ist gescheitert.', 'bad'); return; }
    if (kind === 'gefaehrte') { const u = G.s.companions.find((c) => c.id === ref); u.status = 'garnison'; u.captive = null; }
    if (kind === 'kind') { const ch = family().children.find((c) => c.name === ref); if (ch) { ch.state = 'daheim'; ch.at = null; } }
    if (kind === 'held') freeHero('loesegeld');
    log(`Austausch: ${pawn.name} geht zurück, ${it.name} ist frei.`, 'good');
    if (G.refreshPanel) G.refreshPanel();
  });
  return true;
}
// Wen du hältst, der zur Seite dieses Halters gehört
export function swapCandidate(by) {
  const f = holderFaction(by);
  return captiveList().find((q) => q.held && ((q.kind === 'heerfuehrer' && f && q.ownerF === f) || (q.kind === 'herr' && by === q.ref))) || null;
}
// Einen fremden Gefangenen freikaufen (Lösegeld an den, der ihn hält): danach zurückgeben oder behalten
export function buyOther(kind, ref) {
  const it = captiveList().find((q) => q.kind === kind && q.ref === ref && !q.held && !q.mine);
  if (!it) return false;
  if (G.s.gold < it.ransom) { log(`Für das Lösegeld fehlen dir ${it.ransom - G.s.gold} Gold.`, 'bad'); return false; }
  run('kaufen', kind, ref, (r) => {
    if (!r.ok) { log(r.msg || 'Das geht nicht.', 'bad'); return; }
    payTo(it.by, it.ransom);
    log(`Du zahlst ${holderName(it.by, 'dat')} ${it.ransom} Gold für ${it.name}. Jetzt ist er in deiner Hand.`, 'gold');
    if (G.askReturnOrKeep) G.askReturnOrKeep(kind, ref);
  });
  return true;
}
// Gewaltsam befreien: Vor dem Ort stellt sich dir die Wache; fällt sie, ist der Gefangene frei
export function breakOut(kind, ref) {
  const it = captiveList().find((q) => q.kind === kind && q.ref === ref);
  const site = it && siteById(it.at), p = G.s.player;
  if (!site) return false;
  if (Math.hypot(site.x - p.x, site.y - p.y) > 30) { log(`Dafür musst du vor ${site.name} stehen.`, 'bad'); return false; }
  const f = holderFaction(it.by);
  const type = it.by === 'raeuber' ? 'banditen' : it.by.startsWith('b:') ? `heer_${it.by.slice(2)}` : f ? guardType(f) : 'patrouille';
  const g = spawnGroup(GROUP_TYPES[type] ? type : 'patrouille', { near: { x: site.x, y: site.y + (site.clear || 6) + 2, r: 4, rMin: 1 } });
  if (!g) { log('Die Wache lässt sich nicht blicken.', 'bad'); return false; }
  g.jail = { kind, ref, by: it.by };
  g.engaged = true; g.provoked = true;
  if (f) changeRep(f, -15);
  if (isHerrHalter(it.by)) changeHerrRel(it.by, -25, 'Du hast seinen Kerker gestürmt');
  if (G.onBreach) G.onBreach(site, 'kerker');
  log(`Du stürmst den Kerker von ${site.name}! Die Wache stellt sich dir.`, 'bad');
  return true;
}
function guardType(f) {
  for (const [k, gt] of Object.entries(GROUP_TYPES)) if (gt.spawn === 'patrol' && gt.faction === f) return k;
  return 'patrouille';
}
// Die Wache am Kerker ist gefallen (units.js, groupDestroyed)
addHook('onGroupDestroyed', (g) => {
  if (!g.jail) return;
  const { kind, ref } = g.jail;
  if (kind === 'gefaehrte') { const u = G.s.companions.find((c) => c.id === ref); if (u && u.status === 'gefangen') { u.status = 'party'; u.captive = null; u.x = G.s.player.x; u.y = G.s.player.y; rebuildUnits(); log(`${u.name} ist frei und schließt sich dir wieder an!`, 'gold'); } return; }
  if (kind === 'kind') { const ch = family().children.find((c) => c.name === ref); if (ch) { ch.state = 'daheim'; ch.at = null; log(`${ch.name} ist frei! Du bringst ${ch.female ? 'sie' : 'ihn'} heim.`, 'gold'); } return; }
  run('befreien', kind, ref, (r) => {
    if (!r.ok) { log(r.msg || 'Der Gefangene ist fort.', 'bad'); return; }
    log(`Der Kerker ist offen: ${nameOf(kind, ref)} ist in deiner Hand.`, 'gold');
    if (G.askReturnOrKeep) G.askReturnOrKeep(kind, ref);
  });
});
// Zurückgeben: Er geht zu seinen Leuten, sie danken es dir
export function giveBack(kind, ref) {
  run('freilassen', kind, ref, (r) => {
    if (!r.ok) { log(r.msg || 'Das geht nicht.', 'bad'); return; }
    const f = ownerFaction(kind, ref);
    if (f) changeRep(f, 20);
    if (kind === 'herr') changeHerrRel(ref, 35, 'Du hast ihn freigelassen');
    addRenown(5);
    log(`${nameOf(kind, ref)} geht frei zu den Seinen. Man wird dir das nicht vergessen.`, 'good');
    if (G.refreshPanel) G.refreshPanel();
  });
}
// Behalten: Er bleibt deine Geisel (sein Lager grollt)
export function keepCaptive(kind, ref) {
  const f = ownerFaction(kind, ref);
  if (f) changeRep(f, -8);
  if (kind === 'herr') changeHerrRel(ref, -25, 'Du hältst ihn als Geisel');
  log(`${nameOf(kind, ref)} bleibt deine Geisel und sitzt in ${(castleSite() || {}).name || homeName()}.`, 'info');
}
// Einen, den du hältst: freilassen (ohne Lösegeld) oder gegen das gebotene Lösegeld
export function releaseHeld(kind, ref, forGold) {
  if (kind === 'mensch') return menschFreilassen(ref);
  const it = captiveList().find((q) => q.kind === kind && q.ref === ref && q.held);
  if (!it) return false;
  run(forGold ? 'loesegeld' : 'freilassen', kind, ref, (r) => {
    if (!r.ok) { log(r.msg || 'Das geht nicht.', 'bad'); return; }
    const f = ownerFaction(kind, ref), gold = forGold ? (r.gold || it.offer || it.ransom) : 0;
    if (forGold) {
      G.s.gold += gold;
      if (f) changeRep(f, -3);
      if (kind === 'herr') changeHerrRel(ref, -5, 'Du hast Lösegeld genommen');
      log(`Du nimmst ${gold} Gold Lösegeld. ${it.name} reitet heim.`, 'gold');
    } else {
      if (f) changeRep(f, 15);
      if (kind === 'herr') changeHerrRel(ref, 30, 'Du hast ihn ohne Lösegeld freigelassen');
      addRenown(3);
      log(`Du lässt ${it.name} ohne Lösegeld frei. Großmut spricht sich herum.`, 'good');
    }
    if (G.refreshPanel) G.refreshPanel();
  });
  return true;
}

// Wer lange eine Geisel hält, macht sich ihr Lager zum Feind (wöchentlich ein wenig)
G.weeklyHostageGrudge = () => {
  for (const it of captiveList()) {
    if (!it.held) continue;
    const f = ownerFaction(it.kind, it.ref);
    if (f) changeRep(f, -2);
    if (it.kind === 'herr') changeHerrRel(it.ref, -3);
  }
};

if (typeof window !== 'undefined') window.__ritterGefangen = { kerker, kerkerGruppen, kerkerLoesegeld, kerkerWerben, kerkerFrei, captiveList, ransomOwn, exchangeFor, buyOther, breakOut, giveBack, keepCaptive, releaseHeld, freeHero, ransomFor, holdCommander, freeCommander };
