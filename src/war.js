// Kriegskarte (Phase 5). Zwei Kriege laufen, ob du hinsiehst oder nicht:
//   England: Richards Getreue (die Sachsen) gegen Prinz Johns Barone (die Normannen).
//   Frankreich: das normannische Aufgebot, das Richard die Treue hält, gegen König Philipp, von der Normandie bis an
//   die Charente.
// Jede Seite hat drei Heerführer (heerfuehrer.js), die Männer anwerben und gegen die Grafschaften der Gegenseite
// ziehen. Fällt die Burg, wechselt die Grafschaft den Herrn. In deiner Nähe wird daraus eine echte Belagerung, sonst
// entscheiden Mannstärke, Kriegsglück und Mauern. Feldschlachten und deine Hilfe verschieben das Kriegsglück. Schwörst du einer Seite den Treueid, zählen deine Grafschaften für
// sie, und ihre Feinde ziehen auch gegen dich. Ziel: ein geeintes England unter Richard oder die zurückgewonnene
// Normandie (oder, wenn du Johann dienst, ein England unter Johann).

import { G, log } from './state.js';
import { FACTIONS, GROUP_TYPES, MAP_K, DAY_LEN } from './data.js';
import { rand, pick } from './rng.js';
import { SHIRES, claimShire, shireOwner, shireName } from './shires.js';
import { changeRep, addRenown } from './politics.js';
import { siteById } from './economy.js';
import { startSiege } from './siege.js';
import { isHeld, holdingOf, holdingDefense, loseHolding, applyHoldings } from './holdings.js';
import { isHomeBase, castleSite } from './castle.js';
import { mpCommand } from './mp.js';
import { sideCommanderStrength, cmdOfGroup, cmdName } from './heerfuehrer.js';

