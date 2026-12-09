// Alltag in Städten, Dörfern, Abteien, Burgen und auf den Einzelhöfen.
// Jeder Bewohner hat eine Rolle und folgt einem Tagesablauf: morgens zum Brunnen, tagsüber
// aufs Feld, an den Amboss oder hinter den Marktstand, mittags ein Schwatz, abends nach Hause.

import { G, homeName, log, ortBelagert } from './state.js';
import { sfxAt, loopAt } from './audio.js';
import { nahListe, nahRaus } from './naehe.js';
import { siteColor } from './holdings.js';
import { changeRep, addRenown } from './politics.js';
import { T, PEASANT_TUNICS, HAIR, GOODS, FACTIONS } from './data.js';
import { trachtOf, TRACHT_FARBEN } from './trachten.js';
import { isWalkable, doorOf, freeNear, chunkObjs, cityGateDir, sitesNear } from './world.js';
import { rand, pick } from './rng.js';
import { makeUnit, placeNear, chaseTo, rebuildUnits, faceDir } from './units.js';
import { hourOf, seasonIndex } from './sim.js';
import { standing, underConstruction, isBlighted, isAbandoned, burningIn, douse, siteHouses, workOn } from './dynamics.js';
import { takeAnimal, dorfHerden, dorfHerdenWeg, herdeFuer, ziegenLand } from './animals.js';
import { siteById } from './economy.js';
import { watchSpot } from './tournament.js';
import { hangWatch } from './justice.js';
import { precip } from './weather.js';

// Rollen je Ortstyp (der Rest der Bewohner ergibt sich daraus)
const ROLES = {
  stadt: ['haendler', 'haendler', 'haendler', 'haendler', 'magd', 'magd', 'handwerker', 'handwerker', 'buerger', 'buerger', 'buerger', 'buerger', 'kind', 'kind', 'moench', 'wache', 'priester', 'wirt', 'fischer'],
  markt: ['haendler', 'haendler', 'haendler', 'magd', 'bauer', 'bauer', 'handwerker', 'buerger', 'buerger', 'kind', 'priester', 'wirt', 'fischer'],
  dorf: ['bauer', 'bauer', 'baeuerin', 'magd', 'handwerker', 'hirte', 'gaensemagd', 'sauhirt', 'kind', 'kind', 'priester', 'wirt', 'jaeger', 'fischer'],
  halle: ['bauer', 'bauer', 'magd', 'baeuerin', 'handwerker', 'wache', 'kind', 'priester', 'wirt', 'jaeger', 'hirte'],
  abtei: ['moench', 'moench', 'moench', 'moench', 'moench', 'moench', 'moench', 'moench', 'moench', 'hirte', 'bauer', 'bauer', 'magd', 'fischer'],
  burg: ['wache', 'wache', 'wache', 'handwerker', 'magd', 'bauer', 'bauer', 'priester', 'wirt', 'jaeger'],
  lager: ['waldmann', 'waldmann', 'holzer'],
  mine: ['bergmann', 'bergmann', 'bergmann', 'bergmann', 'magd', 'wache', 'kind'],
  einsiedelei: ['einsiedler'],
  hof: ['bauer', 'baeuerin'],
};

const NAMES = {
  haendler: 'Händler', magd: 'Magd', handwerker: 'Handwerker', buerger: 'Bürger', kind: 'Kind', moench: 'Mönch', wache: 'Wache',
  bauer: 'Bauer', baeuerin: 'Bäuerin', hirte: 'Hirte', waldmann: 'Waldmann', holzer: 'Holzfäller', priester: 'Priester', wirt: 'Wirt',
  jaeger: 'Jäger', fischer: 'Fischer', bettler: 'Bettler', bergmann: 'Bergmann', einsiedler: 'Einsiedler',
  reisender: 'Reisender', pilger: 'Pilger', gaensemagd: 'Gänsemagd', sauhirt: 'Schweinehirt', ziegenhirt: 'Ziegenhirt',
};
// Wer welche Herde hütet (animals.js herdeFuer)
const HUETER = { hirte: ['schaf', 'kuh'], gaensemagd: ['gans'], sauhirt: ['schwein'], ziegenhirt: ['ziege'] };

const MERCHANT_COLS = ['#3d6fa3', '#a33b32', '#5e2f6e', '#3f6b2f', '#a8791f'];

function dress(role, site) {
  const o = { kind: 'peasant', cls: 'zivil', name: NAMES[role], look: 'bauer', tunic: pick(PEASANT_TUNICS) };
  switch (role) {
    case 'baeuerin': case 'magd': o.female = true; o.scarf = pick(['#e8e0cc', '#c9b98e', '#d8d0bc']); o.tunic = pick(['#8a6e4b', '#7d6a55', '#94704a', '#6f7a55', '#9a7b5a']); break;
    case 'haendler': o.tunic = pick(MERCHANT_COLS); o.cap = '#5a3a2a'; break;
    case 'buerger': o.tunic = pick(['#6f5a8a', '#5a6f8a', '#8a5a4a', '#7a7a5a', '#4a6a5a']); o.female = Math.random() < 0.45; if (o.female) o.scarf = '#e8e0cc'; break;
    case 'handwerker': o.apron = '#4a3526'; break;
    case 'bauer': o.hat = Math.random() < 0.7 ? '#c9b06a' : null; break;
    // Hirten mit Stab, die Gänsemagd mit Kopftuch und Gerte
    case 'hirte': case 'sauhirt': case 'ziegenhirt': o.hat = Math.random() < 0.7 ? '#c9b06a' : null; o.staff = true; break;
    case 'gaensemagd': o.female = true; o.scarf = pick(['#e8e0cc', '#c9b98e', '#d8d0bc']); o.tunic = pick(['#8a6e4b', '#7d6a55', '#94704a', '#6f7a55']); o.staff = true; break;
    case 'moench': o.look = 'moench'; o.tunic = null; break;
    case 'priester': o.look = 'moench'; o.tunic = '#2e2a2c'; break;
    case 'wirt': o.apron = '#e8e0cc'; o.tunic = '#7a4a3a'; break;
    case 'kind': o.small = true; o.female = Math.random() < 0.5; break;
    case 'wache': o.tunic = siteColor(site) || '#556b7d'; o.helm = true; o.tool = 'speer'; break;
    case 'waldmann': case 'holzer': o.look = 'wald'; o.tunic = null; break;
    case 'jaeger': o.tunic = pick(['#4a5a2a', '#5a5a32', '#4e4a2c']); o.cap = '#3e4a22'; o.bow = true; break;
    case 'fischer': o.tunic = pick(['#5a6a7a', '#6a6a5a', '#4a5a6a']); o.hat = '#8a7a5a'; break;
    case 'bergmann': o.tunic = pick(['#5a5048', '#4e4a44', '#625646']); o.cap = '#3a3028'; break;
    case 'einsiedler': o.look = 'moench'; o.tunic = '#6a5a44'; o.beard = true; break;
    case 'reisender': o.tunic = pick(['#5a4a6a', '#4a5a4a', '#6a4a3a', '#3e4e6a']); o.hat = '#5a4a3a'; break;
    case 'pilger': o.tunic = '#6e6252'; o.hat = '#4a3a2a'; o.staff = true; break;
    case 'bettler': o.tunic = pick(['#7a7062', '#6e6658', '#857a66']); o.patches = true; o.crutch = Math.random() < 0.4; o.female = Math.random() < 0.3; if (o.female) o.scarf = '#a89a80'; break;
    default: break;
  }
  // Regionale Tracht (src/trachten.js): Bauern, Mägde, Bürger und Kinder in den Farben ihrer Gegend
  o.tracht = trachtOf(site);
  if (o.tracht && TRACHT_ROLLEN[role] && TRACHT_FARBEN[o.tracht]) o.tunic = pick(TRACHT_FARBEN[o.tracht]);
  // al-Andalus (W13): In der Rábita leben Murābiṭūn in grober Wolle, statt des Priesters spricht der Imam
  if (site && site.realm === 'an' && (role === 'moench' || role === 'priester')) {
    o.look = 'bauer'; o.beard = true;
    if (role === 'moench') { o.name = 'Murābiṭ'; o.tunic = pick(['#cfc4a8', '#bfb294', '#d8cfb8']); o.staff = Math.random() < 0.4; }
    else { o.name = 'Imam'; o.tunic = '#e8e2d0'; }
  }
  return o;
}
const TRACHT_ROLLEN = { bauer: 1, hirte: 1, knecht: 1, baeuerin: 1, magd: 1, buerger: 1, kind: 1, gaensemagd: 1, sauhirt: 1, ziegenhirt: 1 };

// ---------------------------------------------------------------- Arbeitsplätze eines Ortes
const spotCache = new Map();
export function resetLife() { spotCache.clear(); }

