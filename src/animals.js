// Tiere: Schafe und Kühe auf den Weiden, Hühner bei den Häusern, Hirsche im Wald, Enten auf dem Wasser.
// Mit dem Bogen lassen sie sich jagen. Die Bestände werden nicht gespeichert, sie wachsen täglich nach.

import { G, log } from './state.js';
import { T, GOODS, CASTLE_LAYOUT } from './data.js';
import { bLevel, workingPlots, pasturesOf, castleSite } from './castle.js';
import { isWalkable, tileAt } from './world.js';
import { rand, randInt } from './rng.js';
import { addCargo, cargoFree } from './economy.js';
import { changeRep, isAlly } from './politics.js';
import { sfxAt } from './audio.js';
import { hourOf } from './sim.js';

const ANIMAL_SPEED = { schaf: 0.25, kuh: 0.2, huhn: 0.4, hirsch: 0.55, reh: 0.6, ente: 0.22, klepper: 0.28, packpferd: 0.24, schlachtross: 0.3 };
// Wild im Wald: Hirsch und Reh fliehen, wenn du zu nahe kommst
const WILD = { hirsch: 1, reh: 1 };

// Jagdbeute: Fleisch und Felle, Hof-Tiere gehören einem Ort
export const ANIMAL_INFO = {
  hirsch: { name: 'Hirsch', hp: 12, fleisch: [6, 9], felle: [1, 2] },
  reh: { name: 'Reh', hp: 7, fleisch: [3, 5], felle: [1, 1] },
  ente: { name: 'Ente', hp: 4, fleisch: [1, 2] },
  schaf: { name: 'Schaf', hp: 10, fleisch: [3, 5], felle: [1, 1], farm: true },
  kuh: { name: 'Kuh', hp: 20, fleisch: [8, 12], felle: [1, 2], farm: true },
  huhn: { name: 'Huhn', hp: 3, fleisch: [1, 1], farm: true },
  // Pferde auf der Weide (Paket 8, Teil 2): Klepper bei Hallen, Dörfern und Höfen, Packpferde bei Märkten und Städten,
  // Schlachtrösser in der Schabracke des Burgherrn
  klepper: { name: 'Klepper', hp: 22, fleisch: [8, 12], felle: [1, 2], farm: true },
  packpferd: { name: 'Packpferd', hp: 24, fleisch: [8, 12], felle: [1, 2], farm: true },
  schlachtross: { name: 'Schlachtross', hp: 30, fleisch: [10, 14], felle: [1, 2], farm: true },
};

const DEER_TARGET = 130, DUCK_TARGET = 80;
// Mehrspieler (mpdorf.js): Beim Gast kommen die Tiere vom Gastgeber; jedes Tier hat dafür eine Kennung
const tierGast = () => !!(G.mp && G.mp.role === 'guest');
let animalSeq = 0;
G.animalKinds = ANIMAL_INFO;

function animalOk(kind, x, y) {
  const t = tileAt(G.world, x, y);
  if (kind === 'ente') return t === T.WATER;
  return t !== T.WATER && t !== T.ROAD && t !== T.BRIDGE && isWalkable(G.world, x, y, true);
}

function spotNear(cx, cy, rMin, rMax, kind) {
  for (let k = 0; k < 60; k++) {
    const a = Math.random() * Math.PI * 2, r = rand(rMin, rMax);
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (animalOk(kind, x, y)) return { x, y };
  }
  return null;
}

function addHerd(kind, home, n, r, site = null, farFromPlayer = 0) {
  const p0 = G.s && G.s.player;
  for (let k = 0; k < n; k++) {
    const p = spotNear(home.x, home.y, 0, r, kind);
    if (!p) continue;
    if (farFromPlayer && p0 && Math.hypot(p.x - p0.x, p.y - p0.y) < farFromPlayer) continue;
    G.animals.push({
      id: ++animalSeq, kind, x: p.x, y: p.y, home: { x: home.x, y: home.y }, r, site, hp: ANIMAL_INFO[kind].hp,
      goal: null, wait: rand(0, 6), facing: Math.random() < 0.5 ? 1 : -1, anim: rand(0, 10),
      moving: false, v: Math.random(), flee: 0, flash: 0, dead: false,
    });
  }
}

