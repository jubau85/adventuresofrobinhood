// Einheiten, Gefolge, KI-Gruppen und Kampf.

import { G, uid, log, homeName, playerColor, ortBelagert } from './state.js';
import { nahListe } from './naehe.js';
import { battleScale, heldWehrtSich } from './optionen.js';
import {
  CLASSES, ITEMS, NPC_TYPES, GROUP_TYPES, T, TERRAIN_SPEED, NAMES_M, NAMES_F, EPITHETS,
  GOODS, GOOD_IDS, LAND_GOODS, PEASANT_TUNICS, HAIR, LOOKS, FERRIES, FACTIONS, CASTLE_TOWERS,
  LIVERY, MAP_K, MAP_AREA, MAP_S, SETTLEMENTS,
} from './data.js';
import { isWalkable, findPath, tileAt, nearestWalkable, landAt, groundZ, fordAt, iceAt, sitesNear, sichtFrei, flussVereist, cityInside, inEngland, landAnteil, ENGLAND_REALMS } from './world.js';
import { isoX, isoY } from './iso.js';
import { rand, randInt, pick, clamp } from './rng.js';
import { changeRep, isHostileFaction, isAlly, addRenown, onQuestGroupDestroyed } from './politics.js';
import { changeHerrRel } from './fehden.js';
import { cargoFree, addCargo, siteById } from './economy.js';
import { castleSite, homeBase, bLevel, castleBonusAt, workingPlots, castlePlots, castleLayout } from './castle.js';
import { hourOf, passHours } from './sim.js';
import { hitAnimal, takeAnimal } from './animals.js';
import { spawnVillagers, updateVillager, updateSayings, buffActive } from './life.js';
import { countDead, updateSiege, pforteFuer, hofPlatz, imHeimHof } from './siege.js';
import { raidVictim, villagerKilled } from './dynamics.js';
import { companionWatch } from './tournament.js';
import { cheatOn } from './cheats.js';
import { sfx, sfxAt } from './audio.js';
import { startTactics, updateTactics, updateTacMember, DEPLOY_DIST } from './tactics.js';
import { shireFerryFactor } from './shires.js';
import { armyVictory } from './war.js';
import { cmdDest, cmdNoPath, cmdPathCheck, cmdHostile, cmdOfGroup } from './heerfuehrer.js';
import { truceBreach } from './reliquien.js';
import { zollHalt } from './wirtschaft.js';
import { flotteAnBord, flotteTick } from './flotte.js';
import { updateTroops, updateBannerMember, updateBannerBattle, bannerHit, bannerDown, troopDown, bannerHeroDown, bannerMarchDest, bannerRearSpot, armySlot } from './banner.js';

// ---------------------------------------------------------------- Werte
export function computeStats(u) {
  const c = CLASSES[u.cls];
  const lv = u.level || 1;
  const m = 1 + (lv - 1) * 0.08;
  let hp = c.hp * m, atk = c.atk * m, def = c.def * (1 + (lv - 1) * 0.05);
  let range = 1.1, cd = 1.1, speed = c.speed, ranged = false, durch = 0;
  const w = ITEMS[u.eq.waffe];
  if (w) {
    atk += w.atk; range = w.range; cd = w.cd; ranged = !!w.ranged; durch = w.durch || 0;
    if (ranged && c.bow) atk *= c.bow;
  }
  const a = ITEMS[u.eq.ruestung];
  if (a) { def += a.def; speed *= 1 - (a.slow || 0); }
  const s = ITEMS[u.eq.schild];
  if (s) { def += s.def; speed *= 1 - (s.slow || 0); }
  const horse = ITEMS[u.eq.pferd] || null;
  // block: wie oft der Schild einen Treffer von vorn abfängt (größere Schilde öfter, applyHit)
  u.st = { maxHp: Math.round(hp), atk, def, range, cd, speed, ranged, durch, horse, armorDef: a ? a.def : 0, shield: s ? s.def : 0, block: s ? s.block || 0 : 0 };
  if (u.hp > u.st.maxHp) u.hp = u.st.maxHp;
  if (!horse) u.mounted = false;
  return u.st;
}

export function xpNeeded(level) { return 40 + level * 30; }

export function makeUnit(o) {
  const u = {
    id: o.id ?? uid(), kind: o.kind,
    team: o.team ?? (o.kind === 'player' || o.kind === 'companion' || o.kind === 'soldat' ? 'player' : 'neutral'),
    name: o.name ?? CLASSES[o.cls].name, cls: o.cls, level: o.level ?? 1, xp: o.xp ?? 0,
    eq: Object.assign({ waffe: null, ruestung: null, schild: null, pferd: null }, o.eq || {}),
    x: o.x ?? 0, y: o.y ?? 0, facing: 1, dirX: 0.7, dirY: 0.7, mounted: !!o.mounted,
    status: o.status ?? null, woundedDays: o.woundedDays ?? 0, captive: o.captive ?? null, wage: o.wage ?? 0, cost: o.cost ?? 0, seat: o.seat ?? null,
    look: o.look ?? null, npcType: o.npcType ?? null, female: !!o.female,
    tunic: o.tunic ?? null, hair: o.hair ?? pick(HAIR),
    cd: Math.random() * 0.6, target: null, attackTarget: null, path: null, pathI: 0,
    anim: Math.random() * 10, moving: false, flash: 0, swing: 0, combatT: 0, group: null, dead: false,
    st: null, hp: 1,
  };
  computeStats(u);
  u.hp = o.hp != null ? Math.min(o.hp, u.st.maxHp) : u.st.maxHp;
  return u;
}

export function randomName() {
  const female = Math.random() < 0.18;
  const first = female ? pick(NAMES_F) : pick(NAMES_M);
  return { name: Math.random() < 0.7 ? `${first} ${pick(EPITHETS)}` : first, female };
}

// Bunte Kleider der Gaukler
const MOTLEY = ['#c8402e', '#e0b030', '#3a7a3a', '#2e5aa8', '#8a3a8a', '#d86a2a'];
export function makeNpc(typeId, x, y, levelBonus = 0) {
  const d = NPC_TYPES[typeId];
  const u = makeUnit({
    kind: 'npc', cls: d.cls, name: d.name, level: clamp(randInt(d.lv[0], d.lv[1]) + levelBonus, 1, 10),
    eq: { ...d.eq }, x, y, look: d.look, npcType: typeId,
  });
  u.mounted = !!u.st.horse;
  if (d.wagon) u.wagon = d.wagon;
  if (d.sidearm) u.sidearm = d.sidearm;
  if (d.motley) u.tunic = pick(MOTLEY);
  return u;
}

// Wappenfarben des Spielers: Spieler in voller Farbe, Gefolge etwas heller
const heraldCache = new Map();
export function heraldLook(color, light = false) {
  const key = color + light;
  let v = heraldCache.get(key);
  if (v) return v;
  let tunic = color;
  if (light) {
    const n = parseInt(color.slice(1), 16);
    const f = (c) => Math.round(c + (255 - c) * 0.2);
    tunic = '#' + ((f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
  }
  v = { tunic, trim: '#d8b54a' };
  heraldCache.set(key, v);
  return v;
}

export function unitLook(u) {
  if (u.lookObj) return u.lookObj;
  if (u.kind === 'player' || u.kind === 'companion' || u.kind === 'soldat') return heraldLook(playerColor(), u.kind !== 'player');
  return LOOKS[u.look] || LOOKS.bauer;
}

// ---------------------------------------------------------------- Ausrüstung anlegen
export function equip(u, invIndex) {
  const id = G.s.inventory[invIndex];
  if (!id) return false;
  const it = ITEMS[id];
  if (it.slot === 'schild') {
    const w = ITEMS[u.eq.waffe];
    if (w && w.twoHanded) { log(w.ranged ? 'Mit Bogen oder Armbrust lässt sich kein Schild tragen.' : 'Mit einer beidhändigen Waffe lässt sich kein Schild tragen.', 'bad'); return false; }
  }
  G.s.inventory.splice(invIndex, 1);
  if (u.eq[it.slot]) G.s.inventory.push(u.eq[it.slot]);
  u.eq[it.slot] = id;
  if (it.twoHanded && u.eq.schild) { G.s.inventory.push(u.eq.schild); u.eq.schild = null; }
  const ratio = u.hp / u.st.maxHp;
  computeStats(u);
  u.hp = Math.max(1, Math.round(u.st.maxHp * ratio));
  if (it.slot === 'pferd' && u.kind === 'player') u.mounted = true;
  // Geräuschliste: Waffe in die Hand, Rüstung anlegen (Kettenhemd oder Waffenrock), Helm, Sattel
  if (u.kind === 'player' || u.kind === 'companion') {
    const id = it.slot === 'waffe' ? (it.ranged ? 'UI-005' : it.kind === 'schwert' ? 'NAH-001' : 'UI-007') : it.slot === 'ruestung' ? ((it.def || 0) >= 4 ? 'RUE-008' : 'RUE-010')
      : it.slot === 'helm' ? 'RUE-009' : it.slot === 'schild' ? 'RUE-001' : it.slot === 'pferd' ? 'PFD-021' : 'UI-008';
    sfx(id, 0.8);
  }
  return true;
}

export function unequip(u, slot) {
  if (!u.eq[slot]) return;
  if (slot === 'waffe' || slot === 'schild') sfx('RUE-012', 0.6);
  G.s.inventory.push(u.eq[slot]);
  u.eq[slot] = null;
  const ratio = u.hp / u.st.maxHp;
  computeStats(u);
  u.hp = Math.max(1, Math.round(u.st.maxHp * ratio));
}

// Wie verändert ein Gegenstand die Werte einer Einheit?
export function previewEquip(u, id) {
  const it = ITEMS[id];
  const clone = { ...u, eq: { ...u.eq } };
  clone.eq[it.slot] = id;
  if (it.twoHanded) clone.eq.schild = null;
  const before = u.st, after = computeStats(clone);
  return { atk: after.atk - before.atk, def: after.def - before.def, hp: after.maxHp - before.maxHp };
}

// ---------------------------------------------------------------- Einheitenliste
export function partyMembers() { return G.s.companions.filter((c) => c.status === 'party'); }
// Lebenslauf des Helden und seiner Gefährten (Gefolge-Tafel): besiegte Gegner, Gefechte, Schlachten, Belagerungen,
// Aufträge, Reisen, Turniere, Verwundungen. Nur für eigene Leute, nicht für Spiegel eines Mitspielers.
export function laufVon(u) { return u.lauf || (u.lauf = {}); }
export function laufPlus(u, k, n = 1) {
  if (!u || u.mirror || u.team === 'remote' || (u.kind !== 'player' && u.kind !== 'companion')) return;
  const L = laufVon(u);
  L[k] = (L[k] || 0) + n;
}
// Der Held und alle, die gerade mit ihm im Feld stehen
export function laufFeld(k, n = 1) {
  if (!G.s || !G.s.player) return;
  laufPlus(G.s.player, k, n);
  for (const c of partyMembers()) laufPlus(c, k, n);
}

export function rebuildUnits() {
  const list = [G.s.player];
  for (const c of partyMembers()) { c.dead = false; list.push(c); }
  // Deine Truppen in ihren Bannern (banner.js)
  for (const u of G.s.troops || []) if (!u.dead) list.push(u);
  for (const g of G.groups) for (const m of g.members) list.push(m);
  if (G.peasants.some((v) => v.dead)) G.peasants = G.peasants.filter((v) => !v.dead);
  for (const p of G.peasants) list.push(p);
  for (const e of G.extras || []) list.push(e);
  if (G.feldscher) list.push(G.feldscher);
  G.units = list;
}

export function placeNear(u, x, y, spread = 1.5) {
  for (let k = 0; k < 20; k++) {
    const nx = x + rand(-spread, spread), ny = y + rand(-spread, spread);
    if (isWalkable(G.world, nx, ny)) { u.x = nx; u.y = ny; return; }
  }
  u.x = x; u.y = y;
}

// ---------------------------------------------------------------- Bewegung
// Gangart: Alle gehen. Gelaufen wird bei Gefahr (Kampf, Angriff, Flucht, Löschen), zum Aufholen und beim Helden
// auf Doppelklick (oder mit gedrückter Umschalttaste). Gehen ist gut halb so schnell wie Laufen.
export const WALK = 0.55;
function wantsRun(u) {
  if (u.kind === 'peasant') return !!u.flee || !!(u.task && u.task.speed >= 1.4);
  // Im Banner läuft nur, wer muss (Ansturm, Flucht, zurück an seinen Platz): sonst marschiert die Reihe im Schritt
  if (u.bnr) return !!u.bnRun || !!u.catchUp;
  if (u.combatT > 0 || u.attackTarget) return true;
  if (u.kind === 'player') return (!!u.runClick || !!G.input.shift || !!G.laufen) && (!!u.path || !!G.input.dx || !!G.input.dy);
  if (u.kind === 'companion') return !!G.s.player.run || !!u.catchUp;
  if (u.group && u.group.tac) return !!u.tacRun || !!u.catchUp;
  if (u.group) return !!(u.group.engaged || u.group.feud) || !!u.catchUp;
  return !!u.catchUp;
}
// Im Gefecht etwas gemessener: Wer kämpft (oder in der Bannerschlacht steht), bewegt sich langsamer als auf dem Marsch,
// damit Vorrücken, Zurückweichen und Umgehen zu sehen sind. Nicht der Held unter deiner Hand, und nicht für die Wucht
// eines Ansturms (unitSpeed(u, true)).
const FIGHT_STEP = 0.82;
export function unitSpeed(u, raw = false) {
  const t = tileAt(G.world, u.x, u.y);
  // Auf dem Eis eines zugefrorenen Flusses geht es langsam
  let s = u.st.speed * (t === T.WATER ? (iceAt(G.world, u.x, u.y) ? 0.6 : 0) : TERRAIN_SPEED[t]);
  // Durch die Furt watet man langsam, auch zu Pferd
  if (t === T.BRIDGE && fordAt(G.world, u.x, u.y)) s *= 0.4;
  // Im Wald hält ein Reiter an; das Maultier geht trittsicher weiter (gelaende)
  if (u.mounted && u.st.horse) s *= (1 + u.st.horse.speed) * (t === T.FOREST ? (u.st.horse.gelaende ? 0.92 : 0.72) : 1);
  if (u.kind !== 'peasant' && !u.run) s *= WALK;
  if (!raw && u.kind !== 'player' && (u.combatT > 0 || (G.bb && u.bnr))) s *= FIGHT_STEP;
  // Mit eigenen Karren und Wagen (fuhrpark.js) geht es auf dem Marsch langsamer, nicht im Kampf
  if (u.kind === 'player' && G.fuhrTempo && G.s && u === G.s.player && !(u.combatT > 0) && !u.attackTarget) s *= G.fuhrTempo();
  // Ausgebaute Straßen in deinen Grafschaften (strassen.js): deine Leute kommen dort schneller voran
  if (u.team === 'player' && G.wegTempo && (t === T.ROAD || t === T.BRIDGE) && !(u.combatT > 0)) s *= G.wegTempo(u.x, u.y);
  return s;
}

export function moveToward(u, tx, ty, dt, stop = 0.05, mult = 1) {
  const dx = tx - u.x, dy = ty - u.y;
  const d = Math.hypot(dx, dy);
  if (d <= stop) return true;
  const step = Math.min(unitSpeed(u) * mult * dt, d - stop * 0.5);
  const nx = u.x + (dx / d) * step, ny = u.y + (dy / d) * step;
  const W = G.world;
  // Eingeklemmt (ein Haus wurde fertig, ein Tor ging zu, ins Gedränge geschoben): auf kürzestem Weg ins Freie
  if (!isWalkable(W, u.x, u.y)) {
    const e = escapeSpot(W, u.x, u.y);
    if (e) {
      const ex = e.x - u.x, ey = e.y - u.y, ed = Math.hypot(ex, ey) || 1, st = Math.min(ed, unitSpeed(u) * mult * dt);
      u.x += (ex / ed) * st; u.y += (ey / ed) * st; u.moving = true;
      return false;
    }
  }
  if (isWalkable(W, nx, ny)) { u.x = nx; u.y = ny; }
  else if (isWalkable(W, nx, u.y)) u.x = nx;
  else if (isWalkable(W, u.x, ny)) u.y = ny;
  else return false;
  u.dirX = dx / d; u.dirY = dy / d;
  const sx = dx - dy;
  if (Math.abs(sx) > 0.05) u.facing = sx >= 0 ? 1 : -1;
  u.moving = true;
  return d - step <= stop;
}

// Nächste freie Stelle (Feldmitte oder Punkt daneben) für jemanden, der in einem Hindernis steckt
function escapeSpot(W, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  let best = null, bd = Infinity;
  for (let r = 0; r <= 3 && !best; r++) {
    for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
      for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5], [0.5, 0.15], [0.5, 0.85]]) {
        const px = tx + ox + fx, py = ty + oy + fy;
        if (!isWalkable(W, px, py)) continue;
        const d = Math.hypot(px - x, py - y);
        if (d < bd) { bd = d; best = { x: px, y: py }; }
      }
    }
  }
  return best;
}

// Freie Linie zwischen zwei Punkten (keine Mauer, kein Wasser)?
function lineClear(ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / 0.35);
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    if (!isWalkable(G.world, ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
  }
  return true;
}

// Auf ein Ziel zugehen. Versperren Mauern oder Wasser den direkten Weg, wird ein Weg gesucht (z. B. durchs Tor).
export function chaseTo(u, tx, ty, dt, stop, mult = 1) {
  if (Math.hypot(tx - u.x, ty - u.y) < 1.2 || lineClear(u.x, u.y, tx, ty)) { u.chase = null; return moveToward(u, tx, ty, dt, stop, mult); }
  const c = u.chase;
  if (!c || G.time - c.t > 1.5 || Math.hypot(c.tx - tx, c.ty - ty) > 2) {
    // Höchstens ein paar Wegsuchen je Bild: In großen Schlachten gehen die übrigen so lange geradewegs
    if ((G.chaseBudget ?? 1) <= 0) return moveToward(u, tx, ty, dt, stop, mult);
    G.chaseBudget = (G.chaseBudget ?? 1) - 1;
    u.chase = { path: findPath(G.world, u.x, u.y, tx, ty, G.combatants && G.combatants.length > 120 ? 2500 : 8000), i: 0, t: G.time + Math.random() * 0.5, tx, ty };
  }
  const ch = u.chase;
  if (!ch.path || ch.i >= ch.path.length) return moveToward(u, tx, ty, dt, stop, mult);
  const wp = ch.path[ch.i];
  if (moveToward(u, wp.x, wp.y, dt, 0.25, mult)) ch.i++;
  return false;
}

// Einem Platz in einer Formation gleichmäßig folgen: mit der Geschwindigkeit des Ankers (vx, vy) und einer sanften
// Korrektur zum Platz hin, statt anzulaufen, anzuhalten und wieder anzulaufen. Die Blickrichtung dreht gedämpft.
// Steht der Anker, bleibt man in der Nähe des Platzes ruhig stehen (mit Spielraum, damit nichts flackert).
export function followSlot(u, tx, ty, vx, vy, dt, mult = 1.15) {
  const ex = tx - u.x, ey = ty - u.y, d = Math.hypot(ex, ey);
  if (d > 1.2 && !lineClear(u.x, u.y, tx, ty)) { u._settled = false; return chaseTo(u, tx, ty, dt, 0.3, mult); }
  u.chase = null;
  const still = Math.hypot(vx, vy) < 0.05;
  if (still && d < (u._settled ? 0.55 : 0.12)) { u._settled = true; return true; }
  u._settled = false;
  let wx = vx + ex * 1.6, wy = vy + ey * 1.6;
  const vmax = unitSpeed(u) * mult, w = Math.hypot(wx, wy);
  if (w > vmax) { wx *= vmax / w; wy *= vmax / w; }
  const sp = Math.hypot(wx, wy);
  if (sp < 0.04) return true;
  const nx = u.x + wx * dt, ny = u.y + wy * dt, W = G.world;
  if (isWalkable(W, nx, ny)) { u.x = nx; u.y = ny; }
  else if (isWalkable(W, nx, u.y)) u.x = nx;
  else if (isWalkable(W, u.x, ny)) u.y = ny;
  else return false;
  u.moving = true;
  const k = Math.min(1, dt * 5);
  let fx = (u.dirX ?? wx / sp) + (wx / sp - (u.dirX ?? wx / sp)) * k, fy = (u.dirY ?? wy / sp) + (wy / sp - (u.dirY ?? wy / sp)) * k;
  const fl = Math.hypot(fx, fy) || 1; u.dirX = fx / fl; u.dirY = fy / fl;
  const sx = u.dirX - u.dirY;
  if (Math.abs(sx) > 0.2) u.facing = sx > 0 ? 1 : -1;
  return false;
}

function followPath(u, dt, mult = 1) {
  if (!u.path || u.pathI >= u.path.length) { u.path = null; return true; }
  const p = u.path[u.pathI];
  const last = u.pathI === u.path.length - 1;
  if (moveToward(u, p.x, p.y, dt, last ? 0.08 : 0.25, mult)) {
    u.pathI++;
    if (u.pathI >= u.path.length) { u.path = null; return true; }
  }
  return false;
}

export function setPlayerPath(x, y) {
  const p = G.s.player;
  const path = findPath(G.world, p.x, p.y, x, y, 3000000);
  p.path = path; p.pathI = 0;
  return !!path;
}

// ---------------------------------------------------------------- Feindschaft
export function groupHostile(g) {
  const gt = GROUP_TYPES[g.type];
  if (g.provoked) return true;
  // Fehde mit einem Herrn, Acht oder Bann (fehden.js)
  if (G.herrFeindHeld && G.herrFeindHeld(g)) return true;
  if (gt.hostile) return !(g.type === 'banditen' && isAlly('waldleute'));
  return g.faction ? isHostileFaction(g.faction) : false;
}

export function isEnemy(a, b) {
  if (b.dead || a.dead) return false;
  // Verräter (banner.js): Wer zum Feind übergelaufen ist, kämpft gegen dich, deine Truppen und dein Gefolge
  if (G.bb && (a.traitor || b.traitor)) {
    if (a.traitor && b.traitor) return false;
    const o = a.traitor ? b : a;
    return o.team === 'player' || !!(o.bnr && o.bnr.side === 0);
  }
  // Bannerschlacht (banner.js): Feind ist, wer auf der anderen Seite steht
  if (a.bnr && b.bnr && G.bb) return a.bnr.side !== b.bnr.side;
  // Mehrspieler: Figuren der Mitspieler (pvp.js entscheidet nach Fehde, Bande oder Ziel)
  if (a.team === 'remote' || b.team === 'remote') return !!G.remoteFoe && G.remoteFoe(a, b);
  if (a.team === 'player') return !!(b.group && b.group.engaged) || raidVictim(b);
  const ga = a.group;
  if (!ga) return false;
  // Mehrspieler: Eine Gruppe, die nur mit Mitspielern kämpft (foes), lässt dich in Ruhe
  if (ga.engaged && b.team === 'player') return !ga.foes || ga.foes.has('ich');
  const gb = b.group;
  return !!(gb && gb !== ga && (ga.feud === gb || gb.feud === ga));
}