export const THEATERS = {
  england: {
    name: 'England', realms: ['en', 'wa'], goal: null,
    sides: { richard: 'sachsen', john: 'normannen' },
    names: { richard: 'Richards Getreue', john: 'Prinz Johns Barone' },
    armies: { richard: 'heer_richard', john: 'heer_john' },
    base: { richard: 85, john: 55 }, lead: { richard: 0.6, john: 0.4 },
  },
  normandie: {
    // Der Krieg auf dem Festland: Normandie, Loiretal und Aquitanien. Ziel sind die Burgen der Normandie bis an die Grenze
    // im Vexin und die Burgen der Touraine, die Philipp genommen hat oder bedroht (Chinon mit dem Schatz, Loches).
    // Compiègne bleibt Philipps Krondomäne. Der Süden (Toulouse, Provence) und das Reichsland führen keinen Krieg mit.
    name: 'Frankreich', realms: ['nd', 'fr', 'aq'], goal: ['caen', 'falaise', 'evreux', 'gisors', 'chinon', 'loches'],
    sides: { richard: 'normannen', philipp: 'franken' },
    names: { richard: 'das normannische Aufgebot', philipp: 'König Philipp' },
    armies: { richard: 'heer_normandie', philipp: 'heer_philipp' },
    // Mit Anjou und Aquitanien zählen mehr Burgen auf beiden Seiten (je 3 Stärke), Philipps Vasallen sind zahlreicher.
    // 1194 hatte Richard nach seiner Rückkehr die Oberhand (Loches, Fréteval): Grundstärke darum etwas höher.
    base: { richard: 85, philipp: 72 }, lead: { richard: 0.5, philipp: 0.5 },
  },
};
export const THEATER_IDS = Object.keys(THEATERS);
// Wem du die Treue schwören kannst: den Herren deines Landes (OATH_BY_REALM nach dem Reich deiner Burg; Ashcombe liegt
// in England). Richard, Johann und Philipp sind Seiten der beiden Kriegsschauplätze (THEATERS); bei den übrigen Herren
// zählt der Eid für das Ansehen, ihre Feinde werden deine, und die Heerfolge stärkt ihre Heerführer (heerfuehrer.js).
export const ALLEGIANCE = {
  richard: { name: 'König Richard', host: 'richard', text: 'Löwenherz ist frei und will sein Reich zurück: England von Johanns Baronen, die Normandie von Philipp.', rep: { sachsen: 15, waldleute: 5, normannen: -15 } },
  john: { name: 'Prinz Johann', host: 'john', text: 'Johann ohne Land hält die Burgen und das Geld. Wer ihm dient, wird reich belehnt, und um die Normandie kümmert er sich nicht.', rep: { normannen: 15, sachsen: -20, waldleute: -10 } },
  philipp: { name: 'König Philipp', host: 'philipp', text: 'Der König von Frankreich greift nach der Normandie, dem Loiretal und Aquitanien. Wer ihm dient, dem winken Lehen an der Seine.', rep: { franken: 15, normannen: -15 } },
  wilhelm: { name: 'König Wilhelm', host: 'schotten', text: 'Wilhelm der Löwe hat sich von der Lehnspflicht gegenüber England freigekauft. Er hält die Grenze und schielt nach Northumberland.', rep: { schotten: 15, normannen: -10 } },
  gaelen: { name: 'die gälischen Könige', host: 'iren', text: 'Die Könige von Thomond und Connacht halten den Westen Irlands gegen Johanns Barone.', rep: { iren: 15, normannen: -15 } },
  kaiser: { name: 'Kaiser Heinrich', host: 'kaiser', text: 'Der Staufer hat Richards Lösegeld in der Truhe und will das ganze Reich unter seiner Hand.', rep: { kaiser: 15, welfen: -15 } },
  welfen: { name: 'die Welfen', host: 'welfen', text: 'Die Söhne Heinrichs des Löwen halten Braunschweig gegen den Kaiser. König Richard ist ihr Oheim.', rep: { welfen: 15, kaiser: -15 } },
  knut: { name: 'König Knut', host: 'daenen', text: 'Knut von Dänemark herrscht über Jütland, die Inseln und Schonen, und sein Bruder Waldemar greift nach der Ostseeküste.', rep: { daenen: 15, kaiser: -10 } },
  krakau: { name: 'den Herzog von Krakau', host: 'kleinpolen', text: 'Wer in Krakau sitzt, ist Senior aller polnischen Fürsten. Die Krakauer Herren wachen darüber, dass es so bleibt.', rep: { kleinpolen: 15, grosspolen: -15 } },
  mieszko: { name: 'Mieszko den Alten', host: 'grosspolen', text: 'Der alte Herzog von Großpolen will den Krakauer Thron zurück, den man ihm genommen hat.', rep: { grosspolen: 15, kleinpolen: -15 } },
  // Die neuen Länder
  graf_holland: { name: 'Graf Dirk', host: 'holland', text: 'Der Graf von Holland schützt die Deiche und die Zölle an den Flussmündungen und will Brabant in die Schranken weisen.', rep: { holland: 15, brabant: -15 } },
  herzog_brabant: { name: 'Herzog Heinrich', host: 'brabant', text: 'Der junge Herzog von Brabant sammelt die Lande zwischen Maas und Schelde und braucht Ritter für seine Fehden.', rep: { brabant: 15, holland: -15 } },
  knut_schweden: { name: 'König Knut Eriksson', host: 'schweden', text: 'Der König der Schweden hält Svealand und Götaland zusammen und misstraut den Dänen an der Grenze.', rep: { schweden: 15, daenen: -10 } },
  sverre: { name: 'König Sverre', host: 'norweger', text: 'Der gebannte König der Birkebeiner kämpft gegen die Bagler und ihre dänischen Freunde.', rep: { norweger: 15, daenen: -10, kirche: -5 } },
  leopold: { name: 'Herzog Leopold', host: 'babenberger', text: 'Der Herzog von Österreich, der König Richard gefangen hielt. Wer ihm dient, dient einem Gebannten, aber einem reichen.', rep: { babenberger: 15, ungarn: -10, sachsen: -10, kirche: -5 } },
  bela: { name: 'König Béla', host: 'ungarn', text: 'Der König von Ungarn und Kroatien sucht Ritter aus dem Westen, die ihm gegen Venedig und die Österreicher dienen.', rep: { ungarn: 15, babenberger: -10, venedig: -10 } },
  berthold: { name: 'Herzog Berthold', host: 'zaehringer', text: 'Der Zähringer gründet Städte, bricht den Trotz des burgundischen Adels und hält Savoyen von der Waadt fern.', rep: { zaehringer: 15, savoyen: -15 } },
  thomas_savoyen: { name: 'Graf Thomas', host: 'savoyen', text: 'Der junge Graf von Savoyen hält die Alpenpässe und will die Waadt.', rep: { savoyen: 15, zaehringer: -15 } },
  lombardenbund: { name: 'den Lombardischen Bund', host: 'lombarden', text: 'Mailand und die Städte des Bundes wählen ihre Herren selbst und halten die Staufer aus der Lombardei.', rep: { lombarden: 15, kaiser: -15 } },
  doge: { name: 'den Dogen von Venedig', host: 'venedig', text: 'Enrico Dandolo will Zara zurück und den Handel der Adria in venezianischer Hand.', rep: { venedig: 15, ungarn: -10, gilde: 5 } },
  tankred: { name: 'König Tankred', host: 'sizilien', text: 'Tankred von Lecce verteidigt sein Königreich gegen den Kaiser. König Richard hat in Messina mit ihm Frieden geschlossen.', rep: { sizilien: 15, kaiser: -15 } },
  alfons_kastilien: { name: 'König Alfons von Kastilien', host: 'kastilien', text: 'König Richards Schwager rüstet zur großen Schlacht gegen die Almohaden.', rep: { kastilien: 15, almohaden: -15, leon: -5 } },
  alfons_leon: { name: 'König Alfons von León', host: 'leon', text: 'Der junge König von León will seinem Vetter von Kastilien die Demütigung heimzahlen.', rep: { leon: 15, kastilien: -10 } },
  alfons_aragon: { name: 'König Alfons von Aragón', host: 'aragon', text: 'Der König von Aragón und Graf von Barcelona, Herr der Provence, ein Freund der Troubadoure.', rep: { aragon: 15, navarra: -10 } },
  sancho_navarra: { name: 'König Sancho von Navarra', host: 'navarra', text: 'Navarra ist klein und von Feinden umgeben, aber König Richard ist sein Schwager.', rep: { navarra: 15, kastilien: -10, sachsen: 5 } },
  sancho_portugal: { name: 'König Sancho von Portugal', host: 'portugal', text: 'Der König von Portugal besiedelt das Land bis an den Tejo und braucht Ritter gegen die Almohaden.', rep: { portugal: 15, almohaden: -15 } },
  kalif: { name: 'den Kalifen al-Mansur', host: 'almohaden', text: 'Der Kalif der Almohaden nimmt auch christliche Ritter in Sold, wenn sie gegen Kastilien reiten.', rep: { almohaden: 15, kastilien: -15, kirche: -10 } },
};
// Nominativ mitten im Satz („In Polen streiten der Herzog von Krakau und Mieszko der Alte …“)
const OATH_NOM = { krakau: 'der Herzog von Krakau', mieszko: 'Mieszko der Alte', gaelen: 'die gälischen Könige', welfen: 'die Welfen',
  lombardenbund: 'der Lombardische Bund', doge: 'der Doge von Venedig', kalif: 'der Kalif al-Mansur' };
