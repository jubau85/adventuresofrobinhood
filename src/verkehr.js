// Verkehr auf den Wegen und die Steuern des Vogts.
// - In der Nähe jedes Helden ist etwas los: Bauern fahren mit dem Karren zum Markt, Pilger ziehen zu Abteien und
//   Kathedralen, Händlerzüge kommen vorbei. Diese Gruppen entstehen außer Sicht auf einer Straße und verschwinden
//   wieder, wenn kein Held in der Nähe ist (der Gastgeber rechnet sie für alle, wie die übrigen Gruppen).
// - Ab und zu lauern Wegelagerer ihnen auf. Wer die Reisenden rettet, bekommt Dank, Ansehen und ein wenig Ruhm.
// - Der Steuereintreiber kommt nicht mehr täglich: Die Abgaben an den Vogt werden angeschrieben (castle.js), und
//   einmal im Vierteljahr kommt sein Steuereintreiber mit Wache und Geldtruhe vor das Tor. Danach bringt er die Truhe
//   nach London. Jede Partei hat ihre eigenen Steuereintreiber: Sie ziehen nur durch die Grafschaften ihrer Partei und
//   bringen die Truhen in deren Hauptstadt (TAX_CAPITALS: London, Rouen, Chinon und Dublin für Johann und das
//   normannische Aufgebot, Paris, Trifels, Braunschweig, Roskilde, Krakau, Posen, Edinburgh, Limerick ...). Wer sie
//   überfällt, hat die Truhe.
// - Kleine Kampagne (kampagne.js): Der Steuereintreiber des Vogts kommt erst, wenn die Holzburg steht (Kapitel „Der
//   Steuereintreiber“, G.kampagneSteuerSperre), dann mit einer eigenen Forderung (G.kgSteuerSenden). Den Steuerzug
//   überfällst du danach mit Robert Locksleys Leuten an der Straße (G.kgLauer, Gruppe steuer_lauer).
import { G, log, homeName, addHook } from './state.js';
import { GROUP_TYPES, DAYS_PER_SEASON, LAND_GOODS, GOODS, FACTIONS, T, MAP_S } from './data.js';
import { spawnGroup, removeGroup, humanDist, provokeGroup, hinterMauern } from './units.js';
import { siteById, cargoFree, addCargo } from './economy.js';
import { landAt, isWalkable } from './world.js';
import { changeRep, addRenown, isAlly, rewardQuest } from './politics.js';
import { castleSite } from './castle.js';
import { SHIRES, HOME_SHIRE, shireOwner, shireTax, ownsHomeShire, shireOfSite } from './shires.js';
import { ringR } from './plots.js';
import { wegSchutzAt } from './strassen.js';
import { confirmDialog } from './ui.js';

const verkehrGast = () => !!(G.mp && G.mp.role === 'guest');
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------- Verkehr in der Nähe der Helden
const LOCAL_WANT = 5;              // so viele Reisegruppen je Held im Umkreis (mehr stauen sich in den Toren)
const LOCAL_R = 95;                // Umkreis, in dem sie gezählt werden
const LOCAL_TYPES = [['bauern', 0.5], ['pilger', 0.2], ['haendler', 0.3]];
let tickT = 0, ambushT = 70;

// Wo die Helden sind (du und, beim Gastgeber, die Helden der Mitspieler)
function heroSpots() {
  const out = [];
  const p = G.s.player;
  if (p && !p.dead && !G.s.abroad) out.push(p);
  for (const o of G.remoteUnits || []) if (!o.dead && o.rk === 'held') out.push(o);
  return out;
}

// Ein Straßenfeld außer Sicht, aber nicht zu weit weg, auf derselben Landmasse
function roadSpot(h) {
  const W = G.world, N = W.N, land = landAt(W, h.x, h.y);
  for (let k = 0; k < 120; k++) {
    const a = Math.random() * Math.PI * 2, r = rnd(34, 70);
    const x = Math.floor(h.x + Math.cos(a) * r), y = Math.floor(h.y + Math.sin(a) * r);
    if (x < 3 || y < 3 || x >= N - 3 || y >= N - 3) continue;
    const i = y * N + x;
    if (W.tiles[i] !== T.ROAD || W.landId[i] !== land) continue;
    if (humanDist(x + 0.5, y + 0.5) < 30) continue;
    return { x: x + 0.5, y: y + 0.5 };
  }
  return null;
}

function spawnLocal(h) {
  const pos = roadSpot(h);
  if (!pos) return null;
  let r = Math.random(), type = 'bauern';
  for (const [t, w] of LOCAL_TYPES) { if (r < w) { type = t; break; } r -= w; }
  const g = spawnGroup(type, { pos });
  if (!g) return null;
  g.local = true;
  g.wait = rnd(0, 1.5);
  if (type === 'bauern') {
    // Was auf dem Karren liegt: was die Gegend erzeugt
    const near = G.world.sites.filter((s) => s.produces && Math.hypot(s.x - pos.x, s.y - pos.y) < 60);
    const prod = near.flatMap((s) => s.produces).filter((x) => LAND_GOODS.includes(x) && GOODS[x].base <= 20);
    g.load = { good: prod.length ? pickOne(prod) : pickOne(['getreide', 'wolle', 'fleisch', 'bier']), n: Math.round(rnd(5, 12)) };
  }
  return g;
}

