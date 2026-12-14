// Ansehen bei den Fraktionen, Ruhm und Aufträge.

import { G, log } from './state.js';
import { FACTIONS, FACTION_IDS, GOODS, MAP_K } from './data.js';
import { randInt, pick, clamp } from './rng.js';
import { spawnGroup, laufPlus } from './units.js';
import { siteById } from './economy.js';

export const ALLY_AT = 50;
export const HOSTILE_AT = -30;

export function repStatus(v) {
  if (v >= ALLY_AT) return { label: 'Verbündet', cls: 'ally' };
  if (v >= 20) return { label: 'Freundlich', cls: 'friend' };
  if (v > -5) return { label: 'Neutral', cls: 'neutral' };
  if (v > HOSTILE_AT) return { label: 'Misstrauisch', cls: 'wary' };
  return { label: 'Feindlich', cls: 'hostile' };
}

G.allyOf = (f) => isAlly(f);
export function isAlly(f) { return !!f && G.s.rep[f] >= ALLY_AT; }
export function isHostileFaction(f) { return !!f && G.s.rep[f] <= HOSTILE_AT; }
export function alliesCount() { return FACTION_IDS.filter((f) => isAlly(f)).length; }

// „Die Sachsen sind …“: Sätze über eine Partei nennen sie nach ihren Leuten (FACTIONS.short). Früher stand der Titel da,
// falsch gebeugt („Die Sächsische Thane sind …“, „Die Kaufmannsgilde sind …“). Kirche und Gilde stehen in der Einzahl
// (eins statt mehr), „Kaiserliche“ heißt mit Artikel „die Kaiserlichen“.
export function parteiLeute(f, mehr, eins) {
  const k = FACTIONS[f] ? FACTIONS[f].short : 'Feinde', ein = k === 'Kirche' || k === 'Gilde';
  return `Die ${/liche$/.test(k) ? `${k}n` : k} ${ein ? eins : mehr}`;
}
export function changeRep(f, amount, spread = false) {
  if (!f || !amount) return;
  const before = G.s.rep[f] ?? 0;
  G.s.rep[f] = clamp(Math.round(before + amount), -100, 100);
  // F25: In der Lehrzeit der kleinen Kampagne macht dich keine Partei zum Feind (Roberts Überfall auf den Steuerzug
  // kostete sonst bis −30 bei den Normannen, und jeder Steuereintreiber auf dem Weg zum Turnier griff an)
  if (amount < 0 && before > HOSTILE_AT && G.s.rep[f] <= HOSTILE_AT && G.kampagneSchutz && G.kampagneSchutz()) G.s.rep[f] = HOSTILE_AT + 1;
  const after = G.s.rep[f];
  const name = FACTIONS[f].short;
  if (after !== before) log(`Ansehen ${name}: ${amount > 0 ? '+' : ''}${after - before}`, amount > 0 ? 'good' : 'bad');
  if (before < ALLY_AT && after >= ALLY_AT) log(`${parteiLeute(f, 'sind jetzt deine Verbündeten!', 'ist jetzt deine Verbündete!')} ${FACTIONS[f].ally}`, 'gold');
  if (before >= ALLY_AT && after < ALLY_AT) log(`${parteiLeute(f, 'kündigen', 'kündigt')} dir das Bündnis.`, 'bad');
  if (before > HOSTILE_AT && after <= HOSTILE_AT) log(`${parteiLeute(f, 'betrachten', 'betrachtet')} dich jetzt als Feind.`, 'bad');
  if (before <= HOSTILE_AT && after > HOSTILE_AT) log(`${parteiLeute(f, 'sind', 'ist')} nicht mehr feindlich gesinnt.`, 'good');
  if (spread && amount > 0) {
    const riv = FACTIONS[f].rivals.filter((r) => FACTIONS[r]);
    if (riv.length) log(`${typeof spread === 'string' ? spread : 'Was den ' + FACTIONS[f].short + ' nützt, sehen ihre Feinde ungern'}: ${riv.map((r) => FACTIONS[r].short).join(', ')} verlieren Ansehen bei dir.`, 'bad');
    for (const r of riv) changeRep(r, -Math.max(1, Math.round(amount * 0.4)));
  }
}