export function oathNom(k) { return OATH_NOM[k] || (ALLEGIANCE[k] ? ALLEGIANCE[k].name : ''); }
// Dativ für „huldigt …“, „unterwirft sich …“, „verhandelt mit …“ (Mehrzahl und gebeugte Beiwörter richtig)
const OATH_DAT = { krakau: 'dem Herzog von Krakau', mieszko: 'Mieszko dem Alten', gaelen: 'den gälischen Königen', welfen: 'den Welfen',
  lombardenbund: 'dem Lombardischen Bund', doge: 'dem Dogen von Venedig', kalif: 'dem Kalifen al-Mansur' };
export function oathDat(k) { return OATH_DAT[k] || oathNom(k).replace(/^der /, 'dem ').replace(/^die /, 'der '); }
export const OATH_BY_REALM = { en: ['richard', 'john'], wa: ['richard', 'john'], nd: ['richard', 'philipp'], aq: ['richard', 'philipp'], fr: ['philipp', 'richard'],
  ok: ['philipp', 'richard'], fl: ['philipp', 'richard'], ko: ['philipp'], sc: ['wilhelm', 'richard'], ir: ['john', 'gaelen'], de: ['kaiser', 'welfen'], rh: ['kaiser', 'welfen'],
  dk: ['knut'], pl: ['krakau', 'mieszko'], pr: ['krakau', 'mieszko'],
  nl: ['graf_holland', 'herzog_brabant', 'kaiser'], se: ['knut_schweden'], no: ['sverre'], at: ['leopold', 'kaiser'], ch: ['berthold', 'thomas_savoyen', 'kaiser'],
  hu: ['bela'], it: ['lombardenbund', 'kaiser', 'doge'], si: ['tankred', 'kaiser'], ka: ['alfons_kastilien'], le: ['alfons_leon'], ar: ['alfons_aragon'],
  na: ['sancho_navarra'], pt: ['sancho_portugal'], an: ['kalif'] };