function trafficTick(dt) {
  // Im Testfeld (main.js) kein Verkehr: Händler und Pilger liefen sonst mitten durch die Probe
  if (!G.started || verkehrGast() || !G.world || G.s.testfeld) return;
  tickT -= dt; ambushT -= dt;
  if (tickT > 0) return;
  tickT = 2.5;
  escortTick(); lauerTick();
  const heroes = heroSpots();
  // Wer weit weg von allen Helden ist (oder angekommen und außer Sicht), verschwindet
  for (const g of [...G.groups]) {
    if (!g.local || g.engaged || g.feud || !g.members.length) continue;
    const d = humanDist(g.x, g.y);
    // Angekommen: Sie gehen in ein Haus, sobald keiner hinsieht, spätestens nach einer Weile; zurück durchs Tor fahren sie
    // nicht, sonst stauen sie sich dort mit denen, die hineinwollen
    if (d > 115 || (g.arrived && (d > 26 || (g.leaveT != null && G.time > g.leaveT)))) removeGroup(g);
  }
  // Fehlende Reisende ergänzen, höchstens eine Gruppe je Held und Runde; während einer Schlacht kommt niemand des Weges
  if (G.bb) return;
  for (const h of heroes) {
    const have = G.groups.filter((g) => g.local && g.members.length && Math.hypot(g.x - h.x, g.y - h.y) < LOCAL_R).length;
    if (have < LOCAL_WANT) spawnLocal(h);
  }
  // Ab und zu: Wegelagerer lauern Reisenden in der Nähe auf
  if (ambushT <= 0) {
    ambushT = rnd(80, 160);
    if (Math.random() < 0.6) wegAmbush();
  }
}
G.trafficTick = trafficTick;

function wegAmbush() {
  const victims = G.groups.filter((g) => g.local && !g.feud && !g.engaged && g.members.length && (g.type === 'bauern' || g.type === 'pilger' || g.type === 'haendler')
    && humanDist(g.x, g.y) > 16 && humanDist(g.x, g.y) < 42);
  if (!victims.length) return;
  const v = pickOne(victims);
  // In ummauerten Städten und Burgen lauert niemand (F9)
  if (hinterMauern(v.x, v.y)) return;
  // Auf ausgebauten Straßen deiner Grafschaften (strassen.js) lauert seltener jemand
  if (Math.random() > wegSchutzAt(v.x, v.y)) return;
  const b = spawnGroup('banditen', { near: { x: v.x, y: v.y, r: 6, rMin: 3 } });
  if (!b) return;
  b.ambushOf = v.id;
  b.wait = 0;
  b.path = null;
}

// ---------------------------------------------------------------- Ankunft und Ende einer Gruppe
addHook('onGroupArrive', (g) => {
  if (g.taxRun) { taxArrive(g); return true; }
  if (g.escort) { escortArrive(g); return true; }
  if (g.local) {
    g.arrived = true;
    // Angekommen: ins Tor und weg, wenn niemand hinsieht; sonst bleiben sie eine Weile stehen
    if (humanDist(g.x, g.y) > 26) removeGroup(g);
    else { g.wait = 99999; g.leaveT = G.time + rnd(20, 40); }
    return true;
  }
  return false;
});

addHook('onGroupDestroyed', (g) => {
  // Kleine Kampagne: der Steuerzug, den du mit Robert Locksley überfällst (G.kgLauer)
  if (g.kgLauer && G.kampagneLauerSieg) G.kampagneLauerSieg(g);
  // F12: Der erste Steuereintreiber der Kampagne fällt, bevor er an deinem Tor ist: Die Geschichte geht trotzdem weiter
  if (g.kgSteuer && G.kampagneSteuerUeberfall) G.kampagneSteuerUeberfall(g);
  // Die Geldtruhe des Steuereintreibers
  if (g.chest && !(g.lastKiller && g.lastKiller.team === 'remote')) {
    G.s.gold += g.chest;
    G.s.taxLoot = (G.s.taxLoot || 0) + g.chest;
    const C = capOf(g), f = g.faction || (GROUP_TYPES[g.type] || {}).faction;
    log(`In der Geldtruhe des Steuereintreibers liegen ${g.chest} Gold${g.chestFrom ? ` aus ${g.chestFrom}` : ''}! ${f === 'normannen' && (!C || C.id === 'london') ? 'Prinz Johns Vogt wird toben.' : `In ${C ? C.name : 'der Hauptstadt'} wird man toben.`}`, 'gold');
  }
  // Wegelagerer, die gerade Reisende überfielen: Die Reisenden danken dir
  const victim = g.feud && g.feud.members && g.feud.members.length ? g.feud : g.ambushOf ? G.groups.find((o) => o.id === g.ambushOf && o.members.length) : null;
  if (victim && victim.escort) log(victim.type === 'pilger' ? 'Die Pilger danken Gott und dir und ziehen weiter.' : 'Der Kaufmann atmet auf, und der Zug zieht weiter.', 'good');
  else if (victim && GROUP_TYPES[victim.type] && (GROUP_TYPES[victim.type].civil || victim.type === 'haendler')) thank(victim);
});