// Raster der Kämpfenden (in jedem Bild neu, ab 80 Figuren): In großen Schlachten sucht jeder nur in seiner Umgebung.
// In der Bannerschlacht je ein Raster für jede Seite (Banner der Seite 0 und 1) und eines für alle übrigen (der Held,
// Verräter, Leute ohne Banner): Wer in einem Banner steht, schaut nur bei der Gegenseite und den übrigen nach, nicht
// zwischen seinen eigenen dicht stehenden Kameraden.
const CGRID = 4;
function buildCombatGrid() {
  const list = G.combatants;
  if (!list || list.length < 80) { G.cgrid = null; return; }
  const all = new Map(), s0 = new Map(), s1 = new Map(), rest = new Map(), bb = !!G.bb;
  const put = (m, k, o) => { const l = m.get(k); if (l) l.push(o); else m.set(k, [o]); };
  for (const o of list) {
    const k = Math.floor(o.x / CGRID) * 32768 + Math.floor(o.y / CGRID);
    put(all, k, o);
    if (bb) put(o.bnr && !o.traitor ? (o.bnr.side === 0 ? s0 : s1) : rest, k, o);
  }
  G.cgrid = { all, side: bb ? [s0, s1] : null, rest };
}
function scanGrid(m, u, from, x0, x1, y0, y1, bd2, best, cheap) {
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    const l = m.get(cx * 32768 + cy);
    if (!l) continue;
    for (let i = 0; i < l.length; i++) {
      const o = l[i];
      if (o === u || o.dead || (o.mauerOben && mauerFern(u, o))) continue;
      const dx = o.x - from.x, dy = o.y - from.y, d2 = dx * dx + dy * dy;
      if (d2 < bd2 && (cheap || isEnemy(u, o))) { bd2 = d2; best = o; }
    }
  }
  scanBest = best; return bd2;
}
let scanBest = null;
// W2: Wer oben auf Mauer oder Turm steht (banner.js mauerTick), ist zu Fuß nur vom Hof aus über die Treppe zu
// erreichen oder von der Mauer selbst; Schützen erreichen ihn überall
function mauerFern(u, o) {
  const p = o.mauerOben;
  return !u.mauerOben && !(u.st && u.st.ranged) && (u.x - p.x) * p.ix + (u.y - p.y) * p.iy < 0.4;
}
export function nearestEnemy(u, radius, from = u) {
  let best = null, bd = radius;
  const grid = G.cgrid;
  if (grid && radius <= 26) {
    const x0 = Math.floor((from.x - radius) / CGRID), x1 = Math.floor((from.x + radius) / CGRID);
    const y0 = Math.floor((from.y - radius) / CGRID), y1 = Math.floor((from.y + radius) / CGRID);
    let bd2 = radius * radius;
    if (grid.side && u.bnr && !u.traitor && !u.dead) {
      // Die Gegenseite: jeder dort ist Feind; dazu die übrigen (der Held, Verräter) mit der genauen Prüfung
      bd2 = scanGrid(grid.side[1 - (u.bnr.side ? 1 : 0)], u, from, x0, x1, y0, y1, bd2, null, true); best = scanBest;
      bd2 = scanGrid(grid.rest, u, from, x0, x1, y0, y1, bd2, best, false); best = scanBest;
      return best;
    }
    scanGrid(grid.all, u, from, x0, x1, y0, y1, bd2, null, false);
    return scanBest;
  }
  for (const o of G.combatants || G.units) {
    if (o === u || !isEnemy(u, o) || (o.mauerOben && mauerFern(u, o))) continue;
    const d = Math.hypot(o.x - from.x, o.y - from.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

// Ein Kampf in deiner Nähe (nicht irgendwo auf der Welt): Überfälle und Gefechte der Heerführer weit weg sperren
// weder Belagerung noch Zeitraffer, Ortsbetreten oder Einschiffen
export const KAMPF_NAH = 45;
export function inCombat() {
  const p = G.s && G.s.player;
  if (!p) return G.groups.some((g) => g.engaged);
  return G.groups.some((g) => g.engaged && Math.abs(g.x - p.x) < KAMPF_NAH && Math.abs(g.y - p.y) < KAMPF_NAH && Math.hypot(g.x - p.x, g.y - p.y) < KAMPF_NAH);
}

// ---------------------------------------------------------------- Kampf
// Von wo kommt der Schlag? 1 von vorn (±60°), 0.5 von der Seite, 0 von hinten (der Schild hilft nur nach vorn)
export function shieldFacing(t, ox, oy) {
  if (t.dirX === undefined) return 1;
  const dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy);
  if (d < 1e-3) return 1;
  const c = (dx * t.dirX + dy * t.dirY) / d;
  return c >= 0.5 ? 1 : c > -0.34 ? 0.5 : 0;
}
// Tempo der Kämpfe: Jeder Treffer macht nur einen Teil des vollen Schadens, damit ein Gefecht länger dauert und
// Zeit zum Überlegen bleibt (Gefolge rufen, Stellung wechseln, fliehen). 0,5 = etwa doppelt so lange wie früher.
export const COMBAT_PACE = 0.5;
// Noch einmal halb so schnell (Wunsch nach dem Test, 0.8.58): Jeder Treffer zählt nur zur Hälfte. Damit auch die
// vielen kleinen Treffer (1 Punkt) langsamer wirken, sammelt sich der Bruchteil am Getroffenen (hpRest) und zieht erst
// ab, wenn ein ganzer Punkt voll ist. So dauert jedes Gefecht doppelt so lange, ganz gleich wie stark die Hiebe sind.
export const KAMPF_TEMPO = 0.5;
function calcDamage(a, t, face = 1, charge = false, critRoll = null) {
  let atk = a.st.atk, def = t.st.def;
  if (a.mounted && a.st.horse) atk += a.st.horse.atk;
  if (t.mounted && t.st.horse) def += t.st.horse.def;
  // Schild: voll von vorn, halb von der Seite, gar nicht von hinten
  const sh = t.st.shield || 0;
  def -= sh * (1 - face);
  // Wuchtwaffen (Streitkolben, Kriegshammer, Dänenaxt) schlagen durch Kette und Helm
  if (a.st.durch && !a.st.ranged) def -= Math.min(a.st.durch, t.st.armorDef || 0);
  if (a.team === 'player') { const b = castleBonusAt(a.x, a.y); if (b) atk *= 1 + b.atk; if (buffActive()) atk *= 1.1; }
  if (t.team === 'player') { const b = castleBonusAt(t.x, t.y); if (b) def = def * (1 + b.def) + G.s.castle.level; if (buffActive()) def *= 1.1; }
  let dmg = (atk * atk) / (atk + def * 1.5) * rand(0.8, 1.2);
  // In den Rücken trifft man härter; ein Reiter im vollen Ansturm noch mehr
  if (face === 0) dmg *= 1.2;
  // Ansturm: mit eingelegter Lanze viel härter als mit dem Schwert vom Pferd
  if (charge) dmg *= charge === 'lanze' ? 2.6 : 1.6;
  let crit = false;
  if (critRoll ?? Math.random() < 0.08) { dmg *= 1.6; crit = true; }
  dmg *= COMBAT_PACE;
  return { dmg: Math.max(1, Math.round(dmg)), crit };
}

// Blickrichtung setzen: dirX/dirY für die 3D-Figuren, facing (links/rechts) für die gezeichneten
export function faceDir(u, dx, dy) {
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return;
  u.dirX = dx / d; u.dirY = dy / d;
  const sx = dx - dy;
  if (Math.abs(sx) > 0.05 * d) u.facing = sx >= 0 ? 1 : -1;
}

// Lanze: im Ansturm kann sie splittern; dann greift der Reiter zu seiner zweiten Waffe (NPC: sidearm), der Held und
// sein Gefolge zur besten Nahkampfwaffe im Gepäck
export function isLance(u) { const it = ITEMS[u.eq && u.eq.waffe]; return !!(it && it.lance); }
function lanceMaySplinter(u) {
  const own = u.kind === 'player' || u.kind === 'companion';
  if (Math.random() >= (own ? 0.2 : 0.35)) return;
  G.fx.push({ kind: 'text', x: u.x, y: u.y - 0.8, text: 'Lanze splittert!', color: '#e8d8b0', t: 0, dur: 1.2 });
  sfxAt('TUR-012', u.x, u.y, 0.9);
  let next = u.sidearm || null;
  if (own) {
    const inv = G.s.inventory, best = inv.map((id, i) => ({ id, i, it: ITEMS[id] })).filter((x) => x.it && x.it.slot === 'waffe' && !x.it.ranged && !x.it.lance).sort((a, b) => b.it.atk - a.it.atk)[0];
    if (best) { next = best.id; inv.splice(best.i, 1); }
    log(`${u === G.s.player ? 'Deine' : `${u.name}s`} Lanze ist im Ansturm zersplittert${next ? `, ${u === G.s.player ? 'du ziehst' : 'es geht weiter mit'} ${ITEMS[next].name}` : ''}.`, 'bad');
  }
  u.eq.waffe = next;
  computeStats(u);
}
// Wie lange ein Hieb, Stich oder Schuss als Bewegung dauert (render.js: Meshy-Bewegungen schlag, stich, hacken,
// bogen; die Armbrust lädt danach in der Abklingzeit nach). Nie länger als bis zum nächsten Angriff.
const SWING_T = { schwert: 0.55, keule: 0.6, hammer: 0.62, axt: 0.62, speer: 0.55, lanze: 0.6, bogen: 0.5, armbrust: 0.25, wurfspeer: 0.5, schleuder: 0.5 };
// Was beim Schuss fliegt (render.js zeichnet es danach): Bolzen, Wurfspeer oder Schleuderstein, sonst ein Pfeil; Speere
// und Steine fliegen langsamer als Pfeile
const SHOT_OF = { armbrust: 'bolzen', wurfspeer: 'speer', schleuder: 'stein' };
const SHOT_V = { speer: 11, stein: 13 };
export function shotKind(u) { const it = ITEMS[u.eq && u.eq.waffe]; return (it && SHOT_OF[it.kind]) || null; }
// ---- Klänge im Kampf nach der Geräuschliste (geraeusche.js; ohne Aufnahme der erzeugte Ersatz)
// Waffe als Klanggruppe: Schwert, Axt, Kolben (Keule, Hammer), Speer (auch die Lanze), sonst die Faust
const WAFFE_KLANG = { schwert: 'schwert', axt: 'axt', keule: 'kolben', hammer: 'kolben', speer: 'speer', lanze: 'speer' };
function waffenKlang(u) { const it = ITEMS[u.eq && u.eq.waffe]; return it ? WAFFE_KLANG[it.kind] || 'schwert' : 'faust'; }
// Hieb durch die Luft; Treffer in den Schild, auf Rüstung (Kettenhemd oder Helm) und ins Fleisch
const KLANG_LUFT = { schwert: 'NAH-003', axt: 'NAH-016', kolben: 'NAH-021', speer: 'NAH-025' };
const KLANG_SCHILD = { schwert: 'NAH-007', axt: 'NAH-017', kolben: 'NAH-024', speer: 'NAH-026', faust: 'RUE-005' };
const KLANG_RUESTUNG = { schwert: 'NAH-009', axt: 'NAH-018', kolben: 'NAH-022', speer: 'NAH-027', faust: 'NAH-032' };
const KLANG_FLEISCH = { schwert: 'NAH-011', axt: 'NAH-019', kolben: 'NAH-023', speer: 'NAH-028', faust: 'NAH-032' };
// Geschosse: Pfeil, Bolzen, Wurfspeer, Schleuderstein (Abschuss, Schild, Rüstung, Fleisch)
const SCHUSS_KLANG = {
  pfeil: ['FRN-003', 'FRN-009', 'FRN-010', 'FRN-012'], bolzen: ['FRN-022', 'FRN-024', 'FRN-025', 'FRN-026'],
  speer: ['FRN-029', 'FRN-030', 'NAH-027', 'FRN-031'], stein: ['FRN-032', 'NAH-024', 'FRN-033', 'NAH-023'],
};
const schussKlang = (pk) => SCHUSS_KLANG[pk || 'pfeil'] || SCHUSS_KLANG.pfeil;
function nahKlang(a, shield, parried, heavy, crit) {
  const w = waffenKlang(a);
  if (parried) return Math.random() < 0.3 ? 'NAH-006' : 'NAH-004';
  if (shield) return w === 'schwert' && Math.random() < 0.25 ? 'NAH-008' : w === 'axt' && Math.random() < 0.25 ? 'NAH-020' : KLANG_SCHILD[w];
  if (w === 'faust' && !heavy && Math.random() < 0.4) return 'NAH-034';
  if (heavy) return w === 'schwert' && Math.random() < 0.3 ? 'NAH-010' : KLANG_RUESTUNG[w];
  if (crit && w === 'schwert') return 'NAH-012';
  if (crit && w === 'kolben') return 'NAH-035';
  return KLANG_FLEISCH[w];
}
// Stimmen im Kampf: Kampfschrei, Schmerzlaut, Todesschrei. In großen Schlachten nicht alle auf einmal.
const STIMME_T = {};
function kampfStimme(id, u, vol = 0.75, gap = 0.35) {
  if (G.time - (STIMME_T[id] || -99) < gap) return;
  STIMME_T[id] = G.time;
  sfxAt(id, u.x, u.y, vol);
}
// Salven: Schießen viele zugleich, zischt die ganze Salve los; schlagen viele zugleich ein, geht ein Pfeilhagel nieder
const SALVE = { ab: { n: 0, t: 0, x: 0, y: 0, last: -9 }, ein: { n: 0, t: 0, x: 0, y: 0, last: -9 } };
function salve(k, x, y, id) {
  const S = SALVE[k];
  if (G.time - S.t > 0.5) { S.n = 0; S.x = 0; S.y = 0; }
  S.t = G.time; S.n++; S.x += x; S.y += y;
  if (S.n >= 6 && G.time - S.last > 3) { S.last = G.time; sfxAt(id, S.x / S.n, S.y / S.n, 0.95, 32); }
}
export function swingTime(u) {
  const it = ITEMS[u.eq && u.eq.waffe];
  return Math.min(SWING_T[it && it.kind] || 0.4, (u.cd || 1) * 0.85);
}
export function attack(u, t) {
  // Ein Tier (animals.js): Der Schütze schießt wie auf der Jagd, sonst ein Hieb wie gegen einen Gegner (strikeAnimal)
  if (t.tier && u.st.ranged) { u.combatT = 5; shootAnimal(u, t); return; }
  // Wer selbst angreift, gibt seinen Schutz nach dem Wiedereinstieg auf (die Jagd zählt nicht)
  if (G.s.schutz > 0 && !t.tier && u.team === 'player' && (u === G.s.player || u.kind === 'companion')) schutzEnde(true);
  const d = Math.hypot(t.x - u.x, t.y - u.y);
  u.cd = u.st.cd * rand(0.92, 1.08);
  u.swing = u.swingT = swingTime(u);
  // Welche Bewegung der Schlag zeigt (render.js): gewöhnlich nach Waffe; ein harter Treffer als Wuchthieb, wer einen
  // Schild trägt, stößt ab und zu mit ihm (nur Bild, die Rechnung bleibt dieselbe)
  u.swingKind = !u.st.ranged && u.eq && u.eq.schild && Math.random() < 0.14 ? 'schildstoss' : null;
  faceDir(u, t.x - u.x, t.y - u.y);
  u.combatT = 5; t.combatT = 5;
  if (u.st.ranged) {
    const pk = shotKind(u);
    // Sichtlinie (world.js): Steht eine Mauer oder ein Haus dazwischen, geht der Schuss im hohen Bogen darüber (indirekt)
    // Von der Mauer herab (oder auf einen Mann oben auf der Mauer) sieht man frei (W2)
    const ind = !u.mauerOben && !t.mauerOben && G.world && !sichtFrei(G.world, u.x, u.y, t.x, t.y) ? 1 : 0;
    if (u === G.s.player && pk === 'pfeil' && Math.random() < 0.5) sfxAt('FRN-002', u.x, u.y, 0.5);
    sfxAt(schussKlang(pk)[0], u.x, u.y, 0.8);
    salve('ab', u.x, u.y, 'FRN-006');
    G.projectiles.push({ x: u.x, y: u.y, tx: t.x, ty: t.y, target: t, att: u, t: 0, dur: Math.max(0.18, d / (SHOT_V[pk] || 15)) * (ind ? 1.4 : 1), bolt: pk === 'bolzen', pk, ind });
    // Mehrspieler: Die anderen sehen den Pfeil fliegen
    if (G.onShot) G.onShot(u, t);
  } else {
    const luft = KLANG_LUFT[waffenKlang(u)];
    if (luft) sfxAt(luft, u.x, u.y, 0.6);
    // Ansturm: Wer zu Pferd mit Anlauf zuschlägt, trifft mit voller Wucht; mit eingelegter Lanze genügt ein kürzerer
    // Anlauf, und der Stoß trifft viel härter (calcDamage)
    const lance = isLance(u);
    const charge = !!(u.mounted && u.st.horse && (u.runDist || 0) > (lance ? 2.5 : 3.5));
    u.runDist = 0;
    // Ob der Hieb mit Wucht kommt, sieht man schon am Ausholen (render.js: Wuchthieb)
    const crit = Math.random() < 0.08;
    if (crit && !u.swingKind) u.swingKind = 'wuchthieb';
    // Mit Anlauf brüllt man, ein Wuchthieb kostet hörbar Kraft; prallt die Reiterei aufs Fußvolk, kracht es
    if (charge) { kampfStimme('KST-001', u, 0.7, 1.2); if (!t.mounted) kampfStimme('SLA-005', u, 0.9, 3); } else if (crit) kampfStimme('KST-002', u, 0.6, 0.8);
    // Getroffen wird erst, wenn die Klinge ankommt (etwa in der Mitte der Bewegung), nicht beim Ausholen: So passen
    // Schlag, Klang, Funken und das Zusammenzucken des Gegners zusammen (strikeLands in updateUnits)
    u.strike = { t, at: G.time + u.swingT * HIT_AT, charge: charge ? (lance ? 'lanze' : true) : false, crit, lance };
  }
}
// Wann im Hieb die Waffe trifft (Anteil an der Schlagdauer)
const HIT_AT = 0.45;
// Hieb auf ein Tier: Tiere haben keine Rüstung, der Schaden folgt der Waffe (ein Ansturm zu Pferd trifft härter)
function strikeAnimal(u, a, s) {
  const atk = u.st.atk + (u.mounted && u.st.horse ? u.st.horse.atk : 0);
  const dmg = atk * rand(0.8, 1.2) * (s.crit ? 1.6 : 1) * (s.charge ? 1.5 : 1) * 0.8;
  sfxAt(KLANG_FLEISCH[waffenKlang(u)], a.x, a.y, 0.8);
  hitAnimal(a, Math.max(1, Math.round(dmg)), u);
}
// Ein Wolf, Bär oder Keiler beißt (animals.js). Die Rüstung fängt viel ab, ein Schild etwas; beim Gastgeber geht der
// Biss in den Helden eines Gastes an diesen (mpdorf.js), dort trifft er dann den eigenen Helden.
export function animalBite(a, t, dmg) {
  if (!t || t.dead) return;
  sfxAt('biss', t.x, t.y, 0.85);
  if (t.team === 'remote') { if (G.mpTierBiss) G.mpTierBiss(a, t, dmg); return; }
  if (!t.st || (t.team === 'player' && cheatOn('god'))) return;
  const def = (t.st.armorDef || 0) + (t.st.shield || 0) * 0.5 + (t.mounted && t.st.horse ? (t.st.horse.def || 0) * 0.5 : 0);
  const d = Math.max(1, Math.round(dmg * rand(0.8, 1.25) * 8 / (8 + def)));
  t.hp -= d; t.flash = 0.18; t.combatT = 5;
  spawnHitFx(t, a.x, a.y, 'blut', 0.7);
  G.fx.push({ kind: 'text', x: t.x, y: t.y, text: String(d), color: '#ff9a7a', t: 0, dur: 0.8 });
  if (t.hp <= 0) unitDown(t, null);
}
G.animalBite = animalBite;
// Das nächste Tier, das gerade angreift (animals.js sammelt sie in jedem Bild)
function nearestBeast(u, r) {
  let best = null, bd = r;
  for (const a of G.tierAngreifer || []) {
    if (a.dead) continue;
    const d = Math.hypot(a.x - u.x, a.y - u.y);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}
function strikeLands(u) {
  const s = u.strike;
  u.strike = null;
  const t = s.t;
  if (u.dead || u.downT > 0 || !t || t.dead || G.time - s.at > 0.6) return;
  // Der Gegner ist inzwischen aus der Reichweite getreten (zurückgewichen, gestoßen, davongelaufen): Luftschlag
  if (Math.hypot(t.x - u.x, t.y - u.y) > u.st.range + 0.55) return;
  if (t.tier) { strikeAnimal(u, t, s); return; }
  applyHit(u, t, false, u.x, u.y, s.charge, s.crit);
  // Der Ansturm hat Wucht: Fußvolk prallt zurück und geht zu Boden, oder es fängt den Reiter ab (Gedränge, separate)
  if (s.charge && !t.dead && !t.mounted) { const dd = Math.hypot(t.x - u.x, t.y - u.y) || 1; chargeImpact(u, t, (t.x - u.x) / dd, (t.y - u.y) / dd, unitSpeed(u, true)); }
  if (s.charge && s.lance) lanceMaySplinter(u);
}

// ---------------------------------------------------------------- Treffer sichtbar machen
// Statt eines hellen Flecks: Funken, wo Eisen auf Eisen trifft (Parade, Kettenhemd, Helm), Späne vom Schild, Blut,
// wo die Klinge ins Fleisch geht; Staub, wenn einer zurückgeworfen wird. render.js (drawHitFx) zeichnet die Teilchen
// als kleine Flugbahnen, die nach unten fallen. Gegen die Flut in großen Schlachten: höchstens etwa 90 je Sekunde.
let fxBudget = 40, fxAt = 0;
export function spawnHitFx(t, ox, oy, art, k = 1) {
  if (!G.fx) return;
  fxBudget = Math.min(40, fxBudget + (G.time - fxAt) * 90); fxAt = G.time;
  if (fxBudget < 1) return;
  fxBudget--;
  let nx = t.x - ox, ny = t.y - oy;
  const d = Math.hypot(nx, ny);
  if (d < 1e-3) { const a = Math.random() * 6.28; nx = Math.cos(a); ny = Math.sin(a); } else { nx /= d; ny /= d; }
  const n = Math.round((art === 'blut' ? 6 : art === 'funken' ? 7 : 5) * Math.min(1.8, k)), parts = [];
  for (let i = 0; i < n; i++) {
    // Die meisten fliegen in Schlagrichtung weiter, ein paar seitlich weg
    const a = (Math.random() - 0.5) * (art === 'funken' ? 2.6 : 1.8), ca = Math.cos(a), sa = Math.sin(a);
    const sp = (art === 'funken' ? rand(1.2, 2.6) : art === 'staub' ? rand(0.2, 0.6) : rand(0.5, 1.5)) * (0.8 + 0.2 * k);
    parts.push({ vx: (nx * ca - ny * sa) * sp, vy: (ny * ca + nx * sa) * sp, vz: art === 'staub' ? rand(4, 10) : rand(art === 'blut' ? 8 : 20, art === 'funken' ? 70 : 42), s: rand(0.6, 1.4), r: rand(0, 6.3) });
  }
  const z = art === 'staub' ? 1 : t.mounted ? 27 : t.small ? 10 : t.wagon ? 12 : 15;
  G.fx.push({ kind: 'treffer', art, x: t.x, y: t.y, z: z + rand(-2, 2), parts, t: 0, dur: art === 'funken' ? 0.34 : art === 'staub' ? 0.6 : 0.55 });
}
G.hitFx = spawnHitFx;
// Ein Treffer stößt den Getroffenen ein Stück zurück (gleitend, in updateUnits): ein harter Hieb weiter, ein Hieb in
// den Schild kaum; wer zu Pferd sitzt, auf einem Posten steht oder in den Schranken reitet, bleibt, wo er ist
function knockBack(t, ox, oy, dist) {
  if (dist <= 0 || t.mounted || t.wagon || t.post || t.mz > 0 || t.tourney || t.noSep || t.team === 'remote' || (t.group && t.group.mirror)) return;
  const dx = t.x - ox, dy = t.y - oy, d = Math.hypot(dx, dy);
  if (d < 1e-3) return;
  const T = 0.16;
  t.kbX = (dx / d) * dist / T; t.kbY = (dy / d) * dist / T; t.kbT = T;
}

function applyHit(a, t, ranged = false, ox = a.x, oy = a.y, charge = false, critRoll = null) {
  if (t.dead) return;
  // Eine Figur eines Mitspielers oder (beim Gast) eine Gruppe, die der Gastgeber rechnet: Den Schaden rechnet ihr
  // Besitzer mit den echten Werten (pvp.js, mpwelt.js), hier nur der Schlag
  if (t.team === 'remote' || (t.group && t.group.mirror)) {
    t.flash = 0.18; t.combatT = 5;
    sfxAt(ranged ? schussKlang(shotKind(a))[3] : KLANG_FLEISCH[waffenKlang(a)], t.x, t.y, 0.8);
    spawnHitFx(t, ox, oy, (t.st && t.st.armorDef || 0) >= 6 ? 'funken' : 'blut');
    if (G.onRemoteHit) G.onRemoteHit(a, t, ranged, ox, oy, charge);
    return;
  }
  // Wer getroffen wird, merkt sich von wem (Notwehr beim Befehl „Rückzug“)
  if (t.team === 'player') { t.notwehrVon = a.src || a; t.notwehrT = G.time; }
  // Schutzzeit nach dem Wiedereinstieg (Mehrspieler): Held und Gefährten nimmt niemand gleich wieder auseinander
  if (G.s.schutz > 0 && t.team === 'player' && (t === G.s.player || t.kind === 'companion')) {
    t.flash = 0.12;
    if (G.time - (t.schutzFxT ?? -9) > 0.6) { t.schutzFxT = G.time; G.fx.push({ kind: 'text', x: t.x, y: t.y, text: 'geschützt', color: '#c8e0ff', t: 0, dur: 0.9 }); }
    return;
  }
  if (t.team === 'player' && cheatOn('god')) { t.flash = 0.12; G.fx.push({ kind: 'text', x: t.x, y: t.y, text: '0', color: '#c8d8e8', t: 0, dur: 0.8 }); return; }
  const face = shieldFacing(t, ox, oy), sh = t.st.shield || 0;
  // Bannerschlacht (banner.js): Formation, Führer, Moral, Speer gegen Reiter, Schildwall gegen Ansturm
  const bm = G.bb ? bannerHit(a, t, face, ranged, charge) : null;
  if (bm) charge = bm.charge;
  // Zählung für die Auswertung (Testmodus): Treffer von vorn, von der Seite, von hinten, Ansturm, abgefangen
  const hs = G.hitStats || (G.hitStats = { vorn: 0, seite: 0, hinten: 0, ansturm: 0, schild: 0, vorbei: 0, pariert: 0 });
  hs[face === 1 ? 'vorn' : face ? 'seite' : 'hinten']++; if (charge) hs.ansturm++;
  const show = a.team === 'player' || t.team === 'player';
  // Indirektes Feuer (keine Sichtlinie, world.js sichtFrei): blind im hohen Bogen über Mauer oder Dach. Viele Pfeile
  // gehen fehl, und wer einen Schild trägt, hält ihn über den Kopf: Er fängt 90 bis 100 % ab, ganz gleich, woher es kommt
  if (ranged === 'ind') {
    if (Math.random() < 0.35) { hs.vorbei = (hs.vorbei || 0) + 1; hs.indirekt = (hs.indirekt || 0) + 1; if (show) G.fx.push({ kind: 'text', x: t.x, y: t.y, text: 'vorbei', color: '#c8d0d8', t: 0, dur: 0.7 }); return; }
    if (sh > 0 && Math.random() < Math.min(1, 0.9 + (t.st.block || 0) * 0.2)) {
      sfxAt(schussKlang(shotKind(a))[1], t.x, t.y, 0.7);
      t.combatT = 5; hs.schild++; hs.indirekt = (hs.indirekt || 0) + 1;
      t.guardK = 'abwehr'; t.guardAt = G.time;
      spawnHitFx(t, ox, oy, 'splitter', 0.6);
      if (show) G.fx.push({ kind: 'text', x: t.x, y: t.y, text: 'Schild', color: '#c8d0d8', t: 0, dur: 0.8 });
      return;
    }
  }
  // Hinter den Zinnen (W2): Ein Teil der Pfeile und Bolzen prallt an der Brüstung ab
  if (ranged && t.mauerOben && !a.mauerOben && Math.random() < 0.25) {
    sfxAt(schussKlang(shotKind(a))[1], t.x, t.y, 0.7);
    t.combatT = 5; hs.schild++;
    if (show) G.fx.push({ kind: 'text', x: t.x, y: t.y, text: 'Zinne', color: '#c8d0d8', t: 0, dur: 0.8 });
    return;
  }
  // Lockere Ordnung: manch ein Pfeil fliegt durch die Lücken
  if (ranged && bm && bm.dodge && Math.random() < bm.dodge) { hs.vorbei = (hs.vorbei || 0) + 1; if (show) G.fx.push({ kind: 'text', x: t.x, y: t.y, text: 'vorbei', color: '#c8d0d8', t: 0, dur: 0.7 }); return; }
  // Der Schild fängt Treffer von vorn ab, von der Seite seltener: ein großer Schild öfter als ein kleiner, im Schildwall
  // deckt einer den anderen. Pfeile bleiben stecken, Hiebe gleiten ab.
  const blk = (t.st.block || 0) * (bm ? bm.blockMul : 1) * (face === 1 ? 1 : face ? 0.45 : 0);
  if (ranged && blk && Math.random() < Math.min(0.85, blk)) {
    sfxAt(schussKlang(shotKind(a))[1], t.x, t.y, 0.7);
    t.combatT = 5; hs.schild++;
    t.guardK = 'abwehr'; t.guardAt = G.time;
    spawnHitFx(t, ox, oy, 'splitter', 0.6);
    if (show) G.fx.push({ kind: 'text', x: t.x, y: t.y, text: 'Schild', color: '#c8d0d8', t: 0, dur: 0.8 });
    return;
  }
  const parried = !ranged && blk > 0 && Math.random() < Math.min(0.7, blk * 0.6);
  if (a.team === 'player' && t.group) engageGroup(t.group, 'ich');
  let { dmg, crit } = calcDamage(a, t, face, charge, critRoll);
  if (bm) dmg = Math.max(1, Math.round(dmg * bm.mul));
  // Ein Schlag aus der Bannerschlacht eines Mitspielers (pvp.js): dort zählt die langsame Gangart der Schlacht auch
  else if (a.paceMul) dmg = Math.max(1, Math.round(dmg * a.paceMul));
  // Hinter der Mauer: Wer verteidigt, nimmt weniger und teilt mehr aus (siege.js, Mauervorteil im Sturm)
  if (G.siege && G.siegeCover) { const cv = G.siegeCover(a, t); if (cv !== 1) dmg = Math.max(1, Math.round(dmg * cv)); }
  if (parried) { dmg = Math.max(1, Math.round(dmg * 0.3)); crit = false; hs.pariert = (hs.pariert || 0) + 1; }
  // Gangart der Kämpfe (KAMPF_TEMPO): halber Schaden, der Rest sammelt sich bis zum nächsten vollen Punkt
  {
    const roh = dmg * KAMPF_TEMPO + (t.hpRest || 0);
    dmg = Math.floor(roh + 1e-6);
    t.hpRest = roh - dmg;
  }
  // Für die Schlachtführung: Wann hat es zuletzt Treffer gegeben?
  if (t.group && t.group.tac) t.group.tac.lastHit = G.time;
  if (a.group && a.group.tac) a.group.tac.lastHit = G.time;
  // Pfeile klingen anders als Hiebe: in den Schild, an der Rüstung abprallend oder ins Fleisch
  const shield = sh && face > 0 && Math.random() < 0.4 * face, heavy = (t.st.armorDef || 0) >= 6;
  if (ranged) { const k = schussKlang(shotKind(a)); sfxAt(shield ? k[1] : heavy ? (Math.random() < 0.3 && k === SCHUSS_KLANG.pfeil ? 'FRN-011' : k[2]) : k[3], t.x, t.y, crit ? 1 : 0.8); }
  else sfxAt(nahKlang(a, shield, parried, heavy, crit), t.x, t.y, crit ? 1 : 0.8);
  if (t.mounted && !blockedSchlag(parried, shield, ranged)) {
    if (crit || charge) kampfStimme('PFD-003', t, 0.7, 1.5);
    else if (t === G.s.player && Math.random() < 0.15) kampfStimme('PFD-002', t, 0.6, 3);
  }
  // Abgefangen: mit dem Schild gedeckt oder mit der Klinge pariert (render.js zeigt das statt des Zusammenzuckens)
  if (parried || (shield && !ranged)) { t.guardK = sh && (shield || Math.random() < 0.6) ? 'abwehr' : 'parade'; t.guardAt = G.time; }
  // Was man sieht: Späne vom Schild, Funken an Klinge und Kettenhemd, sonst Blut; dazu ein Stoß nach hinten, bei einer
  // Parade prallt der Angreifer selbst ein wenig zurück
  const blocked = parried || (shield && !ranged);
  const art = blocked ? (t.guardK === 'abwehr' ? 'splitter' : 'funken') : heavy && !crit && !charge ? (Math.random() < 0.7 ? 'funken' : 'blut') : 'blut';
  spawnHitFx(t, ox, oy, art, crit || charge ? 1.6 : 1);
  if (!ranged) {
    if (parried && t.guardK === 'parade') knockBack(a, t.x, t.y, 0.08);
    knockBack(t, ox, oy, charge ? 0 : blocked ? 0.05 : crit ? 0.2 : 0.1);
    if (crit && !t.mounted) spawnHitFx(t, ox, oy, 'staub', 0.7);
  }
  t.hp -= dmg;
  t.flash = 0.18;
  t.combatT = 5;
  const col = t.team === 'player' ? '#ff8a6a' : crit || charge ? '#ffd84a' : face === 0 ? '#ffb070' : '#fff4d8';
  if (dmg > 0) G.fx.push({ kind: 'text', x: t.x, y: t.y, text: crit || charge ? `${dmg}!` : String(dmg), color: col, t: 0, dur: 1.0 });
  if (G.onHit) G.onHit(t, dmg, crit || charge);
  if (charge && show) G.fx.push({ kind: 'text', x: t.x, y: t.y - 0.6, text: 'Ansturm!', color: '#ffd84a', t: 0, dur: 1.2 });
  // Ein Ansturm von vorn in Schildwall und Speere: Die Speerträger stoßen zurück
  if (bm && bm.counter && !a.dead && !t.dead && t.hp > 0) {
    if (show) G.fx.push({ kind: 'text', x: a.x, y: a.y - 0.6, text: 'In die Speere!', color: '#ffb070', t: 0, dur: 1.2 });
    applyHit(t, a, false, t.x, t.y, false);
  }
  if (t.hp <= 0) unitDown(t, a);
  else if (!blocked && !t.wagon) kampfStimme(crit || charge ? 'KST-004' : 'KST-003', t, 0.65, 0.4);
  return { dmg, crit: crit || !!charge };
}

// Pfeil auf ein Tier (Jagd). Ein Pfeil zielt etwas vor ein laufendes Tier.
export function shootAnimal(u, a) {
  const d = Math.hypot(a.x - u.x, a.y - u.y);
  u.cd = u.st.cd * rand(0.92, 1.08);
  u.swing = u.swingT = swingTime(u);
  faceDir(u, a.x - u.x, a.y - u.y);
  const pk = shotKind(u), dur = Math.max(0.18, d / (SHOT_V[pk] || 15));
  let tx = a.x, ty = a.y;
  if (a.moving && a.goal) {
    const gd = Math.hypot(a.goal.x - a.x, a.goal.y - a.y) || 1;
    const v = (a.flee > 0 ? 2.4 : 0.5) * dur * 0.6;
    tx += ((a.goal.x - a.x) / gd) * v; ty += ((a.goal.y - a.y) / gd) * v;
  }
  const dmg = Math.max(1, Math.round(u.st.atk * rand(0.8, 1.2)));
  G.projectiles.push({ x: u.x, y: u.y, tx, ty, target: a, att: u, t: 0, dur, animal: true, dmg, bolt: pk === 'bolzen', pk });
}

// Wo ein Pfeil oder Bolzen danebengeht: ins Wasser, an Mauer und Stein, ins Holz im Wald, sonst in den Boden
function fehlKlang(p) {
  const W = G.world;
  if (!W) return 'FRN-013';
  const x = Math.floor(p.tx), y = Math.floor(p.ty), ti = tileAt(W, x, y);
  if (ti === T.WATER) return 'FRN-015';
  if (W.block && x >= 0 && y >= 0 && x < W.N && y < W.N && W.block[y * W.N + x]) return p.bolt ? 'FRN-027' : 'FRN-014';
  if (ti === T.FOREST && Math.random() < 0.5) return p.bolt ? 'FRN-028' : 'FRN-008';
  return 'FRN-013';
}
const blockedSchlag = (parried, shield, ranged) => parried || (shield && !ranged);
export function updateProjectiles(dt) {
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const p = G.projectiles[i];
    p.t += dt;
    if (p.t >= p.dur) {
      const tg = p.target;
      if (p.animal) {
        if (p.npcHunt) { if (!tg.dead) takeAnimal(tg); }
        else if (!tg.dead && Math.hypot(tg.x - p.tx, tg.y - p.ty) < 1.1) { sfxAt(schussKlang(p.pk)[3], tg.x, tg.y, 0.7); hitAnimal(tg, p.dmg, p.att); }
        else sfxAt(p.pk === 'stein' ? 'FRN-034' : 'FRN-013', p.tx, p.ty, 0.6);
      } else if (p.visual) { /* nur zu sehen: der Pfeil eines Mitspielers */ }
      else if (!tg.dead && Math.hypot(tg.x - p.tx, tg.y - p.ty) < 1.2) { salve('ein', p.tx, p.ty, 'FRN-007'); applyHit(p.att, tg, p.ind ? 'ind' : true, p.x, p.y); }
      else { salve('ein', p.tx, p.ty, 'FRN-007'); sfxAt(p.pk === 'stein' ? 'FRN-034' : fehlKlang(p), p.tx, p.ty, 0.6); }
      if (p.bolt && !p.visual && p.att && !p.att.dead) kampfStimme('FRN-020', p.att, 0.5, 0.7);
      G.projectiles.splice(i, 1);
    }
  }
}

// Mehrspieler: Ein Mitspieler hat eine deiner Figuren getroffen (pvp.js). Der Schaden wird hier mit den Werten deiner
// Figur gerechnet; eine Bande aus deinem Auftrag wehrt sich dann.
export function applyRemoteHit(t, info) {
  if (!t || t.dead) return;
  const a = { st: { atk: Math.max(1, +info.atk || 1), horse: info.hatk ? { atk: +info.hatk } : null }, mounted: !!info.hatk, team: 'remote', x: +info.x, y: +info.y, peer: info.peer || null, seat: info.seat || null, aid: info.aid || null,
    paceMul: info.pm > 0 && info.pm < 1 ? +info.pm : 0,
    // Feldschlacht zwischen Menschen (pvp.js, banner.js): das Schattenbanner des Angreifers (seine Formation zählt) und
    // der Angreifer, wie er hier zu sehen ist (wer getroffen wird, wendet sich gegen ihn)
    bnr: info.bnr || null, inForm: !!info.fi, src: info.src || null };
  if (t.group) { engageGroup(t.group, info.seat || '?'); t.group.byRemote = true; }
  t.lastRemote = info.by || null;
  applyHit(a, t, info.r === 2 ? 'ind' : !!info.r, a.x, a.y, info.c === 2 ? 'lanze' : !!info.c);
}

// Eine Gruppe greift an. Im Mehrspieler merkt sie sich, gegen wen (foes: 'ich' der Gastgeber, sonst Plätze der Gäste);
// so lässt eine Bande, die mit einem Gast kämpft, die anderen in Ruhe
export function engageGroup(g, who) {
  // Beim Gast eine Gruppe des Gastgebers: kurz hier schon im Kampf, dort greift sie an (mpwelt.js)
  if (g.mirror) { g.engaged = true; g.localEngage = G.time + 3; if (G.onMirrorEngage) G.onMirrorEngage(g); return; }
  if (!g.engaged) { g.engaged = true; g.foes = G.mp ? new Set([who]) : null; }
  else if (g.foes) g.foes.add(who);
}

// Mehrspieler: Abstand der nächsten Menschen (du, die Helden und Gefährten der Mitspieler) zu einem Punkt
// Helden und Gefährten der Mitspieler, einmal je Bild aus allen fremden Figuren gesucht (dort stehen auch ihre Truppen)
let mListe = [], mT = -1, mR = null, mN = -1;
const KEINE_MENSCHEN = [];
export function menschenListe() {
  const R = G.remoteUnits;
  if (!R || !R.length) return KEINE_MENSCHEN;
  if (mT === G.time && mR === R && mN === R.length) return mListe;
  mT = G.time; mR = R; mN = R.length;
  mListe = [];
  for (const o of R) if (!o.dead && (o.rk === 'held' || o.rk === 'gefaehrte')) mListe.push(o);
  return mListe;
}
G.menschenListe = menschenListe;
// Raster der Helden für eine Reichweite r (Summe der Achsenabstände): Zellen der Größe r, jeder Held steht in allen Zellen,
// die sein Umkreis berührt. Gibt zu einem Ort die Helden zurück, die in Frage kommen (oder undefined)
export function heldRaster(heroes, r) {
  const Z = new Map();
  for (const h of heroes) {
    if (!Number.isFinite(h.x) || !Number.isFinite(h.y)) continue;
    for (let zx = Math.floor((h.x - r) / r); zx <= Math.floor((h.x + r) / r); zx++) for (let zy = Math.floor((h.y - r) / r); zy <= Math.floor((h.y + r) / r); zy++) {
      const k = zx * 65536 + zy, l = Z.get(k);
      if (l) l.push(h); else Z.set(k, [h]);
    }
  }
  return (x, y) => Z.get(Math.floor(x / r) * 65536 + Math.floor(y / r));
}
export function humanDist(x, y) {
  const p = G.s.player;
  let q = p.dead ? Infinity : (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
  for (const o of menschenListe()) {
    if (o.dead) continue;
    const dx = o.x - x, dy = o.y - y, m = dx * dx + dy * dy;
    if (m < q) q = m;
  }
  return Math.sqrt(q);
}

export function grantXp(u, amount) {
  if (!u || u.dead || (u.kind !== 'player' && u.kind !== 'companion')) return;
  u.xp += Math.round(amount * (buffActive() ? 1.15 : 1));
  while (u.xp >= xpNeeded(u.level) && u.level < 12) {
    u.xp -= xpNeeded(u.level);
    u.level++;
    const old = u.st.maxHp;
    computeStats(u);
    u.hp += u.st.maxHp - old;
    log(`${u.kind === 'player' ? 'Du erreichst' : `${u.name} erreicht`} Stufe ${u.level}.`, 'good');
    sfx('UI-015', 0.75);
  }
}

// Wie der Gefallene gemalt ist: Waffenknecht in Rüstung (rot), Wegelagerer und Waldläufer (grün), Bauer und Bürger (braun)
function corpseOf(t, killer) {
  const r = t.eq && t.eq.ruestung;
  // Für den Sturz als 3D-Bewegung (render.js): Figur, Blickrichtung, nach vorn oder rücklings
  const fx = t.dirX ?? 0, fy = t.dirY ?? 1, front = killer ? (killer.x - t.x) * fx + (killer.y - t.y) * fy >= 0 : Math.random() < 0.6;
  const fig = { unit: t, dirX: fx, dirY: fy, fall: front ? 'fallen_rueck' : 'fallen_vor' };
  const typ = t.cls === 'bandit' || t.cls === 'waldlaeufer' || t.look === 'bandit' || t.look === 'wald' ? 'gruen'
    : t.kind === 'peasant' || t.cls === 'zivil' || (!r && t.cls !== 'ritter' && t.cls !== 'soldat') ? 'braun' : 'rot';
  return { typ, v: 1 + Math.floor(Math.random() * 4), flip: Math.random() < 0.5, fig };
}
function unitDown(t, killer) {
  t.dead = true;
  t.hp = 0;
  // Fällt einer auf der Mauer (W2), stürzt er in den Hof hinunter
  if (t.mauer) { t.x = t.mauer.fx; t.y = t.mauer.fy; t.mauer = null; t.mz = 0; t.mauerOben = null; t.mauerAb = false; }
  // Todesschrei oder Röcheln, dann der Sturz: in Rüstung scheppert es
  if (!t.wagon) {
    kampfStimme(Math.random() < 0.6 ? 'KST-005' : 'KST-006', t, 0.8, 0.5); kampfStimme((t.st && t.st.armorDef || 0) >= 4 ? 'RUE-011' : 'SCH-020', t, 0.7, 0.3);
    // Das Schwert fällt aus der Hand: auf Pflaster und Brücke klirrt es, auf Erde dumpf
    if (waffenKlang(t) === 'schwert' && Math.random() < 0.3 && G.world) { const ti = tileAt(G.world, Math.floor(t.x), Math.floor(t.y)); kampfStimme(ti === T.ROAD || ti === T.BRIDGE ? 'NAH-014' : 'NAH-015', t, 0.55, 0.4); }
  }
  // Wer einen Herrn erschlägt (herren.js): Im Mehrspieler trägt der die Folgen, nicht der Gastgeber
  if (t.herrLead) t.killer = killer || null;
  // Lebenslauf: Wer von deinen Leuten den Gegner niederstreckt (Bauern und Tiere zählen nicht)
  if (killer && t.kind !== 'peasant' && t.team !== killer.team) laufPlus(killer, 'besiegt');
  // Gefangenschaft (gefangen.js): Truppen nehmen dich oder einen Gefährten manchmal gefangen; holt ein Mensch einen
  // Heerführer vom Pferd, ist der sein Gefangener
  if (t.kind === 'player') { if (G.onHeroDown && G.onHeroDown(killer)) return; playerDefeated(); return; }
  // Im Banner: Moral, Führer, Gefangennahme (banner.js); ein Mann deiner Truppen verlässt das Heer
  const caught = t.bnr && G.bb ? bannerDown(t, killer) : false;
  if (t.kind === 'soldat') troopDown(t);
  if (t.kind === 'companion' && G.onCompanionDown && G.onCompanionDown(t, killer)) return;
  if (t.cmdLead && killer && G.onCmdLeadDown) G.onCmdLeadDown(t, killer);
  if (t.kind === 'companion') {
    laufPlus(t, 'verwundet');
    t.status = 'verwundet';
    t.woundedDays = 4;
    t.hp = 1;
    t.path = null;
    log(`${t.name} ist schwer verwundet und wird nach ${homeName()} gebracht.`, 'bad');
    G.fx.push({ kind: 'corpse', x: t.x, y: t.y, look: unitLook(t), t: 0, dur: 6, ...corpseOf(t, killer) });
    return;
  }
  if (!caught) G.fx.push({ kind: 'corpse', x: t.x, y: t.y, look: unitLook(t), t: 0, dur: 25, ...corpseOf(t, killer) });
  // Sein Pferd liegt daneben oder läuft davon (animals.js); nicht im Turnier, dort führt der Knappe es fort
  if (t.mounted && !t.tourney && t.eq && t.eq.pferd && G.reiterFaellt) G.reiterFaellt(t, killer);
  const g = t.group;
  // Auswertung der Feldschlacht (Testmodus): wer fällt durch wen
  if (g && g.tac && killer && killer.group) { const ks = G.killStats || (G.killStats = {}); const k = `${killer.group.type}:${killer.role || '?'}>${t.role || '?'}`; ks[k] = (ks[k] || 0) + 1; }
  countDead(t);
  if (t.kind === 'peasant') {
    // Mehrspieler (mpdorf.js): Ein Spiegel beim Gast meldet den Toten dem Gastgeber; beim Gastgeber sehen ihn die Gäste fallen
    if (t.mirror) { if (G.mpVillagerDown) G.mpVillagerDown(t); }
    else if (G.mpDorfDeath) G.mpDorfDeath(t);
    villagerKilled(t);
    return;
  }
  // Mehrspieler: Ein Mitspieler hat getroffen, er bekommt die Erfahrung (mpwelt.js)
  if (killer && killer.team === 'remote') { if (G.onRemoteKill) G.onRemoteKill(killer, t); }
  // Erfahrung nur für Kämpfe, an denen du beteiligt bist
  else if ((killer && killer.team === 'player') || (g && g.engaged)) {
    const xp = 6 + t.level * 6;
    grantXp(killer, xp);
    for (const c of partyMembers()) if (c !== killer) grantXp(c, Math.round(xp / 3));
    if (killer !== G.s.player) grantXp(G.s.player, Math.round(xp / 3));
  }
  if (g) {
    g.members = g.members.filter((m) => m !== t);
    g.fallen.push(t);
    if (g.members.length === 0) {
      g.lastKiller = killer || null;
      if (g.engaged) groupDestroyed(g);
      else feudLost(g);
    }
  }
}

function groupDestroyed(g) {
  const items = g.fallen.flatMap((m) => Object.values(m.eq).filter(Boolean)).filter((id) => id !== 'knueppel' && id !== 'pilgerstab');
  // Geldtruhe des Steuereintreibers, gerettete Reisende (verkehr.js)
  if (G.onGroupDestroyed) G.onGroupDestroyed(g);
  // Mehrspieler: Den letzten Schlag hat ein Mitspieler geführt, Beute und Ehre gehen an ihn (mpwelt.js)
  if (g.lastKiller && g.lastKiller.team === 'remote' && G.onRemoteVictory) G.onRemoteVictory(g, items);
  else if (!g.probe) { victorySpoils(g.type, items, g.herrHeer, !!g.questId); if (!G.bb) laufFeld('gefechte'); }
  onQuestGroupDestroyed(g);
  if (G.onQuestDone && g.questOwner) G.onQuestDone(g);
  const i = G.groups.indexOf(g);
  if (i >= 0) G.groups.splice(i, 1);
}
// Beute, Ansehen und Ruhm für einen Sieg über eine Gruppe (auch beim Gast, wenn der Gastgeber die Gruppe gerechnet hat)
export function victorySpoils(type, items, herrId = null, quest = false) {
  // Das Heer eines Herrn trägt seinen Namen (herrpolitik.js)
  if (herrId && G.herrHeerTyp) G.herrHeerTyp(herrId);
  const gt = GROUP_TYPES[type];
  if (!gt) return;
  const gold = randInt(gt.gold[0], gt.gold[1]);
  G.s.gold += gold;
  const loot = [`${gold} Gold`];
  if (Math.random() < (gt.itemChance || 0)) {
    if (items.length) {
      const it = pick(items);
      G.s.inventory.push(it);
      loot.push(ITEMS[it].name);
      sfx(['waffe', 'schild', 'ruestung', 'helm'].includes(ITEMS[it].slot) ? 'UI-004' : 'UI-006', 0.6);
    }
  }
  if (gt.goods) {
    const good = pick(LAND_GOODS);
    const n = Math.min(randInt(4, 10), cargoFree());
    if (n > 0) { addCargo(good, n); loot.push(`${n} ${GOODS[good].name}`); }
  }
  log(`Sieg über ${quest ? 'die gesuchte Bande' : gt.acc}! Beute: ${loot.join(', ')}.`, 'good');
  if (gt.kill) for (const [f, v] of Object.entries(gt.kill)) changeRep(f, v);
  if (herrId) changeHerrRel(herrId, gt.army ? -12 : -30, gt.army ? 'Du hast sein Heer geschlagen' : 'Du hast seinen Handelszug überfallen');
  if (gt.renown) addRenown(gt.renown);
  // Kleine Kampagne: eine Räuberbande geschlagen (kampagne.js)
  if (G.kampagneSieg) G.kampagneSieg(type);
}

// Schutz nach dem Wiedereinstieg (Spieltest: „ein Spieler kann einen anderen leer looten und griefen, wenn er einfach
// seine Burg abcampt“): eine Minute lang kann niemand dir oder deinen Gefährten etwas anhaben. Greifst du selbst an,
// ist er vorbei.
const SCHUTZ_ZEIT = 60;
export function schutzBeginn(sek = SCHUTZ_ZEIT) {
  G.s.schutz = sek;
  log(`Eine Minute lang kann dir und deinen Gefährten niemand etwas anhaben. Greifst du selbst an, ist der Schutz vorbei.`, 'info');
}
function schutzEnde(selbst) {
  if (!(G.s.schutz > 0) && selbst) return;
  G.s.schutz = 0;
  log(selbst ? 'Du greifst an: Dein Schutz ist vorbei.' : 'Deine Schutzzeit ist vorbei.', 'info');
}

// Daheim niedergestreckt, solange die Burg nicht gestürmt ist (Spieltest: „wird automatisch gefangen genommen, obwohl
// die Burg noch nicht gestürmt ist“): Deine Leute tragen dich ins Hospiz, die Mönche pflegen dich. Niemand nimmt dich
// gefangen, und Gold und Ladung bleiben dir. Je besser das Hospiz, desto schneller stehst du wieder; ohne Hospiz liegst
// du im Rittersaal, das dauert länger. Erst wenn der Feind stürmt, kann er dich fassen.
export function heimGenesungMoeglich() {
  const p = G.s.player, s = castleSite();
  if (!s || G.bb || G.s.captive || G.s.genesung) return false;
  const sg = G.siege;
  if (sg && sg.site === s && sg.stage === 'sturm') return false;
  return imHeimHof(p.x, p.y);
}
function hospizPlatz() {
  const plots = castlePlots(), lay = castleLayout();
  for (let i = 0; i < plots.length; i++) if (plots[i] && plots[i].id === 'hospiz' && lay[i]) {
    const q = lay[i], n = nearestWalkable(G.world, Math.floor(q.x), Math.floor(q.y + 1), 3);
    if (n) return { x: n.x + 0.5, y: n.y + 0.5 };
  }
  return null;
}
export function heimGenesung() {
  const p = G.s.player, lv = bLevel('hospiz');
  const dauer = lv ? 100 - lv * 22 : 130;
  const ort = (lv && hospizPlatz()) || hofPlatz(0) || { x: p.x, y: p.y };
  laufPlus(p, 'verwundet');
  G.s.genesung = { rest: dauer, voll: dauer, x: ort.x, y: ort.y, lv };
  p.dead = true; p.hidden = true; p.path = null; p.attackTarget = null; p.mounted = false;
  p.hp = Math.max(1, Math.round(p.st.maxHp * 0.15));
  p.x = ort.x; p.y = ort.y;
  for (const c of partyMembers()) { c.path = null; c.attackTarget = null; }
  G.s.safeTime = Math.max(G.s.safeTime || 0, 12);
  log(lv ? `Du gehst zu Boden. Deine Leute tragen dich ins Hospiz, die Brüder verbinden deine Wunden. In etwa ${Math.round(dauer)} Augenblicken stehst du wieder.`
    : `Du gehst zu Boden. Deine Leute tragen dich in den Rittersaal und legen dich auf eine Bank. Ein Hospiz würde dich schneller heilen. In etwa ${Math.round(dauer)} Augenblicken stehst du wieder.`, 'bad');
  rebuildUnits();
}
G.heimGenesungMoeglich = heimGenesungMoeglich;
G.heimGenesung = heimGenesung;
function genesungTick(dt) {
  const g = G.s.genesung, p = G.s.player;
  if (!g) return;
  g.rest -= dt;
  p.hp = Math.max(p.hp, Math.round(p.st.maxHp * (0.15 + 0.65 * Math.min(1, 1 - g.rest / g.voll))));
  if (g.rest > 0) return;
  G.s.genesung = null;
  p.dead = false; p.hidden = false; p.x = g.x; p.y = g.y; p.path = null;
  for (const c of partyMembers()) { placeNear(c, p.x, p.y, 1.5); c.path = null; }
  log(g.lv ? 'Du bist wieder auf den Beinen. Die Brüder im Hospiz entlassen dich.' : 'Du bist wieder auf den Beinen.', 'good');
  if (G.mp) schutzBeginn();
  rebuildUnits();
}

function playerDefeated() {
  const p = G.s.player;
  laufPlus(p, 'verwundet');
  // Mitten in der Bannerschlacht: Der Herr ist gefallen, die Banner kämpfen ohne ihn weiter (banner.js). Seine Knappen
  // tragen ihn hinter die eigenen Reihen; die Schlacht geht vor deinen Augen weiter.
  if (G.bb) {
    bannerHeroDown();
    const r = bannerRearSpot();
    p.dead = false; p.hp = Math.round(p.st.maxHp * 0.3); p.path = null; p.attackTarget = null; p.mounted = false;
    if (r) { p.x = r.x; p.y = r.y; }
    for (const c of partyMembers()) { if (!c.bnr) { placeNear(c, p.x, p.y, 1.5); c.path = null; } }
    G.s.safeTime = 8;
    log('Du gehst zu Boden. Deine Knappen tragen dich hinter die eigenen Reihen. Komm zu Atem und zeig dich deinen Leuten (C), sonst glauben sie dich tot.', 'bad');
    rebuildUnits();
    return;
  }
  // Im Mehrspieler kostet ein Sturz Gold und Ladung höchstens einmal am Tag: Wer immer wieder niedergeschlagen wird,
  // soll nicht leer geplündert werden
  // F23: In der Lehrzeit kostet ein Sturz nichts
  const lehr = !G.mp && !!(G.kampagneSchutz && G.kampagneSchutz());
  const zahlt = !lehr && (!G.mp || G.s.lossDay !== G.s.day);
  const lost = zahlt ? Math.floor(G.s.gold * 0.2) : 0;
  if (zahlt) {
    G.s.lossDay = G.s.day;
    G.s.gold -= lost;
    for (const k of Object.keys(G.s.cargo)) G.s.cargo[k] = Math.floor(G.s.cargo[k] / 2);
  }
  const site = homeBase();
  // Zurück in den Hof der eigenen Burg, hinter die Mauern (nicht vor das Tor, wo der Feind wartet)
  const hof = castleSite() === site ? hofPlatz(0) : null;
  log(`Du wurdest niedergeschlagen. ${hof ? 'Deine Leute tragen dich in den Hof' : 'Bauern bringen dich'} nach ${homeName()}. ${zahlt ? `Verloren: ${lost} Gold und die Hälfte der Ladung.` : lehr ? 'In der Lehrzeit verlierst du dabei nichts.' : 'Heute hast du schon einmal bezahlt: Diesmal verlierst du nichts.'}`, 'bad');
  p.dead = false;
  const spot = hof || (site.type === 'spieler' ? { x: site.x + 0.3, y: site.y + 2.6 } : (nearestWalkable(G.world, Math.floor(site.x), Math.floor(site.y + (site.ringR || 4) + 2), 10) || { x: site.x, y: site.y + 8 }));
  p.x = spot.x + (hof || site.type === 'spieler' ? 0 : 0.5); p.y = spot.y + (hof || site.type === 'spieler' ? 0 : 0.5);
  p.hp = Math.round(p.st.maxHp * 0.5);
  p.path = null; p.attackTarget = null; p.mounted = false;
  for (const c of partyMembers()) { placeNear(c, p.x, p.y, 1.5); c.hp = Math.max(c.hp, Math.round(c.st.maxHp * 0.3)); c.path = null; }
  for (const g of G.groups) { g.engaged = false; g.path = null; g.wait = rand(4, 8); }
  G.s.safeTime = 12;
  if (G.mp) schutzBeginn();
  rebuildUnits();
}

// Das Gefolge eines Herrn heißt in Meldungen nach ihm („Graf Robert de Beaumont mit seinem Gefolge greift das Gefolge
// von Graf William de Ferrers an!“), sonst stünde zweimal „der Herr und sein Gefolge“ da; alle anderen nach ihrer Art
export function gruppenName(g) {
  const gt = GROUP_TYPES[g.type] || {};
  const l = g.herrId && g.members.find((u) => u.herrLead && u.name && !u.dead);
  return l ? { ...gt, name: l.name, nom: `${l.name} mit seinem Gefolge`, acc: `das Gefolge von ${l.name}`, pl: false } : gt;
}
export function provokeGroup(g) {
  const gt = gruppenName(g);
  g.provoked = true;
  engageGroup(g, 'ich');
  if (g.mirror && G.onMirrorProvoke) G.onMirrorProvoke(g);
  // Ein Vogelfreier oder dein Fehdegegner (fehden.js): Das ist dein Recht, es kostet weder Ansehen noch Frieden
  if (g.herrId && G.herrFreiErlaubt && G.herrFreiErlaubt(g.herrId)) { log(`Du greifst ${gt.acc} an. Das Recht ist auf deiner Seite.`, 'bad'); return; }
  if (g.faction) changeRep(g.faction, -5);
  log(`Du greifst ${gt.acc} an!`, 'bad');
  // Gottesfriede: Donnerstag bis Sonntag ruht die Fehde (Räuber und Waldleute ausgenommen)
  const gf = g.faction || gt.faction;
  truceBreach(!gf || gf === 'waldleute' || g.type === 'banditen');
  // Ein Angriff auf Truppen, Reisende oder Steuereintreiber einer Partei bricht den Landfrieden (landfrieden.js)
  if (G.onBreach && (g.faction || gt.faction) && (g.faction || gt.faction) !== 'waldleute' && g.type !== 'banditen') G.onBreach(g, 'angriff');
}

// ---------------------------------------------------------------- Formation
function formationSlot(k) {
  const p = G.s.player;
  const row = Math.floor(k / 2) + 1, side = k % 2 ? 1 : -1;
  // gedämpfte Blickrichtung des Helden: das Gefolge schwenkt nicht bei jedem Wegpunkt mit
  const dx = G.pHead ? G.pHead.x : p.dirX || 0.7, dy = G.pHead ? G.pHead.y : p.dirY || 0.7;
  return {
    x: p.x - dx * row * 1.05 + -dy * side * 0.75,
    y: p.y - dy * row * 1.05 + dx * side * 0.75,
  };
}

// ---------------------------------------------------------------- Aktualisierung
// ---------------------------------------------------------------- Nachlaufen statt Springen
// Wer weit hinter seinem Platz liegt (Stau in einer langen Kolonne, Umweg um einen Fluss, nach dem Verfolgen), läuft
// hin, statt neben den Helden zu springen. Versetzt wird nur gleich nach einem Sprung des Helden (Fähre, Seereise,
// Gefangenschaft, Reise), oder wenn jemand 20 Sekunden nicht vorankommt und weder er noch sein Platz im Bild ist:
// Dann sieht den Sprung niemand.
let sprungX = null, sprungY = 0;
function heldSprungMerken() {
  const p = G.s.player;
  if (sprungX !== null && Math.abs(p.x - sprungX) + Math.abs(p.y - sprungY) > 24) G.heldSprungT = G.time;
  sprungX = p.x; sprungY = p.y;
}
export function imBild(x, y) {
  const c = G.cam, v = G.view;
  if (!c || !v || !v.w) return true;
  const z = c.zoom || 1, sx = (isoX(x, y) - c.x) * z, sy = (isoY(x, y) - c.y) * z;
  return Math.abs(sx) < v.w / 2 + 90 && Math.abs(sy) < v.h / 2 + 140;
}
function versetzen(u, tx, ty) {
  if (isWalkable(G.world, tx, ty)) { u.x = tx; u.y = ty; } else placeNear(u, tx, ty, 2.5);
  u.chase = null; u.festT = null; u.path = null;
}
export function nachlaufen(u, tx, ty, dt) {
  if (G.time - (G.heldSprungT ?? -99) < 2) { versetzen(u, tx, ty); return; }
  const d = Math.hypot(tx - u.x, ty - u.y);
  // Kommt er voran? (jede Annäherung um 2 Felder setzt die Uhr zurück; wer eine Weile nicht nachlief, beginnt neu)
  if (!u.festT || G.time - (u.festSeen ?? -99) > 1 || d < u.festD - 2) { u.festT = G.time; u.festD = d; }
  u.festSeen = G.time;
  if (G.time - u.festT > 20 && !imBild(u.x, u.y) && !imBild(tx, ty)) { versetzen(u, tx, ty); return; }
  u.catchUp = true;
  chaseTo(u, tx, ty, dt, 0.5, 1.6);
}

export function updateUnits(dt) {
  const p = G.s.player;
  heldSprungMerken();
  G.chaseBudget = G.combatants && G.combatants.length > 120 ? 5 : 14;
  // Fern von allen Helden braucht niemand Gangart und Mauerprüfung: Mit allen Ländern Europas sind es über zwanzigtausend
  // Figuren. Wer wach ist (nah an einem Helden, im Kampf, dein Gefolge), wird alle 0,3 s neu bestimmt; nur diese gehen
  // wir in jedem Bild durch.
  const heroes = [p];
  for (const o of G.remoteUnits || []) if (!o.dead && o.rk === 'held') heroes.push(o);
  // Für Tiere und Dorfleben (animals.js, life.js): Beim Gastgeber leben die Orte um jeden Helden (mpdorf.js)
  G.heroes = heroes;
  // Bei vielen Helden (Mehrspieler) ein grobes Raster: Jede Figur prüft nur die Helden ihrer Zelle, nicht alle 16
  const viele = heroes.length > 2, nah90 = viele ? heldRaster(heroes, 90) : null;
  const nearHero = (u) => { const l = viele ? nah90(u.x, u.y) : heroes; if (l) for (const h of l) if (Math.abs(u.x - h.x) + Math.abs(u.y - h.y) < 90) return true; return false; };
  G.awakeT = (G.awakeT || 0) - dt;
  if (G.awakeT <= 0 || !G.awake || G.awakeN !== G.units.length || G.awakeBb !== G.bb) {
    G.awakeT = 0.3; G.awakeN = G.units.length; G.awakeBb = G.bb;
    G.awake = G.units.filter((u) => u.team === 'player' || u.bnr || (u.group && (u.group.engaged || u.group.feud)) || nearHero(u));
  }
  // Alle, die gerade kämpfen können: nur sie kommen als Gegner in Frage
  // Wer an Bord ist (flotte.js), steht nicht zum Kampf bereit
  G.combatants = G.awake.filter((o) => !o.dead && !o.hidden && (o.team === 'player' || o.bnr || (o.group && (o.group.engaged || o.group.feud))));
  // Helden, Gefolge und Auftrags-Banden der Mitspieler (pvp.js)
  if (G.remoteUnits && G.remoteUnits.length) for (const o of G.remoteUnits) if (!o.dead && !o.hidden) G.combatants.push(o);
  buildCombatGrid();
  for (const u of G.awake) {
    u.moving = false;
    if (u.cd > 0) u.cd -= dt;
    if (u.flash > 0) u.flash -= dt;
    if (u.swing > 0) u.swing -= dt;
    if (u.strike && G.time >= u.strike.at) strikeLands(u);
    if (u.kbT > 0) {
      const s = Math.min(dt, u.kbT), nx = u.x + u.kbX * s, ny = u.y + u.kbY * s;
      u.kbT -= dt;
      if (isWalkable(G.world, nx, ny)) { u.x = nx; u.y = ny; } else u.kbT = 0;
    }
    if (u.combatT > 0) { u.combatT -= dt; if (u.combatT <= 0 && u === G.s.player && waffenKlang(u) === 'schwert' && !u.dead) sfxAt('NAH-002', u.x, u.y, 0.55, 12); }
    if (u.team !== 'player' && !(u.group && (u.group.engaged || u.group.feud)) && !nearHero(u)) { u.run = false; u.catchUp = false; continue; }
    u.run = wantsRun(u);
    u.catchUp = false;
    // Wer auf einer neu gebauten Mauer steht, wird daneben gesetzt. Nicht die Turnierritter (und du in den Schranken):
    // Sie reiten feste Wege um Schranke und Zelte, ihr Wartepunkt vor dem Zelt liegt auf einem gesperrten Feld.
    // Gespiegelte Figuren (beim Gast die Gruppen des Gastgebers) stellt ihr Rechner, nicht wir
    const scripted = u.tourney || (u === p && G.tour && G.tour.lock) || (u.group && u.group.mirror) || u.mz > 0;
    if (!u.hidden && !scripted && !isWalkable(G.world, u.x, u.y)) {
      const n = nearestWalkable(G.world, Math.floor(u.x), Math.floor(u.y), 4);
      if (n) { u.x = n.x + 0.5; u.y = n.y + 0.5; u.chase = null; }
    }
  }
  if (G.s.safeTime > 0) G.s.safeTime -= dt;
  if (G.s.genesung) genesungTick(dt);
  if (G.s.schutz > 0) { G.s.schutz -= dt; if (G.s.schutz <= 0) schutzEnde(false); }

  const px0 = p.x, py0 = p.y;
  // Auf See (flotte.js) steuert der Held die Schiffe; Gefolge und Banner sind an Bord
  const anBord = flotteAnBord();
  if (anBord) flotteTick(dt); else updatePlayer(p, dt);
  // Geschwindigkeit des Helden: ihr folgt das Gefolge gleichmäßig
  if (dt > 0) { const vx = (p.x - px0) / dt, vy = (p.y - py0) / dt; G.playerVel = Math.hypot(vx, vy) > 8 ? { x: 0, y: 0 } : { x: vx, y: vy }; }
  if (!G.pHead) G.pHead = { x: p.dirX || 0.7, y: p.dirY || 0.7 };
  if (p.moving && dt > 0) {
    const k = Math.min(1, dt * 1.5), h = G.pHead;
    h.x += ((p.dirX ?? h.x) - h.x) * k; h.y += ((p.dirY ?? h.y) - h.y) * k;
    const l = Math.hypot(h.x, h.y) || 1; h.x /= l; h.y /= l;
  }
  const party = partyMembers();
  if (!anBord) {
    party.forEach((c, k) => { if (!c.dead) updateCompanion(c, k, dt); });
    updateTroops(dt);
  }
  const others = !!(G.remoteUnits && G.remoteUnits.length);
  for (const g of G.groups) {
    // Gespiegelte Gruppen (beim Gast) bewegt der Gastgeber (mpwelt.js); im Mehrspieler zählen alle Menschen in der Nähe
    if (g.mirror) continue;
    // Weit fern von allen Menschen (updateGroups merkt es sich jede halbe Sekunde): ohne neue Abstandsrechnung
    const fest = g.engaged || g.feud || g.bb;
    const hd = g._fern && !fest ? 999 : others ? humanDist(g.x, g.y) : Math.hypot(g.x - p.x, g.y - p.y), near = hd < 55, far = hd > 110;
    // Ganz fern rückt die Aufstellung nur ab und zu nach (sieht keiner, kostet bei Tausenden Figuren viel)
    if (far && !fest && ((G.frameNo || 0) + (g.id || 0)) % 12) continue;
    for (let k = 0; k < g.members.length; k++) {
      const m = g.members[k];
      if (near || fest) updateGroupMember(m, g, k, dt);
      else {
        // Ganz fern genügt die Aufstellung ohne Prüfung; auf dem Weg heran werden die Plätze geprüft
        const as = g.army ? armySlot(g, m) : null, o = as ? null : g.army ? armyOffset(g, k) : memberOffset(k);
        const tx = as ? as.x : g.x + o.x, ty = as ? as.y : g.y + o.y;
        if (far || isWalkable(G.world, tx, ty)) { m.x = tx; m.y = ty; } else { m.x = g.x; m.y = g.y; }
      }
    }
  }
  // Bewohner beim Gast spiegeln den Gastgeber (mpdorf.js) und rechnen nichts selbst
  // Nur die Bauern in der Nähe eines Helden (naehe.js): Es sind Zehntausende
  const nah60 = viele ? heldRaster(heroes, 60) : null;
  for (const v of nahListe('bauern', G.peasants, 60, heroes)) {
    if (v.mirror) continue;
    const l = viele ? nah60(v.x, v.y) : heroes;
    if (l) for (const h of l) if (Math.abs(v.x - h.x) + Math.abs(v.y - h.y) < 60) { updateVillager(v, dt); break; }
  }
  updateSayings(dt);
  separate(dt);
  updateTowers(dt);
  // Regeneration außerhalb des Kampfes: für Held, Gefährten und Bannertruppen (F11). Nahe der Burg mit Hospiz rasch,
  // mit dem Feldscher (Hospiz ab Stufe 2) unterwegs schneller; wen er gerade verbindet, der heilt noch rascher
  const hz = bLevel('hospiz'), home = castleSite();
  const field = [1, 1, 1.5, 2][hz];
  const fs = feldscherTick(p, party, hz, anBord, dt);
  const regen = (u) => {
    if (u.dead || u.combatT > 0 || !u.st || u.hp >= u.st.maxHp) return;
    const atHome = hz && home && (Math.hypot(u.x - home.x, u.y - home.y) < HEIL_BURG_R || imHeimHof(u.x, u.y));
    const mitFs = fs && Math.abs(u.x - fs.x) + Math.abs(u.y - fs.y) < FELDSCHER_R;
    const pflege = fs && fs.pflegt === u ? 3 : 1;
    u.hp = Math.min(u.st.maxHp, u.hp + u.st.maxHp * 0.015 * dt * (mitFs ? field : 1) * (atHome ? 5 : 1) * pflege);
    // Sichtbar: ab und zu ein grünes Kreuz über dem, der heilt (in der Burg mit Hospiz oder unter der Hand des Feldschers)
    if ((atHome || pflege > 1) && (u._heilFx = (u._heilFx || rand(0, 2.5)) - dt) <= 0) {
      u._heilFx = pflege > 1 ? 0.9 : rand(2.2, 3.4);
      G.fx.push({ kind: 'text', x: u.x, y: u.y - 0.25, text: '✚', sym: 'heilung', color: '#86d97c', t: 0, dur: 1.3 });
    }
  };
  regen(p);
  party.forEach(regen);
  if (!G.bb) for (const u of G.s.troops || []) regen(u);

  // Gefallene entfernen (die ganze Liste nur alle halbe Sekunde durchsehen; Kämpfe gibt es ohnehin nur in der Nähe)
  G.deadScanT = (G.deadScanT || 0) - dt;
  const scanAll = G.deadScanT <= 0;
  if (scanAll) G.deadScanT = 0.5;
  if (G.awake.some((u) => u.dead) || (scanAll && G.units.some((u) => u.dead))) {
    if (party.some((c) => c.status !== 'party' || c.dead)) { /* Status bereits gesetzt */ }
    G.units = G.units.filter((u) => !u.dead || u.kind === 'player');
    rebuildUnits();
  }
  G.frameNo = (G.frameNo || 0) + 1;
  for (const u of G.awake) {
    if (u.moving) u.anim += dt;
    // Anlauf zu Pferd (für den Ansturm): Strecke im Lauf, sie verfällt im Stand
    if (u.mounted) {
      const dd = u._px === undefined ? 0 : Math.hypot(u.x - u._px, u.y - u._py);
      u.runDist = u.moving && u.run && dd < 1 ? Math.min(12, (u.runDist || 0) + dd) : Math.max(0, (u.runDist || 0) - dt * 3);
    }
    u._px = u.x; u._py = u.y;
  }
}

// ---------------------------------------------------------------- Feldscher (F11)
// Ab Hospiz Stufe 2 reist ein Feldscher mit dem Helden: eine eigene Figur ohne Waffe, die hinter dem Gefolge geht.
// Steht der Held still und ist kein Kampf, geht er zum am schwersten Verletzten in der Nähe und verbindet ihn.
// Er ist nicht im Spielstand: Er entsteht aus der Stufe des Hospizes neu (G.feldscher, rebuildUnits).
const HEIL_BURG_R = 16, FELDSCHER_R = 26;
function feldscherTick(p, party, hz, anBord, dt) {
  const soll = hz >= 2 && !anBord && !p.dead && !p.hidden && !G.s.captive && !G.s.genesung && !(G.tour && G.tour.lock);
  let f = G.feldscher;
  if (!soll) {
    if (f) { G.feldscher = null; rebuildUnits(); }
    return null;
  }
  if (!f) {
    f = G.feldscher = makeUnit({ kind: 'npc', team: 'neutral', cls: 'zivil', name: 'Feldscher', level: 1, tunic: '#5d6b4a', look: 'moench' });
    f.feldscher = true;
    placeNear(f, p.x - (G.pHead ? G.pHead.x : 0.7) * 2, p.y - (G.pHead ? G.pHead.y : 0.7) * 2, 1.2);
    if (!G.s.feldscherGemeldet) { G.s.feldscherGemeldet = true; log('Ein Feldscher aus deinem Hospiz zieht nun mit dir: Er verbindet Verletzte, sobald ihr rastet, und unterwegs heilt ihr schneller.', 'good'); }
    rebuildUnits();
  }
  if (f.dead) { f.dead = false; f.hp = f.st.maxHp; }
  f.mounted = false;
  const still = !p.moving && Math.hypot(G.playerVel ? G.playerVel.x : 0, G.playerVel ? G.playerVel.y : 0) < 0.2;
  // Wen verbinden? Nur in Ruhe, nur in der Nähe des Helden
  if (f.pflegt && (f.pflegt.dead || f.pflegt.hp >= f.pflegt.st.maxHp * 0.98 || Math.hypot(f.pflegt.x - p.x, f.pflegt.y - p.y) > 12)) f.pflegt = null;
  if (still && !inCombat() && !G.bb) {
    if (!f.pflegt && (f._suchT = (f._suchT || 0) - dt) <= 0) {
      f._suchT = 1;
      let best = null, bq = 0.95;
      for (const u of [p, ...party, ...(G.s.troops || [])]) {
        if (u.dead || !u.st || u.combatT > 0 || Math.hypot(u.x - p.x, u.y - p.y) > 10) continue;
        const q = u.hp / u.st.maxHp;
        if (q < bq) { bq = q; best = u; }
      }
      f.pflegt = best;
    }
  } else f.pflegt = null;
  const t = f.pflegt;
  let zx, zy;
  if (t) { zx = t.x + 0.55; zy = t.y + 0.35; }
  else {
    // Hinter dem Gefolge, gegen die Laufrichtung; im Kampf weiter zurück
    const h = G.pHead || { x: 0.7, y: 0.7 }, back = inCombat() || G.bb ? 4.5 : 2.4 + Math.min(2, party.length * 0.35);
    zx = p.x - h.x * back + h.y * 0.8; zy = p.y - h.y * back - h.x * 0.8;
  }
  const d = Math.hypot(zx - f.x, zy - f.y);
  if (d > 24) { placeNear(f, p.x, p.y, 1.5); return f; }
  f.run = d > 4;
  if (t) {
    if (d > 0.35) chaseTo(f, zx, zy, dt, 0.3, d > 3 ? 1.4 : 1); else { f.moving = false; f.dirX = t.x - f.x; f.dirY = t.y - f.y; }
  } else followSlot(f, zx, zy, G.playerVel ? G.playerVel.x : 0, G.playerVel ? G.playerVel.y : 0, dt, d > 3 ? 1.4 : 1.1);
  return f;
}

function updatePlayer(p, dt) {
  if (p.dead) return;
  if (G.tour && G.tour.lock) return;
  const inp = G.input;
  // Kleine Kampagne: Während einer kurzen Szene steht der Held still; eine Bewegungstaste beendet sie (kampagne.js)
  if (G.kampagneHalt && G.kampagneHalt(!!(inp.dx || inp.dy))) return;
  const ox = p.x, oy = p.y;
  const at = p.attackTarget;
  if (at && (at.dead || (at.tier ? Math.hypot(at.x - p.x, at.y - p.y) > 24 : at.team === 'remote' ? !isEnemy(p, at) : (!at.group || !at.group.engaged) && !raidVictim(at)))) p.attackTarget = null;
  if (p.huntTarget && (p.huntTarget.dead || !p.st.ranged)) p.huntTarget = null;
  if (inp.dx || inp.dy) {
    p.path = null; p.attackTarget = null; p.huntTarget = null; G.pendingSite = null;
    moveToward(p, p.x + inp.dx * 2, p.y + inp.dy * 2, dt, 0.01);
  } else if (p.huntTarget && !p.attackTarget && !inCombat()) {
    // Jagd: auf Schussweite heran, dann schießen
    const a = p.huntTarget;
    const d = Math.hypot(a.x - p.x, a.y - p.y);
    if (d > 26) { p.huntTarget = null; log('Das Tier ist entkommen.'); }
    else if (d > p.st.range * 0.92) chaseTo(p, a.x, a.y, dt, p.st.range * 0.88);
    else if (p.cd <= 0) shootAnimal(p, a);
  } else if (p.attackTarget) {
    const t = p.attackTarget;
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d > p.st.range * 0.9) chaseTo(p, t.x, t.y, dt, p.st.range * 0.85);
  } else if (p.path) {
    followPath(p, dt);
  } else if (heldWehrtSich()) {
    // Nur mit der Option „Held geht auf nahe Gegner los“: Wer still steht, stellt sich Gegnern in der Nähe (auch einem Wolf
    // oder Bären, der angreift)
    const t = nearestEnemy(p, 4.5) || nearestBeast(p, 4.5);
    if (t) p.attackTarget = t;
  }
  // Kleine Kampagne: In der Lehrzeit halten dich Godric und Oswin in der Nähe von Ashcombe (kampagne.js)
  if ((p.x !== ox || p.y !== oy) && G.kampagneGrenze && G.kampagneGrenze(ox, oy, p.x, p.y)) { p.x = ox; p.y = oy; p.path = null; p.huntTarget = null; }
  // Angriff: auf das gewählte Ziel (Klick, Leertaste), sobald es in Reichweite ist. Steht sonst ein Feind (oder ein
  // angreifendes Tier) in Reichweite, schlägt er auch zu, statt stumm danebenzustehen; hingehen tut er aber von selbst
  // nur mit der Option „Held geht auf nahe Gegner los“. Mit dem Bogen schießt er so nur auf Feinde ganz in der Nähe.
  if (p.cd <= 0) {
    let t = p.attackTarget;
    if (t && Math.hypot(t.x - p.x, t.y - p.y) > p.st.range + 0.2) t = null;
    if (!t) {
      const r = Math.min(p.st.range, 4.5) + 0.2;
      t = nearestEnemy(p, r) || nearestBeast(p, r);
      // (Bauern eines Dorfs, das du überfällst, nur auf Befehl; wer sich wehrt, gehört zu einer kämpfenden Gruppe)
      if (t && !t.tier && !t.bnr && t.team !== 'remote' && !(t.group && t.group.engaged)) t = null;
    }
    if (t) attack(p, t);
  }
}

function engage(u, enemy, dt) {
  const d = Math.hypot(enemy.x - u.x, enemy.y - u.y);
  const r = u.st.range;
  if (u.st.ranged && d < 2.2 && r > 3) {
    // Schützen weichen zurück
    moveToward(u, u.x - (enemy.x - u.x), u.y - (enemy.y - u.y), dt, 0.05, 0.9);
  } else if (d > r * 0.95) {
    chaseTo(u, enemy.x, enemy.y, dt, r * 0.85);
  } else duelStep(u, enemy, d, dt);
  if (d <= r + 0.15 && u.cd <= 0) attack(u, enemy);
}

// Zweikampf: Wer in Reichweite steht, bleibt nicht starr wie eine Holzpuppe. Nach dem eigenen Hieb weicht er einen
// halben Schritt zurück, vor dem nächsten tritt er wieder heran, und zwischendurch umkreist er den Gegner ein wenig,
// mal links, mal rechts herum (so suchen sich in der Schlacht die Paare, statt in einem Klumpen zu stehen). Im
// Schildwall bleibt die Reihe stehen, und wer gerade zuschlägt oder getroffen wird, bewegt sich nicht.
export function duelStep(u, t, d, dt) {
  if (u.kind === 'player' || u.st.ranged || u.mounted || u.downT > 0 || u.swing > 0 || u.kbT > 0 || u.strike) { faceDir(u, t.x - u.x, t.y - u.y); return; }
  const r = u.st.range, nx = (t.x - u.x) / (d || 1), ny = (t.y - u.y) / (d || 1);
  u.duelT = (u.duelT ?? Math.random() * 2.5) - dt;
  if (u.duelT <= 0) { u.duelT = rand(1.4, 3.2); const q = Math.random(); u.duelSide = q < 0.3 ? 0 : q < 0.65 ? -1 : 1; }
  let mx = 0, my = 0;
  const cd0 = (u.st.cd || 1);
  if (d < r * 0.6 || (u.cd > cd0 * 0.5 && d < r * 0.86)) { mx -= nx; my -= ny; }
  else if (u.cd < cd0 * 0.25 && d > r * 0.75) { mx += nx * 0.7; my += ny * 0.7; }
  const wall = u.bnr && !u.bnr.gone && u.bnr.form === 'schildwall';
  if (!wall && u.duelSide) { mx -= ny * u.duelSide * 0.8; my += nx * u.duelSide * 0.8; }
  const l = Math.hypot(mx, my);
  if (l > 0.01) { moveToward(u, u.x + mx / l, u.y + my / l, dt, 0.05, 0.14 + 0.08 * Math.min(1, l)); u.duelAt = G.time; }
  faceDir(u, t.x - u.x, t.y - u.y);
}

// Befehl „Rückzug“ (Spieltest: „passives Verhalten von allen“, „der andere Spieler hat gar keine Möglichkeit, seine
// Leute zurückzuziehen“): Gefolge und Truppen greifen niemanden mehr an und wehren sich nur gegen den, der sie eben
// getroffen hat. Ist die eigene Burg nah genug, ziehen sie sich in ihren Hof zurück (bei geschlossenem Tor durch die
// Pforte), sonst bleiben sie beim Helden.
const RUECKZUG_WEIT = 60;
export function notwehrFeind(u) {
  const v = u.notwehrVon;
  if (!v || v.dead || G.time - (u.notwehrT ?? -99) > 3) return null;
  if (v.team !== 'remote' && !isEnemy(u, v)) return null;
  return Math.hypot(v.x - u.x, v.y - u.y) <= u.st.range + (u.st.ranged ? 0.5 : 1.2) ? v : null;
}
// Befehl „Folgen“ (Spieltest: „Die reiten auch in die Feinde und lassen sich abschießen“): Das Gefolge bleibt beim
// Helden und schützt ihn. Es greift an, wer dem Helden zu nahe kommt, wen der Held selbst angreift und wer sie eben
// getroffen hat; Schützen schießen von ihrem Platz aus auf alles in Reichweite. Einem Gegner, der weiter weg ist,
// setzt niemand nach, und wer sich vom Helden entfernt, wird losgelassen. Ausschwärmen gibt es nur auf „Angriff“.
const FOLGE_NAH = 4.5, FOLGE_LEINE = 8;
export function folgeFeind(u, p) {
  const t = p.attackTarget;
  if (t && !t.dead && t.hp > 0 && isEnemy(u, t) && Math.hypot(t.x - p.x, t.y - p.y) < FOLGE_LEINE) return t;
  const nw = notwehrFeind(u);
  if (nw) return nw;
  if (u.st.ranged) {
    const e = nearestEnemy(u, u.st.range, u);
    return e && Math.hypot(e.x - p.x, e.y - p.y) < u.st.range + FOLGE_NAH ? e : null;
  }
  return nearestEnemy(u, FOLGE_NAH, p) || nearestEnemy(u, u.st.range + 0.5);
}
export function rueckzugZiel(u, k) {
  const c = castleSite();
  if (!c || Math.hypot(c.x - u.x, c.y - u.y) > RUECKZUG_WEIT) return null;
  return hofPlatz(k);
}
export function rueckzugGehen(u, h, dt) {
  const z = pforteFuer(u, h.x, h.y) || h;
  const d = Math.hypot(z.x - u.x, z.y - u.y);
  u.catchUp = d > 3;
  if (d > 0.3) chaseTo(u, z.x, z.y, dt, 0.3, d > 3 ? 1.3 : 1);
}

function updateCompanion(u, k, dt) {
  const p = G.s.player;
  const order = G.s.order;
  const watch = companionWatch(k);
  if (watch) { u.mounted = false; chaseTo(u, watch.x, watch.y, dt, 0.3); return; }
  // Führt der Gefährte ein Banner in der Schlacht, steht er bei seinen Leuten (banner.js)
  if (u.bnr && G.bb) { u.mounted = !!u.st.horse; updateBannerMember(u, dt); return; }
  u.mounted = p.mounted && !!u.st.horse;
  let enemy = null;
  if (order === 'rueckzug') enemy = notwehrFeind(u);
  else if (order === 'halten') enemy = nearestEnemy(u, u.st.range + 1.5) || nearestBeast(u, u.st.range + 1.5);
  else if (order === 'angriff') enemy = nearestEnemy(u, 16, p) || nearestEnemy(u, u.st.range + 0.5) || nearestBeast(u, 12);
  else enemy = folgeFeind(u, p) || nearestBeast(u, u.st.ranged ? u.st.range : 4);
  if (enemy) { engage(u, enemy, dt); return; }
  // Bogenschützen im Gefolge schießen bei der Jagd mit
  const prey = p.huntTarget;
  if (prey && !prey.dead && u.st.ranged && u.cd <= 0 && Math.hypot(prey.x - u.x, prey.y - u.y) <= u.st.range) shootAnimal(u, prey);
  if (order === 'halten' && u.holdPos) { chaseTo(u, u.holdPos.x, u.holdPos.y, dt, 0.3); return; }
  const heim = order === 'rueckzug' ? rueckzugZiel(u, k) : null;
  if (heim) { rueckzugGehen(u, heim, dt); return; }
  const slot = formationSlot(k);
  const d = Math.hypot(slot.x - u.x, slot.y - u.y);
  if (d > 24) { placeNear(u, p.x, p.y, 1.5); return; }
  if (d > 3) u.catchUp = true;
  followSlot(u, slot.x, slot.y, G.playerVel ? G.playerVel.x : 0, G.playerVel ? G.playerVel.y : 0, dt, d > 3 ? 1.4 : 1.1);
}

// Ersatz, solange ein Mann im Heer noch keinen Bannerplatz hat: acht Mann nebeneinander, Reihe hinter Reihe
function armyOffset(g, k) {
  const fx = g.fdx ?? (g.dirX || 1), fy = g.fdy ?? (g.dirY || 0);
  const col = (k % 8) - 3.5, row = Math.floor(k / 8);
  return { x: -fy * col * 0.85 - fx * row * 0.85, y: fx * col * 0.85 - fy * row * 0.85 };
}

function memberOffset(k) {
  const a = k * 2.4, r = k === 0 ? 0 : 0.9 + (k % 2) * 0.4;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

// Besatzung einer Belagerung: Jeder hat seinen Posten hinter der Mauer. Schützen schießen über die Mauer,
// Nahkämpfer stellen sich nur Feinden, die schon drinnen sind (oder direkt vor ihnen in der Bresche stehen).
function updateDefender(m, g, dt) {
  // Auf Mauer oder Turm (banner.js mauerTick, W2)
  if (m.mauer && G.mauerTick && G.mauerTick(m, dt)) return;
  const sg = G.siege;
  const inside = sg && sg.def === g && sg.walls ? sg.walls.inside : null;
  if (g.engaged || g.feud) {
    const e = nearestEnemy(m, 16);
    if (e) {
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d <= m.st.range + 0.15) {
        if (m.cd <= 0) attack(m, e);
        return;
      }
      if (!m.st.ranged && (!inside || inside(e.x, e.y))) { engage(m, e, dt); return; }
    }
  }
  const post = m.post;
  if (Math.hypot(post.x - m.x, post.y - m.y) > 0.35) chaseTo(m, post.x, post.y, dt, 0.3, 1.1);
}

function updateGroupMember(m, g, k, dt) {
  if (m.bnr && G.bb) { updateBannerMember(m, dt); return; }
  if (g.defender && m.post) { updateDefender(m, g, dt); return; }
  if (g.tac) { updateTacMember(m, g, dt); return; }
  if (g.engaged || g.feud) {
    const e = nearestEnemy(m, 22);
    if (e && !(g.siege && G.siegeSkip && G.siegeSkip(m, g, e))) { engage(m, e, dt); return; }
    // Im Sturm: Wer niemanden erreicht, drängt selbst zum Einstieg (Tor, Bresche, Leitern), dicht gedrängt
    if (g.siege && g.stormTo) { const q = memberOffset(k); m.run = true; chaseTo(m, g.stormTo.x + q.x * 0.35, g.stormTo.y + q.y * 0.35, dt, 0.4, 1.1); return; }
    // Entsatz und Helfer (siege.js, kampagne.js): Wer niemanden erreicht, rückt auf den Feind vor, statt am Sammelpunkt zu warten
    if (g.sucht && g.feud && g.feud.members.length) { const f = g.feud.members[k % g.feud.members.length]; m.run = true; chaseTo(m, f.x, f.y, dt, 0.4, 1.1); return; }
  }
  // Heere ziehen in Bannern (banner.js, armySlot): in Kolonne auf dem Weg, im Stand in Schlachtordnung
  const as = g.army ? armySlot(g, m) : null, o = as ? null : g.army ? armyOffset(g, k) : memberOffset(k);
  const tx = as ? as.x : g.x + o.x, ty = as ? as.y : g.y + o.y;
  const d = Math.hypot(tx - m.x, ty - m.y);
  if (d > 30) { m.x = tx; m.y = ty; return; }
  if (d > 2) m.catchUp = true;
  followSlot(m, tx, ty, g.vx || 0, g.vy || 0, dt, d > 2 ? 1.5 : 1.15);
}


// ---------------------------------------------------------------- Gedränge
// Masse für das Gedränge: 70 kg Mensch (Kinder 40), dazu Rüstung, Schild und Waffe (ITEMS.kg), zu Pferd das Pferd
export function massOf(u) {
  let kg = u.small ? 40 : 70;
  const eq = u.eq || {};
  for (const sl of ['waffe', 'ruestung', 'schild']) { const it = ITEMS[eq[sl]]; if (it && it.kg) kg += it.kg; }
  if (u.mounted && u.st && u.st.horse) kg += u.st.horse.kg || 450;
  return kg;
}
// Wie fest einer steht, wenn er in Richtung (nx, ny) gegen den Feind drückt: Schildwall stemmt sich, lockere Ordnung
// gibt nach, wer seitlich oder von hinten gedrängt wird oder flieht, hält kaum; ein Schild vorn hilft
function braceOf(u, nx, ny) {
  if (u.downT > 0) return 0.15;
  const b = u.bnr && !u.bnr.gone ? u.bnr : null;
  if (u.flee || (b && b.state === 'flucht')) return 0.25;
  let f = 1;
  if (b) {
    f *= b.form === 'schildwall' ? 1.4 : b.form === 'keil' ? 1.15 : b.form === 'locker' ? 0.75 : 1;
    if (!u.inForm) f *= 0.85;
    f *= 0.8 + Math.min(100, Math.max(0, b.morale || 0)) / 500;
  }
  if (u.eq && u.eq.schild) f *= 1.1;
  const dot = (u.dirX ?? 0) * nx + (u.dirY ?? 1) * ny;
  if (dot < 0.3) f *= dot < -0.3 ? 0.4 : 0.7;
  return f;
}
// Gedränge (nach dem Bewegen jedes Bild):
// - Freunde weichen einander aus wie bisher (je halb).
// - Feinde gehen nicht durcheinander hindurch: Wer in einen Gegner hineinläuft, bleibt an ihm stehen.
// - Stehen sich zwei im Nahkampf dicht gegenüber, drückt jeder mit Masse × Haltung, dazu die Kameraden direkt hinter
//   ihm (bis drei, je ein Drittel ihrer Masse): Bei ähnlichem Druck ist Patt, sonst weicht der Schwächere langsam.
// - Ein Reiter im Galopp trifft mit Masse × Tempo: Fußvolk wird zurückgeworfen und geht zu Boden, das Banner erschrickt
//   (banner.js, bannerShoved). Ein Schildwall mit Speeren nach vorn fängt den Ansturm ab.
const SHOVE_RANGE = 1.3, SHOVE_STALL = 0.08, SHOVE_SPEED = 0.45, CHARGE_SPEED = 2.2;
function separate(dt = 0.016) {
  const p = G.s.player;
  // Nur die Wachen (G.awake: alle bis 90 Felder um einen Helden, alle 0,3 s neu) statt aller Figuren Europas
  const list = (G.awake || G.units).filter((o) => !o.dead && !o.hidden && !o.noSep && !(o.mz > 0) && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) <= 31);
  // Raster aus Feldern: Jeder prüft nur die Nachbarn in seinem und den angrenzenden Feldern
  const cells = new Map();
  list.forEach((o, i) => { o._si = i; const k = Math.floor(o.x) * 32768 + Math.floor(o.y); const l = cells.get(k); if (l) l.push(o); else cells.set(k, [o]); });
  const W = G.world;
  // Wen ein anderer Rechner bewegt (Mitspieler und ihr Gefolge, beim Gast die Gruppen des Gastgebers), schiebt dieser
  // Rechner nicht: Sonst zieht der nächste Stand die Figur zurück, und sie springt hin und her. Wer an ihn stößt, weicht
  // allein aus.
  const netzFest = (u) => u.team === 'remote' || !!(u.group && u.group.mirror);
  const fest = (u) => u.kind === 'player' || u.tourney || netzFest(u);
  const moveBy = (u, dx, dy) => { if (!fest(u) && isWalkable(W, u.x + dx, u.y + dy)) { u.x += dx; u.y += dy; return true; } return false; };
  // Kameraden direkt hinter u (gegen die Druckrichtung), die mitschieben
  const support = (u, nx, ny) => {
    const bx = u.x - nx * 0.75, by = u.y - ny * 0.75, cx = Math.floor(bx), cy = Math.floor(by);
    let kg = 0, n = 0;
    for (let ox = -1; ox <= 1 && n < 3; ox++) for (let oy = -1; oy <= 1 && n < 3; oy++) {
      const l = cells.get((cx + ox) * 32768 + cy + oy);
      if (l) for (const o of l) { if (n >= 3) break; if (o !== u && !o.dead && o.team === u.team && Math.hypot(o.x - bx, o.y - by) < 0.65 && !isEnemy(o, u)) { kg += massOf(o) * braceOf(o, nx, ny); n++; } }
    }
    return kg / 3;
  };
  const pressOf = (u, nx, ny) => (massOf(u) + support(u, nx, ny)) * braceOf(u, nx, ny);
  for (let i = 0; i < list.length; i++) {
    const a = list[i], cx = Math.floor(a.x), cy = Math.floor(a.y), near = [];
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const l = cells.get((cx + ox) * 32768 + cy + oy); if (l) for (const o of l) if (o._si > i) near.push(o); }
    for (const b of near) {
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) > SHOVE_RANGE || Math.abs(dy) > SHOVE_RANGE) continue;
      const d = Math.hypot(dx, dy) || 0.01;
      const min = (a.mounted || b.mounted) ? 0.62 : 0.42;
      const foes = (a.combatT > 0 || b.combatT > 0) && isEnemy(a, b);
      if (!foes) {
        if (d >= min || Math.abs(dx) > 0.6 || Math.abs(dy) > 0.6) continue;
        const fa = netzFest(a), fb = netzFest(b);
        if (fa && fb) continue;
        const push = (min - d) * (fa || fb ? 1 : 0.5), nx = dx / d, ny = dy / d;
        if (a.kind !== 'player' && !fa && isWalkable(W, a.x - nx * push, a.y - ny * push)) { a.x -= nx * push; a.y -= ny * push; }
        if (b.kind !== 'player' && !fb && isWalkable(W, b.x + nx * push, b.y + ny * push)) { b.x += nx * push; b.y += ny * push; }
        continue;
      }
      if (d > SHOVE_RANGE) continue;
      const nx = dx / d, ny = dy / d;
      // Wie weit ist jeder in diesem Bild auf den anderen zugegangen?
      const va = Math.max(0, (a.x - (a._sx ?? a.x)) * nx + (a.y - (a._sy ?? a.y)) * ny);
      const vb = Math.max(0, -((b.x - (b._sx ?? b.x)) * nx + (b.y - (b._sy ?? b.y)) * ny));
      // Ansturm: Reiter im Galopp gegen Fußvolk
      if (d < min + 0.15 && dt > 0) {
        if (a.mounted && !b.mounted && va / dt > CHARGE_SPEED && chargeImpact(a, b, nx, ny, va / dt)) continue;
        if (b.mounted && !a.mounted && vb / dt > CHARGE_SPEED && chargeImpact(b, a, -nx, -ny, vb / dt)) continue;
      }
      if (d < min) {
        // Niemand geht durch den Gegner hindurch: wer hineingelaufen ist, wird zurückgesetzt
        let over = min - d;
        const A = va + vb;
        if (A > 0) {
          const ra = Math.min(va, over * va / A), rb = Math.min(vb, over * vb / A);
          if (ra > 0) moveBy(a, -nx * ra, -ny * ra);
          if (rb > 0) moveBy(b, nx * rb, ny * rb);
          over -= ra + rb;
        }
        if (over > 0.001) {
          // Was dann noch überlappt, verteilt sich nach der Masse
          const ma = massOf(a), mb = massOf(b), ka = netzFest(a) ? 0 : netzFest(b) ? 1 : mb / (ma + mb);
          moveBy(a, -nx * over * ka, -ny * over * ka); moveBy(b, nx * over * (1 - ka), ny * over * (1 - ka));
        }
      }
      // Drängen im Nahkampf: nur, wer selbst zuschlägt (keine Schützen), und dicht beieinander
      if (a.st && b.st && !a.st.ranged && !b.st.ranged && d < SHOVE_RANGE && dt > 0) {
        const Fa = pressOf(a, nx, ny), Fb = pressOf(b, -nx, -ny), sum = Fa + Fb;
        if (sum <= 0) continue;
        const sgn = (Fa - Fb) / sum;
        if (Math.abs(sgn) <= SHOVE_STALL) continue;
        const step = SHOVE_SPEED * ((Math.abs(sgn) - SHOVE_STALL) / (1 - SHOVE_STALL)) * dt;
        if (sgn > 0) moveBy(b, nx * step, ny * step); else moveBy(a, -nx * step, -ny * step);
      }
    }
  }
  // Wer am Boden liegt, bleibt liegen; Lage für das nächste Bild merken
  for (const o of list) {
    if (o.downBy) {
      o.downT -= dt;
      if (o.downT <= 0) { o.downT = 0; o.downBy = null; }
      else { o.x = o._dx; o.y = o._dy; o.cd = Math.max(o.cd || 0, 0.2); }
    }
    o._sx = o.x; o._sy = o.y;
  }
}
// Ein Reiter im Galopp prallt auf Fußvolk. Wucht = Masse × Tempo, dagegen steht Masse × Haltung (mit den Kameraden
// dahinter); ein Schildwall mit Speeren nach vorn hält fünffach. Gibt true zurück, wenn der Zusammenstoß abgehandelt ist.
function chargeImpact(r, f, nx, ny, speed) {
  if (f.downT > 0 || f.kind === 'player') return false;
  const fb = f.bnr && !f.bnr.gone ? f.bnr : null;
  const it = ITEMS[f.eq && f.eq.waffe];
  const facing = (f.dirX ?? 0) * -nx + (f.dirY ?? 1) * -ny > 0.3;
  const spearWall = fb && fb.form === 'schildwall' && facing && it && (it.kind === 'speer' || it.kind === 'lanze');
  const p = massOf(r) * speed, hold = (massOf(f) * 1.6) * braceOf(f, -nx, -ny) * 6 * (spearWall ? 5 : 1);
  if (p < hold) {
    // Abgefangen: Das Pferd scheut, der Reiter verliert seinen Schwung
    r.runDist = 0;
    const back = Math.min(0.4, 0.1 + (hold - p) / hold * 0.3);
    if (r.kind !== 'player' && isWalkable(G.world, r.x - nx * back, r.y - ny * back)) { r.x -= nx * back; r.y -= ny * back; }
    return true;
  }
  // Durchgebrochen: zurückgeworfen und zu Boden, der Reiter verliert etwas Schwung
  const k = Math.min(1.1, 0.35 + (p / hold - 1) * 0.15);
  if (isWalkable(G.world, f.x + nx * k, f.y + ny * k)) { f.x += nx * k; f.y += ny * k; }
  f.downT = 1.3; f.downTotal = 1.3; f.downBy = 'ansturm'; f.fallT = G.time; f.downDir = nx >= 0 ? 1 : -1; f._dx = f.x; f._dy = f.y;
  f.combatT = 5; f.path = null;
  r.runDist = Math.max(0, (r.runDist || 0) * 0.7);
  if (G.onShoved) G.onShoved(f, r);
  return false;
}