const LAND_NAME = { en: 'England', wa: 'Wales', nd: 'der Normandie', aq: 'Anjou und Aquitanien', fr: 'Frankreich', ok: 'Toulouse und der Provence', fl: 'Flandern', ko: 'Korsika',
  sc: 'Schottland', ir: 'Irland', de: 'dem Reich', rh: 'dem Reichsland', dk: 'Dänemark', pl: 'Polen', pr: 'dem Land der Prußen',
  nl: 'den Niederlanden', se: 'Schweden', no: 'Norwegen', at: 'Österreich', ch: 'Hochburgund und Savoyen', hu: 'Ungarn', it: 'Italien', si: 'Sizilien',
  ka: 'Kastilien', le: 'León', ar: 'Aragón', na: 'Navarra', pt: 'Portugal', an: 'al-Andalus' };
function homeRealm() { const h = castleSite(); return (h && h.realm) || 'en'; }
// Wem du hier schwören kannst (in England Richard oder Johann). In der kleinen Kampagne (G.s.england) hat der Held mit
// Richard das Kreuz genommen: Er schwört nur dem König, eine Wahl gibt es nicht (kampagne.js kgEid).
export function oathChoices() { return G.s && G.s.england ? ['richard'] : OATH_BY_REALM[homeRealm()] || ['richard', 'john']; }
export function oathLand() { return LAND_NAME[homeRealm()] || 'deinem Land'; }
// Ein Herr, der auf einem der beiden Kriegsschauplätze eine Seite ist
export function isWarSide(k) { return THEATER_IDS.some((t) => !!THEATERS[t].sides[k]); }
const SUPPORT = { cost: 250, add: 20, days: 7, men: 40 };

export function war() {
  const w = G.s.war || (G.s.war = {});
  w.morale = w.morale || {};
  w.campaigns = w.campaigns || [];
  w.log = w.log || [];
  w.ended = w.ended || {};
  return w;
}
// Dein Treueid und deine Heerfolge gehören dir allein (G.s.oath, G.s.support). Im Mehrspieler ist der Kriegsstand
// gemeinsam (der Gastgeber rechnet ihn): Dort stehen die Eide der Menschen je Platz in war().oaths ('p:<Grafschaft>' →
// { side, bonus, help }), die der Gastgeber aus ihren Meldungen nachführt (mp.js). So zählen ihre Grafschaften, ihr Ruhm
// und ihre Heerfolge für ihre Seite, und keiner kann über den gemeinsamen Stand mehreren Herren schwören.
export function allegiance() { return (G.s && G.s.oath) || null; }
function ownOathKey() { return G.mp && G.mp.seat ? `p:${G.mp.seat}` : null; }
export function humanOaths() { return war().oaths || {}; }
// Was ein Mensch dem Gastgeber über seinen Eid meldet
export function oathReport() {
  const a = allegiance(), sup = supportActive();
  return a ? { side: a, bonus: Math.min(30, Math.round((G.s.renown || 0) / 8)), help: sup ? { side: sup.side, until: sup.until, add: sup.add } : null } : null;
}
// Ältere Spielstände: Eid und Heerfolge standen im Kriegsstand (nicht beim Gast: dort ist es der Stand des Gastgebers)
function migrateOath() {
  const s = G.s, w = s && s.war;
  if (!w || (G.mp && G.mp.role === 'guest')) return;
  if (s.oath === undefined && w.allegiance) s.oath = w.allegiance;
  if (s.support === undefined && w.support) s.support = w.support;
  delete w.allegiance; delete w.support;
}
export function warLog(text, kind = 'info', loud = true) {
  const w = war();
  w.log.push({ day: G.s.day, text });
  if (w.log.length > 40) w.log.splice(0, w.log.length - 40);
  if (loud) log(text, kind);
}