export function siteSpots(s) {
  if (spotCache.has(s.id)) return spotCache.get(s.id);
  const W = G.world, N = W.N;
  const bs = W.buildings.filter((b) => b.site === s.id);
  const sp = { houses: [], stalls: [], wells: [], anvils: [], wood: [], hay: [], gardens: [], fields: [], church: null, fire: null, water: null, sheep: null };
  for (const b of bs) {
    if (b.kind === 'house' || b.kind === 'longhall') sp.houses.push({ ...doorOf(b, W), b });
    else if (b.kind === 'stall' || b.kind === 'tent') sp.stalls.push({ x: b.x, y: b.y, front: { x: b.x + 0.05, y: b.y + 0.62 }, back: { x: b.x, y: b.y - 0.5 } });
    else if (b.kind === 'well') sp.wells.push({ x: b.x + 0.3, y: b.y + 0.24 });
    else if (b.kind === 'fire') sp.fire = { x: b.x, y: b.y };
    else if (b.kind === 'stollen') sp.adit = doorOf(b, W);
    else if (b.kind === 'mystic') sp.mystic = { x: b.x - 0.2, y: b.y + b.wy / 2 + 0.2 };
    else if (b.kind === 'klause') sp.houses.push(doorOf(b, W));
    else if (b.kind === 'church') sp.church = doorOf(b, W);
    else if (b.kind === 'landmark' && b.lm === 'kathedrale') sp.church = doorOf(b, W);
    else if (b.kind === 'landmark' && b.lm === 'tuchhalle') for (let k = 0; k < 3; k++) { const x = b.x - 1 + k, y = b.y + b.wy / 2 + 0.55; sp.stalls.push({ x, y, front: { x, y: y + 0.6 }, back: { x, y: y - 0.45 } }); }
    else if (b.kind === 'prop') {
      const p = { x: b.x + 0.35, y: b.y + 0.3 };
      if (b.prop === 'amboss') sp.anvils.push({ x: b.x - 0.05, y: b.y + 0.4 });
      else if (b.prop === 'erzhaufen') sp.ore = { x: b.x + 0.5, y: b.y + 0.45 };
      else if (b.prop === 'holzstapel') sp.wood.push(p);
      else if (b.prop === 'heu') sp.hay.push(p);
      else if (b.prop === 'beet') sp.gardens.push({ x: b.x, y: b.y + 0.32 });
    }
  }
  // Felder, Wasser für Fischer
  const R = (s.clear || 3) + 6;
  for (let y = Math.floor(s.y - R); y <= s.y + R; y++) for (let x = Math.floor(s.x - R); x <= s.x + R; x++) {
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
    const t = W.tiles[y * N + x];
    if (t === T.FIELD && sp.fields.length < 40) sp.fields.push({ x: x + 0.5, y: y + 0.5 });
    if (t === T.WATER && !sp.water && Math.hypot(x - s.x, y - s.y) < R) {
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const t2 = W.tiles[(y + dy) * N + x + dx];
        if (t2 !== T.WATER && t2 !== T.BRIDGE && isWalkable(W, x + dx + 0.5, y + dy + 0.5)) { sp.water = { x: x + dx + 0.5, y: y + dy + 0.5, fx: x + 0.5, fy: y + 0.5 }; break; }
      }
    }
  }
  // Plätze, die knapp in einem Nachbarhaus, Stand oder Brunnen liegen, rücken an die nächste freie Stelle
  const fx = (q) => (q ? freeNear(W, q, 2.6) : q);
  sp.houses = sp.houses.map((h) => ({ ...fx(h), b: h.b }));
  for (const st of sp.stalls) { st.front = fx(st.front); st.back = fx(st.back); }
  for (const k of ['wells', 'anvils', 'wood', 'hay', 'gardens']) sp[k] = sp[k].map(fx);
  sp.church = fx(sp.church); sp.adit = fx(sp.adit); sp.mystic = fx(sp.mystic); sp.ore = fx(sp.ore);
  if (s.tavern) sp.tavern = fx({ x: s.tavern.x + 0.5, y: s.tavern.y + 0.15 });
  if (s.type === 'burg' || s.type === 'spieler') sp.gate = [{ x: s.x + 0.4, y: s.y + 5.4 }, { x: s.x + 0.4, y: s.y + 2.5 }];
  // Bettler: vor den Toren der Stadtmauer, am Burgtor, an der Kirchentür oder am Markt
  sp.beg = [];
  if (s.cityWall) {
    const ring = s.cityWall, open = (x, y) => { const t2 = W.tiles[y * N + x]; return t2 === T.ROAD || t2 === T.BRIDGE; };
    ring.forEach(([x, y]) => {
      if (!open(x, y)) return;
      // Richtung aus der Stadt hinaus (eckige Mauer: senkrecht zur Mauer)
      const gd = cityGateDir(s, x, y), dx = gd ? gd[0] : x + 0.5 - s.x, dy = gd ? gd[1] : y + 0.5 - s.y, d = Math.hypot(dx, dy) || 1;
      for (const side of [-1, 1]) {
        const bx = x + 0.5 + (dx / d) * 1.6 + (-dy / d) * side * 0.95, by = y + 0.5 + (dy / d) * 1.6 + (dx / d) * side * 0.95;
        if (isWalkable(W, bx, by) && W.tiles[Math.floor(by) * N + Math.floor(bx)] !== T.ROAD) sp.beg.push({ x: bx, y: by });
      }
    });
  }
  if (!sp.beg.length && sp.gate) sp.beg.push({ x: sp.gate[0].x - 0.9, y: sp.gate[0].y + 0.4 }, { x: sp.gate[0].x + 0.9, y: sp.gate[0].y + 0.5 });
  if (sp.church) sp.beg.push({ x: sp.church.x + 0.7, y: sp.church.y + 0.3 });
  if (!sp.beg.length && sp.stalls.length) sp.beg.push({ x: sp.stalls[0].front.x + 0.8, y: sp.stalls[0].front.y + 0.4 });
  // Bäume am Ortsrand: Reisig sammeln, Holz schlagen, auf Wild lauern
  sp.trees = []; sp.forest = [];
  const CN = W.CN, CH = N / CN, TR = R + 12;
  for (let cy = Math.max(0, Math.floor((s.y - TR) / CH)); cy <= Math.min(CN - 1, Math.floor((s.y + TR) / CH)); cy++) {
    for (let cx = Math.max(0, Math.floor((s.x - TR) / CH)); cx <= Math.min(CN - 1, Math.floor((s.x + TR) / CH)); cx++) {
      for (const o of chunkObjs(W, cy * CN + cx)) {
        if (o.kind !== 'laub' && o.kind !== 'nadel') continue;
        const d = Math.hypot(o.x - s.x, o.y - s.y), spot = { x: o.x + 0.35, y: o.y + 0.45 };
        if (!isWalkable(W, spot.x, spot.y)) continue;
        if (d < R + 6 && sp.trees.length < 30) sp.trees.push(spot);
        else if (d >= R + 4 && d < TR && sp.forest.length < 30) sp.forest.push(spot);
      }
    }
  }
  // Obstgarten der Abtei (world.js): unter den Apfelbäumen
  sp.obst = (W.obstTrees || []).filter((o) => o.site === s.id).map((o) => ({ x: o.x + 0.3, y: o.y + 0.42 })).filter((p) => isWalkable(W, p.x, p.y));
  spotCache.set(s.id, sp);
  return sp;
}

// ---------------------------------------------------------------- Bewohner anlegen
const dorfGast = () => !!(G.mp && G.mp.role === 'guest');
export function spawnVillagers() {
  resetLife();
  G.addVillager = addVillager;
  G.evacuate = evacuate;
  G.repopulate = repopulate;
  // Mehrspieler-Gast: Die Bewohner kommen vom Gastgeber (mpdorf.js); die schon gespiegelten bleiben
  if (dorfGast()) { G.peasants = (G.peasants || []).filter((v) => v.mirror); return; }
  G.peasants = [];
  G.kleinVoll = new Set();
  if (G.resetDorfMirrors) G.resetDorfMirrors();
  const homes = G.world.sites.concat(G.world.farms || [], G.world.camps || []);
  for (const site of homes) {
    // Ein geplünderter Ort bleibt leer, bis die Leute zurückkehren; die kleinen Dörfer belebt dorfBeleben
    if (isAbandoned(site) || site.klein) continue;
    let stall = 0;
    for (const role of rolesFor(site)) G.peasants.push(makeVillager(site, role, role === 'haendler' ? stall++ : 0));
  }
}

// Wer in einem Ort lebt: Grundrollen je Ortstyp, mehr Leute in großen Orten, Bettler, abzüglich der Getöteten
function rolesFor(site) {
  const lvl = G.s.castle.level;
  {
    let roles = ROLES[site.type] || [];
    // Dörfer in den Lücken: ein paar Bauernfamilien, Hirte und Wirt, kein Pfarrer (sie gehören zur Pfarre nebenan)
    if (site.klein) roles = ['bauer', 'sauhirt', 'baeuerin', 'magd', 'hirte', 'gaensemagd', 'kind', 'wirt', 'handwerker'];
    // Im Süden und im Gebirge treibt ein Ziegenhirt die vielen Ziegen; auf jedem zweiten Hof hütet einer das Vieh
    if ((site.type === 'dorf' || site.klein) && ziegenLand(site.realm)) roles = roles.concat('ziegenhirt');
    if (site.type === 'spieler') roles = ['bauer', 'bauer', 'magd', 'handwerker', 'kind', 'bauer', 'magd', 'wache', 'baeuerin', 'kind'].slice(0, 1 + lvl * 3);
    if (site.type === 'hof' && Math.random() < 0.4) roles = ['bauer'];
    if (site.type === 'hof' && Math.random() < 0.25) roles = roles.concat('jaeger');
    if (site.type === 'hof' && Math.random() < 0.5) roles = roles.concat('hirte');
    if (site.type === 'lagerfeuer') roles = site.roles.slice(0, 1 + Math.floor(Math.random() * site.roles.length));
    // Große Orte: je fünf Häuser ein weiterer Bewohner (London und Paris haben ein eigenes Gewimmel)
    if (site.type === 'stadt' || site.type === 'markt' || site.type === 'burg') {
      const nh = G.world.buildings.filter((b) => b.site === site.id && b.kind === 'house').length;
      const pool = ['buerger', 'magd', 'handwerker', 'buerger', 'haendler', 'kind', 'buerger', 'wache', 'magd', 'bauer'];
      for (let k = 0; k < Math.min(60, Math.floor(nh / 5)); k++) roles = roles.concat(pool[k % pool.length]);
    }
    // Große Abteien mit Kathedrale: ein ganzer Konvent
    if (site.type === 'abtei' && G.world.buildings.some((b) => b.site === site.id && b.kind === 'landmark' && b.lm === 'kathedrale')) roles = roles.concat(['moench', 'moench', 'moench', 'moench']);
    // Bettler vor den Toren großer Orte, an Burgtoren und Kirchen
    const beggars = { stadt: 1 + Math.floor(((site.cityR || 8) - 6) / 4), markt: 1, burg: 1, abtei: 1 }[site.type] || 0;
    for (let k = 0; k < beggars; k++) roles = roles.concat('bettler');
    // Wer bei einem Überfall umkam, fehlt, bis neue Leute zuziehen
    const lost = (G.s.slain && G.s.slain[site.id]) || 0;
    if (lost) roles = roles.slice(0, Math.max(1, roles.length - lost));
    return roles;
  }
}

// Nach der Plünderung: Alle fliehen aus dem Ort und verschwinden im Umland
export function evacuate(site) {
  if (dorfGast()) return;
  for (const v of G.peasants) {
    if (v.home !== site || v.dead) continue;
    const a = Math.random() * Math.PI * 2, r = (site.clear || 6) + 6 + Math.random() * 4;
    v.flee = { x: site.x + Math.cos(a) * r, y: site.y + Math.sin(a) * r, t: 0 };
    v.task = null; v.act = null; v.funeral = null; v.spectator = null;
    v.hidden = false; v.inside = false;
    if (v.door) { v.x = v.door.x; v.y = v.door.y; }
    if (Math.random() < 0.25) v.say = { text: pick(['Weg hier, nur weg!', 'Nehmt die Kinder!', 'Gott verfluche Euch!', 'Alles verloren …']), t: 0, dur: 3 };
  }
}