// ---------------------------------------------------------------- Gruppen
function randomTile(pred, tries = 400) {
  const W = G.world, N = W.N;
  // Kleine Kampagne: nur im Rechteck um England und Wales suchen, sonst träfe kaum ein Versuch Land
  const B = W.engBox || { x0: 3, y0: 3, x1: N - 3, y1: N - 3 };
  for (let k = 0; k < tries; k++) {
    const x = B.x0 + Math.floor(Math.random() * (B.x1 - B.x0)), y = B.y0 + Math.floor(Math.random() * (B.y1 - B.y0));
    const t = W.tiles[y * N + x];
    if (pred(t, x + 0.5, y + 0.5)) return { x: x + 0.5, y: y + 0.5 };
  }
  return null;
}

// Neue Gruppen erscheinen nicht vor deinen Augen (im Mehrspieler vor niemandes Augen)
function farFromPlayer(x, y, d) {
  return humanDist(x, y) > d;
}

function farFromSites(x, y, d) {
  return sitesNear(G.world, x, y, d + 1).every((s) => Math.hypot(s.x - x, s.y - y) > d);
}

function nearSomeSite(x, y, d) {
  return sitesNear(G.world, x, y, d).some((s) => Math.hypot(s.x - x, s.y - y) < d);
}

// Landmassen, auf denen es Orte gibt (Irland bleibt unbewohnt); in der kleinen Kampagne nur England und Wales
function settledLand(x, y) {
  const l = landAt(G.world, x, y), W = G.world;
  if (!W._landsSettled) W._landsSettled = new Set(W.sites.map((s) => s.land));
  return l > 0 && W._landsSettled.has(l) && inEngland(W, x, y);
}