// ---------------------------------------------------------------- Geleitschutz und Lauer (Aufträge, politics.js)
// Ein Händlerzug oder eine Schar Pilger, die du in einen Ort in der Nähe geleitest: Sie warten vor dem Ort, bis du bei
// ihnen bist, und ziehen nur weiter, solange du in der Nähe bleibst. Unterwegs lauern ihnen ein- oder zweimal
// Wegelagerer auf. Kommen sie an, zahlen sie; gehen sie unterwegs zugrunde, ist der Auftrag verloren.
const ESCORT_NEAR = 16;
// Ein begehbares Feld auf derselben Landmasse, möglichst auf der Straße und in Richtung (dx, dy)
// Ein Platz für einen Hinterhalt nahe x0, y0, bevorzugt auf der Straße; nie hinter Mauern (F9)
function wegSpot(x0, y0, r0, r1, dx = 0, dy = 0) {
  const W = G.world, N = W.N, land = landAt(W, x0, y0);
  let best = null, bs = -Infinity;
  for (let k = 0; k < 160; k++) {
    const a = Math.random() * Math.PI * 2, r = rnd(r0, r1);
    const x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r, xi = Math.floor(x), yi = Math.floor(y);
    if (xi < 2 || yi < 2 || xi >= N - 2 || yi >= N - 2 || !isWalkable(W, x, y) || W.landId[yi * N + xi] !== land || hinterMauern(xi + 0.5, yi + 0.5)) continue;
    const sc = Math.cos(a) * dx + Math.sin(a) * dy + (W.tiles[yi * N + xi] === T.ROAD ? 0.8 : 0) + Math.random() * 0.2;
    if (sc > bs) { bs = sc; best = { x: xi + 0.5, y: yi + 0.5 }; }
  }
  return best;
}

G.startEscort = (q, site) => {
  const t = siteById(q.target);
  if (!t) return false;
  const l = Math.hypot(t.x - site.x, t.y - site.y) || 1;
  const pos = wegSpot(site.x, site.y, 5, 13, (t.x - site.x) / l, (t.y - site.y) / l);
  const g = pos && spawnGroup(q.who || 'haendler', { pos });
  if (!g) return false;
  g.escort = q.id; g.escortTo = t.id; g.escortLen = Math.hypot(t.x - g.x, t.y - g.y);
  g.ambushAt = [rnd(0.25, 0.55)];
  if (g.escortLen > 80) g.ambushAt.push(rnd(0.62, 0.85));
  g.path = null; g.forced = null; g.wait = 0;
  q.escortId = g.id;
  return true;
};
// Ohne dich warten sie (units.js, updateGroups); bist du da, brechen sie auf
G.escortWait = (g) => {
  if (humanDist(g.x, g.y) > ESCORT_NEAR) return true;
  if (!g.started) {
    g.started = true;
    const t = siteById(g.escortTo);
    if (t) { sendTo(g, t); log(`${g.type === 'pilger' ? 'Die Pilger brechen' : 'Der Händlerzug bricht'} mit dir nach ${t.name} auf. Bleib in ihrer Nähe.`, 'gold'); }
  }
  return false;
};
G.endEscort = (q) => {
  const g = G.groups.find((x) => x.id === q.escortId);
  if (g) { g.escort = null; g.local = true; }
  q.escortId = null;
};
function escortArrive(g) {
  const t = siteById(g.escortTo);
  if (t && Math.hypot(g.x - t.x, g.y - t.y) > 10) { sendTo(g, t); return; }
  const q = G.s.quests.find((x) => x.id === g.escort && x.state === 'aktiv');
  g.escort = null; g.local = true; g.arrived = true; g.forced = null; g.wait = 99999; g.leaveT = G.time + rnd(25, 45);
  if (q) {
    q.escortId = null;
    log(g.type === 'pilger' ? `Die Pilger sind heil in ${t ? t.name : 'ihrem Ziel'} angekommen und segnen dich.` : `Der Händlerzug ist heil in ${t ? t.name : 'seinem Ziel'} angekommen. Der Kaufmann zahlt dich aus.`, 'good');
    rewardQuest(q);
  }
}
function escortTick() {
  for (const q of [...G.s.quests]) {
    if (q.type !== 'geleit' || q.state !== 'aktiv' || !q.escortId) continue;
    const g = G.groups.find((x) => x.id === q.escortId);
    if (!g || !g.members.length) {
      G.s.quests = G.s.quests.filter((x) => x !== q);
      changeRep(q.faction, -5);
      log(`${q.who === 'pilger' ? 'Die Pilger, die du geleiten solltest, sind' : 'Der Händlerzug, den du geleiten solltest, ist'} unterwegs umgekommen. In ${siteById(q.from).name} wird man das nicht vergessen (Ansehen −5).`, 'bad');
      continue;
    }
    if (!g.started || g.feud || g.engaged) continue;
    const t = siteById(g.escortTo);
    if (!t) continue;
    const left = Math.hypot(t.x - g.x, t.y - g.y);
    // Vor dem Ziel (oder vor einem geschlossenen Tor, das den Weg abbricht): angekommen
    if (left < 10) { escortArrive(g); continue; }
    if (!g.forced && !g.path) sendTo(g, t);
    // Wegelagerer lauern dem Zug auf, ein Stück voraus am Weg
    const prog = 1 - left / (g.escortLen || left);
    if (g.ambushAt && g.ambushAt.length && prog >= g.ambushAt[0] && left > 16 && humanDist(g.x, g.y) < 30) {
      g.ambushAt.shift();
      const spot = wegSpot(g.x + ((t.x - g.x) / left) * 11, g.y + ((t.y - g.y) / left) * 11, 0, 4);
      const b = spot && spawnGroup('banditen', { pos: spot, scale: 1 + Math.min(0.8, G.s.day / 25) });
      if (b) {
        b.ambushOf = g.id; b.wait = 0; b.path = null;
        log(g.type === 'pilger' ? 'Aus dem Gebüsch vor den Pilgern brechen Wegelagerer hervor!' : 'Vor dem Händlerzug versperren Wegelagerer den Weg!', 'bad');
      }
    }
  }
}