export function addRenown(n) {
  if (!n) return;
  G.s.renown += n;
  log(`Ruhm +${n}`, 'gold');
}

// ---------------------------------------------------------------- Aufträge
// Was ein Ort zu vergeben hat, nach seiner Art (Gewicht je Auftrag): Botschaften und Wegelagerer vor allem, dazu
// Geleitschutz für Händler und Pilger, Kopfgeld auf einen Räuberhauptmann und geraubtes Gut zurückholen. Waren liefern
// will nur noch hier und da ein Markt.
const QUEST_MIX = {
  burg: [['bote', 3], ['banditen', 3], ['kopfgeld', 2], ['geleit', 1], ['raubgut', 1]],
  abtei: [['bote', 4], ['geleit', 2], ['banditen', 2], ['raubgut', 2]],
  markt: [['geleit', 3], ['bote', 2], ['banditen', 2], ['raubgut', 2], ['lieferung', 1]],
  stadt: [['geleit', 3], ['bote', 3], ['banditen', 2], ['raubgut', 1], ['kopfgeld', 1], ['lieferung', 1]],
  dorf: [['banditen', 3], ['bote', 2], ['raubgut', 2], ['kopfgeld', 1]],
  halle: [['banditen', 3], ['bote', 2], ['kopfgeld', 2]],
  mine: [['banditen', 3], ['bote', 2], ['geleit', 1]],
};
// Die Waldleute vergeben ihre eigenen Aufträge (Steuerkassen erleichtern, Wildbret für die hungernden Dörfer, Nachrichten);
// die Normannen schicken dazu Wilderern nach
const QUEST_MIX_FACTION = { waldleute: [['ueberfall', 3], ['wildbret', 2], ['bote', 2]] };
const QUEST_EXTRA = { normannen: [['jagd', 1]] };
function questType(site) {
  let mix = QUEST_MIX_FACTION[site.faction] || QUEST_MIX[site.type] || [['bote', 2], ['banditen', 2]];
  mix = mix.concat(QUEST_EXTRA[site.faction] || []);
  // Geleitschutz nur im Einzelspiel (die Reisenden rechnet sonst der Gastgeber für alle)
  if (G.mp) mix = mix.filter(([t]) => t !== 'geleit');
  const sum = mix.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * sum;
  for (const [t, w] of mix) { if (r < w) return t; r -= w; }
  return mix[0][0];
}