function sitesFor(type) {
  // Die kleinen Dörfer in den Lücken (doerfer.js) sind kein Ziel und keine Herkunft für Züge und Banden
  const S = G.world.sites.filter((s) => !s.klein);
  const gt = GROUP_TYPES[type];
  // Prinz Johns Steuereintreiber: in England, Wales, der Normandie und im normannischen Irland
  if (type === 'steuer') return S.filter((s) => ['en', 'wa', 'nd', 'ir'].includes(s.realm) && (s.faction === 'normannen' || (s.realm !== 'ir' && (s.type === 'dorf' || s.type === 'halle'))));
  if (type === 'haendler') return S.filter((s) => ['stadt', 'markt', 'dorf', 'abtei', 'halle', 'burg'].includes(s.type));
  if (type === 'gaukler') return S.filter((s) => ['stadt', 'markt', 'dorf', 'halle', 'burg'].includes(s.type));
  if (type === 'post') return S.filter((s) => ['stadt', 'markt', 'abtei', 'burg'].includes(s.type));
  // Bauern fahren zum Markt, Pilger zu Abteien und Kathedralen (verkehr.js)
  if (type === 'bauern') return S.filter((s) => s.type === 'markt' || s.type === 'stadt');
  if (type === 'pilger') return S.filter((s) => s.realm !== 'an' && (s.type === 'abtei' || (s.landmarks || []).some((l) => l.kind === 'kathedrale')));
  if (gt && gt.spawn === 'patrol') return S.filter((s) => s.type !== 'lager' && s.type !== 'spieler' && s !== castleSite() && !s.mpHome && s.type !== 'einsiedelei' && (!gt.realms || gt.realms.includes(s.realm)) && (!gt.siteFaction || s.faction === gt.siteFaction)
    && (!gt.realmFaction || !gt.realmFaction[s.realm] || s.faction === gt.realmFaction[s.realm]));
  return S.filter((s) => s.type !== 'einsiedelei');
}