// ---------------------------------------------------------------- Dörfer in den Lücken
// Die kleinen Dörfer (doerfer.js, s.klein) sind so viele, dass ihre Leute und ihr Vieh erst angelegt werden, wenn ein
// Held näher als DORF_NAH Felder kommt, und wieder gehen, wenn alle Helden weiter als DORF_WEG fort sind. Wer gerade
// flieht, kämpft, trauert oder zuschaut, bleibt, bis es vorbei ist. Beim Gastgeber zählen alle Helden (G.heroes).
const DORF_NAH = 150, DORF_WEG = 230;
let dorfBelebT = 0;
const kleinBelebt = (s) => !!(G.kleinVoll && G.kleinVoll.has(s.id));
export function dorfBeleben(dt) {
  if (dorfGast() || !G.world || !G.s) return;
  dorfBelebT -= dt;
  if (dorfBelebT > 0) return;
  dorfBelebT = 1.2;
  const voll = G.kleinVoll || (G.kleinVoll = new Set());
  const heroes = G.heroes && G.heroes.length ? G.heroes : [G.s.player];
  let changed = false;
  for (const h of heroes) for (const s of sitesNear(G.world, h.x, h.y, DORF_NAH)) {
    if (!s.klein || voll.has(s.id) || isAbandoned(s)) continue;
    voll.add(s.id);
    let stall = 0;
    for (const role of rolesFor(s)) G.peasants.push(makeVillager(s, role, role === 'haendler' ? stall++ : 0));
    dorfHerden(s);
    changed = true;
  }
  if (voll.size) {
    for (const id of [...voll]) {
      const s = siteById(id);
      if (!s) { voll.delete(id); continue; }
      if (heroes.some((h) => Math.abs(h.x - s.x) < DORF_WEG && Math.abs(h.y - s.y) < DORF_WEG)) continue;
      const leute = G.peasants.filter((v) => v.home === s);
      if (leute.some((v) => v.flee || v.funeral || v.execution || v.spectator || v.combatT > 0 || v.chase)) continue;
      G.peasants = G.peasants.filter((v) => v.home !== s);
      dorfHerdenWeg(s);
      voll.delete(id);
      changed = true;
    }
  }
  if (changed) rebuildUnits();
}

// Die Leute kehren zurück: Sie kommen von außen und gehen in ihre Häuser
export function repopulate(site) {
  if (dorfGast()) return;
  if (site.klein && !kleinBelebt(site)) return;
  let stall = 0;
  for (const role of rolesFor(site)) {
    const v = makeVillager(site, role, role === 'haendler' ? stall++ : 0);
    const a = Math.random() * Math.PI * 2, r = (site.clear || 6) + 4 + Math.random() * 3;
    placeNear(v, site.x + Math.cos(a) * r, site.y + Math.sin(a) * r, 1.5);
    G.peasants.push(v);
  }
  rebuildUnits();
}

export function makeVillager(site, role, stall = 0) {
  const o = dress(role, site);
  const v = makeUnit(o);
  for (const k of ['scarf', 'cap', 'apron', 'hat', 'small', 'helm', 'tool', 'bow', 'patches', 'crutch', 'beard', 'staff']) if (o[k]) v[k] = o[k];
  v.tracht = o.tracht;
  v.role = role; v.home = site; v.task = null;
  v.hair = pick(HAIR);
  v.stall = stall;
  placeNear(v, site.x, site.y, Math.min(4, (site.clear || 3) - 1));
  v.sayT = rand(4, 30);
  return v;
}

// Neue Leute ziehen zu (nach einem Überfall)
export function addVillager(site) {
  if (dorfGast() || (site.klein && !kleinBelebt(site))) return;
  const pool = (ROLES[site.type] || ['bauer']).filter((r) => r !== 'priester' && r !== 'wirt');
  const v = makeVillager(site, pick(pool), Math.floor(Math.random() * 4));
  G.peasants.push(v);
  rebuildUnits();
}

// ---------------------------------------------------------------- Tagesablauf
function phase(h) {
  if (h >= 21 || h < 5) return 'nacht';
  if (h < 7) return 'morgen';
  if (h >= 12 && h < 13) return 'mittag';
  if (h >= 19) return 'abend';
  return 'arbeit';
}

const near = (list, v) => {
  let best = null, bd = Infinity;
  for (const p of list) { const d = Math.hypot(p.x - v.x, p.y - v.y) + Math.random() * 3; if (d < bd) { bd = d; best = p; } }
  return best;
};

// Der Schmied hämmert gut zehn Sekunden, schreckt dann das Eisen im Wassertrog ab (Zischen und Dampf, render.js)
// und macht eine Pause, bevor er wieder anfängt. seed: damit nicht alle Schmiede im Gleichtakt arbeiten.
export const SMITH_T = 27;
export function smithState(seed) {
  const k = (((G.time + seed * 7.3) % SMITH_T) + SMITH_T) % SMITH_T;
  return k < 11 ? 'hammer' : k < 13.5 ? 'quench' : 'rest';
}
export function smithCycle(seed) { return Math.floor((G.time + seed * 7.3) / SMITH_T); }
// Holz: hacken oder sägen
const holzAct = () => (Math.random() < 0.4 ? 'saege' : 'axt');

function goTo(v, spot, act, dur, then = null, speed = 1) {
  const p = freeNear(G.world, spot, 1.2);
  v.task = { kind: 'walk', x: p.x, y: p.y, act, dur, then, t: 0, speed, face: spot.face };
}

function wander(v, s, r) {
  for (let k = 0; k < 8; k++) {
    const x = s.x + rand(-r, r), y = s.y + rand(-r, r);
    if (isWalkable(G.world, x, y)) return { x, y };
  }
  return { x: s.x, y: s.y + 1 };
}