// ---------------------------------------------------------------- Seiten und Grafschaften
export function theaterOf(site) { return THEATER_IDS.find((t) => THEATERS[t].realms.includes(site.realm)) || null; }
export function theaterSeats(th) { return G.world.sites.filter((s) => SHIRES[s.id] && THEATERS[th].realms.includes(s.realm)); }
// Wem eine Grafschaft im Krieg zählt: der Partei ihres Herrn; deine nur der Seite, der du die Treue geschworen hast
export function sideOfOwner(th, owner) {
  if (owner === 'spieler') { const a = allegiance(); return a && THEATERS[th].sides[a] ? a : null; }
  // Grafschaften der Mitspieler zählen für die Seite, der sie geschworen haben
  if (typeof owner === 'string' && owner.startsWith('p:')) { const h = humanOaths()[owner]; return h && THEATERS[th].sides[h.side] ? h.side : null; }
  return Object.keys(THEATERS[th].sides).find((k) => THEATERS[th].sides[k] === owner) || null;
}
export function sideOfSeat(th, s) { return sideOfOwner(th, shireOwner(s.id)); }
export function sideName(th, side) { return THEATERS[th].names[side]; }
export function sideTitle(th, side) { const n = sideName(th, side); return n[0].toUpperCase() + n.slice(1); }
function goalSeats(th) { const T = THEATERS[th]; return theaterSeats(th).filter((s) => (T.goal ? T.goal.includes(s.id) : true)); }
export function sideColor(th, side) { return FACTIONS[THEATERS[th].sides[side]].color; }
function enemyOf(th, side) { return Object.keys(THEATERS[th].sides).find((k) => k !== side); }

// Stärke einer Seite: Grundstärke, je Grafschaft mehr, Kriegsglück, deine Heerfolge
export function sideStrength(th, side) {
  const T = THEATERS[th], w = war();
  const seats = theaterSeats(th).filter((s) => sideOfSeat(th, s) === side).length;
  let st = T.base[side] + seats * 3 + (w.morale[side] || 0);
  const sup = supportActive();
  if (sup && sup.side === side) st += sup.add;
  if (allegiance() === side) st += Math.min(30, Math.round(G.s.renown / 8));
  // Ruhm und Heerfolge der Mitspieler, die dieser Seite geschworen haben
  const mine = ownOathKey();
  for (const [k, h] of Object.entries(humanOaths())) {
    if (k === mine || !h) continue;
    if (h.side === side) st += Math.max(0, Math.min(30, h.bonus | 0));
    if (h.help && h.help.side === side && h.help.until >= G.s.day) st += Math.max(0, Math.min(20, h.help.add | 0));
  }
  // Die Heere der Heerführer dieser Seite (je 12 Mann ein Punkt)
  st += sideCommanderStrength(th, side);
  return Math.max(10, Math.round(st));
}