// Ort mit geschlossenem Tor: deine Burg (Tor zu) oder ein belagerter Ort (auch bevor er die Tore schließt)
function siteClosed(s) {
  return (s === castleSite() && !!G.s.gateClosed) || !!(G.siege && G.siege.site === s);
}

// F4: Ein belagerter Ort ist für Reisende zu. Wer dorthin wollte (Karren, Kutschen, Händler, Pilger, Streifen), zieht
// nicht vors Tor, sondern wartet in sicherem Abstand, abseits vom Lager der Belagerer, und zieht weiter, sobald die
// Belagerung vorbei ist.
function belagerterOrt() { const sg = G.siege; return sg && sg.site ? sg.site : null; }
const reisend = (g) => !g.army && !g.cmd && !g.siege && !g.defender && !g.mirror && !g.bbMarch && !g.tac && !g.bb;
function amBelagerten(g, dest, s) {
  const r = s.clear || 7;
  return Math.hypot(dest.x - s.x, dest.y - s.y) < r + 9 && Math.hypot(g.x - s.x, g.y - s.y) >= r - 1;
}
function wartePlatz(s, g) {
  const W = G.world, sg = G.siege, R = (s.clear || 7) + 14;
  const a0 = Math.atan2(g.y - s.y, g.x - s.x);
  for (let k = 0; k < 24; k++) {
    const a = a0 + (k % 2 ? 1 : -1) * Math.floor((k + 1) / 2) * 0.35 + rand(-0.15, 0.15), r = R + rand(0, 5);
    const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
    if (!isWalkable(W, x, y) || landAt(W, x, y) !== s.land) continue;
    if (sg && sg.camp && Math.hypot(x - sg.camp.x, y - sg.camp.y) < 12) continue;
    return { x, y, site: s.id };
  }
  return null;
}
// Ziel einer Gruppe, solange ein Ort belagert wird: der Warteplatz statt des Ortes (null = sie ist schon dort)
function belagerungsZiel(g, dest) {
  const s = belagerterOrt();
  if (!s || !dest || !reisend(g) || !amBelagerten(g, dest, s)) { g.hold = null; return dest; }
  // F7: Ein Trupp, der mit den Belagerern verfeindet ist (etwa eine Streife des belagerten Herrn), wartet nicht still,
  // sondern zieht gegen das Lager; dort stellt ihn das Heer (checkFeuds)
  const sg = G.siege;
  if (sg.army && sg.camp && groupsFeud(g, sg.army)) { g.hold = null; return { x: sg.camp.x, y: sg.camp.y }; }
  if (!g.hold || g.hold.site !== s.id) g.hold = wartePlatz(s, g);
  if (!g.hold) return dest;
  if (Math.hypot(g.x - g.hold.x, g.y - g.hold.y) < 2.5) return null;
  return { x: g.hold.x, y: g.hold.y };
}
// Ziele auf derselben Landmasse in sinnvoller Entfernung (ohne Orte, deren Tore geschlossen sind)
function reachableSites(list, x, y, minD = 0, maxD = 170) {
  const l = landAt(G.world, x, y);
  const same = list.filter((s) => s.land === l && !siteClosed(s));
  const inRange = same.filter((s) => { const d = Math.hypot(s.x - x, s.y - y); return d > minD && d < maxD; });
  return inRange.length ? inRange : same;
}