// Pferche der eigenen Schafzucht (wie sie das Blender-Bild zeigt): Die Schafe verteilen sich auf alle Pferche, je
// Pferch nur drei oder vier, damit keiner voll und die anderen leer stehen
export function castlePastures(s) {
  if (!s) return [];
  const out = [];
  for (const w of workingPlots('schafzucht')) {
    for (const pa of pasturesOf(w.lv, w.plot)) out.push({ x: pa.x, y: pa.y, w: pa.w, h: pa.h, r: Math.max(0.25, Math.min(pa.w, pa.h) / 2 - 0.2), n: w.lv === 1 ? 4 : 3 });
  }
  return out.slice(0, 6);
}
export function castlePasture(s) { return castlePastures(s)[0] || null; }

function farmHerds(s) {
  const pens = s === castleSite() ? castlePastures(s) : [];
  return {
    schaf: pens.length ? { n: pens.reduce((a, q) => a + q.n, 0), pens, r: pens[0].r } : { n: { dorf: 5, halle: 4, abtei: 6, spieler: 3, markt: 3, burg: 2, hof: 3 }[s.type] || 0, rMin: s.clear - 1, rMax: s.clear + 4, r: 2.5 },
    kuh: { n: { dorf: 2, halle: 3, spieler: 2, hof: 1 }[s.type] || 0, rMin: s.clear - 2, rMax: s.clear + 3, r: 2.2 },
    huhn: { n: { dorf: 4, halle: 3, spieler: 3, stadt: 3, abtei: 2, hof: 3 }[s.type] || 0, home: { x: s.x + 0.5, y: s.y + 0.8 }, r: 2.8 },
    klepper: { n: { markt: 2, halle: 2, dorf: 1, hof: 1 }[s.type] || 0, rMin: s.clear - 1, rMax: s.clear + 3, r: 2.2 },
    packpferd: { n: { markt: 2, stadt: 1 }[s.type] || 0, rMin: s.clear, rMax: s.clear + 4, r: 2 },
    schlachtross: { n: { burg: 2 }[s.type] || 0, rMin: s.clear, rMax: s.clear + 3, r: 2 },
  };
}

function spawnWild(kind, count, far) {
  const W = G.world, N = W.N;
  const want = WILD[kind] ? T.FOREST : T.WATER;
  for (let h = 0; h < count; h++) {
    for (let k = 0; k < 300; k++) {
      const x = 3 + Math.random() * (N - 6), y = 3 + Math.random() * (N - 6);
      if (tileAt(W, x, y) !== want) continue;
      if (kind === 'ente' && W.sea[Math.floor(y) * N + Math.floor(x)]) continue;   // Enten auf Flüssen und Seen, nicht auf hoher See
      if (far && Math.hypot(x - G.s.player.x, y - G.s.player.y) < far) continue;
      addHerd(kind, { x, y }, WILD[kind] ? 2 + Math.floor(Math.random() * 2) : 2, WILD[kind] ? 6 : 2.5);
      break;
    }
  }
}

// Die kleinen Dörfer in den Lücken (doerfer.js) bekommen ihr Vieh erst, wenn ein Held in die Nähe kommt
// (life.js dorfBeleben), und es verschwindet wieder, wenn alle weit fort sind.
const kleinLeer = (s) => !!s.klein && !(G.kleinVoll && G.kleinVoll.has(s.id));
function siteHerds(s) {
  for (const [kind, h] of Object.entries(farmHerds(s))) {
    if (!h.n) continue;
    if (h.pens) { for (const q of h.pens) addHerd(kind, { x: q.x, y: q.y }, q.n, q.r, s.id); continue; }
    const home = h.home || spotNear(s.x, s.y, h.rMin, h.rMax, kind);
    if (home) addHerd(kind, home, h.n, h.r, s.id);
  }
}
export function dorfHerden(s) { if (!tierGast()) siteHerds(s); }
export function dorfHerdenWeg(s) { if (!tierGast()) G.animals = G.animals.filter((a) => a.site !== s.id); }