// Eilige oder begehrte Briefe: Unterwegs wartet jemand darauf, sie dir abzunehmen
function lauerTick() {
  const p = G.s.player;
  if (!p || p.dead || G.s.abroad || G.bb || G.siege || G.tour) return;
  for (const q of G.s.quests) {
    if (q.type !== 'bote' || q.state !== 'aktiv' || !q.lauer || q.lauerDone || q.answered) continue;
    const a = siteById(q.from), t = siteById(q.target);
    if (!a || !t || a.land !== t.land) continue;
    const total = Math.hypot(t.x - a.x, t.y - a.y), left = Math.hypot(t.x - p.x, t.y - p.y);
    if (total < 45 || left > total * 0.72 || left < 28) continue;
    // Nur, wenn du wirklich auf dem Weg bist (nicht weit abseits der Linie)
    if (Math.hypot(p.x - a.x, p.y - a.y) + left > total * 1.35) continue;
    const spot = wegSpot(p.x + ((t.x - p.x) / left) * 20, p.y + ((t.y - p.y) / left) * 20, 0, 5);
    const b = spot && spawnGroup('banditen', { pos: spot, scale: q.eil ? 1.5 : 1.1 });
    if (!b) continue;
    q.lauerDone = true;
    b.lauerOf = q.id; b.wait = 0; b.path = null;
    log(q.eil ? 'Vor dir am Weg bewegt sich etwas im Gebüsch. Wer den Brief abfangen will, wartet dort auf dich.' : 'Vor dir am Weg lungern ein paar Gestalten herum. Sie sehen nicht aus wie Bauern.', 'bad');
  }
}

function thank(v) {
  if (v.thanked) return;
  v.thanked = true;
  if (v.type === 'bauern') {
    changeRep('sachsen', 3); addRenown(1);
    const l = v.load, n = l ? Math.min(Math.ceil(l.n / 2), cargoFree()) : 0;
    if (n > 0) addCargo(l.good, n);
    log(`Die Bauern danken dir für die Rettung${n ? ` und schenken dir ${n} ${GOODS[l.good].name} von ihrem Karren` : ''}. Die Sachsen reden gut von dir (Ansehen +3, Ruhm +1).`, 'good');
  } else if (v.type === 'pilger') {
    changeRep('kirche', 4); addRenown(1);
    log('Die Pilger segnen dich und beten an ihrem Ziel für deine Seele. Die Kirche hört davon (Ansehen +4, Ruhm +1).', 'good');
  } else {
    changeRep('gilde', 4); addRenown(1); G.s.gold += 25;
    log('Der Händler dankt dir mit 25 Gold für die Rettung seines Zuges. Die Gilde hört davon (Ansehen +4, Ruhm +1).', 'good');
  }
}