function findSpawnPos(type, opts) {
  const gt = GROUP_TYPES[type];
  if (opts.near) {
    const n = opts.near;
    for (let k = 0; k < 200; k++) {
      const a = Math.random() * Math.PI * 2, r = rand(n.rMin ?? 6, n.r);
      const x = n.x + Math.cos(a) * r, y = n.y + Math.sin(a) * r;
      if (isWalkable(G.world, x, y) && farFromPlayer(x, y, 10) && landAt(G.world, x, y) === landAt(G.world, n.x, n.y) && !(DRAUSSEN.has(type) && hinterMauern(x, y))) return { x, y };
    }
  }
  const minP = opts.initial ? 18 : 30;
  switch (gt.spawn) {
    case 'wild':
      // Nicht in der Wildnis der Nachbarländer am Kartenrand (Reich, Italien, Spanien): höchstens gut 90 km vom nächsten Ort
      return randomTile((t, x, y) => (t === T.FOREST || t === T.HILLS) && farFromPlayer(x, y, minP) && settledLand(x, y) && farFromSites(x, y, 12) && nearSomeSite(x, y, 110), 1200);
    case 'forest': {
      const camp = pick(G.world.sites.filter((s) => s.type === 'lager'));
      return tileNear(camp, 55, (t, x, y) => t === T.FOREST && farFromPlayer(x, y, minP));
    }
    case 'patrol': {
      const s = pick(sitesFor(type));
      return tileNear(s, 36, (t, x, y) => t === T.ROAD && farFromPlayer(x, y, minP) && farFromSites(x, y, 5));
    }
    case 'route': {
      const S = type === 'steuer' ? sitesFor('steuer').filter((s) => s.faction === 'normannen') : sitesFor(type);
      if (!S.length) return null;
      const cand = S.filter((s) => farFromPlayer(s.x, s.y, minP));
      const s = pick(cand.length ? cand : S);
      return { x: s.x + rand(-1, 1), y: s.y + rand(-1, 1) };
    }
    default:
      return null;
  }
}

// Zufälliges passendes Feld im Umkreis eines Ortes (auf dessen Landmasse)
function tileNear(site, r, pred) {
  if (!site) return null;
  const W = G.world, N = W.N;
  for (let k = 0; k < 400; k++) {
    const x = Math.floor(site.x + rand(-r, r)), y = Math.floor(site.y + rand(-r, r));
    if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) continue;
    if (W.landId[y * N + x] !== site.land) continue;
    if (pred(W.tiles[y * N + x], x + 0.5, y + 0.5)) return { x: x + 0.5, y: y + 0.5 };
  }
  return null;
}

export function spawnGroup(type, opts = {}) {
  const gt = GROUP_TYPES[type];
  const pos = opts.pos || findSpawnPos(type, opts);
  if (!pos) return null;
  const g = {
    id: uid(), type, faction: gt.faction, x: pos.x, y: pos.y, home: { x: pos.x, y: pos.y },
    members: [], fallen: [], engaged: false, provoked: false, path: null, pathI: 0, wait: rand(0, 4),
    questId: opts.questId || null, aggro: gt.hostile ? 7 : gt.army ? 12 : 6, army: !!gt.army, own: !!gt.own,
  };
  const bonus = Math.floor((G.s.day - 1) / 8) + (opts.luck || 0);
  if (opts.membersUnits) {
    for (const m of opts.membersUnits) { m.team = 'group'; m.group = g; g.members.push(m); }
  } else if (opts.members) {
    for (const md of opts.members) {
      const m = makeUnit(md);
      m.team = 'group'; m.group = g; m.mounted = !!m.st.horse;
      g.members.push(m);
    }
  } else {
    for (const [nt, min, max] of gt.members) {
      const n = Math.max(1, Math.round(randInt(min, max) * (opts.scale || 1)));
      for (let k = 0; k < n; k++) {
        const m = makeNpc(nt, pos.x + rand(-1, 1), pos.y + rand(-1, 1), bonus);
        m.team = 'group';
        m.group = g;
        g.members.push(m);
      }
    }
  }
  if (!g.members.length) return null;
  // Bewaffnete einer Partei tragen deren Livree (Heere, Wachen, Streifen); Wegelagerer und Zivile bleiben, wie sie sind
  // Das Heer eines Herrn gehört ihm (herrpolitik.js)
  if (gt.herrHeer) g.herrHeer = gt.herrHeer;
  const liv = LIVERY[g.faction] || gt.livery;
  if (liv) for (const m of g.members) if (m.cls === 'soldat' || m.cls === 'ritter' || (gt.livery && m.cls !== 'haendler')) { m.tunic = liv; m.livery = liv; }
  G.groups.push(g);
  for (const m of g.members) G.units.push(m);
  return g;
}