export function spawnAnimals() {
  G.animals = [];
  if (tierGast()) return;
  for (const s of G.world.sites.concat(G.world.farms || [])) if (!kleinLeer(s)) siteHerds(s);
  spawnWild('hirsch', 60);
  spawnWild('reh', 45);
  spawnWild('ente', 40);
}

// Täglicher Nachwuchs: Wild kehrt zurück, Höfe ziehen Tiere nach
// Nach dem Ausbau der Schafzucht: die Herde zieht auf die neue Weide
export function refreshCastleHerd() {
  const s = castleSite();
  if (!s || tierGast()) return;
  G.animals = G.animals.filter((a) => !(a.kind === 'schaf' && a.site === s.id));
  for (const q of castlePastures(s)) addHerd('schaf', { x: q.x, y: q.y }, q.n, q.r, s.id);
}

export function replenishAnimals() {
  if (tierGast()) return;
  const count = (kind) => G.animals.filter((a) => a.kind === kind).length;
  if (count('hirsch') < DEER_TARGET) spawnWild('hirsch', 6, 25);
  if (count('reh') < DEER_TARGET * 0.7) spawnWild('reh', 5, 25);
  if (count('ente') < DUCK_TARGET) spawnWild('ente', 3, 20);
  // Einmal zählen, statt für jeden Hof alle Tiere durchzugehen (das kostete beim Tageswechsel über eine Sekunde)
  const herds = new Map();
  for (const a of G.animals) { if (!a.site) continue; const k = `${a.kind}|${a.site}`, h = herds.get(k); if (h) h.n++; else herds.set(k, { n: 1, home: a.home }); }
  for (const s of G.world.sites.concat(G.world.farms || [])) {
    if (kleinLeer(s)) continue;
    for (const [kind, h] of Object.entries(farmHerds(s))) {
      if (!h.n) continue;
      const have = herds.get(`${kind}|${s.id}`) || { n: 0, home: null };
      if (have.n >= h.n) continue;
      // In den Pferch, in dem gerade am wenigsten stehen
      if (h.pens) {
        const q = h.pens.reduce((b, x) => { const m = G.animals.filter((a) => a.kind === kind && a.site === s.id && Math.hypot(a.home.x - x.x, a.home.y - x.y) < 0.1).length; return !b || m < b.m ? { q: x, m } : b; }, null).q;
        addHerd(kind, { x: q.x, y: q.y }, 1, q.r, s.id, 12);
        continue;
      }
      const home = h.home || (have.n ? have.home : spotNear(s.x, s.y, h.rMin, h.rMax, kind));
      if (home) addHerd(kind, home, 1, h.r, s.id, 12);
    }
  }
}

// ---------------------------------------------------------------- Jagd
export function animalTitle(a) {
  const info = ANIMAL_INFO[a.kind];
  if (!info.farm) return `${info.name} · mit dem Bogen jagen`;
  const s = G.world.sites.find((x) => x.id === a.site);
  if (s && s === castleSite()) return `${info.name} · dein Vieh`;
  return `${info.name} · gehört ${s ? s.name : 'einem Hof'}`;
}