// ---------------------------------------------------------------- Feldzüge
// Feldzüge führen seit 0.8.8 die Heerführer (heerfuehrer.js). Feldzüge aus älteren Spielständen kommen noch an.
// Das Heer ist vor der Burg: in deiner Nähe eine echte Belagerung, sonst nach Stärke ausgewürfelt
function resolveCampaign(c) {
  const s = siteById(c.target), th = c.th, T = THEATERS[th];
  if (!s || sideOfSeat(th, s) === c.side || isHomeBase(s) || s.mpHome) return;
  const p = G.s.player;
  if (!G.siege && !G.battle && Math.hypot(s.x - p.x, s.y - p.y) < 100 * MAP_K && startSiege(s, c.army, Math.min(0.8, 0.45 + G.s.day * 0.01))) {
    warLog(`${GROUP_TYPES[c.army].nom} schlägt vor ${s.name} das Lager auf. Die Belagerung beginnt, ganz in deiner Nähe.`, 'bad', false);
    return;
  }
  const A = sideStrength(th, c.side) * rand(0.8, 1.2);
  const foe = enemyOf(th, c.side);
  let won;
  if (isHeld(s)) won = A * 0.9 > holdingDefense(holdingOf(s)) * rand(0.8, 1.2);
  else {
    const D = sideStrength(th, foe) * (s.castleLevel >= 3 ? 1.35 : 1.15) * rand(0.8, 1.2);
    won = Math.random() < Math.max(0.15, Math.min(0.85, 0.4 + ((A - D) / (A + D)) * 0.9));
  }
  const w = war();
  if (won) {
    w.morale[c.side] = (w.morale[c.side] || 0) + 8;
    w.morale[foe] = (w.morale[foe] || 0) - 5;
    takeSeat(s, T.sides[c.side], `${GROUP_TYPES[c.army].nom} hat ${s.name} gestürmt`);
  } else {
    w.morale[c.side] = (w.morale[c.side] || 0) - 6;
    w.morale[foe] = (w.morale[foe] || 0) + 4;
    warLog(`Kriegsnachricht: Vor ${s.name} ist ${GROUP_TYPES[c.army].acc} gescheitert und zieht ab.`, isHeld(s) ? 'good' : 'info');
  }
}

// Eine Burg wechselt im Krieg den Herrn. Deine eigene verlierst du an den Sieger.
export function takeSeat(s, faction, how) {
  if (isHomeBase(s) || s.mpHome) return;
  if (isHeld(s)) { loseHolding(s, `Kriegsnachricht: ${how}! Deine Burg ${s.name} ist verloren, die Grafschaft ${shireName(s.id)} fällt an die ${FACTIONS[faction].short}.`, faction); checkEnds(); return; }
  if (s.faction === faction) return;
  (G.s.siteFaction || (G.s.siteFaction = {}))[s.id] = faction;
  s.faction = faction;
  claimShire(s.id, faction);
  applyHoldings();
  const th = theaterOf(s), side = th && sideOfOwner(th, faction);
  warLog(`Kriegsnachricht: ${how}. ${s.name} und die Grafschaft ${shireName(s.id)} fallen an ${side ? sideName(th, side) : `die ${FACTIONS[faction].short}`}.`, allegiance() && side === allegiance() ? 'good' : 'info');
  checkEnds();
}

// Eine echte Belagerung in deiner Nähe ist zu Ende (siege.js): Fällt eine Grafschaftsburg, wechselt sie den Herrn
export function seatSiegeOver(s, army, how) {
  if (!SHIRES[s.id] || s.type !== 'burg' || !army || !army.faction) return;
  const th = theaterOf(s), side = th && sideOfOwner(th, army.faction), w = war();
  if (side) {
    const foe = enemyOf(th, side);
    w.morale[side] = (w.morale[side] || 0) + (how === 'gefallen' ? 8 : -6);
    w.morale[foe] = (w.morale[foe] || 0) + (how === 'gefallen' ? -5 : 4);
  }
  if (how === 'gefallen' && !isHeld(s) && army.faction !== s.faction) takeSeat(s, army.faction, `${GROUP_TYPES[army.type].nom} hat ${s.name} gestürmt`);
}