// Gesetzlose (Wegelagerer, Raubritter, Waldleute) haben hinter Stadtmauern und in Burgen nichts zu suchen: Sie entstehen
// dort nicht, wählen dort kein Ziel, und wer doch hineingeraten ist (etwa hinter dir her), sucht den Weg durchs Tor hinaus
const DRAUSSEN = new Set(['banditen', 'raubritter', 'waldleute']);
export function draussenTyp(type) { return DRAUSSEN.has(type); }
// Der ummauerte Ort, in dessen Mauern (samt Mauerband) x, y liegt, sonst null
export function hinterMauern(x, y) {
  const W = G.world;
  if (!W || !W.sites) return null;
  for (const s of sitesNear(W, x, y, 32)) {
    if (s.cityWall) { if (cityInside(s, x, y, -1.5)) return s; }
    else if ((s.type === 'burg' || s.type === 'spieler') && Math.hypot(x - s.x, y - s.y) < (s.ringR || 4) + 1) return s;
  }
  return null;
}
// Ein begehbarer Platz vor den Mauern des Ortes s, möglichst auf der Seite, auf der x, y liegt
function vorDenMauern(s, x, y) {
  const W = G.world, R = s.cityWall ? (s.clear || 8) : (s.ringR || 4);
  const a0 = Math.atan2(y - s.y, x - s.x) || Math.random() * Math.PI * 2;
  for (let k = 0; k < 48; k++) {
    const a = a0 + (k % 2 ? 1 : -1) * Math.floor((k + 1) / 2) * 0.33, r = R + 4 + (k % 4) * 3;
    const px = s.x + Math.cos(a) * r, py = s.y + Math.sin(a) * r;
    if (isWalkable(W, px, py) && !hinterMauern(px, py) && landAt(W, px, py) === landAt(W, s.x, s.y)) return { x: px, y: py };
  }
  return null;
}

function chooseDest(g) {
  const gt = GROUP_TYPES[g.type];
  const W = G.world;
  let dest = null;
  if (g.defender) { g.wait = 99999; return; }
  // Unterwegs zu einer Bannerschlacht (banner.js): geradewegs dorthin
  const march = bannerMarchDest(g);
  if (march) {
    g.path = findPath(W, g.x, g.y, march.x, march.y, 200000); g.pathI = 0;
    if (!g.path) { g.bbMarch = null; g.wait = rand(2, 4); }
    return;
  }
  if (g.army && g.siege && !g.siegeDone && G.siege && G.siege.army === g) {
    // Anmarsch ins Lager; im Sturm zum Einstieg (Bresche, Turm, Tor); danach zurück ins Lager
    const sg = G.siege;
    dest = sg.stage === 'anmarsch' ? sg.camp : sg.stage === 'sturm' && g.stormTo ? g.stormTo : Math.hypot(g.x - sg.camp.x, g.y - sg.camp.y) > 4 ? sg.camp : null;
    if (!dest) { g.wait = sg.stage === 'sturm' ? 3 : 99999; return; }
  } else if (g.army && g.foe && g.foe.members.length && G.groups.includes(g.foe)) {
    // Unterwegs aufgehalten (etwa von einer Streife): weiter dem Feind entgegen
    dest = { x: g.foe.x, y: g.foe.y };
  } else if (g.cmd) {
    // Das Heer eines Heerführers zieht seinen Weg von Ort zu Ort (heerfuehrer.js); ohne Weg lagert es
    dest = cmdDest(g);
    if (!dest) { g.wait = rand(4, 8); return; }
  } else if (g.army) {
    // Nach der Schlacht zieht das Heer heim und löst sich auf, sobald es außer Sicht ist
    dest = g.home;
    if (Math.hypot(g.x - dest.x, g.y - dest.y) < 3) { if (!nearPlayer(g, 60)) removeGroup(g); else g.wait = 5; return; }
  }
  const draussen = DRAUSSEN.has(g.type);
  let hinaus = false;
  if (draussen && !dest) {
    // Hinter Mauern geraten: durchs Tor hinaus, und dort ist fortan ihr Revier
    const s = hinterMauern(g.x, g.y);
    const aus = s && vorDenMauern(s, g.x, g.y);
    if (aus) { dest = aus; hinaus = true; g.home = { x: aus.x, y: aus.y }; }
    else if (hinterMauern(g.home.x, g.home.y)) { const h = hinterMauern(g.home.x, g.home.y), v = vorDenMauern(h, g.home.x, g.home.y); if (v) g.home = v; }
  }
  if (hinaus) { /* hinaus vor die Mauern */ } else if (gt.spawn === 'wild' || gt.spawn === 'forest' || g.questId) {
    for (let k = 0; k < 30 && !dest; k++) {
      const x = g.home.x + rand(-14, 14), y = g.home.y + rand(-14, 14);
      if (isWalkable(W, x, y) && !(draussen && hinterMauern(x, y))) dest = { x, y };
    }
  } else if (gt.spawn === 'patrol') {
    const s = pick(reachableSites(sitesFor(g.type), g.x, g.y, 10, 120 * MAP_S));
    if (s) dest = { x: s.x + rand(-2, 2), y: s.y + rand(-2, 2) };
  } else if (g.forced) {
    // Ein fester Auftrag (Gaukler auf dem Weg zu deiner Burg, reisende.js)
    dest = g.forced;
  } else {
    // Reisende mit Karren fahren nicht in Burgen: Die Tore sind eng, und dort gibt es keinen Markt für sie
    let ziele = sitesFor(g.type).filter((x) => !ortBelagert(x));
    if (g.local && g.members.some((m) => m.wagon)) ziele = ziele.filter((x) => x.type !== 'burg');
    const s = pick(reachableSites(ziele, g.x, g.y, 20, 150 * MAP_S));
    if (s) { dest = { x: s.x + rand(-1, 1), y: s.y + rand(-1, 1) }; g.destSite = s.id; }
  }
  dest = belagerungsZiel(g, dest);
  if (!dest) { g.wait = 3; return; }
  // Fern von allen Helden: geradeaus zum Ziel, wenn die Linie über Land führt (keine Feldsuche). Den echten Weg sucht
  // die Gruppe erst, wenn ein Held näher kommt.
  g.dest = dest;
  if (!g.cmd && !g.army && humanDist(g.x, g.y) > ROUGH_PATH && humanDist(dest.x, dest.y) > ROUGH_PATH && landLine(W, g.x, g.y, dest.x, dest.y)) {
    g.path = [{ x: dest.x, y: dest.y }]; g.pathI = 0; g.rough = true;
    return;
  }
  g.rough = false;
  g.path = findPath(W, g.x, g.y, dest.x, dest.y, g.cmd ? 150000 : 90000, true);
  g.pathI = 0;
  if (!g.path) { g.wait = rand(3, 6); if (g.cmd) cmdNoPath(g); }
  else if (g.cmd) { const c = cmdOfGroup(g); if (c) c.noPath = 0; cmdPathCheck(g, dest); }
}

// Ab dieser Entfernung zu allen Helden ziehen Gruppen ohne Feldsuche (siehe chooseDest)
const ROUGH_PATH = 150;
// Führt die gerade Linie nur über begehbares Land (Brücken, Furten, Eis eingeschlossen)?
function landLine(W, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d);
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / (n || 1), y = y0 + ((y1 - y0) * k) / (n || 1);
    if (!isWalkable(W, x, y)) return false;
  }
  return true;
}
function pathZeit(t0) { G.pathMs = (G.pathMs || 0) + performance.now() - t0; if (G.pathMs > 4) G.pathBudget = 0; }
export function updateGroups(dt) {
  const p = G.s.player;
  // In einer Bannerschlacht suchen die übrigen Gruppen der Welt seltener neue Wege (eine Wegsuche kostet einige ms)
  G.pathTick = ((G.pathTick || 0) + 1) % 3;
  G.pathBudget = G.bb ? (G.pathTick === 0 ? 1 : 0) : 2;
  // Dazu eine Zeitgrenze: Hat eine Wegsuche in diesem Bild schon 4 ms gekostet, warten die übrigen aufs nächste Bild
  // (eine lange Suche über das Straßennetz kann sonst mehrere hundert ms dauern und das Bild ruckeln lassen)
  G.pathMs = 0;
  // Verkehr auf den Wegen in der Nähe der Helden (verkehr.js)
  if (G.trafficTick) G.trafficTick(dt);
  // Grafen und Bischöfe auf ihren Reisen (herren.js)
  if (G.herrenTick) G.herrenTick(dt);
  G.feudT = (G.feudT || 0) - dt;
  if (G.feudT <= 0) { G.feudT = 0.5; checkFeuds(); }
  const others = !!(G.remoteUnits && G.remoteUnits.length);
  const bel = belagerterOrt();
  for (const g of G.groups) {
    if (!g.members.length || g.mirror) continue;
    // Weit fern von allen Menschen (über 140 Felder, jede halbe Sekunde neu bestimmt) zieht eine gewöhnliche Gruppe nur
    // in jedem vierten Bild, dafür mit der aufgelaufenen Zeit: Es sind Tausende, und dort sieht sie keiner
    let gdt = dt;
    if (!g.engaged && !g.feud && !g.tac && !g.bb && !g.army && !g.escort && !g.cmd) {
      if (!(G.time - g._fernT < 0.5 && G.time >= g._fernT)) { g._fernT = G.time; g._fern = humanDist(g.x, g.y) > 140; }
      if (g._fern) {
        g._acc = (g._acc || 0) + dt;
        if (((G.frameNo || 0) + (g.id || 0)) % 4) continue;
        gdt = Math.min(0.6, g._acc); g._acc = 0;
      } else if (g._acc) { gdt = dt + Math.min(0.6, g._acc); g._acc = 0; }
    } else { g._fern = false; g._acc = 0; }
    // Geschwindigkeit des Ankers (aus dem letzten Bild): ihr folgen die Mitglieder gleichmäßig
    if (g._lx !== undefined && gdt > 0) {
      g.vx = (g.x - g._lx) / gdt; g.vy = (g.y - g._ly) / gdt;
      if (Math.hypot(g.vx, g.vy) > 6) { g.vx = 0; g.vy = 0; }
    }
    g._lx = g.x; g._ly = g.y;
    // In der Bannerschlacht führen die Banner (banner.js)
    if (g.bb) { const l = g.members[0]; g.x = l.x; g.y = l.y; continue; }
    // Wer nicht mitkämpft, meidet das Schlachtfeld: Händler, Karren und Pilger bleiben stehen und warten ab, bis es vorbei
    // ist (und suchen solange keine neuen Wege)
    if (G.bb && G.bb.center && !g.bbMarch && !g.engaged && !g.feud && Math.hypot(g.x - G.bb.center.x, g.y - G.bb.center.y) < 70) {
      g.path = null; g.wait = Math.max(g.wait || 0, 3);
      continue;
    }
    const gt = gruppenName(g);
    const lead = g.members[0];
    if (g.army) updateArmy(g, p);
    if (g.tac) {
      updateTactics(g, dt);
      // Fern vom Spieler wird die Schlacht ausgewürfelt
      if (g.tac && !g.engaged && g.feud && Math.hypot(g.x - p.x, g.y - p.y) > 70 && Math.hypot(g.feud.x - p.x, g.feud.y - p.y) > 70) { resolveFeud(g, g.feud); continue; }
      if (!g.engaged) continue;
    }
    if (g.feud && !g.tac) {
      const f = g.feud;
      g.x = lead.x; g.y = lead.y;
      if (!f.members.length || !G.groups.includes(f) || Math.hypot(f.x - g.x, f.y - g.y) > (g.siege || g.defender || g.sucht ? 60 : g.army && f.army ? ARMY_FEUD_WEIT : 26)) endFeud(g);
      // (Eine Belagerung rechnet selbst, wann sie nur noch gerechnet wird: siege.js)
      else if (!g.engaged && Math.hypot(g.x - p.x, g.y - p.y) > 70 && !siegeOwned(g) && !siegeOwned(f)) resolveFeud(g, f);
      if (!g.engaged) continue;
    }
    if (g.engaged) {
      let minD = Infinity;
      for (const m of g.members) minD = Math.min(minD, others ? humanDist(m.x, m.y) : Math.hypot(m.x - p.x, m.y - p.y));
      if (minD > (g.defender || g.siege ? 60 : g.army ? 40 : 17) || (p.dead && !others)) {
        g.engaged = false; g.foes = null;
        g.path = null; g.wait = g.defender ? 99999 : 2;
        g.x = lead.x; g.y = lead.y;
        log(`${gt.nom} ${gt.pl ? 'lassen' : 'lässt'} von dir ab.`);
      }
      continue;
    }
    const hostile = groupHostile(g);
    // Mehrspieler: Menschen der Mitspieler, denen die Gruppe feind ist (Banden, feindliche Partei, Seite einer Belagerung)
    if (others && G.worldAggro) { const who = G.worldAggro(g, lead); if (who) { engageGroup(g, who); continue; } }
    // Ein geschlagenes Heer auf der Flucht (kampagne.js: Johann nach dem Entsatz) wendet sich nicht gegen dich
    if (hostile && !(G.s.safeTime > 0) && !g.flieht) {
      const dP = Math.hypot(p.x - lead.x, p.y - lead.y);
      if (dP < g.aggro) {
        engageGroup(g, 'ich');
        log(`${gt.nom} ${gt.pl ? 'greifen' : 'greift'} an!`, 'bad');
        continue;
      }
    }
    // Ein Zug unter deinem Geleit wartet, solange du nicht bei ihm bist (verkehr.js)
    if (g.escort && G.escortWait && G.escortWait(g)) continue;
    // F4: Eine Belagerung hat begonnen, und die Gruppe will in den Ort oder steht schon vor dem Tor: neu planen (dann
    // zum Warteplatz). Nach der Belagerung plant die wartende Gruppe neu und zieht weiter.
    if (bel ? !g.hold && (g.path || g.arrived) && g.dest && (g.holdChk || 0) < G.time && reisend(g) && amBelagerten(g, g.dest, bel)
      : g.hold) {
      g.holdChk = G.time + 8; g.path = null; g.wait = rand(0, 2); g.arrived = false;
      if (!bel) g.hold = null;
    }
    // W5: Karren halten an der Zollschranke (wirtschaft.js)
    if ((g.path || g.zollHalt) && !g.army && zollHalt(g)) continue;
    if (!g.path) {
      if (g.wait > 0) { g.wait -= gdt; continue; }
      if (G.pathBudget > 0) { G.pathBudget--; const t0 = performance.now(); chooseDest(g); pathZeit(t0); }
      continue;
    }
    if (g.rough && humanDist(g.x, g.y) < ROUGH_PATH - 30 && g.dest) {
      if (G.pathBudget <= 0) continue;
      G.pathBudget--;
      g.rough = false;
      const t0 = performance.now();
      g.path = findPath(G.world, g.x, g.y, g.dest.x, g.dest.y, 90000, true); g.pathI = 0;
      pathZeit(t0);
      if (!g.path) { g.wait = rand(2, 4); continue; }
    }
    const target = g.path[g.pathI];
    // Vor einem Tor, das inzwischen geschlossen ist (gesperrtes Feld auf dem Weg), kehren Karren, Händler und Reisende
    // um und suchen sich ein anderes Ziel, statt dagegen zu fahren und hängen zu bleiben
    if (!g.army && !g.cmd && !g.siege && !g.rough && Math.hypot(target.x - g.x, target.y - g.y) < 3 && G.world.block[Math.floor(target.y) * G.world.N + Math.floor(target.x)]) {
      g.path = null; g.dest = null; g.destSite = null; g.wait = rand(1, 3);
      if (g.forced && Math.hypot(g.forced.x - g.x, g.forced.y - g.y) < 12) g.forced = null;
      continue;
    }
    if (g.army) {
      const dd = Math.hypot(target.x - g.x, target.y - g.y) || 1; g.dirX = (target.x - g.x) / dd; g.dirY = (target.y - g.y) / dd;
      // Die Formation dreht langsam und blickt ein paar Wegpunkte voraus, statt an jeder Ecke herumzuschwenken
      const far = g.path[Math.min(g.path.length - 1, g.pathI + 4)], fd = Math.hypot(far.x - g.x, far.y - g.y);
      if (fd > 0.5) {
        const k = Math.min(1, dt * 0.6);
        g.fdx = (g.fdx ?? g.dirX) + ((far.x - g.x) / fd - (g.fdx ?? g.dirX)) * k;
        g.fdy = (g.fdy ?? g.dirY) + ((far.y - g.y) / fd - (g.fdy ?? g.dirY)) * k;
        const l = Math.hypot(g.fdx, g.fdy) || 1; g.fdx /= l; g.fdy /= l;
      }
    }
    const t = tileAt(G.world, g.x, g.y);
    const sp = gt.speed * (t === T.WATER && iceAt(G.world, g.x, g.y) ? 0.6 : TERRAIN_SPEED[t]) * gdt * WALK * (t === T.BRIDGE && fordAt(G.world, g.x, g.y) ? 0.4 : 1);
    const dx = target.x - g.x, dy = target.y - g.y, d = Math.hypot(dx, dy);
    if (d <= sp + 0.02) {
      g.x = target.x; g.y = target.y; g.pathI++;
      // Am Warteplatz vor einem belagerten Ort ist niemand angekommen (kein Fest, keine Abgabe der Truhe)
      if (g.pathI >= g.path.length) { g.path = null; g.wait = rand(3, 9); if (g.hold && Math.hypot(g.x - g.hold.x, g.y - g.hold.y) < 2.5) { /* wartet */ } else if (g.gesandt && G.onGesandtArrive) G.onGesandtArrive(g); else if (G.onGroupArrive) G.onGroupArrive(g); }
      else if (gdt > dt) {
        // Mit aufgelaufener Zeit geht es gleich ein Stück zum nächsten Wegpunkt weiter (sonst zögen ferne Gruppen langsamer)
        const nt = g.path[g.pathI], ex = nt.x - g.x, ey = nt.y - g.y, ed = Math.hypot(ex, ey), rest = Math.min(sp - d, ed);
        if (ed > 0.001 && rest > 0) { g.x += (ex / ed) * rest; g.y += (ey / ed) * rest; }
      }
    } else {
      g.x += (dx / d) * sp; g.y += (dy / d) * sp;
    }
  }
  updateBannerBattle(dt);
  updateSiege(dt);
}

// Kleine Kampagne (nur England und Wales): Gruppen, die auf ganz Europa bemessen sind, im Verhältnis Englands. Wilde
// Banden und Waldleute nach der Landfläche, Streifen und Züge nach den Orten ihrer Länder. Streifen fremder Länder
// (Schotten, Franzosen …) haben hier keinen Ort und bleiben fort.
const ENGLAND_ANTEIL = {};
function englandAnteil(type, gt) {
  const W = G.world;
  if (!W || !W.england) return 1;
  if (gt.spawn === 'wild' || gt.spawn === 'forest') return landAnteil(W);
  if (ENGLAND_ANTEIL[type] == null) {
    const realms = type === 'steuer' ? ['en', 'wa', 'nd', 'ir'] : gt.realms;
    const alle = SETTLEMENTS.filter((d) => !d.klein && d.type !== 'spieler' && (!realms || realms.includes(d.realm)));
    ENGLAND_ANTEIL[type] = alle.length ? alle.filter((d) => ENGLAND_REALMS.includes(d.realm)).length / alle.length : 0;
  }
  return ENGLAND_ANTEIL[type];
}

export function maintainGroups(initial = false) {
  for (const [type, gt] of Object.entries(GROUP_TYPES)) {
    if (gt.minDay && G.s.day < gt.minDay && !initial) continue;
    if (gt.minDay && initial) continue;
    const anteil = englandAnteil(type, gt);
    if (!anteil) continue;
    // Auf der größeren Karte gibt es mehr Gruppen, aber nicht im Verhältnis der Fläche: es bleibt mehr Platz zwischen ihnen.
    // Mit ganz Frankreich, dem Reich und Dänemark verteilen sie sich auf doppelt so viele Orte (Faktor 1,85)
    const voll = Math.round((gt.count + (type === 'banditen' ? Math.min(8, Math.floor(G.s.day / 4)) : 0)) * MAP_K * 1.2 * 1.85);
    const want = anteil < 1 && voll > 0 ? Math.max(1, Math.round(voll * anteil)) : voll;
    const have = G.groups.filter((g) => g.type === type && !g.questId).length;
    const n = initial ? want : Math.min(3, want - have);
    for (let k = 0; k < n; k++) spawnGroup(type, { initial });
  }
}

// ---------------------------------------------------------------- Dorfbewohner
// Bewohner der Orte und Höfe: siehe life.js
export function spawnPeasants() { spawnVillagers(); }

// ---------------------------------------------------------------- Seefahrt
// Fähren verbinden England mit Frankreich und Flandern. Die Überfahrt kostet Gold je Kopf und Zeit.
// Fähren übers Meer und Flussschiffe auf den großen Flüssen (world.js, buildRiverRoutes)
// Fähren übers Meer und Flussschiffe (auf zugefrorenen Flüssen fährt kein Kahn)
export function ferryRoutes(siteId) {
  const s = siteById(siteId), W = G.world;
  const river = W && !(s && flussVereist(W, s.x, s.y)) ? W.riverRoutes || [] : [];
  // Nur zu Orten, die es in dieser Welt gibt (die kleine Kampagne hat nur England und Wales)
  return [...FERRIES, ...river].filter((f) => f.a === siteId || f.b === siteId).map((f) => ({ ...f, to: f.a === siteId ? f.b : f.a })).filter((f) => siteById(f.to));
}
// Tauwetter: Wer auf dem Eis steht, rettet sich ans nächste Ufer (weather.js)
G.onThaw = () => {
  const W = G.world;
  const out = (o) => {
    if (!o || tileAt(W, o.x, o.y) !== T.WATER) return;
    const q = nearestWalkable(W, Math.floor(o.x), Math.floor(o.y), 14);
    if (q) { o.x = q.x + 0.5; o.y = q.y + 0.5; o.path = null; }
  };
  for (const u of G.units || []) out(u);
  for (const g of G.groups || []) out(g);
  if (G.s) out(G.s.player);
};

export function ferryCost(route) {
  const from = siteById(route.a), to = siteById(route.b);
  const french = (s) => s && (s.realm === 'fr' || s.realm === 'fl' || s.realm === 'ok');
  if (isAlly('franken') && (french(from) || french(to))) return 0;
  const irish = (s) => s && s.realm === 'ir';
  if (isAlly('iren') && (irish(from) || irish(to))) return 0;
  const danish = (s) => s && s.realm === 'dk';
  if (isAlly('daenen') && (danish(from) || danish(to))) return 0;
  const inRealm = (r) => (from && from.realm === r) || (to && to.realm === r);
  if ((isAlly('holland') && inRealm('nl')) || (isAlly('norweger') && inRealm('no'))) return 0;
  const riders = [G.s.player, ...partyMembers()];
  const horses = riders.filter((u) => u.eq && u.eq.pferd).length;
  return Math.round((route.cost * riders.length + horses * Math.ceil(route.cost / 2)) * shireFerryFactor());
}