// ---------------------------------------------------------------- Reden mit Reisenden (Klick, main.js)
const BUY_K = 0.8;
addHook('onTravelerClick', (g, u) => {
  const gt = GROUP_TYPES[g.type];
  if (!gt || g.engaged) return false;
  const rob = { label: gt.tax ? 'Überfallen' : 'Ausrauben', fn: () => { provokeGroup(g); const p = G.s.player; p.attackTarget = u; p.path = null; } };
  const conseq = gt.kill ? Object.entries(gt.kill).map(([f, v]) => `${FACTIONS[f].short} ${v > 0 ? '+' : ''}${v}`).join(', ') : '';
  const dest = g.destSite && siteById(g.destSite);
  if (g.type === 'bauern') {
    const l = g.load;
    if (!l || l.n <= 0) {
      confirmDialog(`Bauern auf dem Weg${dest ? ` nach ${dest.name}` : ' zum Markt'}. Ihr Karren ist leer.`, 'Gute Reise', null, null, { label: 'Ausrauben', fn: rob.fn });
      return true;
    }
    const each = Math.max(1, Math.round(GOODS[l.good].base * BUY_K)), n = Math.min(l.n, cargoFree()), cost = each * n;
    confirmDialog(`Bauern mit einem Karren voll ${GOODS[l.good].name} (${l.n}) auf dem Weg${dest ? ` nach ${dest.name}` : ' zum Markt'}. Sie verkaufen dir die Ladung gleich hier, zum Hofpreis von ${each} Gold das Stück.${conseq ? ` Ein Überfall: ${conseq}.` : ''}`,
      n > 0 ? `${n} kaufen (${cost} Gold)` : 'Kein Platz', () => {
        if (n <= 0) { log('Du hast keinen Platz mehr für Ladung.', 'bad'); return; }
        if (G.s.gold < cost) { log(`Das kostet ${cost} Gold. So viel hast du nicht.`, 'bad'); return; }
        G.s.gold -= cost; addCargo(l.good, n); l.n -= n;
        log(`Du kaufst den Bauern ${n} ${GOODS[l.good].name} für ${cost} Gold ab.`, 'good');
      }, null, rob);
    return true;
  }
  if (g.type === 'pilger') {
    confirmDialog(`Pilger mit Stab und Muschel auf dem Weg${dest ? ` nach ${dest.name}` : ''}. Sie bitten um ein Almosen und versprechen, für dich zu beten.${conseq ? ` Ein Überfall: ${conseq}.` : ''}`,
      'Almosen (5 Gold)', () => {
        if (G.s.gold < 5) { log('Du hast keine fünf Münzen.', 'bad'); return; }
        G.s.gold -= 5;
        if (!g.alms) { g.alms = true; changeRep('kirche', 1); log('Die Pilger danken dir und beten für dich (Ansehen bei der Kirche +1).', 'good'); }
        else log('Die Pilger danken dir noch einmal.');
      }, null, rob);
    return true;
  }
  if (gt.tax) {
    const chest = g.chest || 0;
    const C = capOf(g), who = gt.faction === 'normannen' ? 'Der Steuereintreiber des Vogts' : `Der Steuereintreiber der ${FACTIONS[gt.faction] ? FACTIONS[gt.faction].short : 'Herren'}`;
    confirmDialog(`${g.taxRun === 'haupt' || g.taxRun === 'london' ? `${who} auf dem Weg nach ${C ? C.name : 'London'}${g.chestFrom ? `, mit den Abgaben aus ${g.chestFrom}` : ''}` : `${who} mit seiner Wache`}. ${chest ? `Die Geldtruhe auf seiner Kutsche ist schwer: gut ${Math.round(chest / 50) * 50} Gold.` : 'Seine Truhe ist noch leer.'}${conseq ? ` Ein Überfall: ${conseq}.` : ''}`,
      'Ziehen lassen', null, null, rob);
    return true;
  }
  return false;
});

// ---------------------------------------------------------------- Steuern
// Wann im Vierteljahr der Steuereintreiber aufbricht (am dritten Tag jeder Jahreszeit)
const TAX_DAY = 3;
function london() { return siteById('london'); }
// Wohin die Steuereintreiber einer Partei die Truhen bringen: die nächste ihrer Hauptstädte im selben Land (über Land
// erreichbar). Johanns Barone nach London und Dublin, das normannische Aufgebot nach Rouen und in den Schatz der
// Plantagenets in Chinon, Richards Getreue nach Winchester, der Kaiser zum Reichsschatz auf dem Trifels.
export const TAX_CAPITALS = {
  normannen: ['london', 'rouen', 'chinon', 'dublin'], sachsen: ['winchester'], franken: ['paris'], kaiser: ['trifels', 'pavia'],
  welfen: ['braunschweig'], daenen: ['roskilde', 'ribe', 'lund'], kleinpolen: ['krakau'], grosspolen: ['posen'],
  schotten: ['edinburgh'], iren: ['limerick'],
  holland: ['dordrecht'], brabant: ['loewen'], schweden: ['linkoeping'], norweger: ['konghelle'], babenberger: ['wien'], ungarn: ['gran', 'stuhlweissenburg'],
  zaehringer: ['burgdorf'], savoyen: ['chillon', 'susa'], lombarden: ['mailand'], venedig: ['venedig'], sizilien: ['palermo', 'neapel'],
  kastilien: ['toledo', 'burgos'], leon: ['leon'], aragon: ['zaragoza', 'barcelona'], navarra: ['pamplona'], portugal: ['coimbra'], almohaden: ['sevilla'],
};
// Die Wache trägt die Farben und die Rüstung ihrer Partei
const TAX_GUARD = { normannen: 'soldat', sachsen: 'freisasse', franken: 'sergent', kaiser: 'reichsknecht', welfen: 'reichsknecht', daenen: 'daene',
  kleinpolen: 'woj', grosspolen: 'woj', schotten: 'freisasse', iren: 'freisasse',
  holland: 'holl_knecht', brabant: 'brabanzone', schweden: 'schwede', norweger: 'birkebeiner', babenberger: 'oest_knecht', ungarn: 'ungar_reiter', zaehringer: 'zaehr_knecht',
  savoyen: 'sav_knecht', lombarden: 'lomb_miliz', venedig: 'ven_soeldner', sizilien: 'sizil_knecht', kastilien: 'kast_peon', leon: 'leon_peon', aragon: 'almogavar',
  navarra: 'nav_krieger', portugal: 'port_peao', almohaden: 'almohade' };