// Feldschlachten verschieben das Kriegsglück (units.js)
export function armyVictory(g) {
  if (!g || !g.faction) return;
  const p = G.s.player, here = G.world.sites.reduce((a, s) => (!a || Math.hypot(s.x - g.x, s.y - g.y) < Math.hypot(a.x - g.x, a.y - g.y) ? s : a), null);
  const th = here && theaterOf(here), side = th && sideOfOwner(th, g.faction);
  if (!side) return;
  const w = war(), foe = enemyOf(th, side);
  w.morale[side] = (w.morale[side] || 0) + 12;
  w.morale[foe] = (w.morale[foe] || 0) - 8;
  const c = cmdOfGroup(g), who = c ? `${cmdName(c)} (${GROUP_TYPES[g.type].nom})` : GROUP_TYPES[g.type].nom;
  warLog(`Kriegsnachricht: ${who} hat bei ${here.name} eine Feldschlacht gewonnen. Das Kriegsglück spricht für ${sideName(th, side)}.`, 'info', Math.hypot(g.x - p.x, g.y - p.y) > 70);
}

// ---------------------------------------------------------------- Deine Rolle
// satz: eigene Meldung statt der üblichen (kleine Kampagne: der erneuerte Eid von Akkon, sonst stünden zwei Eide da)
export function swearTo(side, satz) {
  const old = allegiance();
  if (!ALLEGIANCE[side] || old === side || !oathChoices().includes(side)) return false;
  if (old) {
    addRenown(-20);
    for (const [f, v] of Object.entries(ALLEGIANCE[old].rep)) if (v > 0) changeRep(f, -30);
    log(`Du brichst deinen Eid gegenüber ${ALLEGIANCE[old].name}. Eidbrecher sieht man nicht gern.`, 'bad');
  }
  G.s.oath = side;
  // Wer den Eid bricht, dessen Heerfolge für die alte Seite endet
  if (G.s.support && G.s.support.side !== side) G.s.support = null;
  for (const [f, v] of Object.entries(ALLEGIANCE[side].rep)) changeRep(f, v);
  if (G.onOath) G.onOath(side);
  warLog(satz || (isWarSide(side) ? `Du schwörst ${ALLEGIANCE[side].name} den Treueid. Deine Grafschaften zählen für seine Seite, und seine Feinde sind jetzt die deinen.`
    : `Du schwörst ${ALLEGIANCE[side].name} den Treueid. Seine Leute sehen dich jetzt gern, und seine Feinde sind die deinen.`), 'gold');
  G.shireTint = null;
  checkEnds();
  return true;
}
export function supportCost() { return SUPPORT.cost; }
export function supportActive() { const s = G.s && G.s.support; return s && s.until >= G.s.day ? s : null; }
// Heerfolge: Söldner für deine Seite, eine Woche lang stärker
export function sendSupport() {
  const side = allegiance();
  if (!side) { log('Erst musst du einer Seite die Treue schwören.', 'bad'); return false; }
  if (supportActive()) { log('Deine Männer stehen schon im Feld.', 'bad'); return false; }
  if (G.s.gold < SUPPORT.cost) { log('Nicht genug Gold.', 'bad'); return false; }
  G.s.gold -= SUPPORT.cost;
  addRenown(3);
  for (const [f, v] of Object.entries(ALLEGIANCE[side].rep)) if (v > 0) changeRep(f, 3);
  // Abseits der Kriegsschauplätze stoßen die Söldner zu den Heerführern deines Herrn (der Gastgeber rechnet sie)
  if (!isWarSide(side)) {
    G.s.support = { side, until: G.s.day + SUPPORT.days, add: 0 };
    const host = ALLEGIANCE[side].host;
    if (G.mp && G.mp.role === 'guest') mpCommand('heerfolge', { host, men: SUPPORT.men }); else if (G.cmdReinforce) G.cmdReinforce(host, SUPPORT.men);
    warLog(`Du schickst ${ALLEGIANCE[side].name} Söldner und Gold: ${SUPPORT.men} Mann stoßen zu seinen Heerführern.`, 'good');
    return true;
  }
  G.s.support = { side, until: G.s.day + SUPPORT.days, add: SUPPORT.add };
  if (G.onOath) G.onOath(side);
  warLog(`Du schickst ${ALLEGIANCE[side].name} Söldner und Gold: Eine Woche lang kämpft seine Seite stärker (+${SUPPORT.add}).`, 'good');
  return true;
}