// Held und Gefolge an der Kaje eines Hafens absetzen (Überfahrt, Nordseefahrt)
export function landParty(to) {
  const p = G.s.player;
  const q = to.quay || to;
  p.x = q.x; p.y = q.y;
  p.path = null; p.attackTarget = null; p.huntTarget = null; p.chase = null;
  G.pendingSite = null;
  partyMembers().forEach((c) => { placeNear(c, q.x, q.y, 1.6); c.path = null; c.chase = null; });
  G.s.safeTime = Math.max(G.s.safeTime || 0, 10);
  G.cam.x = isoX(p.x, p.y);
  G.cam.y = isoY(p.x, p.y) - groundZ(G.world, p.x, p.y) - 12;
}

export function sail(fromId, toId) {
  const route = ferryRoutes(fromId).find((r) => r.to === toId);
  const to = siteById(toId);
  if (!route || !to) return false;
  if (inCombat()) { log('Mitten im Kampf legt kein Schiff ab.', 'bad'); return false; }
  const cost = ferryCost(route);
  if (G.s.gold < cost) { log(`Die Überfahrt kostet ${cost} Gold. So viel hast du nicht.`, 'bad'); return false; }
  G.s.gold -= cost;
  passHours(route.hours);
  landParty(to);
  sfx(route.river ? 'SEE-025' : 'SEE-011', 0.7);
  if (route.river) log(`Nach ${route.hours} Stunden auf ${route.river === 'Rhein' || route.river === 'Main' || route.river === 'Po' || route.river === 'Ebro' || route.river === 'Shannon' || route.river === 'Severn' || route.river === 'Trent' ? 'dem' : 'der'} ${route.river} legt der Flusskahn in ${to.name} an.${cost ? ` Fahrgeld: ${cost} Gold.` : ''}`, 'good');
  else log(`Nach ${route.hours} Stunden auf See legt ${route.ship === 'Kogge' ? 'die' : 'das'} ${route.ship} in ${to.name} an.${cost ? ` Fährlohn: ${cost} Gold.` : ' Die Franzosen verlangen von dir keinen Fährlohn.'}`, 'good');
  return true;
}

// ---------------------------------------------------------------- Fehden zwischen Trupps
// Rivalisierende Fraktionen gehen aufeinander los, Banden überfallen Händler und Vögte, Streifen jagen Banden.
const OUTLAWS = { banditen: 1, raubritter: 1 };
const PREY = { haendler: 1, steuer: 1, patrouille: 1, franzosen: 1, sachsen: 1, bauern: 1, pilger: 1 };

// F7: Das Heer vor einer belagerten Burg oder Stadt hält sich nicht aus allem heraus: Zieht ein feindlicher Trupp (eine
// Streife, Reiter der Gegenpartei) am Lager vorbei oder auf den Ort zu, greift es ihn an. Nur im Lager (nicht beim
// Anmarsch, nicht im Sturm, nicht während eines Entsatzes) und nur gegen Trupps, nicht gegen ein ganzes Heer
// (das regelt der Entsatz in siege.js und heerfuehrer.js).
function lagerHeer(g) {
  const sg = G.siege;
  return !!sg && !sg.mirror && sg.army === g && sg.stage === 'belagerung' && !g.stormTo && !g.siegeDone && !sg.reliefG;
}
export function groupsFeud(a, b) {
  if (a === b || a.questId || b.questId || a.defender || b.defender) return false;
  // F17: Ein Heer, dessen Belagerung vorbei ist (siegeDone), ist wieder ein Heer wie jedes andere: Es zieht nicht mehr
  // unangreifbar neben seinem Feind her
  const sa = a.siege && !a.siegeDone, sb = b.siege && !b.siegeDone;
  if (sa || sb) {
    const h = sa ? a : b, o = h === a ? b : a;
    if ((o.siege && !o.siegeDone) || o.army || o.cmd || !lagerHeer(h)) return false;
  }
  if (OUTLAWS[a.type] || OUTLAWS[b.type]) {
    if (OUTLAWS[a.type] && OUTLAWS[b.type]) return false;
    return !!PREY[(OUTLAWS[a.type] ? b : a).type];
  }
  // Zwei Heerführer: nur Parteien, die gegeneinander Krieg führen (Richards Sachsen und sein normannisches Aufgebot nicht)
  const ca = cmdOfGroup(a), cb = cmdOfGroup(b);
  if (ca && cb) return cmdHostile(ca, cb);
  // Zwei Herren in Fehde (fehden.js); wer vogelfrei ist, wird von jedem Herrn angegriffen
  if (a.herrId && b.herrId && G.herrenFehde && G.herrenFehde(a.herrId, b.herrId)) return true;
  const fa = a.faction, fb = b.faction;
  if (!fa || !fb || fa === fb) return false;
  return FACTIONS[fa].rivals.includes(fb) || FACTIONS[fb].rivals.includes(fa);
}

function strength(g) {
  return g.members.reduce((a, m) => a + m.st.atk * 2 + m.st.def + m.hp / 8, 0) * rand(0.75, 1.25);
}

export function nearPlayer(g, d) { const p = G.s.player; return Math.hypot(g.x - p.x, g.y - p.y) < d; }

// Nur Gruppen in benachbarten Rasterzellen (32 Felder, mehr als die größte Reichweite) werden verglichen, nicht jede mit
// jeder: Auf der großen Karte sind es weit über tausend Gruppen
const FEUD_CELL = 32;
function checkFeuds() {
  // Eine Kopie: Wird unterwegs eine Gruppe aufgelöst (removeGroup leert ihre Mitglieder), verschiebt sich nichts
  const gs = G.groups.slice();
  const p = G.s.player;
  const c = G.bb && G.bb.center;
  const free = (g) => g.members.length && !g.mirror && !g.feud && !g.engaged && !g.bb && !g.bbMarch && !((g.peace || 0) > G.time) && !(c && Math.hypot(g.x - c.x, g.y - c.y) < 70);
  const grid = new Map();
  gs.forEach((g, i) => {
    if (!free(g)) return;
    const k = Math.floor(g.x / FEUD_CELL) * 4096 + Math.floor(g.y / FEUD_CELL);
    let l = grid.get(k);
    if (!l) grid.set(k, (l = []));
    l.push(i);
  });
  for (let i = 0; i < gs.length; i++) {
    const a = gs[i];
    if (!free(a)) continue;
    const cx = Math.floor(a.x / FEUD_CELL), cy = Math.floor(a.y / FEUD_CELL), cand = [];
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const l = grid.get((cx + ox) * 4096 + cy + oy); if (l) for (const j of l) if (j > i) cand.push(j); }
    cand.sort((q, r) => q - r);
    for (const j of cand) {
      const b = gs[j];
      if (!free(b)) continue;
      // Verfeindete sehen sich von weitem: Heere stellen sich schon auf Bogenschussweite mal drei auf
      const both = a.army && b.army, range = both ? DEPLOY_DIST : a.siege || b.siege ? 18 : a.army || b.army ? 12 : 9;
      if (Math.abs(a.x - b.x) > range || Math.abs(a.y - b.y) > range || Math.hypot(a.x - b.x, a.y - b.y) > range) continue;
      if (!groupsFeud(a, b)) continue;
      // Zwei verfeindete Heere: Feldschlacht, wo immer sie sich treffen (fern von dir wird sie ausgewürfelt)
      if (both) {
        if (!nearPlayer(a, 70) && !nearPlayer(b, 70)) { resolveFeud(a, b); break; }
        a.foe = b; b.foe = a;
        startTactics(a, b);
        if (!G.battle) G.battle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, a, b };
        break;
      }
      // Der Angreifer: Banden greifen an, sonst der stärkere Trupp
      const att = OUTLAWS[a.type] ? a : OUTLAWS[b.type] ? b : a.members.length >= b.members.length ? a : b;
      const def = att === a ? b : a;
      // Fern vom Spieler wird der Kampf ausgewürfelt: Verfeindete lassen einander nie einfach ziehen
      if (!nearPlayer(a, 50) && !nearPlayer(b, 50)) { resolveFeud(att, def); break; }
      a.feud = b; b.feud = a;
      a.path = null; b.path = null;
      if (nearPlayer(att, 32)) {
        const ta = gruppenName(att), td = gruppenName(def);
        log(`${ta.nom} ${ta.pl ? 'greifen' : 'greift'} ${td.acc} an!`);
      }
      break;
    }
  }
  // Helfer: Freunde in der Nähe greifen deine Angreifer an, Feinde schließen sich ihnen an
  if (!inCombat() || p.dead) return;
  for (const h of gs) {
    if (!h.members.length || h.engaged || h.feud || h.bb || h.bbMarch || h.tac || h.questId || h.defender || h.mirror || (h.siege && !h.siegeDone)) continue;
    const d = Math.hypot(h.x - p.x, h.y - p.y);
    if (d > (h.army ? 40 : 28)) continue;
    const ht = gruppenName(h);
    // F17: Ein Heer stößt dazu, wenn ein Heer seiner Feinde dich angreift (gleich, ob es dir wohlgesinnt ist): Verfeindete
    // Heere ziehen nicht nebeneinander her, nur weil eines gerade mit dir beschäftigt ist
    if (h.army) {
      const foe = G.groups.find((e) => e !== h && e.engaged && e.army && e.members.length && !e.mirror && Math.hypot(e.x - h.x, e.y - h.y) < 40 && groupsFeud(h, e));
      if (!foe) continue;
      h.peace = 0;
      // Erst heran (chooseDest: ein Heer mit foe zieht ihm entgegen), aus der Nähe dann der Kampf (die Fehde endet über
      // ARMY_FEUD_WEIT Feldern Abstand von selbst)
      if (Math.hypot(foe.x - h.x, foe.y - h.y) > 22) {
        if (h.foe !== foe) { h.foe = foe; h.path = null; h.wait = 0; }
        continue;
      }
      h.feud = foe; h.foe = foe; h.path = null;
      if (nearPlayer(h, 60)) log(`${ht.nom} ${ht.pl ? 'greifen' : 'greift'} ${gruppenName(foe).acc} an!`, groupHostile(h) ? 'info' : 'good');
      continue;
    }
    if (groupHostile(h)) {
      if (d < 14 && !(G.s.safeTime > 0)) { h.engaged = true; log(`${ht.nom} ${ht.pl ? 'schließen' : 'schließt'} sich dem Angriff an!`, 'bad'); }
      continue;
    }
    const rep = h.faction ? G.s.rep[h.faction] : -99;
    if (rep < 25 || d > (rep >= 50 ? 28 : 16)) continue;
    const foe = G.groups.find((e) => e.engaged && e.members.length && e.faction !== h.faction && Math.hypot(e.x - h.x, e.y - h.y) < 30);
    if (!foe) continue;
    h.feud = foe; h.path = null;
    // Mehrere Helfer derselben Art: nur eine Meldung
    const key = `hilfe-${h.type}`;
    if (!G.helpLog || G.helpLog[key] === undefined || G.time - G.helpLog[key] > 20) {
      (G.helpLog = G.helpLog || {})[key] = G.time;
      log(`${ht.nom} ${ht.pl ? 'kommen' : 'kommt'} dir zu Hilfe!`, 'good');
    }
  }
}

// Zwei Heere im Handgemenge stehen breiter als zwei Trupps: Ihre Fehde endet erst bei diesem Abstand (F17)
const ARMY_FEUD_WEIT = 40;
export function endFeud(g) {
  const f = g.feud;
  // Kurze Atempause nach einem Kampf, dann geht jeder wieder auf den nächsten Feind los
  g.feud = null; g.path = null; g.wait = g.defender ? 99999 : rand(2, 5); g.peace = G.time + 20;
  if (f && f.feud === g) { f.feud = null; f.path = null; f.wait = f.defender ? 99999 : rand(2, 5); f.peace = G.time + 20; }
  heimInsLager(g); if (f) heimInsLager(f);
}
// F7: Hat das Heer vor der belagerten Burg einen Trupp verfolgt, zieht es gleich wieder ins Lager (ohne auf eine freie
// Wegsuche im Gedränge der vielen Gruppen zu warten)
function heimInsLager(g) {
  const sg = G.siege;
  if (!sg || sg.army !== g || !sg.camp || g.stormTo || g.siegeDone || sg.stage !== 'belagerung') return;
  if (Math.hypot(g.x - sg.camp.x, g.y - sg.camp.y) <= 4) return;
  const path = findPath(G.world, g.x, g.y, sg.camp.x, sg.camp.y, 20000, true);
  if (path && path.length) { g.path = path; g.pathI = 0; g.wait = 0; }
}

// Heer, Besatzung und Entsatz einer laufenden Belagerung
function siegeOwned(g) { const sg = G.siege; return !!sg && !!g && (g === sg.army || g === sg.def || g === sg.reliefG); }
// Fern vom Spieler wird eine Fehde einfach ausgewürfelt
function resolveFeud(a, b) {
  const win = strength(a) >= strength(b) ? a : b, lose = win === a ? b : a;
  if (win.army && lose.army && !win.siege && !lose.siege) armyVictory(win);
  if ((win.cmd || lose.cmd) && G.onArmyBattle) G.onArmyBattle(win, lose, true);
  endFeud(a);
  removeGroup(lose);
  const n = Math.floor(win.members.length * rand(0.1, 0.45));
  for (let k = 0; k < n && win.members.length > 1; k++) { const m = win.members.pop(); m.dead = true; }
  win.peace = G.time + 60;
  rebuildUnits();
}

// Ein Trupp wurde ohne dein Zutun aufgerieben
function feudLost(g) {
  const f = G.groups.find((o) => o.feud === g);
  if (f && nearPlayer(g, 32)) {
    const tw = gruppenName(f), tl = gruppenName(g);
    log(`${tw.nom} ${tw.pl ? 'haben' : 'hat'} ${tl.acc} besiegt.`);
  }
  if (f) endFeud(f);
  removeGroup(g);
}

export function removeGroup(g) {
  for (const m of g.members) m.dead = true;
  g.members = [];
  for (const o of G.groups) if (o.feud === g) { o.feud = null; o.peace = G.time + 45; }
  const i = G.groups.indexOf(g);
  if (i >= 0) G.groups.splice(i, 1);
}

// ---------------------------------------------------------------- Wachtürme der eigenen Burg
// Die Bogenschützen auf den Türmen schießen auf alles, was dir feindlich ist und in Reichweite kommt.
function updateTowers(dt) {
  const towers = workingPlots('wehr');
  if (!towers.length) return;
  if (!G.towerCd) G.towerCd = {};
  for (const w of towers) {
    const L = w.lv, k = w.i;
    G.towerCd[k] = (G.towerCd[k] || 0) - dt;
    if (G.towerCd[k] > 0) continue;
    const tx = w.plot.x, ty = w.plot.y;
    let best = null, bd = 7 + L;
    for (const g of G.groups) {
      if (!(g.engaged || groupHostile(g))) continue;
      for (const m of g.members) {
        if (m.dead) continue;
        const d = Math.hypot(m.x - tx, m.y - ty);
        if (d < bd) { bd = d; best = m; }
      }
    }
    if (!best) { G.towerCd[k] = 0.5; continue; }
    const g = best.group;
    if (!g.engaged && !(G.s.safeTime > 0)) { g.engaged = true; log(`Die Wachen auf den Türmen von ${homeName()} schießen auf ${GROUP_TYPES[g.type].acc}!`, 'bad'); }
    const archer = { kind: 'tower', team: 'player', x: tx, y: ty, st: { atk: 3 + L * 3, def: 0 }, mounted: false };
    G.projectiles.push({ x: tx, y: ty, tx: best.x, ty: best.y, target: best, att: archer, t: 0, dur: Math.max(0.25, bd / 14), bolt: L >= 3, z0: 46 });
    G.towerCd[k] = 2.8 - L * 0.45;
  }
}

// ---------------------------------------------------------------- Schlachten
// Feldschlachten entstehen, wo zwei feindliche Heerführer aufeinandertreffen (heerfuehrer.js). startBattle lässt zum
// Ausprobieren zwei namenlose Heere neben dir aufmarschieren (Schummelcode „schlacht“, Tests).
// Du kannst zuschauen oder eingreifen. Nur ein Heer, dessen Fraktion dir feindlich ist, greift auch dich an.
// Höchstzahl beider Heere zusammen, nach Bildrate
function battleCap() {
  const f = G.fpsAvg || 60, k = battleScale();
  if (k > 1) return Math.round(200 * k * (f >= 30 ? 1 : f >= 20 ? 0.6 : 0.4));
  return f >= 40 ? 140 : f >= 30 ? 100 : 70;
}
// Heerstärke: je Seite 30 bis 100 Mann, unabhängig voneinander (Kriegsglück); zusammen nicht mehr als battleCap
function battleSizes() {
  const s = battleScale();
  let na = randInt(Math.round(30 * s), Math.round(100 * s)), nb = randInt(Math.round(30 * s), Math.round(100 * s));
  const k = Math.min(1, battleCap() / (na + nb));
  return [Math.max(15, Math.round(na * k)), Math.max(15, Math.round(nb * k))];
}

export function startBattle(force = null) {
  const W = G.world, p = G.s.player;
  if (G.battle) return false;
  const land = landAt(W, p.x, p.y);
  const site = W.sites.reduce((a, s) => (s.land === land && (!a || Math.hypot(s.x - p.x, s.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y)) ? s : a), null);
  // In Schottland und Irland ziehen Richards und Johanns Heere nicht gegeneinander
  if (site && (site.realm === 'sc' || site.realm === 'ir')) return false;
  // Die Heere der englischen und französischen Kriege ziehen nur in England, Wales und Frankreich
  if (site && !['en', 'wa', 'fr', 'fl', 'nd', 'aq', 'ok', 'rh', 'ko'].includes(site.realm)) return false;
  const french = site && ['fr', 'fl', 'nd', 'aq', 'ok', 'rh', 'ko'].includes(site.realm);
  const [ta, tb] = french ? ['heer_normandie', 'heer_philipp'] : ['heer_john', 'heer_richard'];
  // Schlachtfeld: offenes Land 16 bis 26 Felder vom Spieler, nicht in einem Ort
  for (let k = 0; k < 160; k++) {
    // (findet sich nah dabei nichts, etwa neben einer großen Burg, weiter draußen)
    const a = Math.random() * Math.PI * 2, r = rand(16, 26) + (k >= 80 ? 16 : 0);
    const bx = p.x + Math.cos(a) * r, by = p.y + Math.sin(a) * r;
    const t = tileAt(W, bx, by);
    if ((t !== T.GRASS && t !== T.FIELD) || landAt(W, bx, by) !== land) continue;
    if (W.sites.some((s) => Math.hypot(s.x - bx, s.y - by) < s.clear + 6)) continue;
    // Die Heere kommen von gegenüberliegenden Seiten
    const d = Math.random() * Math.PI * 2;
    const spawnAt = (ang) => {
      for (let j = 0; j < 30; j++) {
        const rr = 26 + j * 0.6, x = bx + Math.cos(ang) * rr, y = by + Math.sin(ang) * rr;
        if (isWalkable(W, x, y) && landAt(W, x, y) === land) return { x, y };
      }
      return null;
    };
    const pa = spawnAt(d), pb = spawnAt(d + Math.PI);
    if (!pa || !pb) continue;
    const patha = findPath(W, pa.x, pa.y, bx, by, 60000), pathb = findPath(W, pb.x, pb.y, bx, by, 60000);
    if (!patha || !pathb) continue;
    // Kein Fluss und kein Sumpf dazwischen, der lange Umwege erzwingt: Die Heere sollen sich auch finden
    const plen = (path, x, y) => { let l = 0, px = x, py = y; for (const q of path) { l += Math.hypot(q.x - px, q.y - py); px = q.x; py = q.y; } return l; };
    if (plen(patha, pa.x, pa.y) > Math.hypot(bx - pa.x, by - pa.y) * 1.35 || plen(pathb, pb.x, pb.y) > Math.hypot(bx - pb.x, by - pb.y) * 1.35) continue;
    // Beide Heere sind 50 Mann stark angelegt; die Stärke im Feld wird ausgewürfelt (force: feste Größen zum Testen)
    const [na, nb] = force || battleSizes();
    // Kriegsglück: gut geführt, ausgeruht und satt (+1) oder müde, schlecht verpflegt (−1)
    const luck = () => (force ? 0 : pick([-1, 0, 0, 1]));
    const A = spawnGroup(ta, { pos: pa, scale: na / 50, luck: luck() }), B = spawnGroup(tb, { pos: pb, scale: nb / 50, luck: luck() });
    if (!A || !B) return false;
    for (const [g, path] of [[A, patha], [B, pathb]]) { g.path = path; g.pathI = 0; g.wait = 0; g.foe = g === A ? B : A; g.peace = 0; }
    G.battle = { x: bx, y: by, a: A, b: B, t0: G.time };
    rebuildUnits();
    const dx = bx - p.x, dy = by - p.y, ang = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const dir = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][Math.round(((ang + 360) % 360) / 45) % 8];
    log(`Zwei Heere ziehen heran! ${GROUP_TYPES[ta].nom} mit ${A.members.length} Mann und ${GROUP_TYPES[tb].acc} mit ${B.members.length} Mann treffen im ${dir} von dir aufeinander. Halte dich heraus oder greif ein.`, 'bad');
    return true;
  }
  return false;
}

function updateArmy(g, p) {
  if (g.siege) return;
  const f = g.foe;
  if (f && f.members.length && G.groups.includes(f)) {
    // Kommen sich die Heere nahe, stellen sie sich zur Schlacht auf (tactics.js)
    if (!g.feud && !g.tac && Math.hypot(f.x - g.x, f.y - g.y) < DEPLOY_DIST) startTactics(g, f);
    // Finden sie lange nicht zueinander, ziehen beide ab
    else if (!g.tac && !f.tac && G.battle && G.battle.a === g && G.time - (G.battle.t0 || G.time) > 200) {
      if (nearPlayer(g, 60) || nearPlayer(f, 60)) log('Die Heere finden nicht zueinander und ziehen wieder ab.');
      g.foe = null; f.foe = null; g.path = null; f.path = null; G.battle = null;
    }
  } else if (G.battle && (G.battle.a === g || G.battle.b === g)) {
    // Der Gegner ist geschlagen oder fort: Sieg melden, dann heimziehen
    if (nearPlayer(g, 60)) log(`${GROUP_TYPES[g.type].nom} ${GROUP_TYPES[g.type].pl ? 'haben' : 'hat'} die Schlacht gewonnen.`, 'gold');
    armyVictory(g);
    G.battle = null;
    g.foe = null;
  }
  if (G.battle && !G.groups.includes(G.battle.a) && !G.groups.includes(G.battle.b)) G.battle = null;
}

// Stärke beider Heere für die Anzeige
export function battleStatus() {
  const b = G.battle;
  if (!b) return null;
  // Heere der Heerführer heißen nach ihnen
  const nm = (g) => { const c = cmdOfGroup(g); return c && G.cmdNameOf ? `${G.cmdNameOf(c)} (${GROUP_TYPES[g.type].name})` : GROUP_TYPES[g.type].name; };
  return { a: nm(b.a), na: b.a.members.length, b: nm(b.b), nb: b.b.members.length, x: b.x, y: b.y };
}