function chooseTask(v) {
  const s = v.home, sp = siteSpots(s), h = hourOf(), ph = phase(h), se = seasonIndex();
  const house = () => { const hs = sp.houses.filter((q) => !q.b || standing(q.b)); return hs.length ? pick(hs) : wander(v, s, 3); };
  const door = () => (v.door && (!v.door.b || standing(v.door.b)) ? v.door : (v.door = house()));
  const r = Math.max(2.5, (s.clear || 3) - 1.5);
  v.carry = v.task && v.task.then === 'drop' ? null : v.carry;
  // Überfall: alle fliehen in die Häuser
  if (G.raid && G.raid.site === s) {
    goTo(v, door(), 'heim', 9999, null, 1.7);
    if (Math.random() < 0.3) v.say = { text: pick(['Hilfe! Räuber!', 'Rettet euch!', 'Holt die Kinder ins Haus!', 'Gnade, Herr, Gnade!']), t: 0, dur: 3 };
    return;
  }
  // Während einer Belagerung verkriechen sich alle in den Häusern
  if (G.siege && G.siege.site === s && G.siege.stage !== 'anmarsch') { goTo(v, door(), 'heim', 9999, null, 1.4); return; }
  // Feuer! Eimer am Brunnen oder am Wasser füllen und aufs Feuer schütten
  const fb = burningIn(s);
  if (fb && !['kind', 'priester', 'wache', 'wirt'].includes(v.role) && Math.hypot(fb.x - v.x, fb.y - v.y) < 15
    && G.peasants.filter((o) => o.task && (o.task.douse === fb || o.task.fireB === fb)).length < 12) {
    const src = sp.wells.length ? near(sp.wells, v) : sp.water;
    if (src && Math.hypot(src.x - fb.x, src.y - fb.y) < 25) { goTo(v, src, 'schoepfen', rand(0.8, 1.6), null, 1.6); v.task.fireB = fb; return; }
    v.carry = 'eimer';
    goTo(v, { x: fb.x + rand(-0.5, 0.5), y: fb.y + fb.wy / 2 + 0.5 }, 'loeschen', rand(1.2, 2), null, 1.6); v.task.douse = fb; return;
  }
  // Am Lagerfeuer: sitzen, reden, Holz nachlegen
  if (s.type === 'lagerfeuer') {
    if (sp.fire && Math.random() < 0.75) { const a = (v.id % 5) / 5 * Math.PI * 2; goTo(v, { x: sp.fire.x + Math.cos(a) * 0.8, y: sp.fire.y + Math.sin(a) * 0.55 }, Math.random() < 0.6 ? 'sitzen' : 'reden', rand(20, 50), null, 0.7); return; }
    if (sp.trees.length && Math.random() < 0.5) { goTo(v, pick(sp.trees), 'sammeln', rand(8, 14), 'reisig'); return; }
    goTo(v, wander(v, s, 3), 'stehen', rand(6, 12)); return;
  }
  // Der Einsiedler betet am heiligen Ort, pflegt seinen Garten oder sitzt vor der Klause
  if (v.role === 'einsiedler') {
    const r2 = Math.random();
    if (sp.mystic && r2 < 0.45) { goTo(v, sp.mystic, 'beten', rand(20, 40), null, 0.6); return; }
    if (sp.gardens.length && r2 < 0.7) { goTo(v, pick(sp.gardens), 'jaeten', rand(14, 26), null, 0.6); return; }
    goTo(v, house(), 'sitzen', rand(15, 30), null, 0.6); return;
  }
  // Bergleute: im Stollen Erz brechen und es zum Haufen tragen
  if (v.role === 'bergmann' && (ph === 'arbeit' || ph === 'morgen')) {
    if (sp.adit && Math.random() < 0.75) {
      goTo(v, { x: sp.adit.x + rand(-0.4, 0.4), y: sp.adit.y + rand(-0.1, 0.3) }, 'hacke', rand(14, 28));
      if (sp.ore) v.task.next = { spot: sp.ore, act: 'abladen', dur: rand(2, 3), carry: 'erz', speed: 0.75, props: { dropAfter: true } };
      return;
    }
    // Im Steinbruch: Quader aus dem Fels brechen
    if (s.camp === 'steinbruch') { goTo(v, wander(v, s, 3), 'hacke', rand(14, 26)); return; }
    if (sp.wood.length) { goTo(v, pick(sp.wood), holzAct(), rand(10, 18), 'holz'); return; }
  }
  // Bettler sitzen den ganzen Tag an ihrem Platz
  if (v.role === 'bettler') {
    if (!v.begSpot) v.begSpot = sp.beg.length ? sp.beg[v.id % sp.beg.length] : wander(v, s, 2);
    goTo(v, v.begSpot, 'betteln', rand(40, 90), null, 0.6);
    return;
  }
  // Hirten bleiben den Tag über bei ihrer Herde: meist auf der Seite, die vom Ort fort zeigt, damit sie nicht
  // davonzieht, sonst irgendwo an ihrem Rand; zieht die Herde weiter, gehen sie mit, abends geht es heim
  const hut = HUETER[v.role];
  if (hut && h >= 6 && h < 20) {
    const hm = herdeFuer(s, hut, v);
    if (hm) {
      let ux = hm.x - s.x, uy = hm.y - s.y;
      const dl = Math.hypot(ux, uy) || 1; ux /= dl; uy /= dl;
      let ex, ey;
      if (Math.random() < 0.6) { const w = rand(-0.9, 0.9); ex = ux * Math.cos(w) - uy * Math.sin(w); ey = ux * Math.sin(w) + uy * Math.cos(w); }
      else { const w = Math.random() * Math.PI * 2; ex = Math.cos(w); ey = Math.sin(w); }
      const ab = (hm.r || 2) + rand(0.6, 1.4);
      let spot = { x: hm.x + ex * ab, y: hm.y + ey * ab };
      if (!isWalkable(G.world, spot.x, spot.y, true)) spot = { x: hm.x + rand(-0.5, 0.5), y: hm.y + rand(-0.5, 0.5) };
      goTo(v, spot, 'hueten', hm.zieht ? rand(4, 7) : rand(6, 11), null, hm.zieht ? 1 : 0.8);
      return;
    }
  }
  // Hinrichtung am Galgen: viele schauen zu
  const hw = v.role !== 'wache' && v.role !== 'wirt' && v.role !== 'bettler' && Math.random() < 0.65 ? hangWatch(s) : null;
  if (hw) { goTo(v, hw, Math.random() < 0.3 ? 'beten' : 'stehen', rand(30, 60)); return; }
  // Turnier vor den Toren: viele gehen zuschauen
  const ws = (ph === 'arbeit' || ph === 'mittag') && v.role !== 'wache' && v.role !== 'wirt' && Math.random() < 0.45 ? watchSpot(s) : null;
  if (ws) { goTo(v, ws, Math.random() < 0.6 ? 'jubeln' : 'stehen', rand(25, 50)); return; }
  // Bei Regen und Schneetreiben bleibt man lieber drinnen
  if (precip() > 0.6 && !['wache', 'bettler', 'fischer'].includes(v.role) && Math.random() < 0.3) { goTo(v, door(), 'heim', 9999, null, 1.3); v.task.hideFor = rand(20, 50); return; }
  // Nach einem Überfall bleiben viele lieber im Haus
  if (isBlighted(s) && v.role !== 'wache' && Math.random() < 0.4) { goTo(v, door(), 'heim', 9999, null, 0.9); v.task.hideFor = rand(25, 70); return; }
  const tav = s.tavern;
  if (v.role === 'wirt' && tav && h < 22) { goTo(v, sp.tavern || { x: tav.x + 0.5, y: tav.y + 0.15 }, 'verkaufen', rand(30, 60)); return; }
  if (ph === 'abend' && h >= 20) {
    if (tav && Math.random() < 0.35 && v.role !== 'kind' && v.role !== 'moench') { goTo(v, { x: tav.x + rand(-1, 1.4), y: tav.y + rand(0.1, 1.1) }, 'trinken', rand(25, 50)); return; }
    goTo(v, door(), 'heim', 9999); return;
  }
  if (ph === 'abend' && tav && Math.random() < 0.45 && v.role !== 'kind' && v.role !== 'moench' && v.role !== 'priester') {
    goTo(v, { x: tav.x + rand(-1, 1.4), y: tav.y + rand(0.1, 1.1) }, 'trinken', rand(20, 45)); return;
  }
  if (ph === 'mittag' && tav && Math.random() < 0.2 && v.role !== 'kind') { goTo(v, { x: tav.x + rand(-1, 1.4), y: tav.y + rand(0.1, 1.1) }, 'trinken', rand(12, 22)); return; }
  // Beschädigte Häuser werden wieder aufgebaut
  // Beschädigte Häuser ausbessern und neue bauen
  if (ph === 'arbeit' && ['handwerker', 'bauer', 'baeuerin', 'magd', 'buerger'].includes(v.role) && !isBlighted(s) && !ortBelagert(s)) {
    const pool = s.type === 'spieler' ? (s.villageSpots || []) : siteHouses(s.id);
    const broken = pool.filter((b) => ((b.dmg > 0 && standing(b)) || underConstruction(b)) && !(b.fire > G.time));
    if (broken.length && Math.random() < (v.role === 'handwerker' ? 0.85 : 0.5)) {
      const b = pick(broken);
      const spot = { x: b.x + rand(-0.45, 0.45), y: b.y + b.wy / 2 + 0.38 };
      const fetch = underConstruction(b) && Math.random() < 0.4 && (sp.wood.length || sp.trees.length);
      if (fetch) {
        // Balken holen und zur Baustelle tragen
        goTo(v, pick(sp.wood.length ? sp.wood : sp.trees), 'axt', rand(4, 8));
        v.task.next = { spot, act: 'abladen', dur: rand(2, 3), carry: 'balken', speed: 0.8, props: { repair: b, dropAfter: true } };
        return;
      }
      goTo(v, spot, Math.random() < 0.7 ? 'hammer' : 'axt', rand(18, 32));
      v.task.repair = b;
      return;
    }
  }
  if (v.role === 'priester' && ph === 'arbeit') {
    if (sp.church && Math.random() < 0.5) { goTo(v, sp.church, 'beten', rand(15, 30)); return; }
    goTo(v, wander(v, s, r * 0.7), 'reden', rand(8, 16), null, 0.8); return;
  }
  if (ph === 'morgen') {
    // Die Mönche gehen früh zum Stundengebet in die Kirche
    if (v.role === 'moench' && sp.church && Math.random() < 0.6) { goTo(v, sp.church, 'beten', rand(10, 20)); return; }
    if ((v.role === 'magd' || v.role === 'baeuerin') && sp.wells.length) { goTo(v, near(sp.wells, v), 'eimer', rand(5, 9), 'eimer'); return; }
    goTo(v, wander(v, s, r * 0.6), 'stehen', rand(3, 8)); return;
  }
  if (ph === 'mittag') {
    if (v.role === 'haendler' && sp.stalls.length) { const st = sp.stalls[v.stall % sp.stalls.length]; goTo(v, st.back, 'verkaufen', rand(20, 40)); return; }
    // Mittagspause: am Brunnen, vor dem eigenen Haus oder irgendwo im Ort, in kleinen Grüppchen
    const spots = [...sp.wells, ...sp.houses.slice(0, 6), wander(v, s, r * 0.8)];
    const m = pick(spots);
    goTo(v, { x: m.x + rand(-0.9, 0.9), y: m.y + rand(0.2, 1.1) }, Math.random() < 0.7 ? 'reden' : 'stehen', rand(10, 22)); return;
  }
  if (ph === 'abend') {
    if (v.role === 'moench' && sp.church) { goTo(v, sp.church, 'beten', rand(15, 30)); return; }
    if (Math.random() < 0.5) { goTo(v, wander(v, s, 2.5), 'reden', rand(8, 18)); return; }
    goTo(v, door(), 'stehen', rand(6, 14)); return;
  }
  // Arbeitszeit
  switch (v.role) {
    case 'fischer':
      if (sp.water) { goTo(v, sp.water, 'angeln', rand(25, 45), Math.random() < 0.65 ? 'fisch' : null); return; }
      // ohne Wasser arbeitet der Fischer wie ein Bauer
    // falls through
    case 'bauer': case 'baeuerin':
      if (sp.water && Math.random() < 0.08) { goTo(v, sp.water, 'angeln', rand(20, 40), Math.random() < 0.5 ? 'fisch' : null); return; }
      if (sp.trees.length && Math.random() < (se >= 2 ? 0.28 : 0.1)) { goTo(v, pick(sp.trees), 'sammeln', rand(10, 18), 'reisig'); return; }
      if (se < 3 && sp.fields.length && (v.role !== 'baeuerin' || Math.random() < 0.4)) {
        const act = se === 0 && Math.random() < 0.55 ? 'saeen' : se === 2 ? 'sichel' : 'hacke';
        goTo(v, pick(sp.fields), act, rand(14, 30), act === 'saeen' ? null : Math.random() < 0.4 ? (se === 2 ? 'heu' : 'sack') : null);
        if (act === 'saeen') v.carry = 'saatsack';
        return;
      }
      if (v.role === 'baeuerin' && sp.gardens.length) { goTo(v, pick(sp.gardens), 'jaeten', rand(10, 20)); return; }
      if (sp.wood.length && Math.random() < 0.6) { goTo(v, pick(sp.wood), holzAct(), rand(10, 20), 'holz'); return; }
      if (sp.hay.length) { goTo(v, pick(sp.hay), 'gabel', rand(8, 16)); return; }
      goTo(v, wander(v, s, r), 'stehen', rand(4, 10)); return;
    case 'magd':
      if (sp.trees.length && Math.random() < (se >= 2 ? 0.25 : 0.1)) { goTo(v, pick(sp.trees), 'sammeln', rand(10, 16), 'reisig'); return; }
      if (sp.wells.length && Math.random() < 0.45) { goTo(v, near(sp.wells, v), 'eimer', rand(5, 9), 'eimer'); return; }
      if (sp.stalls.length && Math.random() < 0.5) { goTo(v, pick(sp.stalls).front, 'kaufen', rand(6, 12), 'korb'); return; }
      goTo(v, house(), 'besen', rand(8, 16)); return;
    case 'handwerker':
      if (sp.anvils.length && Math.random() < 0.65) { goTo(v, pick(sp.anvils), 'hammer', rand(16, 32)); v.task.anvil = true; return; }
      if (sp.wood.length) { goTo(v, pick(sp.wood), holzAct(), rand(10, 20), 'holz'); return; }
      goTo(v, house(), 'hammer', rand(10, 18)); return;
    case 'haendler':
      if (sp.stalls.length) { const st = sp.stalls[v.stall % sp.stalls.length]; goTo(v, st.back, 'verkaufen', rand(40, 90)); return; }
      goTo(v, wander(v, s, 2), 'verkaufen', rand(20, 40)); return;
    case 'buerger':
      if (sp.stalls.length && Math.random() < 0.55) { goTo(v, pick(sp.stalls).front, 'kaufen', rand(5, 12), 'korb'); return; }
      if (sp.church && Math.random() < 0.3) { goTo(v, sp.church, 'beten', rand(8, 16)); return; }
      goTo(v, wander(v, s, r), Math.random() < 0.5 ? 'reden' : 'stehen', rand(6, 14)); return;
    case 'moench':
      // Im Obstgarten: im Sommer und Herbst Äpfel pflücken, sonst Bäume schneiden und Reisig sammeln
      if (sp.obst && sp.obst.length && Math.random() < 0.22) { goTo(v, pick(sp.obst), 'sammeln', rand(10, 20), se === 1 || se === 2 ? 'korb' : 'reisig'); return; }
      if (sp.gardens.length && Math.random() < 0.45) { goTo(v, pick(sp.gardens), 'jaeten', rand(12, 24)); return; }
      if (sp.church && Math.random() < 0.5) { goTo(v, sp.church, 'beten', rand(12, 26)); return; }
      if (sp.fields.length) { goTo(v, pick(sp.fields), 'hacke', rand(12, 24)); return; }
      goTo(v, wander(v, s, r * 0.7), 'stehen', rand(6, 12), null, 0.8); return;
    case 'kind':
      if (sp.trees.length && Math.random() < 0.04) { goTo(v, pick(sp.trees), 'sammeln', rand(6, 10), 'reisig'); return; }
      goTo(v, wander(v, s, Math.min(4, r)), 'spielen', rand(1, 3), null, 1.5); return;
    case 'jaeger':
      // Auf der Pirsch am Waldrand, mit etwas Glück mit Wild zurück
      if (sp.forest.length && Math.random() < 0.8) { goTo(v, pick(sp.forest), 'pirschen', rand(14, 28), null, 0.85); v.task.hunt = true; return; }
      if (sp.trees.length) { goTo(v, pick(sp.trees), 'sammeln', rand(8, 14), 'reisig'); return; }
      goTo(v, wander(v, s, r), 'stehen', rand(5, 10)); return;
    case 'wache':
      if (sp.gate) { goTo(v, pick(sp.gate), 'wache', rand(12, 24)); return; }
      goTo(v, wander(v, s, r), 'wache', rand(10, 20)); return;
    // Hirten ohne Herde (sie ist noch nicht da oder geschlachtet): am Rand des Ortes
    case 'hirte': case 'gaensemagd': case 'sauhirt': case 'ziegenhirt':
      goTo(v, wander(v, s, r), 'hueten', rand(10, 20)); return;
    case 'waldmann':
      if (sp.fire && Math.random() < 0.6) { goTo(v, { x: sp.fire.x + rand(-1, 1), y: sp.fire.y + rand(0.5, 1.2) }, 'sitzen', rand(15, 30)); return; }
      goTo(v, wander(v, s, 4), 'stehen', rand(8, 16)); return;
    case 'holzer':
      goTo(v, wander(v, s, 3.5), holzAct(), rand(12, 22), 'holz'); return;
    default:
      goTo(v, wander(v, s, r), 'stehen', rand(5, 10));
  }
}