export function hitAnimal(a, dmg, shooter) {
  if (a.dead) return;
  a.flash = 0.2;
  // Blut statt eines hellen Flecks (units.js, hitFx; über G, sonst kreisen die Module)
  if (G.hitFx && shooter) G.hitFx(a, shooter.x, shooter.y, 'blut', 0.8);
  G.fx.push({ kind: 'text', x: a.x, y: a.y, text: String(dmg), color: '#fff4d8', t: 0, dur: 0.8 });
  // Ein Tier des Gastgebers (mpdorf.js): Er rechnet den Treffer, die Beute kommt zurück
  if (a.mirror) { if (G.mpAnimalShot) G.mpAnimalShot(a, dmg, shooter); return; }
  if (woundAnimal(a, dmg, shooter)) killAnimal(a);
}
// Treffer, Flucht vor dem Schützen; wahr, wenn das Tier fällt
function woundAnimal(a, dmg, shooter) {
  a.hp -= dmg;
  if (WILD[a.kind] || a.kind === 'ente' || a.kind === 'huhn') {
    const d = Math.hypot(a.x - shooter.x, a.y - shooter.y) || 0.01;
    a.goal = { x: a.x + ((a.x - shooter.x) / d) * 8, y: a.y + ((a.y - shooter.y) / d) * 8 };
    a.flee = 3; a.wait = 0;
  }
  return a.hp <= 0;
}
// Beim Gastgeber: Ein Gast hat getroffen (mpdorf.js). Fällt das Tier, verschwindet es hier; die Beute bekommt der Gast.
G.hitAnimalFrom = (a, dmg, from, peer) => {
  if (a.dead) return false;
  a.flash = 0.2;
  if (!woundAnimal(a, dmg, from)) return false;
  dropAnimal(a, 30, peer);
  return true;
};
function dropAnimal(a, dur, by = null) {
  a.dead = true;
  G.animals = G.animals.filter((x) => x !== a);
  G.fx.push({ kind: 'kadaver', x: a.x, y: a.y, animal: a.kind, facing: a.facing, away: a.away, t: 0, dur });
  if (G.mpDorfDeath) G.mpDorfDeath({ kind: a.kind, x: a.x, y: a.y, facing: a.facing, away: a.away, dur }, by);
  if (G.s.player.huntTarget === a) G.s.player.huntTarget = null;
}

// Ein Jäger aus dem Dorf erlegt ein Tier: kein Ertrag für dich, nur ein Tier weniger im Wald
export function takeAnimal(a) {
  if (a.dead || a.mirror) return;
  dropAnimal(a, 3);
}

function killAnimal(a) {
  dropAnimal(a, 30);
  animalReward(a);
}
// Beute und Folgen für den Schützen (beim Gast auch für ein Tier des Gastgebers, mpdorf.js)
function animalReward(a) {
  const info = ANIMAL_INFO[a.kind];
  const loot = [];
  let lost = 0;
  for (const good of ['fleisch', 'felle']) {
    if (!info[good]) continue;
    const n = randInt(info[good][0], info[good][1]);
    const k = Math.min(n, cargoFree());
    if (k > 0) { addCargo(good, k); loot.push(`${k} ${good === 'felle' && k === 1 ? 'Fell' : GOODS[good].name}`); }
    lost += n - k;
  }
  loot.forEach((l, i) => G.fx.push({ kind: 'text', x: a.x, y: a.y - 0.3, text: `+${l}`, color: '#bfe39a', t: -0.5 * i, dur: 1.8 }));
  const msg = loot.length ? `${info.name} erlegt: ${loot.join(', ')}.` : `${info.name} erlegt, aber du kannst nichts mehr tragen.`;
  log(`${msg}${lost && loot.length ? ` ${lost} bleiben liegen, die Ladung ist voll.` : ''}`, loot.length ? 'good' : 'bad');
  // Folgen
  if (info.farm) {
    const s = G.world.sites.find((x) => x.id === a.site);
    if (s && s.faction) {
      log(`Viehdiebstahl! ${s.name} wird das nicht vergessen.`, 'bad');
      changeRep(s.faction, -6);
    }
  } else if (WILD[a.kind] && !isAlly('normannen') && Math.random() < 0.35) {
    log('Ein Förster hat dich beim Wildern gesehen. Das Rotwild gehört nach dem Forstrecht dem König.', 'bad');
    changeRep('normannen', -2);
    if (Math.random() < 0.5) changeRep('waldleute', 1);
  }
}
G.animalReward = animalReward;