// Wer einen Brief schickt und was darin steht, nach der Art des Ortes
const SENDER = { burg: 'Der Burgherr', abtei: 'Der Abt', stadt: 'Der Rat der Stadt', markt: 'Der Marktvogt', dorf: 'Der Schulze', halle: 'Der Herr der Halle', mine: 'Der Bergvogt', lager: 'Der Anführer der Waldleute' };
const LETTER = {
  burg: ['eine Einladung zum Hoftag', 'eine Bitte um Waffenhilfe gegen einen Nachbarn', 'ein Heiratsangebot für eine Tochter des Hauses', 'eine Mahnung wegen eines unbezahlten Lösegelds', 'die Nachricht, dass die Fehde beigelegt ist'],
  abtei: ['die Nachricht vom Tod des alten Priors', 'eine Bitte um Reliquien für den neuen Altar', 'eine Abschrift der Klosterregel', 'die Urkunde über eine Schenkung, mit Siegel', 'eine Einladung zur Weihe der neuen Kirche'],
  stadt: ['die Preise vom letzten Markt', 'eine Klage wegen eines zu hohen Zolls', 'die Bitte um Geleit für die Kaufleute zur Messe', 'einen Wechselbrief eines Kaufmanns', 'eine Warnung vor falschen Münzen'],
  markt: ['die Preise vom letzten Markt', 'eine Klage wegen eines zu hohen Zolls', 'einen Wechselbrief eines Kaufmanns', 'die Ankündigung des nächsten Jahrmarkts'],
  dorf: ['eine Klage wegen gestohlener Schafe', 'die Bitte um einen Priester für die Kapelle', 'eine Warnung vor einer Räuberbande im Wald', 'die Nachricht von einer schlechten Ernte'],
  halle: ['eine Einladung zum Gelage', 'eine Warnung vor einer Räuberbande', 'eine Bitte um Waffenhilfe'],
  mine: ['eine Bitte um mehr Grubenholz', 'die Nachricht von einer neuen Erzader', 'eine Klage über Räuber an der Erzstraße'],
  lager: ['eine Warnung vor den Häschern des Vogts', 'die Nachricht, wo der nächste Steuerzug langkommt'],
};
// Räuberhauptleute, auf die ein Kopfgeld ausgesetzt ist
const CHIEF_NAMES = ['Konrad', 'Hugo', 'Gerold', 'Walter', 'Rainald', 'Odo', 'Bertram', 'Wido', 'Fulko', 'Hagen', 'Lambert', 'Eberhard', 'Gunther', 'Ulrich', 'Ralf'];
const CHIEF_NICK = ['der Rote', 'Schwarzbart', 'Einauge', 'der Schlächter', 'Galgenstrick', 'vom Hohlweg', 'Wolfszahn', 'der Lange', 'Pechfinger', 'Eisenfaust', 'der Schinder', 'Krähenfuß'];
// Was die Wegelagerer geraubt haben
const LOOT = [
  ['einen Wagen mit Tuch', 'das Tuch'], ['die Kasse eines Kaufmanns', 'die Kasse'], ['den Kelch aus der Kapelle', 'den Kelch'], ['ein Fass Wein des Burgherrn', 'das Fass'],
  ['die Zinsabgaben eines ganzen Dorfes', 'die Abgaben'], ['ein Pferd mit Sattel und Zaumzeug', 'das Pferd'], ['die Glocke für die neue Kirche', 'die Glocke'], ['ein Bündel Urkunden mit Siegeln', 'die Urkunden'],
];