export function updateVillager(v, dt) {
  if (v.flee) {
    // Auf der Flucht: rennen, bis sie außer Sicht sind
    v.flee.t += dt;
    chaseTo(v, v.flee.x, v.flee.y, dt, 0.3, 1.7);
    if (Math.hypot(v.flee.x - v.x, v.flee.y - v.y) < 0.6 || v.flee.t > 18) { v.dead = true; v.hidden = true; }
    return;
  }
  if (v.funeral || v.spectator || v.execution) return;
  // Tobt in der Nähe eine Schlacht, verkriechen sich alle in ihren Häusern, bis sie vorbei ist (banner.js)
  const bc = G.bb && G.bb.center;
  if (bc && Math.abs(v.x - bc.x) + Math.abs(v.y - bc.y) < 60) {
    if (!v.inside) { v.hidden = true; v.inside = true; v.task = null; v.act = null; v.carry = null; }
    v.hideUntil = G.time + 20;
    return;
  }
  const h = hourOf(), ph = phase(h);
  if (ph === 'nacht') {
    if (v.home && v.home.type === 'lagerfeuer') { campNight(v, dt); return; }
    v.hidden = true; v.inside = true; v.task = null; v.act = null; v.carry = null; return;
  }
  if (v.inside) {
    if (ph === 'abend' && h >= 20) return;
    if ((v.hideUntil || 0) > G.time || (G.raid && G.raid.site === v.home)) return;
    v.inside = false; v.hidden = false;
    if (v.door) { v.x = v.door.x; v.y = v.door.y; }
  }
  if (!v.task) chooseTask(v);
  const t = v.task;
  if (t.kind === 'walk') {
    v.act = null;
    t.t += dt;
    chaseTo(v, t.x, t.y, dt, 0.18, 0.55 * t.speed);
    if (Math.hypot(t.x - v.x, t.y - v.y) < 0.3 || t.t > 25) {
      t.kind = 'work'; t.t = 0;
      if (t.act === 'heim') { v.hidden = true; v.inside = true; v.hideUntil = t.hideFor ? G.time + t.hideFor : 0; v.task = null; return; }
      // Blickrichtung zum Arbeitsplatz
      if (t.act === 'verkaufen') faceDir(v, 0, 1);
    }
    return;
  }
  // Arbeiten
  v.act = t.act;
  v.quench = false;
  if (t.anvil && t.act === 'hammer') {
    const st = smithState(v.id);
    v.act = st === 'hammer' ? 'hammer' : st === 'quench' ? 'eimer' : (v.id % 2 ? 'trinken' : null);
    v.quench = st === 'quench';
  }
  t.t += dt;
  if (t.act === 'spielen') { v.task = null; return; }
  if (t.t >= t.dur) {
    v.act = null;
    if (t.repair) workOn(t.repair);
    if (t.dropAfter || t.act === 'saeen') v.carry = null;
    if (t.douse) { douse(t.douse); v.carry = null; v.task = null; return; }
    if (t.fireB) {
      const b = t.fireB;
      v.carry = 'eimer';
      goTo(v, { x: b.x + rand(-0.5, 0.5), y: b.y + b.wy / 2 + 0.5 }, 'loeschen', rand(1.2, 2), null, 1.6);
      v.task.douse = b;
      return;
    }
    if (t.hunt && huntShot(v, t)) return;
    if (t.next) {
      const n = t.next;
      if (n.carry !== undefined) v.carry = n.carry;
      goTo(v, n.spot, n.act, n.dur, n.then || null, n.speed || 1);
      Object.assign(v.task, n.props || {});
      return;
    }
    if (t.then && t.then !== 'drop') {
      v.carry = t.then;
      const sp = siteSpots(v.home);
      const dest = sp.houses.length ? pick(sp.houses) : wander(v, v.home, 3);
      v.task = { kind: 'walk', x: dest.x, y: dest.y, act: 'abladen', dur: rand(2, 4), then: 'drop', t: 0, speed: 0.85 };
      return;
    }
    if (t.then === 'drop') v.carry = null;
    v.task = null;
  }
}

// Nachts am Lagerfeuer: im Kreis um die Flammen sitzen
function campNight(v, dt) {
  const sp = siteSpots(v.home);
  if (!sp.fire) { v.hidden = true; return; }
  v.hidden = false; v.inside = false; v.carry = null;
  const a = (v.id % 5) / 5 * Math.PI * 2, x = sp.fire.x + Math.cos(a) * 0.8, y = sp.fire.y + Math.sin(a) * 0.55;
  if (Math.hypot(x - v.x, y - v.y) > 0.2) { v.act = null; chaseTo(v, x, y, dt, 0.1, 0.6); return; }
  v.task = null; v.act = 'sitzen';
  faceDir(v, sp.fire.x - v.x, sp.fire.y - v.y);
}

// Jäger: Liegt ein Hirsch in Schussweite, fliegt ein Pfeil. Sonst gibt es vielleicht einen Hasen aus der Schlinge.
function huntShot(v, t) {
  let deer = null, bd = 10;
  for (const a of G.animals || []) {
    if ((a.kind !== 'hirsch' && a.kind !== 'reh') || a.dead) continue;
    const d = Math.hypot(a.x - v.x, a.y - v.y);
    if (d < bd) { bd = d; deer = a; }
  }
  if (!deer || Math.random() < 0.35) { if (Math.random() < 0.4) t.then = 'hase'; return false; }
  faceDir(v, deer.x - v.x, deer.y - v.y);
  G.projectiles.push({ x: v.x, y: v.y, tx: deer.x, ty: deer.y, target: deer, att: v, t: 0, dur: Math.max(0.2, bd / 15), animal: true, npcHunt: true, dmg: 99 });
  v.task = { kind: 'walk', x: deer.x + 0.3, y: deer.y + 0.2, act: 'sammeln', dur: 2, then: 'wild', t: 0, speed: 0.9 };
  v.say = { text: pick(['Getroffen!', 'Der Braten für Sonntag!', 'Leise jetzt …']), t: 0, dur: 2.6 };
  return true;
}

// ---------------------------------------------------------------- Sprüche
// Was die Leute sagen: überall Gültiges je Rolle, dazu (LOCAL_SAYINGS) was man nur in ihrem Land sagt: Gruß, Herren,
// Pilgerziele, Sorgen und Gerüchte. Dazu ein paar Sätze zur Jahreszeit (Ernte, Eis).
const SAYINGS = {
  bauer: ['Gott segne die Ernte.', 'Der Vogt will schon wieder mehr.', 'Regen wär gut für die Saat.', 'Mein Rücken, mein Rücken …'],
  baeuerin: ['Die Hühner legen kaum.', 'Wer hat schon wieder das Tor offen gelassen?', 'Kohl, nichts als Kohl.'],
  magd: ['Das Wasser ist eiskalt heute.', 'Noch drei Eimer, dann ist Feierabend.', 'Der Brunnen ist schon wieder fast leer.'],
  handwerker: ['Ein gutes Hufeisen braucht seine Zeit.', 'Eisen ist teuer geworden.', 'Gleich fertig, Herr!'],
  buerger: ['Die Preise, die Preise!', 'Die Zölle fressen uns noch auf.', 'Wer zahlt, schafft an.'],
  moench: ['Pax vobiscum.', 'Ora et labora.', 'Der Herr sieht alles.'],
  kind: ['Fang mich doch!', 'Du bist dran!', 'Ich bin ein Ritter!'],
  wache: ['Halt! Ach, Ihr seid es.', 'Alles ruhig.', 'Wer da?'],
  hirte: ['Brav, brav.', 'Ein Lamm fehlt mir.', 'Der Wolf war wieder da.'],
  gaensemagd: ['Husch, husch, ihr Gänse!', 'Die alte Graugans beißt, gebt acht.', 'Zu Martini holt der Herr seine Gänse.'],
  sauhirt: ['Im Herbst geht es mit den Säuen in die Eicheln.', 'Die Bache ist heute wieder störrisch.', 'Ein Schwein frisst alles, nur keine Arbeit.'],
  ziegenhirt: ['Die Ziegen klettern, wohin kein Schaf kommt.', 'Der Bock hat mich heute schon zweimal gestoßen.', 'Frischer Ziegenkäse, Herr?'],
  waldmann: ['Pst. Nicht so laut.', 'Die Förster des Herrn sind unterwegs.', 'Wildbret schmeckt am besten, wenn es dem Herrn gehört.'],
  holzer: ['Holz! Achtung!', 'Gutes Eichenholz.'],
  bergmann: ['Glück auf!', 'Die Ader wird dünner.', 'Da unten hört man das Wasser rauschen.', 'Der Vogt will schon wieder seinen Zehnten.'],
  einsiedler: ['Der Wald hört alles, mein Sohn.', 'Gottes Wege sind verschlungen wie Wurzeln.', 'Hier war schon lange vor den Kirchen ein heiliger Ort.', 'Setz dich. Du hast einen weiten Weg hinter dir.'],
  reisender: ['Die Straßen sind unsicher geworden.', 'Ein Becher Wein am Feuer, mehr braucht es nicht.', 'Noch zwei Tage bis zur nächsten Stadt.'],
  pilger: ['Gott schütze alle Pilger.', 'Meine Füße, meine Füße …', 'Wer für die Seinen betet, wird erhört.'],
  jaeger: ['Pst! Da drüben im Unterholz …', 'Ein Hirsch, so groß wie ein Pferd, sag ich Euch.', 'Der Förster darf mich nicht sehen.'],
  fischer: ['Heute beißen sie gut.', 'Hecht zum Abendessen!', 'Ruhig, sonst verscheucht Ihr die Fische.'],
};
// al-Andalus: Was die Leute in der Rábita sagen (statt der christlichen Sprüche)
const SAYINGS_AN = {
  moench: ['Es gibt keinen Gott außer Gott.', 'Wir halten Wacht an der Grenze, wie es die Väter taten.', 'Wer fastet und wacht, dem ist das Paradies nah.'],
  bettler: ['Ein Almosen, um Gottes willen!', 'Gott vergilt dem, der gibt.'],
};
// Landstriche nach dem Reich des Ortes
const REALM_GROUP = { en: 'en', wa: 'wa', sc: 'sc', ir: 'ir', nd: 'nd', aq: 'fr', fr: 'fr', ok: 'fr', ko: 'fr', fl: 'fl', rh: 'de', de: 'de', dk: 'dk', pl: 'pl', pr: 'pr',
  nl: 'nl', se: 'se', no: 'no', at: 'at', ch: 'ch', hu: 'hu', it: 'it', si: 'si', ka: 'es', le: 'es', ar: 'ar', na: 'es', pt: 'pt', an: 'an' };