// Wie Wild auf Störung reagiert: Hirsche fliehen, wenn du zu nahe kommst
// Tierlaute: Kühe muhen, Schafe blöken, Hühner gackern, und der Hahn kräht (am Morgen viel öfter). Jede Art hat eine
// eigene Pause, damit es nicht durcheinander lärmt; zu hören ist nur, was in der Nähe der Bildmitte ist.
const VOICE = { kuh: ['muh', 1 / 45, 5], schaf: ['maeh', 1 / 35, 3.5], huhn: ['gackern', 1 / 40, 4] };
const voiceT = {};
function animalVoices(dt) {
  const p = G.s.player, now = G.time;
  for (const a of G.animals) {
    const v = VOICE[a.kind];
    if (!v || a.dead || Math.abs(a.x - p.x) + Math.abs(a.y - p.y) > 30) continue;
    // Jeder fünfte „Hahn“ unter den Hühnern kräht, morgens zwischen fünf und acht fast jede Minute
    let kind = v[0], rate = v[1], gap = v[2];
    if (a.kind === 'huhn' && a.v < 0.2) {
      const h = hourOf(), dawn = h >= 5 && h < 8.5;
      kind = 'kikeriki'; rate = dawn ? 1 / 25 : 1 / 160; gap = 8;
    }
    if (Math.random() > rate * dt) continue;
    if (now - (voiceT[kind] || -99) < gap) continue;
    voiceT[kind] = now;
    sfxAt(kind, a.x, a.y, kind === 'kikeriki' ? 0.9 : 0.75, kind === 'kikeriki' ? 32 : 22);
  }
}

export function updateAnimals(dt) {
  animalVoices(dt);
  // Beim Gast gleiten die Tiere des Gastgebers (mpdorf.js); hier nur das Aufblitzen nach einem Treffer
  if (tierGast()) { for (const a of G.animals) { if (a.flash > 0) a.flash -= dt; if (a.moving) a.anim += dt; } return; }
  const heroes = G.heroes || [G.s.player];
  for (const a of G.animals) {
    a.moving = false;
    if (a.flash > 0) a.flash -= dt;
    // Der nächste Held (beim Gastgeber auch die der Gäste): Fern von allen ruht das Tier
    let p = null, pd = 55;
    for (const h of heroes) { const m = Math.abs(a.x - h.x) + Math.abs(a.y - h.y); if (m <= pd) { pd = m; p = h; } }
    if (!p) continue;
    if (WILD[a.kind]) {
      const d = Math.hypot(a.x - p.x, a.y - p.y) || 0.01;
      if (d < (p.mounted ? 7 : 4.5) * (a.kind === 'reh' ? 1.25 : 1) && a.flee <= 0) {
        a.goal = { x: a.x + ((a.x - p.x) / d) * 7, y: a.y + ((a.y - p.y) / d) * 7 };
        a.flee = 2.5; a.wait = 0;
      }
    }
    if (a.flee > 0) a.flee -= dt;
    if (a.wait > 0) { a.wait -= dt; continue; }
    if (!a.goal) {
      a.goal = { x: a.home.x + rand(-a.r, a.r), y: a.home.y + rand(-a.r, a.r) };
      if (!animalOk(a.kind, a.goal.x, a.goal.y)) { a.goal = null; a.wait = 1; continue; }
    }
    const dx = a.goal.x - a.x, dy = a.goal.y - a.y, d = Math.hypot(dx, dy);
    const v = ANIMAL_SPEED[a.kind] * (a.flee > 0 ? 4.5 : 1) * dt;
    if (d < 0.08 + v) { a.goal = null; a.wait = rand(2, 9); continue; }
    const nx = a.x + (dx / d) * v, ny = a.y + (dy / d) * v;
    if (animalOk(a.kind, nx, ny)) {
      a.x = nx; a.y = ny; a.moving = true; a.anim += dt;
      const sx = dx - dy;
      if (Math.abs(sx) > 0.02) a.facing = sx > 0 ? 1 : -1;
      // vom Betrachter weg (nach oben im Bild) oder auf ihn zu: Rücken- oder Vorderansicht
      if (Math.abs(dx + dy) > 0.02) a.away = dx + dy < 0;
    } else { a.goal = null; a.wait = 1; }
  }
}