// wahl: eine feste Art (boten.js), sonst nach der Art des Ortes
export function makeQuest(site, wahl = null) {
  const type = wahl || questType(site);
  const q = { id: G.s.questSeq++, type, from: site.id, faction: site.faction, state: 'offen', created: G.s.day };
  const others = G.world.sites.filter((s) => s.id !== site.id && s.type !== 'spieler' && (s.type !== 'lager' || site.faction === 'waldleute'));
  switch (type) {
    case 'lieferung': {
      const good = pick(site.demands.length ? site.demands : ['getreide']);
      const qty = randInt(6, 16);
      q.good = good; q.qty = qty;
      q.days = 6;
      q.reward = { gold: Math.round(qty * GOODS[good].base * 1.3 + 25), rep: randInt(6, 9), renown: 1 };
      q.title = `${qty} ${GOODS[good].name} liefern`;
      q.desc = `${site.name} braucht ${qty} ${GOODS[good].name}. Bring die Ware hierher.`;
      break;
    }
    case 'banditen':
      q.days = 5;
      q.reward = { gold: randInt(80, 150), rep: randInt(8, 12), renown: 3 };
      q.title = 'Wegelagerer vertreiben';
      q.desc = `Eine Bande überfällt Reisende bei ${site.name}. Zerschlag sie und kehr zurück.`;
      break;
    case 'kopfgeld': {
      const chief = `${pick(CHIEF_NAMES)} ${pick(CHIEF_NICK)}`;
      q.chief = chief;
      q.days = 7;
      q.reward = { gold: randInt(160, 260), rep: randInt(10, 14), renown: 4 };
      q.title = `Kopfgeld: ${chief}`;
      q.desc = `${chief} und seine Spießgesellen plündern die Höfe um ${site.name}. ${SENDER[site.type] || 'Man'} hat ein Kopfgeld auf ihn ausgesetzt. Bring ihn zur Strecke und hol dir das Geld hier ab.`;
      break;
    }
    case 'raubgut': {
      const [what, short] = pick(LOOT);
      q.loot = short;
      q.days = 5;
      q.reward = { gold: randInt(90, 160), rep: randInt(9, 13), renown: 2 };
      q.title = 'Geraubtes Gut zurückholen';
      q.desc = `Wegelagerer haben bei ${site.name} ${what} geraubt und sich damit in die Wälder verzogen. Stell sie und bring ${short} zurück.`;
      break;
    }
    case 'geleit': {
      // Ein Händlerzug (bei einer Abtei: Pilger) will in einen Ort in der Nähe; unterwegs lauern Räuber
      const near = others.filter((s) => s.land === site.land && !['einsiedelei', 'lager', 'mine'].includes(s.type)
        && Math.hypot(s.x - site.x, s.y - site.y) > 40 && Math.hypot(s.x - site.x, s.y - site.y) < 150);
      if (!near.length) return makeBote(q, site, others);
      const tgt = pick(near), pil = site.type === 'abtei';
      q.target = tgt.id; q.who = pil ? 'pilger' : 'haendler';
      q.days = 4;
      const d = Math.hypot(tgt.x - site.x, tgt.y - site.y);
      q.reward = { gold: Math.round(70 + d * 0.8), rep: randInt(8, 12), renown: 2 };
      q.title = pil ? `Pilger nach ${tgt.name} geleiten` : `Händlerzug nach ${tgt.name} geleiten`;
      q.desc = pil
        ? `Eine Schar Pilger will nach ${tgt.name} und fürchtet die Räuber am Weg. Geh mit ihnen und sorg dafür, dass sie heil ankommen. Ohne dich warten sie.`
        : `Ein Kaufmann will mit seinem Wagen nach ${tgt.name} und sucht ein Geleit. Reite mit und schütz den Zug vor Wegelagerern. Er zahlt bei der Ankunft. Ohne dich wartet er.`;
      break;
    }
    case 'jagd':
      q.days = 5;
      q.reward = { gold: randInt(100, 170), rep: randInt(10, 14), renown: 2 };
      q.title = 'Wilderer stellen';
      q.desc = 'Waldleute wildern im Forst des Barons. Stell sie zur Rede, notfalls mit dem Schwert.';
      break;
    case 'wildbret': {
      // Gewildertes Fleisch für die Dörfer, denen der Vogt das Letzte genommen hat: eine Lieferung ins Lager
      const qty = randInt(4, 8);
      q.type = 'lieferung'; q.good = 'fleisch'; q.qty = qty; q.wild = true;
      q.days = 6;
      q.reward = { gold: Math.round(qty * GOODS.fleisch.base * 1.2 + 15), rep: randInt(7, 10), renown: 1 };
      q.title = `Wildbret für die Dörfer (${qty} Fleisch)`;
      q.desc = `Die Dörfer am Wald hungern, seit der Vogt den Zehnt verdoppelt hat. Bring ${qty} Fleisch ins Lager, gejagt oder gekauft. Woher das Wild stammt, fragt hier keiner.`;
      break;
    }
    case 'ueberfall':
      q.days = 5;
      q.reward = { gold: randInt(60, 120), rep: randInt(10, 14), renown: 3 };
      q.title = 'Steuerkasse erleichtern';
      q.desc = 'Ein Steuereintreiber ist mit seiner Wache unterwegs. Nimm ihm ab, was er den Bauern abgepresst hat.';
      break;
    case 'bote': return makeBote(q, site, others);
    default: break;
  }
  return q;
}