// greet: Gruß an dich (mit {t} = Herr/Herrin); all: für jeden; sonst je Rolle
const LOCAL_SAYINGS = {
  en: {
    greet: ['Gott zum Gruße, {t}.', 'Gut Tag, {t}!', 'Seid gegrüßt, {t}. Kommt Ihr vom Kreuzzug?'],
    all: ['Habt Ihr gehört? König Richard ist frei!', 'Prinz Johann presst uns aus bis aufs Hemd.', 'Die Normannen reden, als wären wir Vieh.', 'Man sagt, die Franzosen rüsten.'],
    buerger: ['In London soll es eine steinerne Brücke geben.', 'Die Wolle geht übers Meer nach Flandern, das Gold kommt nie zurück.'],
    waldmann: ['Der Sheriff soll kommen.', 'Im Sherwood gibt es mehr Freie als in der Stadt.'],
    pilger: ['Wir ziehen nach Canterbury, zum Grab des Märtyrers.', 'In Walsingham soll ein Wunder geschehen sein.'],
    reisender: ['Nach London sind es noch drei Tage.', 'Auf der Straße nach York lauern sie wieder.'],
  },
  wa: {
    greet: ['Bore da, {t}!', 'Gott mit Euch, {t}. Ihr seid nicht von hier, oder?'],
    all: ['Die Marcher-Barone nehmen sich, was ihnen nicht gehört.', 'In den Bergen sind wir frei, im Tal zahlen wir.', 'Die Barden singen wieder vom alten Arthur.'],
    pilger: ['Zweimal nach St Davids ist so gut wie einmal nach Rom.'],
    hirte: ['Die Schafe gehören dem Berg, nicht dem Normannen.'],
  },
  sc: {
    greet: ['Guid day, {t}!', 'Gott zum Gruß, {t}. Weit weg von daheim?'],
    all: ['König Wilhelm hat sich die Freiheit von England teuer gekauft.', 'In den Highlands fragt keiner nach dem König.', 'Der Winter wird lang, der Torf ist knapp.'],
    pilger: ['Wir pilgern nach St Andrews, zum Apostel.'],
    fischer: ['Der Lachs zieht wieder den Fluss hinauf!'],
  },
  ir: {
    greet: ['Dia dhuit, {t}!', 'Gott und Maria mit Euch, {t}.'],
    all: ['Die Normannen bauen Burgen, wo früher unsere Höfe standen.', 'Prinz Johann nennt sich Herr von Irland. Ha!', 'Der Ua Briain lässt sich nichts gefallen.'],
    pilger: ['Wir steigen auf den heiligen Berg des Patrick.', 'In Armagh beten sie Tag und Nacht.'],
    moench: ['Unsere Mönche schrieben schon Bücher, als die Sachsen noch Götzen anbeteten.'],
  },
  nd: {
    greet: ['Dieu vous garde, {t}!', 'Gott zum Gruße, {t}.'],
    all: ['Unser Herzog ist König in England, aber sein Herz schlägt hier.', 'König Philipp will die Normandie, Burg um Burg.', 'In Rouen sagt man, Richard baut eine neue Burg über der Seine.'],
    pilger: ['Wir ziehen zum Mont-Saint-Michel, bevor die Flut kommt.'],
    buerger: ['Der Wein aus Anjou wird jedes Jahr teurer.'],
  },
  fr: {
    greet: ['Dieu vous garde, {t}!', 'Bonjour, {t}! Ihr seht müde aus.'],
    all: ['König Philipp vergisst nichts und vergibt nichts.', 'Auf den Messen der Champagne bekommt man alles, was die Welt hat.', 'Die Engländer sollen nur kommen.'],
    pilger: ['Wir pilgern nach Saint-Denis, zum heiligen Dionysius.', 'In Chartres steht die schönste Kirche der Christenheit.', 'Von hier ist es weit bis Santiago, aber wir gehen.'],
    buerger: ['In Paris bauen sie eine Kirche bis in den Himmel.'],
  },
  fl: {
    greet: ['Goedendag, {t}!', 'Gott zum Gruße, {t}.'],
    all: ['Ohne englische Wolle stehen unsere Webstühle still.', 'Der Graf hält zu Frankreich, die Weber zu England.', 'Das Meer nimmt uns jedes Jahr ein Stück Land.'],
    buerger: ['Das beste Tuch der Welt, aus Ypern und Gent!'],
  },
  de: {
    greet: ['Grüß Gott, {t}!', 'Gott zum Gruße, {t}. Woher des Weges?'],
    all: ['Der Kaiser zieht nach Sizilien, und wir zahlen dafür.', 'Die Welfen geben Braunschweig nicht her.', 'Der Herr hat einen Landfrieden beschworen, sagt man.', 'Den englischen König hielt der Kaiser auf dem Trifels gefangen.'],
    pilger: ['Wir pilgern nach Köln zu den Heiligen Drei Königen.', 'In Aachen zeigt man die Windeln des Herrn.'],
    buerger: ['Die Hanse zahlt gut, aber sie will alles.', 'Zoll am Rhein, Zoll am Main, Zoll an jeder Brücke!'],
    bergmann: ['Im Harz bei Goslar liegt das Silber gleich unter dem Rasen, sagt man.'],
  },
  dk: {
    greet: ['Guds fred, {t}!', 'Gott zum Gruße, {t}.'],
    all: ['König Knut zahlt dem Kaiser nichts, und das ist gut so.', 'Die Wenden plündern wieder die Küsten.', 'Bald kommt der Hering in den Sund, dann sind wir reich.'],
    fischer: ['So viel Hering, man könnt übers Wasser gehen!'],
    pilger: ['Wir pilgern nach Roskilde zu den Gräbern der Könige.'],
  },
  pl: {
    greet: ['Szczęść Boże, {t}!', 'Gott zum Gruße, {t}. Ihr kommt von weit her.'],
    all: ['Wer in Krakau sitzt, ist Herr über alle Herzöge.', 'Mieszko der Alte will Krakau zurück, das gibt wieder Krieg.', 'Die Pruzzen haben wieder ein Dorf an der Weichsel überfallen.', 'In Wieliczka holen sie das Salz aus der Erde.'],
    pilger: ['Wir pilgern nach Gnesen zum heiligen Adalbert.'],
    buerger: ['Das Salz aus Krakau geht bis nach Ungarn.'],
  },
  pr: {
    greet: ['Sei gegrüßt, Fremder.', 'Die Götter mit dir, {t}.'],
    all: ['Im heiligen Hain darf kein Fremder Holz schlagen.', 'Der Bernstein bringt mehr als Felle.', 'Die Polen wollen uns taufen, mit dem Schwert.'],
  },
  nl: {
    greet: ['Goedendag, {t}!', 'God zegene u, {t}.'],
    all: ['Wenn der Deich bricht, hilft kein Graf und kein Bischof.', 'Graf Dirk und der Brabanter streiten schon wieder.', 'Der Bischof von Utrecht will Zoll für jeden Kahn auf dem Rhein.', 'Bei Sturmflut beten wir zum heiligen Willibrord.'],
    bauer: ['Das Land haben unsere Väter dem Meer abgerungen.', 'Torf stechen, Deiche flicken, Kühe melken. So geht das Jahr.'],
    fischer: ['Der Hering zieht vor der Küste, Gott sei Dank.'],
    buerger: ['Das Tuch aus Flandern geht über unsere Märkte bis an den Rhein.'],
  },
  se: {
    greet: ['Guds fred, {t}!', 'Hell dig, {t}.'],
    all: ['König Knut hält das Reich zusammen, solange er lebt.', 'Die Sverkerer sitzen beim Dänenkönig und warten.', 'Jarl Birger fährt wieder mit der Leidung nach Osten.', 'In Skara steht die Kirche des Bischofs, aus Stein!'],
    bauer: ['Auf dem Thing sprechen wir nach dem Gesetz von Västergötland.'],
    pilger: ['Wir wallfahren zum heiligen Erik.'],
  },
  no: {
    greet: ['Guds fred, {t}!', 'Heil, {t}.'],
    all: ['Sverre ist gebannt, aber er siegt immer noch.', 'Die Bagler haben Tønsberg genommen, sagt man.', 'Die Birkebeiner waren einst Bettler, jetzt sind sie des Königs Männer.'],
    fischer: ['Draußen im Skagerrak ist das Wasser so kalt, dass die Fische schlafen.'],
  },
  at: {
    greet: ['Grüß Gott, {t}!', 'Gelobt sei Jesus Christus, {t}.'],
    all: ['Der Herzog hat den englischen König gefangen gehalten, in Dürnstein droben.', 'Mit dem Lösegeld baut der Herzog die Stadtmauer von Wien.', 'Der Herzog ist gebannt, aber Wien wird reich.', 'Die Ungarn schauen über die Leitha zu uns herüber.'],
    bauer: ['Der Wein in der Wachau wird gut dieses Jahr.'],
    buerger: ['Auf der Donau kommt alles nach Wien: Salz, Wein und Kaufleute aus Regensburg.'],
  },
  ch: {
    greet: ['Grüß Gott, {t}!', 'Gott zum Gruße, {t}.'],
    all: ['Herzog Berthold hat an der Aare eine neue Stadt gebaut, Bern heißt sie.', 'Die Savoyer wollen die Waadt, aber der Zähringer gibt sie nicht her.', 'Über den Sankt Bernhard gehen die Pilger nach Rom.', 'Im Winter sind die Pässe zu, dann ist es still bei uns.'],
    hirte: ['Die Kühe sind den Sommer über droben auf der Alp.'],
    pilger: ['Wir ziehen über den großen Berg nach Rom.'],
  },
  hu: {
    greet: ['Isten hozott, {t}!', 'Gott zum Gruße, Fremder.'],
    all: ['König Béla ist reicher als der Kaiser in Byzanz, sagt man.', 'Prinz Emmerich und Herzog Andreas können sich nicht leiden.', 'Die Venezianer wollen Zara, aber Zara ist ungarisch.', 'Über die Puszta reitet man drei Tage, ohne einen Baum zu sehen.'],
    hirte: ['Die grauen Rinder geben das beste Fleisch der Welt.'],
    pilger: ['Wir ziehen nach Stuhlweißenburg zum Grab des heiligen Stephan.'],
  },
  it: {
    greet: ['Dio vi salvi, {t}!', 'Buongiorno, {t}.'],
    all: ['Der Kaiser will die Lombardei, aber Mailand gehört den Mailändern.', 'Die Konsuln haben wieder einen Podestà aus der Fremde geholt.', 'In Bologna lernen die Studenten das Recht der alten Römer.', 'Genuesen und Pisaner streiten um jede Insel im Meer.'],
    buerger: ['Unser Tuch und unsere Zinsen kennt man bis nach Flandern.'],
    pilger: ['Wir pilgern nach Rom zu den Gräbern der Apostel.'],
    fischer: ['In der Lagune fängt man mehr Aale als Fische.'],
  },
  si: {
    greet: ['Dio vi salvi, {t}!', 'Salam, {t}. Ihr seid fremd hier.'],
    all: ['König Tankred ist klein, aber er hat den Kaiser vor Neapel vertrieben.', 'In Palermo beten Christen, Griechen und Sarazenen unter einem König.', 'Der Kaiser kommt wieder, sagen sie, mit einer Flotte aus Genua und Pisa.', 'Der Ätna raucht, das bedeutet nichts Gutes.'],
    bauer: ['Zuckerrohr und Orangen, das haben uns die Sarazenen gebracht.'],
    pilger: ['Wir warten in Messina auf ein Schiff ins Heilige Land.'],
  },
  es: {
    greet: ['¡Dios os guarde, {t}!', 'Que Dios sea con vos, {t}.'],
    all: ['Der Kalif sammelt ein großes Heer jenseits des Meeres.', 'König Alfons baut Burg um Burg an der Grenze.', 'Kastilien und León streiten, und die Mauren lachen darüber.', 'Die Ritter von Calatrava halten die Grenze am Guadiana.'],
    pilger: ['Wir pilgern nach Santiago zum Grab des heiligen Jakobus.'],
    hirte: ['Im Winter treiben wir die Schafe nach Süden, im Sommer in die Berge.'],
  },
  ar: {
    greet: ['Déu vos guard, {t}!', '¡Dios os guarde, {t}!'],
    all: ['König Alfons dichtet Lieder wie ein Troubadour.', 'Die Schiffe aus Barcelona fahren bis nach Alexandria.', 'Navarra soll sich in Acht nehmen.'],
    buerger: ['Barcelona ist die Grafschaft, Aragón das Königreich, und der König ist beides.'],
  },
  pt: {
    greet: ['Deus vos salve, {t}!', 'Deus vos guarde, {t}.'],
    all: ['König Sancho gründet Städte, wo früher nur Wald und Wölfe waren.', 'Die Almohaden haben Silves zurückgeholt.', 'Die Templer in Tomar halten den Tejo.', 'Die Kreuzfahrer auf dem Weg ins Heilige Land helfen uns gern, gegen Beute.'],
    fischer: ['Draußen auf dem großen Meer fängt man Sardinen, so viele man will.'],
  },
  an: {
    greet: ['As-salamu alaikum, {t}.', 'Friede sei mit Euch, Fremder.'],
    all: ['Der Kalif ist über das Meer gekommen, um die Christen zu strafen.', 'In Sevilla baut man eine Moschee, so groß wie keine zweite.', 'Die Gelehrten in Córdoba lesen die Bücher der alten Griechen.', 'Die Kastilier reiten jeden Sommer über die Sierra.'],
    bauer: ['Das Wasser aus den Kanälen macht die Gärten grün, auch im Sommer.'],
    buerger: ['Seide aus Almería, Leder aus Córdoba: Das kaufen sie bis nach Flandern.'],
  },
};
const SEASON_LINES = [
  ['Endlich Frühling! Die Saat muss in die Erde.', 'Bis zur Ernte müssen die Vorräte reichen.'],
  ['Das Korn steht gut dieses Jahr.', 'Was für eine Hitze!'],
  ['Die Ernte muss rein, bevor es regnet!', 'Jede Hand wird auf dem Feld gebraucht.', 'Gott sei Dank, die Scheunen werden voll.'],
  ['Kalt ist es, bitterkalt.', 'Das Holz reicht nicht bis zum Frühjahr.'],
];
function localLine(v) {
  const g = REALM_GROUP[v.home && v.home.realm], L = g && LOCAL_SAYINGS[g];
  // Zur Jahreszeit (und auf dem Eis)
  if (Math.random() < 0.12) {
    if (G.world && G.world.frozen && Math.random() < 0.5) return pick(['Der Fluss ist zugefroren, jetzt kommt man trockenen Fußes hinüber.', 'Auf dem Eis spielen die Kinder, Gott behüte sie.']);
    return pick(SEASON_LINES[seasonIndex()]);
  }
  if (!L || Math.random() < 0.45) return null;
  const pool = [...(L[v.role] || []), ...(L.all || [])];
  return pool.length ? pick(pool) : null;
}

