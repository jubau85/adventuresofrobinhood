// Boten auf der Burg: Wer eine Weile nichts zu tun hat (kein Auftrag, kein Kampf, keine Belagerung), bekommt Besuch.
// Ein Bote reitet vor das Burgtor und bringt Angebote in drei Arten:
// - Partei: Eine Partei in deiner Nähe (die, der du geschworen hast, sonst die, bei der du am besten stehst) bittet um
//   einen Dienst. Mehr Ansehen als am Aushang, dazu etwas Ruhm: So steigst du in ihrer Gunst bis zum Bündnis.
// - Ruhm: Ein Dorf oder Kloster in der Nähe ruft um Hilfe gegen Räuber. Wenig Gold, viel Ruhm.
// - Heimlich: Ein Mann ohne Wappen bietet dunkle Geschäfte an (Steuerkasse überfallen, einen unbequemen Ritter beseitigen,
//   Schmuggelware, gefälschte Briefe). Viel Gold, kein Ansehen, und es kann herauskommen.
// Die Angebote stehen unter Aufträge (J) und im Rittersaal der Burg, drei Tage lang. Angenommen wird über acceptQuest wie
// am Aushang (Bande, Mehrspieler-Befehl an den Gastgeber, Frist). Daneben kommt alle vier Tage ein Bote, wenn du weniger
// als zwei Aufträge hast. Im Mehrspieler hat jeder Mensch seine eigenen Boten; die Figur am Tor stellt nur, wer die Gruppen
// rechnet (Einzelspiel und Gastgeber). In der kleinen Kampagne kommen sie erst nach der Lehrzeit (G.kampagneBotenSperre).
import { G, log, homeName } from './state.js';
import { FACTIONS, GOODS, GROUP_TYPES, NPC_TYPES, DAY_LEN } from './data.js';
import { randInt, pick } from './rng.js';
import { spawnGroup, removeGroup } from './units.js';
import { siteById } from './economy.js';
import { makeQuest, acceptQuest, ALLY_AT, isHostileFaction } from './politics.js';
import { castleSite } from './castle.js';
import { ringR } from './plots.js';
import { allegiance, ALLEGIANCE } from './war.js';

const BOTEN_TAGE = 3;                 // so lange wartet ein Angebot
const BOTEN_RUHE_ERST = 75, BOTEN_RUHE = 150;   // Sekunden Spielzeit ohne Beschäftigung bis zum Boten
const BOTEN_ABSTAND = 4;              // spätestens alle vier Tage einer, wenn wenig zu tun ist
export const BOTEN_ART = {
  partei: { name: 'Dienst für eine Partei', kurz: 'Partei' },
  ruhm: { name: 'Hilferuf', kurz: 'Ruhm' },
  dunkel: { name: 'Heimliches Angebot', kurz: 'Heimlich' },
};

NPC_TYPES.burgbote = { cls: 'zivil', name: 'Bote', eq: { pferd: 'zelter' }, lv: [1, 1], look: 'buerger' };
GROUP_TYPES.botenbesuch = {
  name: 'Bote', nom: 'Ein Bote', acc: 'einen Boten', pl: false, faction: null,
  members: [['burgbote', 1, 1]], gold: [0, 0], renown: 0, count: 0, spawn: 'route', speed: 1,
};

function boten() {
  const s = G.s;
  if (!s.boten) s.boten = { ruhe: 0, seq: 0, last: s.day || 0, lastT: -1e9, angebote: [], nq: 0, erst: true };
  return s.boten;
}
export function botenAngebote() { return (G.s && G.s.boten && G.s.boten.angebote) || []; }

const btJetzt = () => G.s.day * DAY_LEN + G.s.time;
const btSperre = () => !!(G.kampagneBotenSperre && G.kampagneBotenSperre());
const btGast = () => !!(G.mp && G.mp.role === 'guest');
const btDist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Eigene Nummern, damit sie nicht mit den Aushängen kollidieren (im Mehrspieler kommen die vom Gastgeber)
function btId(B) {
  const seat = G.mp && G.mp.seat ? String(G.mp.seat) : '';
  let h = 0; for (const c of seat) h = (h * 31 + c.charCodeAt(0)) % 89;
  return 5e6 + h * 1e5 + (B.seq++ % 1e5);
}