// Eine Botschaft: meist in einen Ort in der Nähe, manchmal übers Meer. Manche sind eilig (und jemand will sie abfangen),
// auf manche soll eine Antwort zurück.
function makeBote(q, site, others) {
  q.type = 'bote';
  const near = others.filter((s) => s.land === site.land && Math.hypot(s.x - site.x, s.y - site.y) < 170 * MAP_K);
  // Ab und zu weiter weg, aber nicht quer durch Europa (höchstens gut 650 km; nur wenn es sonst nichts gibt, das Nächste)
  const weit = others.filter((s) => Math.hypot(s.x - site.x, s.y - site.y) < 400 * MAP_K);
  const fern = weit.length ? weit : others.slice().sort((a, b) => Math.hypot(a.x - site.x, a.y - site.y) - Math.hypot(b.x - site.x, b.y - site.y)).slice(0, 12);
  const tgt = pick(near.length && Math.random() < 0.8 ? near : fern);
  const overSea = tgt.land !== site.land, d = Math.hypot(tgt.x - site.x, tgt.y - site.y);
  const person = tgt.type === 'einsiedelei' || tgt.type === 'mine';
  q.target = tgt.id;
  // Frist nach der Entfernung: Ein Reiter (gut 300 Felder am Tag auf der Straße, travels.js) schafft es mit Reserve
  const reit = (d * 1.25) / 300;
  q.days = overSea ? Math.max(7, Math.ceil(reit * 1.5) + 4) : Math.max(4, Math.ceil(reit * 1.5) + 2);
  q.reward = { gold: Math.round(30 + (d / MAP_K) * 0.6 + (overSea ? 60 : 0)), rep: randInt(4, 7) + (overSea ? 2 : 0), renown: overSea ? 2 : 1 };
  if (!overSea && !person && d < 80 * MAP_K && Math.random() < 0.3) {
    q.eil = true; q.lauer = true; q.days = Math.max(2, Math.ceil(reit) + 1);
    q.reward.gold = Math.round(q.reward.gold * 1.6); q.reward.renown += 1;
  } else if (!overSea && !person && Math.random() < 0.2) q.lauer = true;
  if (!overSea && !person && !q.eil && Math.random() < 0.35) { q.antwort = true; q.days += Math.ceil(reit * 1.3) + 1; q.reward.gold = Math.round(q.reward.gold * 1.4); q.reward.rep += 2; }
  // Einsiedler und Gruben liegen abseits: Der Brief geht an eine Person, nicht an einen Ort
  const to = tgt.type === 'einsiedelei' ? `zum Einsiedler (${tgt.name})` : tgt.type === 'mine' ? `zum Steiger der ${tgt.name}` : `nach ${tgt.name}`;
  const what = pick(LETTER[site.type] || ['einen versiegelten Brief']);
  q.title = tgt.type === 'einsiedelei' ? 'Botschaft an den Einsiedler' : tgt.type === 'mine' ? `Botschaft an die ${tgt.name}` : `${q.eil ? 'Eilige ' : ''}Botschaft nach ${tgt.name}`;
  q.desc = `${SENDER[site.type] || 'Man'} schickt ${what} ${to}.${q.eil ? ' Es eilt, und man munkelt, dass jemand den Brief abfangen will.' : ''}${q.antwort ? ` Warte dort auf die Antwort und bring sie nach ${site.name} zurück.` : ''}${overSea ? ' Dafür musst du übers Meer: Schiffe fahren in den Häfen.' : ''} Abgeben kannst du ihn dort im Fenster des Ortes (E).`;
  return q;
}