// ---------------------------------------------------------------- Kriegsziele
// Wer den Kriegsschauplatz geeint hat (alle Grafschaften des Ziels), sonst null
export function theaterWinner(th) {
  const seats = goalSeats(th);
  if (!seats.length) return null;
  const sides = new Set(seats.map((s) => sideOfSeat(th, s)));
  return sides.size === 1 && [...sides][0] ? [...sides][0] : null;
}
export function goalProgress(th, side) {
  const seats = goalSeats(th);
  return { have: seats.filter((s) => sideOfSeat(th, s) === side).length, of: seats.length };
}
const END_TEXT = {
  england: {
    richard: 'England ist geeint! Keine Burg hält mehr zu Prinz Johann. König Richard reitet in Westminster ein, und der Chronist schreibt deinen Namen unter die seiner Getreuen.',
    john: 'Prinz Johann hält alle Burgen Englands. Richards Getreue sind zerstreut, und Johann lässt sich in London als Herr des Reiches feiern.',
  },
  normandie: {
    richard: 'Die Normandie und die Touraine sind zurückgewonnen! Von Caen bis Gisors und in Chinon und Loches weht das Banner des Herzogs, Philipp ist hinter den Vexin zurückgeworfen.',
    philipp: 'Die Normandie und die Touraine sind an Frankreich gefallen. König Philipp hält Caen, Falaise, Évreux und Chinon mit dem Schatz der Plantagenets, und Rouen öffnet ihm die Tore.',
  },
};
// Ein Kriegsschauplatz gilt als entschieden, wenn eine Seite alle Burgen des Ziels hält. Der Stand zu Spielbeginn
// (Johann hält ganz England) zählt nicht: Erst wer etwas erobert hat, kann siegen. Für Johanns Sieg musst du ihm
// selbst mindestens zwei Grafschaften erobert haben.
function checkEnds() {
  const w = war();
  if (!w.unified) { w.unified = {}; for (const th of THEATER_IDS) w.unified[th] = theaterWinner(th); return; }
  for (const th of THEATER_IDS) {
    const win = theaterWinner(th);
    if (win === w.unified[th]) continue;
    w.unified[th] = win;
    if (!win) continue;
    const a = allegiance();
    const ownHere = goalSeats(th).filter((s) => shireOwner(s.id) === 'spieler').length;
    const mine = !!a && win === a && (a !== 'john' || ownHere >= 2);
    w.ended[th] = win;
    warLog(END_TEXT[th][win], mine ? 'gold' : win === a ? 'good' : 'bad');
    if (mine) addRenown(th === 'england' ? 100 : 60);
    if (G.onWarEnd) G.onWarEnd(th, win, mine);
  }
}
export function warEnded(th) { return war().ended[th] || null; }
// Beim Start und nach dem Laden: Ausgangslage merken (zählt nicht als Sieg)
export function initWar() { war(); migrateOath(); checkEnds(); }

// ---------------------------------------------------------------- Tageswechsel
export function dailyWar() {
  const w = war();
  // Kriegsglück verblasst langsam
  for (const k of Object.keys(w.morale)) { w.morale[k] = Math.round(w.morale[k] * 0.9); if (!w.morale[k]) delete w.morale[k]; }
  if (G.s.support && G.s.support.until < G.s.day) G.s.support = null;
  // Heere, die angekommen sind
  for (const c of [...w.campaigns]) {
    if (G.s.day < c.arrive) continue;
    w.campaigns = w.campaigns.filter((x) => x !== c);
    resolveCampaign(c);
  }
  // Neue Feldzüge beginnen die Heerführer (heerfuehrer.js, dailyCommanders)
  checkEnds();
}

// Für die Karte: Heere unterwegs als Pfeile (Ausgangsburg → Ziel), Fortschritt nach Tagen
export function campaignArrows() {
  return war().campaigns.map((c) => {
    const t = siteById(c.target), f = c.from ? siteById(c.from) : null;
    if (!t) return null;
    const k = Math.max(0, Math.min(1, (G.s.day - c.day0 + G.s.time / DAY_LEN) / Math.max(1, c.arrive - c.day0)));
    return { from: f || { x: t.x - 30, y: t.y - 30 }, to: t, k, color: sideColor(c.th, c.side), c };
  }).filter(Boolean);
}