// Die Partei, die dich ruft: die deines Eides, sonst die, bei der du in der Gegend am besten stehst
function btParteiOrt(home) {
  const near = G.world.sites.filter((s) => s.faction && s.type !== 'spieler' && s.lord !== 'spieler' && s.type !== 'einsiedelei' && s.type !== 'lager'
    && s.land === home.land && G.s.towns[s.id] && btDist(s, home) < 420 && s.id !== home.id);
  if (!near.length) return null;
  const a = allegiance(), eid = a && ALLEGIANCE[a] && Object.entries(ALLEGIANCE[a].rep).find(([, v]) => v > 0);
  let f = eid && near.some((s) => s.faction === eid[0]) ? eid[0] : null;
  if (!f) {
    const fs = [...new Set(near.map((s) => s.faction))].filter((x) => x !== 'waldleute' && !isHostileFaction(x));
    fs.sort((x, y) => (G.s.rep[y] ?? 0) - (G.s.rep[x] ?? 0) + (Math.random() - 0.5) * 6);
    f = fs[0];
  }
  if (!f) return null;
  const big = near.filter((s) => s.faction === f && ['burg', 'stadt', 'abtei', 'halle'].includes(s.type));
  const pool = (big.length ? big : near.filter((s) => s.faction === f)).sort((x, y) => btDist(x, home) - btDist(y, home));
  return pool.length ? pool[Math.min(pool.length - 1, randInt(0, 2))] : null;
}
function btNaheOrt(home, typen, r) {
  const pool = G.world.sites.filter((s) => s.faction && typen.includes(s.type) && s.lord !== 'spieler' && s.land === home.land && G.s.towns[s.id]
    && s.id !== home.id && btDist(s, home) < r && !isHostileFaction(s.faction)).sort((x, y) => btDist(x, home) - btDist(y, home));
  return pool.length ? pool[Math.min(pool.length - 1, randInt(0, 3))] : null;
}