export function refreshTownQuests(site, offen) {
  const town = G.s.towns[site.id];
  if (!site.faction || site.lord === 'spieler' || site.type === 'einsiedelei' || town.questDay > G.s.day) return;
  // Kleine Dörfer (doerfer.js) bekommen ihre Aufträge erst, wenn du die Tafel öffnest:
  // Tausende Dörfer mit je drei Aushängen würden Spielstand und Tagesrechnung aufblähen
  if (site.klein && !offen) { if (town.quests.length) town.quests = town.quests.filter((q) => q.state === 'offen' && G.s.day - q.created < 4); return; }
  town.quests = town.quests.filter((q) => q.state === 'offen' && G.s.day - q.created < 4);
  while (town.quests.length < (site.klein ? 2 : 3)) town.quests.push(makeQuest(site));
  town.questDay = G.s.day + 3;
}

export function activeQuests() { return G.s.quests; }

// Aufträge mit einer Gruppe: Art, Umkreis um den Ort, Mindestabstand
const QUEST_GROUP = { banditen: ['banditen', 22, 10], jagd: ['waldleute', 24, 10], ueberfall: ['steuer', 28, 12], raubgut: ['banditen', 24, 10], kopfgeld: ['raubritter', 30, 14] };
// Welche Gruppe ein Auftrag aufstellt: [Gruppenart, Umkreis, Mindestabstand, Größe]
function auftragGruppenArt(q, site) {
  let spec = QUEST_GROUP[q.type] || null;
  // Den Steuereintreiber stellt die Partei, der die Grafschaft gehört (verkehr.js)
  if (spec && spec[0] === 'steuer' && G.taxTypeAt) spec = [G.taxTypeAt(site), spec[1], spec[2]];
  // Der Räuberhauptmann: in den ersten Tagen eine große Bande, später Raubritter mit Söldnern
  if (q.type === 'kopfgeld' && G.s.day < 4) spec = ['banditen', spec[1], spec[2], 1.7];
  return spec;
}
export function acceptQuest(siteId, qid) {
  const town = G.s.towns[siteId];
  const q = town.quests.find((x) => x.id === qid);
  if (!q) return;
  if (G.s.quests.length >= 6) { log('Du hast schon zu viele Aufträge angenommen.', 'bad'); return; }
  town.quests = town.quests.filter((x) => x !== q);
  q.state = 'aktiv';
  q.deadline = G.s.day + q.days;
  const site = siteById(siteId);
  const spec = auftragGruppenArt(q, site);
  // Mehrspieler-Gast: Der Gastgeber nimmt den Auftrag für alle vom Brett und stellt die Bande auf (mpwelt.js)
  if (!(G.mpQuestGroup && G.mpQuestGroup(q, siteId, spec))) {
    if (G.onQuestTaken) G.onQuestTaken(siteId, q.id);
    const g = spec && spawnGroup(spec[0], { near: { x: site.x, y: site.y, r: spec[1], rMin: spec[2] }, questId: q.id, scale: spec[3] || 1 });
    if (g) { q.groupId = g.id; q.tx = g.x; q.ty = g.y; if (q.chief) g.chief = q.chief; }
  }
  // Geleitschutz: Der Zug wartet vor dem Ort auf dich (verkehr.js)
  if (q.type === 'geleit' && G.startEscort && !G.startEscort(q, site)) { log('Der Zug ist schon ohne dich aufgebrochen.', 'bad'); return; }
  G.s.quests.push(q);
  log(`Auftrag angenommen: ${q.title}. Frist bis Tag ${q.deadline}.`, 'gold');
}

export function questTarget(q) {
  if (q.groupId && q.state === 'aktiv') {
    const g = G.groups.find((x) => x.id === q.groupId);
    if (g) return { x: g.x, y: g.y, label: q.title };
  }
  if (q.type === 'geleit' && q.state === 'aktiv') {
    const g = G.groups.find((x) => x.id === q.escortId);
    if (g) return { x: g.x, y: g.y, label: q.title };
    const s = siteById(q.target); return { x: s.x, y: s.y, label: s.name };
  }
  if (q.type === 'bote' && q.state === 'aktiv') { const s = siteById(q.target); return { x: s.x, y: s.y, label: s.name }; }
  const s = siteById(q.from);
  return { x: s.x, y: s.y, label: s.name };
}