const TAX_PER_FACTION = 3, TAX_MAX = 16;
export function taxType(f) { return f === 'normannen' || !TAX_CAPITALS[f] ? 'steuer' : `steuer_${f}`; }
for (const f of Object.keys(TAX_CAPITALS)) {
  if (f === 'normannen' || GROUP_TYPES[`steuer_${f}`]) continue;
  const short = FACTIONS[f] ? FACTIONS[f].short : f;
  const kill = { [f]: -18 };
  for (const r of (FACTIONS[f] && FACTIONS[f].rivals) || []) kill[r] = 4;
  GROUP_TYPES[`steuer_${f}`] = { ...GROUP_TYPES.steuer, faction: f, nom: `Der Steuereintreiber der ${short} und seine Wache`, acc: `den Steuereintreiber der ${short}`,
    members: [['vogt', 1, 1], [TAX_GUARD[f] || 'soldat', 2, 3]], kill };
}
export function capitalFor(f, from) {
  const land = from.land != null ? from.land : landAt(G.world, from.x, from.y);
  let best = null, bd = Infinity;
  for (const id of TAX_CAPITALS[f] || []) {
    const c = siteById(id);
    if (!c || c.land !== land) continue;
    const d = Math.hypot(c.x - from.x, c.y - from.y);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
// Wessen Steuereintreiber hier unterwegs ist: die Partei, der die Grafschaft gehört (sonst Johanns Leute)
export function taxFactionAt(site) {
  const sh = site && shireOfSite(site), o = sh && shireOwner(sh);
  return o && TAX_CAPITALS[o] && capitalFor(o, site) ? o : 'normannen';
}
G.taxTypeAt = (site) => taxType(taxFactionAt(site));
function capOf(g) {
  return (g.taxCap && siteById(g.taxCap)) || capitalFor(g.faction || (GROUP_TYPES[g.type] || {}).faction || 'normannen', g) || london();
}

// Eine Etappe in Richtung des Ziels: direkt, wenn es nah genug ist, sonst ein Ort auf halbem Weg
function hopToward(g, target) {
  const d = Math.hypot(target.x - g.x, target.y - g.y);
  if (d < 140) return target;
  const land = landAt(G.world, g.x, g.y);
  let best = null, bs = Infinity;
  for (const s of G.world.sites) {
    if (s.land !== land || s.type === 'einsiedelei' || s.type === 'lager') continue;
    const ds = Math.hypot(s.x - g.x, s.y - g.y);
    if (ds < 40 || ds > 130) continue;
    const rest = Math.hypot(target.x - s.x, target.y - s.y);
    if (rest < bs) { bs = rest; best = s; }
  }
  return best && bs < d ? best : target;
}
function sendTo(g, target) {
  const hop = hopToward(g, target);
  g.forced = { x: hop.x + rnd(-1, 1), y: hop.y + (hop === target && target.gateY ? 0 : rnd(-1, 1)) };
  g.path = null; g.wait = 0;
}

// Ein Steuereintreiber bricht auf: vom Sitz der Grafschaft zu dir (taxRun 'spieler') oder gleich in die Hauptstadt
// seiner Partei (taxRun 'haupt')
function sendCollector(seat, run, chest, from, faction = 'normannen') {
  const cap = seat && capitalFor(faction, seat);
  if (!seat || !cap) return null;
  const big = chest > 500;
  const g = spawnGroup(taxType(faction), { pos: { x: seat.x + rnd(-1, 1), y: seat.y + rnd(2, 4) }, scale: big ? 1.6 : 1 });
  if (!g) return null;
  g.taxRun = run; g.chest = chest; g.chestFrom = from; g.taxCap = cap.id;
  if (run === 'spieler') {
    const home = castleSite();
    g.taxTarget = { x: home.x + 0.5, y: home.y + (ringR() || 4) + 2.5 };
    sendTo(g, g.taxTarget);
  } else sendTo(g, cap);
  return g;
}

function taxArrive(g) {
  if (g.taxRun === 'spieler') {
    const t = g.taxTarget;
    if (t && Math.hypot(g.x - t.x, g.y - t.y) > 6) { sendTo(g, t); return; }
    collectFromPlayer(g);
    return;
  }
  const C = capOf(g);
  if (C && Math.hypot(g.x - C.x, g.y - C.y) > 10) { sendTo(g, C); return; }
  // In der Hauptstadt: die Truhe ist abgeliefert
  removeGroup(g);
}

// Vor deinem Tor: zahlen oder verweigern
function collectFromPlayer(g) {
  // Kleine Kampagne: Der erste Steuereintreiber kommt mit einer eigenen Forderung (kampagne.js, G.kgSteuerSenden)
  const kg = g.kgForderung != null;
  const owed = kg ? g.kgForderung : Math.round(G.s.taxOwed || 0);
  const C = capOf(g), capName = C ? C.name : 'London';
  const kgDa = (paid, refused) => { if (kg && G.kampagneSteuerDa) G.kampagneSteuerDa(paid, refused, g.chest); };
  const leave = () => { g.taxRun = 'haupt'; g.taxTarget = null; g.chestFrom = g.chestFrom || 'dem West Riding'; sendTo(g, C || london()); };
  if (owed <= 0) { leave(); kgDa(0, false); return; }
  const pay = () => {
    const paid = Math.min(owed, G.s.gold);
    G.s.gold -= paid; G.s.taxOwed = owed - paid; g.chest += paid;
    if (paid < owed) { changeRep('normannen', -4); log(`Der Steuereintreiber nimmt, was da ist: ${paid} von ${owed} Gold. Der Rest bleibt angeschrieben, und der Vogt ist verärgert.`, 'bad'); }
    else log(kg ? `Zähneknirschend zahlst du dem Steuereintreiber ${paid} Gold. Er lässt sie in seine Truhe zählen, nickt seinen Wachen zu und zieht weiter nach ${capName}.`
      : `Du zahlst dem Steuereintreiber ${paid} Gold Abgaben für das Vierteljahr. Er zieht mit seiner Truhe weiter nach ${capName}.`);
    leave();
    kgDa(paid, false);
  };
  const refuse = () => {
    changeRep('normannen', -10); changeRep('sachsen', 3); changeRep('waldleute', 2);
    G.s.taxOwed = Math.round(owed * 1.25);
    log(`Du schickst den Steuereintreiber mit leeren Händen weg. Der Vogt wird das nicht vergessen (Normannen −10), aber die Sachsen erzählen es sich gern. Angeschrieben bleiben jetzt ${G.s.taxOwed} Gold.`, 'bad');
    leave();
    kgDa(0, true);
  };
  const p = G.s.player, home = castleSite();
  const present = home && Math.hypot(p.x - home.x, p.y - home.y) < 40 && !G.s.abroad;
  if (!present) {
    // Du bist nicht da: dein Verwalter zahlt aus der Truhe der Burg
    const paid = Math.min(owed, G.s.gold);
    G.s.gold -= paid; G.s.taxOwed = owed - paid; g.chest += paid;
    if (paid < owed) changeRep('normannen', -4);
    log(`Der Steuereintreiber des Vogts war in ${homeName()}. Dein Verwalter hat ${paid} Gold gezahlt${paid < owed ? `, ${owed - paid} Gold bleiben angeschrieben` : ''}. Er zieht mit der Truhe nach ${capName}: gut ${Math.round(g.chest / 50) * 50} Gold.`, paid < owed ? 'bad' : '');
    leave();
    kgDa(paid, false);
    return;
  }
  if (kg) {
    // Steht Robert Locksley neben dir, hat er dazu etwas zu sagen (kampagne.js)
    const wort = G.kampagneSteuerWort ? G.kampagneSteuerWort() : '';
    confirmDialog(`Der Steuereintreiber des Vogts steht mit seinen Bewaffneten vor dem Tor von ${homeName()}. Er verlangt ${owed} Gold: die Abgaben für das Vierteljahr und für die Jahre, in denen ${homeName()} brachlag, „damit alles seine Ordnung hat“. Hinter ihm stehen deine Bauern und schweigen. Manchen hat er schon die letzte Ziege genommen. Seine Truhe bringt er danach nach ${capName}, zu Prinz Johanns Leuten.${wort ? ` ${wort}` : ''}`,
      `Zähneknirschend zahlen (${owed} Gold)`, pay, null, { label: 'Verweigern', fn: refuse });
    return;
  }
  confirmDialog(`Der Steuereintreiber des Vogts steht mit seiner Wache vor dem Tor von ${homeName()} und verlangt die Abgaben für das Vierteljahr: ${owed} Gold. Danach bringt er seine Truhe nach ${capName}.`,
    `Zahlen (${owed} Gold)`, pay, null, { label: 'Verweigern', fn: refuse });
}

// Kleine Kampagne: Der Steuereintreiber des Vogts bricht mit der Forderung der Kampagne zu dir auf
G.kgSteuerSenden = (forderung) => {
  const vogt = siteById(HOME_SHIRE);
  const g = vogt && castleSite() && sendCollector(vogt, 'spieler', Math.round(shireTax(HOME_SHIRE) * DAYS_PER_SEASON * 0.5), SHIRES[HOME_SHIRE].name);
  if (!g) return null;
  g.kgSteuer = true; g.kgForderung = forderung;
  // W31: Er hat die Dörfer schon hinter sich und ist auf der Straße von Pontefract nicht mehr weit von deiner Burg
  const home = castleSite(), l = Math.hypot(vogt.x - home.x, vogt.y - home.y) || 1;
  const pos = l > 45 ? wegSpot(home.x, home.y, 30, 40, (vogt.x - home.x) / l, (vogt.y - home.y) / l) : null;
  if (pos) {
    const x0 = g.x, y0 = g.y;
    g.x = pos.x; g.y = pos.y;
    for (const m of g.members) {
      m.x = pos.x + Math.max(-2, Math.min(2, m.x - x0)); m.y = pos.y + Math.max(-2, Math.min(2, m.y - y0));
      if (!isWalkable(G.world, m.x, m.y)) { m.x = pos.x; m.y = pos.y; }
      m.path = null;
    }
    sendTo(g, g.taxTarget);
  }
  return g;
};
// Der Hinterhalt: Robert Locksleys Leute liegen 25 bis 40 Felder von deiner Burg am Weg, der Steuerzug kommt ein Stück
// weiter die Straße herauf und wartet, bis du bei ihnen bist (G.kgLauerLos). Unter den Kapuzen erkennt dich keiner: Der
// Vogt erfährt nicht, wer dabei war (steuer_lauer kostet kein Ansehen bei den Normannen).
GROUP_TYPES.steuer_lauer = { ...GROUP_TYPES.steuer, nom: 'Der Steuerzug des Vogts', acc: 'den Steuerzug des Vogts', count: 0,
  members: [['vogt', 1, 1], ['soldat', 3, 4]], kill: { waldleute: 12, sachsen: 4 } };
G.kgLauer = (ort, truhe) => {
  const spot = wegSpot(ort.x, ort.y, 25, 40);
  const band = spot && spawnGroup('waldleute', { pos: spot, scale: 2 });
  if (!band) return null;
  band.kgLocksley = true; band.wait = 99999; band.path = null; band.forced = null;
  // Nach seiner Runde durch die Dörfer kommt der Zug von weiter draußen die Straße herauf, auf die Bande zu
  const dd = Math.hypot(spot.x - ort.x, spot.y - ort.y) || 1;
  const from = wegSpot(spot.x, spot.y, 14, 20, (spot.x - ort.x) / dd, (spot.y - ort.y) / dd);
  const zug = from && spawnGroup('steuer_lauer', { pos: from });
  if (!zug) { removeGroup(band); return null; }
  zug.kgLauer = true; zug.chest = truhe; zug.chestFrom = 'dem West Riding'; zug.wait = 99999; zug.path = null; zug.forced = null;
  return { band: band.id, zug: zug.id, x: spot.x, y: spot.y };
};
// Der Zug setzt sich in Bewegung, auf die Bande zu
G.kgLauerLos = (zug, x, y) => { zug.forced = { x, y }; zug.path = null; zug.wait = 0; };

// Jeden Tag: am Steuertag brechen die Steuereintreiber auf
function dailyTaxes() {
  if (verkehrGast()) return;
  const dayIn = ((G.s.day - 1) % DAYS_PER_SEASON) + 1;
  if (dayIn !== TAX_DAY) return;
  const home = castleSite();
  // Zu dir: solange der Vogt in Pontefract sitzt und Abgaben angeschrieben sind
  const vogt = siteById(HOME_SHIRE);
  // Kleine Kampagne: erst, wenn der Steuereintreiber im Kapitel „Der Bogenschütze aus dem Sherwood“ da war
  const sperre = !!(G.kampagneSteuerSperre && G.kampagneSteuerSperre());
  if (home && G.s.taxOwed > 0 && vogt && !ownsHomeShire() && !isAlly('normannen') && !sperre) {
    const g = sendCollector(vogt, 'spieler', Math.round(shireTax(HOME_SHIRE) * DAYS_PER_SEASON * 0.5), SHIRES[HOME_SHIRE].name);
    if (g) log(`Der Steuereintreiber des Vogts ist von ${vogt.name} aufgebrochen. In ein paar Tagen steht er vor dem Tor von ${homeName()} und will ${Math.round(G.s.taxOwed)} Gold.`);
  }
  // Jede Partei holt die Abgaben ihrer Grafschaften und bringt sie in ihre Hauptstadt im selben Land; je Partei
  // höchstens drei Truhen im Vierteljahr, alle zusammen höchstens TAX_MAX. Die Parteien in der Nähe der Helden zuerst
  // (dort sieht man sie), und von ihren Grafschaften eher die nahen
  const spots = heroSpots(), near = (s) => spots.reduce((a, h) => Math.min(a, Math.hypot(h.x - s.x, h.y - s.y)), 1e9) * (0.7 + Math.random() * 0.6);
  const plan = Object.keys(TAX_CAPITALS).map((f) => {
    const seats = Object.keys(SHIRES).filter((id) => id !== HOME_SHIRE && shireOwner(id) === f).map((id) => siteById(id))
      .filter((s) => { const c = s && capitalFor(f, s); return c && c.id !== s.id && Math.hypot(s.x - c.x, s.y - c.y) > 50 * MAP_S; })
      .map((s) => ({ s, d: near(s) })).sort((a, b) => a.d - b.d);
    return { f, seats, d: seats.length ? seats[0].d : 1e9 };
  }).filter((q) => q.seats.length).sort((a, b) => a.d - b.d);
  let sent = 0;
  for (const { f, seats } of plan) {
    for (const { s } of seats.slice(0, TAX_PER_FACTION)) {
      if (sent >= TAX_MAX) return;
      if (sendCollector(s, 'haupt', Math.round(shireTax(s.id) * DAYS_PER_SEASON * 0.9), SHIRES[s.id].name, f)) sent++;
    }
  }
}
G.dailyTraffic = dailyTaxes;

// Für Tests
if (typeof window !== 'undefined') window.__ritterVerkehr = { trafficTick, spawnLocal, ambush: wegAmbush, dailyTaxes, sendCollector, collectFromPlayer, heroSpots, escortTick, lauerTick };