function btAuftrag(kat, home) {
  const B = boten();
  let q = null;
  if (kat === 'partei') {
    const site = btParteiOrt(home);
    if (!site) return null;
    const F = FACTIONS[site.faction];
    q = makeQuest(site, pick(['kopfgeld', 'banditen', 'bote', 'raubgut']));
    q.reward.rep = Math.round(q.reward.rep * 1.6) + 3; q.reward.renown += 1;
    const rep = G.s.rep[site.faction] ?? 0;
    q.title = `Für die ${F.short}: ${q.title}`;
    q.desc = `Ein Bote im Rock der ${F.short} bringt ein gesiegeltes Schreiben aus ${site.name}. ${q.desc} Wer ihnen so dient, steigt in ihrer Gunst (jetzt ${rep}, verbündet ab ${ALLY_AT}).`;
  } else if (kat === 'ruhm') {
    const site = btNaheOrt(home, ['dorf', 'abtei', 'markt', 'mine'], 260);
    if (!site) return null;
    q = makeQuest(site, pick(['banditen', 'kopfgeld', 'raubgut']));
    q.reward.renown = q.reward.renown * 2 + 2; q.reward.gold = Math.round(q.reward.gold * 0.7);
    const wer = site.type === 'abtei' ? 'Ein junger Mönch' : site.type === 'mine' ? 'Ein Knappe aus der Grube' : 'Ein Bauernbursche';
    q.desc = `${wer} aus ${site.name} kommt atemlos auf deine Burg: ${q.desc} Man wird sich lange erzählen, wer da geholfen hat.`;
  } else {
    const site = btNaheOrt(home, ['stadt', 'markt', 'dorf'], 300);
    if (!site) return null;
    const art = pick(['ueberfall', 'kopfgeld', 'lieferung', 'bote']);
    const opfer = site.faction;
    if (art === 'lieferung') {
      q = makeQuest(site, 'banditen');
      const waren = ['wein', 'tuch', 'salz', 'gewuerze', 'seide', 'pelze', 'wachs', 'met'].filter((g) => GOODS[g]);
      const g = pick(waren), qty = GOODS[g].base >= 60 ? randInt(3, 5) : randInt(5, 9);
      Object.assign(q, { type: 'lieferung', good: g, qty, days: 6 });
      q.reward = { gold: Math.round(qty * GOODS[g].base * 2 + 40), rep: 0, renown: 0 };
      q.title = `Heimlich: ${qty} ${GOODS[g].name} am Zoll vorbei`;
      q.desc = `Ein Mann ohne Wappen, den Hut tief im Gesicht, flüstert dir zu: Der Wirt in ${site.name} kauft ${qty} ${GOODS[g].name}, ohne nach Zoll und Herkunft zu fragen, und zahlt das Doppelte. Bring die Ware hin.`;
      q.risiko = { p: 0.25, f: opfer, rep: -6, text: `Die Zöllner von ${site.name} haben Wind von deinem Schmuggel bekommen.` };
    } else if (art === 'bote') {
      q = makeQuest(site, 'bote');
      const ziel = siteById(q.target);
      q.reward = { gold: Math.round(q.reward.gold * 1.8 + 30), rep: 0, renown: 0 };
      q.title = `Heimlich: Ein gefälschter Brief nach ${ziel.name}`;
      q.desc = `Ein Schreiber mit tintigen Fingern hat ein Siegel nachgeschnitten. Bring den Brief nach ${ziel.name}, als käme er von einem Herrn, der davon nichts weiß. Abgeben kannst du ihn dort im Fenster des Ortes (E); den Lohn zahlt dir ein Mittelsmann, sobald der Brief übergeben ist.`;
      q.antwort = false;
      q.risiko = { p: 0.3, f: ziel.faction || opfer, rep: -6, text: `In ${ziel.name} ist man der Fälschung auf die Spur gekommen, und dein Name fällt.` };
    } else if (art === 'kopfgeld') {
      q = makeQuest(site, 'kopfgeld');
      const ritter = q.chief.split(' ')[0];
      q.reward = { gold: Math.round(q.reward.gold * 1.7), rep: 0, renown: 0 };
      q.title = `Heimlich: Ritter ${ritter} soll verschwinden`;
      q.desc = `Ein Herr, dessen Namen der Bote nicht nennt, will einen Ritter loswerden, der ihm Land bei ${site.name} streitig macht. ${q.chief} reitet dort mit seinen Knechten. Kein Wappen, kein Wort darüber; das Geld liegt in ${site.name} bereit.`;
      q.risiko = { p: 0.35, f: opfer, rep: -8, ruhm: 2, text: `Man munkelt, wer ${q.chief} erschlagen hat. Dein Name fällt.` };
    } else {
      q = makeQuest(site, 'ueberfall');
      q.reward = { gold: Math.round(q.reward.gold * 1.8 + 40), rep: 0, renown: 0 };
      q.title = 'Heimlich: Die Steuerkasse erleichtern';
      q.desc = `Ein Mann ohne Wappen, der nach Stall und Wein riecht: Der Steuereintreiber ist mit seiner Wache bei ${site.name} unterwegs. Nimm ihm die Kasse ab; in der Schenke von ${site.name} zahlt man dir ein gutes Drittel, und keiner fragt, woher.`;
      q.risiko = { p: 0.3, f: opfer, rep: -6, text: 'Ein Wachmann hat dich erkannt.' };
    }
    q.faction = null; q.heimlich = true;
  }
  if (!q) return null;
  q.id = btId(B); q.bote = kat; q.created = G.s.day;
  return q;
}

// Ein Bote kommt: füllt fehlende Arten auf (je Art höchstens ein Angebot)
export function botenKommen(grund = '') {
  const home = castleSite();
  if (!home || !G.world) return 0;
  const B = boten();
  const neu = [];
  for (const kat of Object.keys(BOTEN_ART)) {
    if (B.angebote.some((a) => a.kat === kat)) continue;
    let q = null;
    try { q = btAuftrag(kat, home); } catch (e) { if (G.plog) G.plog('fehler', `Bote ${kat}: ${e.message}`); }
    if (q) { B.angebote.push({ kat, q, bis: G.s.day + BOTEN_TAGE }); neu.push(q); }
  }
  B.ruhe = 0; B.last = G.s.day; B.lastT = btJetzt();
  if (!neu.length) return 0;
  B.erst = false;
  const t = neu.map((q) => `„${q.title}“`).join(', ');
  log(`Ein Bote ist auf ${homeName()} eingetroffen${grund}: ${t}. Anzunehmen unter Aufträge (J) oder im Rittersaal.`, 'gold');
  if (G.onKunde) G.onKunde(`Ein Bote auf ${homeName()}`, `${neu.length === 1 ? 'Ein Angebot wartet' : `${neu.length} Angebote warten`} auf dich: ${t}. Unter Aufträge (J) kannst du annehmen.`);
  if (G.sfx) G.sfx('PFD-005', 0.8);
  btFigur(true);
  return neu.length;
}