// Belohnung auszahlen. by: Name der Gefährten, die den Auftrag für dich erledigt haben (dann halber Ruhm)
const QUEST_GEGEN = { jagd: 'Die Wilderer standen bei den Feinden der Normannen in Gunst', ueberfall: 'Wer den Waldleuten hilft, macht sich ihre Feinde zu Feinden' };
export function rewardQuest(q, by = null) {
  const r = q.reward;
  G.s.gold += r.gold;
  if (G.sfx) G.sfx('UI-014', 0.85);
  log(by ? `${by}: Auftrag „${q.title}“ erfüllt. Belohnung: ${r.gold} Gold.` : `Auftrag erfüllt: ${q.title}. Belohnung: ${r.gold} Gold.`, 'gold');
  // Wegelagerer, Raubritter, Botschaften, Geleit und Waren nützen allen im Land: Darüber ärgern sich die Rivalen nicht.
  // Nur wer einer Partei gegen eine andere hilft (Wilderer jagen, Steuern überfallen), macht sich deren Feinde zu Feinden
  changeRep(q.faction, r.rep, QUEST_GEGEN[q.type] || false);
  addRenown(by ? Math.ceil(r.renown / 2) : r.renown);
  // Heimliche Geschäfte (boten.js) können herauskommen
  const R = q.risiko;
  if (R && Math.random() < R.p) {
    log(R.text, 'bad');
    if (R.f) changeRep(R.f, R.rep);
    if (R.ruhm) { G.s.renown = Math.max(0, G.s.renown - R.ruhm); log(`Ruhm −${R.ruhm}`, 'bad'); }
  } else if (R) log('Keiner hat etwas gesehen.', 'info');
  if (q.heimlich) G.s.stats.heimlich = (G.s.stats.heimlich || 0) + 1;
  // Lebenslauf: Erledigt der Held den Auftrag selbst, zählt er bei ihm (Gefährten unterwegs zählt travels.js)
  if (!by) { laufPlus(G.s.player, 'auftraege'); if (q.heimlich) laufPlus(G.s.player, 'heimlich'); }
  G.s.quests = G.s.quests.filter((x) => x !== q);
  G.s.stats.quests++;
  // Kleine Kampagne: ein Auftrag aus Robert Locksleys Lager (kampagne.js)
  if (G.kampagneAuftrag) G.kampagneAuftrag(q);
}
function reward(q) { rewardQuest(q); }

export function canDeliver(q) { return q.type === 'lieferung' && (G.s.cargo[q.good] || 0) >= q.qty; }

export function deliverQuest(q) {
  if (!canDeliver(q)) return;
  G.s.cargo[q.good] -= q.qty;
  G.s.towns[q.from].stock[q.good] += q.qty;
  reward(q);
}

export function claimQuest(q) {
  if (q.state !== 'erfuellt') return;
  if (q.loot) log(`Du bringst ${q.loot} zurück nach ${siteById(q.from).name}.`, 'good');
  else if (q.chief) log(`Der Räuberhauptmann ${q.chief} ist erledigt. Die Bauern um ${siteById(q.from).name} atmen auf.`, 'good');
  reward(q);
}

// Brief abgeben; soll eine Antwort zurück, geht es nun mit ihr heim zum Absender
export function deliverLetter(q) {
  if (q.type !== 'bote') return;
  if (q.antwort && !q.answered) {
    const back = siteById(q.from), at = siteById(q.target);
    q.answered = true; q.answerFrom = q.target; q.target = q.from; q.lauer = false;
    q.title = `Antwort nach ${back.name} bringen`;
    q.desc = `Die versiegelte Antwort aus ${at.name} gehört nach ${back.name}. Gib sie dort im Fenster des Ortes (E) ab.`;
    log(`In ${at.name} liest man den Brief und gibt dir eine versiegelte Antwort mit. Bring sie nach ${back.name}.`, 'gold');
    return;
  }
  reward(q);
}