function sayFor(v) {
  const s = v.home;
  const t = v.task;
  if (t && (t.douse || t.fireB)) return pick(['Feuer! Feuer!', 'Wasser, schnell!', 'Bildet eine Kette!', 'Rettet das Vieh!', 'Noch ein Eimer!']);
  if (isBlighted(s)) {
    const pp = G.s.player;
    if (Math.hypot(v.x - pp.x, v.y - pp.y) < 4) return pick(['Ihr habt genug Unheil angerichtet.', 'Bitte, Herr, verschont uns.', 'Wer soll das alles wieder aufbauen?', 'Geht! Geht einfach.']);
    return pick(['Es hat doch keinen Sinn mehr.', 'Wann kommen sie wieder?', 'Gott steh uns bei.', 'Mein Nachbar liegt jetzt auf dem Friedhof.']);
  }
  if (t && t.repair && underConstruction(t.repair)) return pick(['Hebt an! Noch ein Balken!', 'Bis zum Herbst steht das Dach.', 'Ein neues Haus für meine Tochter und ihren Mann.', 'Wer hat den Mörtel gesehen?']);
  if (v.carry === 'reisig') return pick(['Ein kalter Winter steht bevor.', 'Für den Herd, für den Herd.', 'Das Reisig wird jedes Jahr weniger.']);
  if (v.carry === 'wild') return pick(['Heute gibt es Wildbret!', 'Schwer, der Bursche.']);
  if (v.role === 'bettler' && s && s.realm === 'an') return pick(SAYINGS_AN.bettler);
  if (v.role === 'bettler') return pick(['Ein Almosen, um Christi willen!', 'Habt Erbarmen, Herr!', 'Ein Pfennig für einen alten Kreuzfahrer …', 'Gott vergelt\'s jedem, der gibt!', 'Seit dem Brand hab ich nichts mehr.']);
  if (v.act === 'trinken') return pick(['Noch ein Bier, Wirt!', '♪ Hey ho, der Krug ist leer ♪', 'Prost!', 'Habt Ihr von der Schlacht gehört?', 'Der Wirt panscht das Bier, sag ich euch.', '♪ Als König Richard übers Meer ... ♪']);
  if (v.role === 'wirt') return pick(['Herein, herein! Warmes Essen und weiche Betten!', 'Frisches Bier aus dem Fass!', 'Ein Bett für die Nacht, Herr?']);
  if (v.role === 'priester') return pick(s && s.realm === 'an' ? ['Friede sei mit Euch.', 'Am Freitag ist die Moschee voll bis auf die Gasse.', 'Gott ist der Barmherzige.']
    : ['Der Herr sei mit Euch.', 'Vergesst die Messe am Sonntag nicht.', 'Betet für die Toten.']);
  if (v.task && v.task.repair) return pick(['Das Dach muss bis zum Winter dicht sein.', 'Noch ein Balken, dann steht die Wand.', 'Verfluchte Belagerer!']);
  if (v.role === 'haendler') {
    const goods = (s.produces || []).map((g) => GOODS[g].name);
    if (goods.length && Math.random() < 0.75) return pick([`${pick(goods)}! Billig wie nirgends!`, `Feinstes ${pick(goods)}, nur hier!`, `Kauft ${pick(goods)}, Leute, kauft!`]);
    return pick(['Nur heute zum halben Preis!', 'Schaut nur, schaut!']);
  }
  const p = G.s.player;
  const title = p.female ? 'Herrin' : 'Herr';
  if (Math.hypot(v.x - p.x, v.y - p.y) < 3.5 && Math.random() < 0.5) {
    const rep = s.faction ? G.s.rep[s.faction] : 0;
    // Gegrüßt wird, wie man es dort tut
    const L = LOCAL_SAYINGS[REALM_GROUP[s.realm]], hello = L && L.greet ? pick(L.greet).replace('{t}', title) : `Gott zum Gruße, ${title}.`;
    if (rep >= 30) return pick([hello, `Man spricht gut von Euch, ${title}.`, `Seht, der Ritter von ${homeName()}!`]);
    if (rep <= -20) return pick(['Der da bringt nur Ärger.', 'Haltet die Hühner fest.', 'Geht weiter, Fremder.']);
    return pick([hello, 'Ein schöner Tag, nicht wahr?', `Kommt Ihr von weit her, ${title}?`]);
  }
  return localLine(v) || pick((s && s.realm === 'an' && SAYINGS_AN[v.role]) || SAYINGS[v.role] || ['…']);
}