export function botenAnnehmen(id) {
  const B = boten(), i = B.angebote.findIndex((a) => a.q.id === Number(id));
  if (i < 0) return false;
  const a = B.angebote[i], q = a.q;
  if (G.s.quests.length >= 6) { log('Du hast schon zu viele Aufträge angenommen.', 'bad'); return false; }
  const town = G.s.towns[q.from];
  if (!town || !siteById(q.from)) { B.angebote.splice(i, 1); return false; }
  town.quests.push(q);
  acceptQuest(q.from, q.id);
  town.quests = town.quests.filter((x) => x !== q);
  if (!G.s.quests.includes(q)) return false;
  B.angebote.splice(i, 1);
  B.nq = G.s.quests.length;
  btFigur(false);
  return true;
}

export function botenAblehnen(id) {
  const B = boten(), i = B.angebote.findIndex((a) => a.q.id === Number(id));
  if (i < 0) return;
  const a = B.angebote[i];
  B.angebote.splice(i, 1);
  log(a.kat === 'dunkel' ? 'Der Mann ohne Wappen zuckt die Schultern und verschwindet im Gedränge.' : `Du schickst den Boten mit einer höflichen Absage zurück (${a.q.title}).`);
  btFigur(false);
}

// Die Figur vor dem Tor: da, solange Angebote warten (nur wer die Gruppen rechnet)
function btFigur(neu) {
  if (btGast() || !G.groups) return;
  const da = G.groups.filter((g) => g.type === 'botenbesuch');
  if (!botenAngebote().length) { for (const g of da) removeGroup(g); return; }
  const home = castleSite();
  if (!home) return;
  const R = ringR() || 4, spot = { x: home.x + 1.2, y: home.y + R + 1.6 };
  let g = da[0];
  for (const x of da.slice(1)) removeGroup(x);
  // Neu gestellt wird er, wenn er gerade ankommt oder du in die Nähe kommst (fern der Burg räumt units.js Gruppen ab)
  const p = G.s.player, nah = p && Math.hypot(p.x - home.x, p.y - home.y) < 60;
  if (!g && (neu || nah)) {
    g = spawnGroup('botenbesuch', { pos: spot, scale: 1 });
    if (!g) return;
    for (const m of g.members) { m.own = false; m.name = 'Bote'; }
  }
  if (g) { g.wait = 99999; g.path = null; g.forced = null; g.questId = null; }
}
let btFigT = 0;

// Läuft mit der Uhr (sim.js updateTime): Ruhe zählen, Bote schicken
export function botenTick(dt) {
  if (!G.s || !G.world || G.s.testfeld || G.s.captive) return;
  const B = boten();
  if ((btFigT -= dt) <= 0) { btFigT = 5; btFigur(false); }
  // Kleine Kampagne: In der Lehrzeit kommt kein Bote (kampagne.js), die Ruhe zählt erst ab dem offenen Spiel
  if (btSperre()) { B.ruhe = 0; B.nq = G.s.quests.length; return; }
  const nq = G.s.quests.length;
  if (nq > B.nq) B.ruhe = 0;
  B.nq = nq;
  const busy = G.bb || G.siege || G.tour || G.exec || !castleSite();
  if (busy) { B.ruhe = Math.max(0, B.ruhe - dt); return; }
  const rate = nq === 0 ? 1 : nq === 1 ? 0.3 : 0;
  B.ruhe += dt * rate;
  const schwelle = B.erst ? BOTEN_RUHE_ERST : BOTEN_RUHE;
  if (B.ruhe >= schwelle && B.angebote.length < 3 && btJetzt() - B.lastT >= 120) botenKommen();
}

export function dailyBoten() {
  if (!G.s || !G.world || G.s.testfeld) return;
  const B = boten();
  const vorher = B.angebote.length;
  B.angebote = B.angebote.filter((a) => a.bis >= G.s.day && siteById(a.q.from));
  if (vorher && !B.angebote.length) log('Die Boten auf deiner Burg haben nicht länger gewartet und sind weitergeritten.', 'info');
  if (btSperre()) B.last = G.s.day;
  else if (!B.angebote.length && G.s.quests.length < 2 && G.s.day - B.last >= BOTEN_ABSTAND && !G.s.captive && !G.siege) botenKommen();
  btFigur(false);
}

if (typeof window !== 'undefined') window.__ritterBoten = { botenKommen, botenAnnehmen, botenAblehnen, botenTick, dailyBoten, botenAngebote, boten };