export function abandonQuest(q) {
  G.s.quests = G.s.quests.filter((x) => x !== q);
  if (q.groupId) {
    const g = G.groups.find((x) => x.id === q.groupId);
    if (g) g.questId = null;
    if (G.onQuestDropped) G.onQuestDropped(q);
  }
  if (q.escortId && G.endEscort) G.endEscort(q);
  changeRep(q.faction, -2);
  log(`Auftrag aufgegeben: ${q.title}.`);
}

export function onQuestGroupDestroyed(g) {
  if (!g.questId) return;
  const q = G.s.quests.find((x) => x.id === g.questId);
  if (!q) return;
  q.state = 'erfuellt';
  const s = siteById(q.from);
  if (q.chief) log(`${q.chief} liegt im Staub. Hol dir das Kopfgeld in ${s.name}.`, 'gold');
  else if (q.loot) log(`Du nimmst den Räubern ${q.loot} wieder ab. Bring es nach ${s.name}.`, 'gold');
  else log(`Auftrag „${q.title}“ erledigt. Hol dir die Belohnung in ${s.name}.`, 'gold');
}

// F24: Ist die Bande oder der Steuerzug eines laufenden Auftrags ohne Kampf verschwunden (aufgeräumt, abgezogen),
// stellt der Auftraggeber sie neu auf; sonst bliebe der Auftrag bis zur Frist unerfüllbar (in der Lehrzeit hinge Roberts Schritt)
function auftragGruppePruefen(q) {
  if (q.state !== 'aktiv' || !q.groupId || (G.mp && G.mp.role === 'guest')) return;
  if (G.groups.some((g) => g.id === q.groupId && g.members.length)) return;
  const site = siteById(q.from), spec = site && auftragGruppenArt(q, site);
  if (!spec) return;
  const g = spawnGroup(spec[0], { near: { x: site.x, y: site.y, r: spec[1], rMin: spec[2] }, questId: q.id, scale: spec[3] || 1 });
  if (!g) return;
  q.groupId = g.id; q.tx = g.x; q.ty = g.y;
  if (q.chief) g.chief = q.chief;
  log(`Neue Kunde zu „${q.title}“: Man hat sie wieder bei ${site.name} gesehen.`, 'info');
}
export function auftraegePruefen() { for (const q of G.s.quests) auftragGruppePruefen(q); }

export function dailyQuests() {
  auftraegePruefen();
  for (const q of [...G.s.quests]) {
    if (q.state === 'aktiv' && G.s.day > q.deadline) {
      G.s.quests = G.s.quests.filter((x) => x !== q);
      if (q.groupId) { const g = G.groups.find((x) => x.id === q.groupId); if (g) g.questId = null; if (G.onQuestDropped) G.onQuestDropped(q); }
      if (q.escortId && G.endEscort) G.endEscort(q);
      log(`Frist verstrichen: ${q.title}.`, 'bad');
      changeRep(q.faction, -4);
    }
  }
  for (const s of G.world.sites) refreshTownQuests(s);
}

// Geschenke und Gelage: Politik mit Gold
export function giftCost(site) { return 60 + Math.max(0, G.s.rep[site.faction]) * 2; }

export function giveGift(site) {
  const town = G.s.towns[site.id];
  if (town.giftDay === G.s.day) { log('Hier hast du heute schon etwas gegeben.'); return; }
  const cost = giftCost(site);
  if (G.s.gold < cost) { log('Nicht genug Gold.', 'bad'); return; }
  G.s.gold -= cost;
  town.giftDay = G.s.day;
  changeRep(site.faction, randInt(3, 5), true);
}


// Für Tests
if (typeof window !== 'undefined') window.__ritterAuftrag = { makeQuest, acceptQuest, deliverLetter, claimQuest, questTarget, refreshTownQuests, dailyQuests, abandonQuest, onQuestGroupDestroyed };