// Gelegentlich sagt jemand in deiner Nähe etwas, höchstens drei gleichzeitig
export function updateSayings(dt) {
  updateFunerals(dt);
  const p = G.s.player;
  // Nur die Bauern in der Nähe eines Helden (naehe.js); wer aus der Nähe fällt, verstummt
  const nah = nahListe('bauern', G.peasants, 60, G.heroes && G.heroes.length ? G.heroes : [p]);
  for (const v of nahRaus('bauern')) if (v.say) v.say = null;
  let active = 0;
  for (const v of nah) if (v.say && v.say.t < v.say.dur) active++;
  for (const v of nah) {
    if (v.hidden) continue;
    if (v.say) { v.say.t += dt; if (v.say.t >= v.say.dur) v.say = null; continue; }
    if (Math.abs(v.x - p.x) > 10 || Math.abs(v.y - p.y) > 10) continue;
    v.sayT -= dt;
    if (v.sayT > 0 || active >= 3) continue;
    v.sayT = v.role === 'bettler' && Math.hypot(v.x - p.x, v.y - p.y) < 4.5 ? rand(5, 10) : rand(14, 40);
    if (v.role === 'haendler' || v.role === 'bettler' || Math.random() < 0.6) { v.say = { text: sayFor(v), t: 0, dur: 3.6 }; active++; }
  }
}

// ---------------------------------------------------------------- Almosen
// Drei Gold für einen Bettler: Die Kirche sieht es gern, und Bettler wissen allerhand.
export const ALMS = 3;
export function giveAlms(v) {
  if (G.s.gold < ALMS) { log('Du hast nicht einmal ein paar Münzen übrig.', 'bad'); return false; }
  G.s.gold -= ALMS;
  G.s.alms = (G.s.alms || 0) + 1;
  G.fx.push({ kind: 'text', x: v.x, y: v.y, text: `−${ALMS} Gold`, color: '#ffd84a', t: 0, dur: 1.4 });
  const title = G.s.player.female ? 'Herrin' : 'Herr';
  if (Math.random() < 0.3 && G.rumor) v.say = { text: `Gott segne Euch! Ein Rat für Euch: ${G.rumor(v.home)}`, t: 0, dur: 7 };
  else v.say = { text: pick([`Gott vergelt's, ${title}!`, `Der Herr segne Euch, ${title}!`, 'Möge der Himmel Euch beschützen!', 'Heute Abend gibt es Brot!']), t: 0, dur: 3.4 };
  v.sayT = rand(20, 40);
  if (G.s.almsDay !== G.s.day) { G.s.almsDay = G.s.day; changeRep('kirche', 1); }
  if (G.s.alms % 5 === 0) addRenown(1);
  return true;
}

// ---------------------------------------------------------------- Wirtshaus
// Übernachten macht ausgeruht: bis zum nächsten Abend +10 % Angriff und Abwehr, +15 % Erfahrung
export function buffActive() {
  const b = G.s && G.s.buff;
  return !!b && (G.s.day < b.day || (G.s.day === b.day && hourOf() < 19));
}

// ---------------------------------------------------------------- Friedhof und Begräbnis
const GRAVE_COLS = 5, GRAVE_ROWS = 3;
export function graveSlot(s, k) {
  const c = s.cemetery;
  const i = Math.min(k, GRAVE_COLS * GRAVE_ROWS - 1);
  return { x: c.x - c.wx / 2 + 0.35 + (i % GRAVE_COLS) * ((c.wx - 0.7) / (GRAVE_COLS - 1)), y: c.y - c.wy / 2 + 0.4 + Math.floor(i / GRAVE_COLS) * ((c.wy - 0.8) / (GRAVE_ROWS - 1)) };
}
export function graveCount(s) { return (s.cemetery ? s.cemetery.old : 0) + ((G.s.graves && G.s.graves[s.id]) || 0); }

const funerals = [];
export function funeralProps() { return funerals.filter((f) => f.stage === 'grab' || f.stage === 'messe').map((f) => ({ x: f.grave.x, y: f.grave.y })); }

// Was keiner gesehen hat, ist nach zwei Tagen beerdigt
export function dailyBurials() {
  // Gräber gehören zur gemeinsamen Welt: Beim Gast kommen sie vom Gastgeber
  if (dorfGast()) return;
  const pd = G.s.pendingDead || {};
  for (const [id, n] of Object.entries(pd)) {
    if (!n) continue;
    if ((G.s.deadDay[id] || 0) < G.s.day - 1 && !funerals.some((f) => f.site.id === id)) {
      G.s.graves[id] = (G.s.graves[id] || 0) + Math.ceil(n / 3);
      pd[id] = 0;
      G.staticDirty = true;
    }
  }
}

function startFuneral(s) {
  const vs = G.peasants.filter((v) => v.home === s && !v.hidden && !v.funeral);
  const priest = vs.find((v) => v.role === 'priester') || vs.find((v) => v.role === 'moench');
  if (!priest) return;
  const others = vs.filter((v) => v !== priest);
  const bearers = others.filter((v) => v.role === 'moench').concat(others.filter((v) => ['bauer', 'handwerker', 'buerger'].includes(v.role))).slice(0, 2);
  if (bearers.length < 2) return;
  const mourners = others.filter((v) => !bearers.includes(v) && ['magd', 'baeuerin', 'buerger', 'moench'].includes(v.role)).slice(0, 3);
  const start = { x: s.x + 0.4, y: s.y + ((s.type === 'burg' || s.palisade) ? 5.8 : 1.5) };
  const grave = graveSlot(s, graveCount(s));
  const f = { site: s, stage: 'sammeln', t: 0, priest, bearers, mourners, start, grave, n: Math.min(G.s.pendingDead[s.id], 6) };
  for (const v of [priest, ...bearers, ...mourners]) { v.funeral = f; v.task = null; v.act = null; v.carry = null; }
  bearers[0].carry = 'bahre';
  funerals.push(f);
}

function endFuneral(f) {
  const s = f.site;
  G.s.graves[s.id] = (G.s.graves[s.id] || 0) + 1;
  G.s.pendingDead[s.id] = Math.max(0, (G.s.pendingDead[s.id] || 0) - f.n);
  G.staticDirty = true;
  for (const v of [f.priest, ...f.bearers, ...f.mourners]) { v.funeral = null; v.act = null; v.carry = null; v.task = null; }
  funerals.splice(funerals.indexOf(f), 1);
  s.funeralPause = G.time + 25;
}

const say = (v, text) => { v.say = { text, t: 0, dur: 3.6 }; };

export function updateFunerals(dt) {
  // Beim Gast gehen die Begräbnisse des Gastgebers über die Spiegel der Bewohner (mpdorf.js)
  if (dorfGast()) return;
  const p = G.s.player, h = hourOf(), heroes = G.heroes || [p];
  const away = (s, r) => !heroes.some((u) => Math.abs(s.x - u.x) + Math.abs(s.y - u.y) <= r);
  // Neue Begräbnisse in Orten in deiner Nähe (beim Gastgeber auch bei den Gästen)
  if (h >= 8 && h < 18) {
    for (const s of G.world.sites) {
      if (!s.cemetery || !(G.s.pendingDead && G.s.pendingDead[s.id] > 0)) continue;
      if (away(s, 55) || (s.funeralPause || 0) > G.time) continue;
      if (funerals.some((f) => f.site === s) || (G.siege && G.siege.site === s)) continue;
      if (G.groups.some((g) => g.army && g.members.length && Math.hypot(g.x - s.x, g.y - s.y) < 30)) continue;
      startFuneral(s);
    }
  }
  for (const f of funerals.slice()) {
    f.t += dt;
    const all = [f.priest, ...f.bearers, ...f.mourners];
    if (all.some((v) => v.dead) || away(f.site, 70)) { endFuneral(f); continue; }
    if (f.stage === 'sammeln') {
      let ready = true;
      all.forEach((v, k) => { const tx = f.start.x + (k % 3) * 0.5 - 0.5, ty = f.start.y + Math.floor(k / 3) * 0.6; chaseTo(v, tx, ty, dt, 0.2, 0.7); if (Math.hypot(tx - v.x, ty - v.y) > 0.6) ready = false; });
      if (ready || f.t > 25) { f.stage = 'zug'; f.t = 0; say(f.priest, 'Lasst uns den Toten das letzte Geleit geben.'); }
    } else if (f.stage === 'zug') {
      // Vorneweg der Priester mit dem Kreuz, dann die Bahre, dahinter die Trauernden
      f.priest.act = 'kreuz';
      chaseTo(f.priest, f.grave.x, f.grave.y - 0.75, dt, 0.15, 0.62);
      loopAt(`prozession${f.site.id}`, 'KIR-016', f.priest.x, f.priest.y, 0.55, 20);
      all.slice(1).forEach((v, k) => {
        const lead = all[k];
        const dx = lead.x - v.x, dy = lead.y - v.y, d = Math.hypot(dx, dy);
        if (d > 0.75) chaseTo(v, lead.x - (dx / d) * 0.7, lead.y - (dy / d) * 0.7, dt, 0.1, 0.68);
      });
      if (Math.hypot(f.priest.x - f.grave.x, f.priest.y - f.grave.y + 0.75) < 0.4 || f.t > 45) { f.stage = 'grab'; f.t = 0; f.priest.act = 'beten'; }
    } else if (f.stage === 'grab') {
      const digger = f.bearers[1];
      chaseTo(digger, f.grave.x + 0.45, f.grave.y + 0.1, dt, 0.1, 0.6);
      digger.act = 'hacke'; digger.grave = true;
      f.bearers[0].carry = null;
      all.forEach((v, k) => { if (v !== digger && v !== f.priest) { const a = (k / all.length) * Math.PI * 2; chaseTo(v, f.grave.x + Math.cos(a) * 0.9, f.grave.y + Math.sin(a) * 0.7, dt, 0.1, 0.6); v.act = 'beten'; } });
      if (f.t > 7) { f.stage = 'messe'; f.t = 0; digger.act = 'beten'; digger.grave = false; sfxAt('KIR-029', f.grave.x, f.grave.y, 0.7, 22); sfxAt('KIR-009', f.grave.x, f.grave.y, 0.5, 14); }
    } else if (f.stage === 'messe') {
      f.priest.act = 'segnen';
      const lines = [[0.5, f.priest, 'Requiem aeternam dona eis, Domine.'], [5, f.priest, 'Et lux perpetua luceat eis.'], [9.5, f.mourners[0] || f.bearers[0], 'Ruhe in Frieden.'], [13, f.priest, 'Requiescant in pace.'], [16.5, f.bearers[0], 'Amen.']];
      for (const [at, who, text] of lines) if (f.t >= at && f.t - dt < at) say(who, text);
      if (f.t > 19) endFuneral(f);
    }
  }
}
