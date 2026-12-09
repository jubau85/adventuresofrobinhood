// Mehrspieler: eine gemeinsame Welt. Der Gastgeber rechnet alle Gruppen (Banden, Heere, Händler, Streifen, Züge der
// Barone, Söldner, Aufgebote, Besatzungen, die Banden aus Aufträgen) und die Belagerung. Jeder Gast bekommt viermal je
// Sekunde, was um seinen Helden herum unterwegs ist (gruppen), und zeigt es als Spiegel (g.mirror): Die Figuren laufen
// weich zwischen den Meldungen, rechnen aber nichts selbst.
// - Treffer eines Gastes auf eine gespiegelte Figur gehen an den Gastgeber (pvp.js, Kennung 'w…'); der rechnet den
//   Schaden. Erfahrung (erlegt), Beute und Ehre (sieg) bekommt, wer den letzten Schlag geführt hat; einen erledigten
//   Auftrag (auftragFertig) der, der ihn angenommen hat.
// - Gegen wen eine Gruppe kämpft, merkt sie sich (foes, units.js); Banden greifen jeden an, eine Partei die, mit denen
//   sie verfeindet ist (fe in der Meldung des Helden), ein Aufgebot oder eine Burgwache die, mit denen ihr Herr in Fehde
//   liegt, die Heere einer Belagerung die, die sich der anderen Seite angeschlossen haben.
// - Aufträge eines Gastes stellt der Gastgeber auf (auftrag), auch Belagerungen, die ein Gast anführt (belagern).
//   In einer Fehde lassen sich die eroberten Burgen eines Mitspielers einnehmen; seine Heimburg wird geplündert.
import { G, log } from './state.js';
import { CLASSES, ITEMS, GROUP_TYPES, FACTIONS } from './data.js';
import { makeUnit, makeNpc, computeStats, rebuildUnits, unitLook, spawnGroup, victorySpoils, grantXp, partyMembers, engageGroup, humanDist } from './units.js';
import { mpOn, mpAddCommand, mpOnTick, mpSendTo, mpSeatOf, mpWorldSoon, mpCommand, mpPeerOfSeat, mpBroadcast } from './mp.js';
import { siteById } from './economy.js';
import { onQuestGroupDestroyed } from './politics.js';
import { pvpState, pvpWith, humanName } from './pvp.js';
import { startSiege, applyWallState, sideOutcome, siegeActFor, siegeBoardOdds, siegeVerhAus } from './siege.js';
import { SHIRES, shireOwner, isHumanOwner, claimShire, ownerColor } from './shires.js';
import { holdings, applyHoldings, dropHolding, isOwnSite } from './holdings.js';
import { rand } from './rng.js';
import { cityInside, castleYard } from './world.js';
import { burnOuterPlots } from './castle.js';

const isHost = () => !!(G.mp && G.mp.role === 'host');
const isGuest = () => !!(G.mp && G.mp.role === 'guest');
const WORLD_VIEW = 100;       // so weit um einen Gast schickt der Gastgeber die Gruppen (Felder)

// ---------------------------------------------------------------- Gastgeber: senden
function encMember(m) {
  const fl = (m.mounted ? 1 : 0) | (m.swing > 0 ? 2 : 0) | (m.run ? 4 : 0) | (m.female ? 8 : 0);
  return [m.id, m.cls, +m.x.toFixed(2), +m.y.toFixed(2), Math.max(0, Math.round(m.hp)), Math.round(m.st.maxHp), fl,
    m.eq.waffe || null, m.eq.ruestung || null, m.eq.schild || null, m.eq.pferd || null, m.tunic || null, m.livery || null, m.look || null, m.level || 1, m.name || '', m.wagon || 0];
}
function siegeOut() {
  const sg = G.siege;
  if (!sg || sg.mirror || !sg.site) return null;
  const w = sg.walls;
  return {
    site: sg.site.id, stage: sg.stage, camp: sg.camp, tents: sg.tents, tre: { x: sg.tre.x, y: sg.tre.y, age: Math.min(60, G.time - sg.tre.fired) },
    shots: sg.shots.map((sh) => [+sh.x0.toFixed(1), +sh.y0.toFixed(1), +sh.x1.toFixed(1), +sh.y1.toFixed(1), +sh.t.toFixed(2), +sh.dur.toFixed(2), sh.wall ? 1 : 0]),
    gates: w ? w.gates : null, st: w ? { bx: w.st.bx, by: w.st.by, dmg: w.st.dmg || 0, open: !!w.st.open } : null, sq: w ? !!w.square : false, gc: !!sg.gatesClosed,
    army: sg.army ? sg.army.id : 0, at: sg.army ? sg.army.type : '', af: sg.army ? sg.army.faction || null : null, def: sg.def ? sg.def.id : 0,
    lead: sg.leadSeat || (sg.lead ? G.mp.seat : null), sides: sg.sides || {}, storm: !!sg.storm,
    // Belagerungsbuch (belagerung.js) für Tafel und Bild der Werke
    led: sg.L ? { day0: sg.L.day0, works: sg.L.works, build: sg.L.build, rings: sg.L.rings, ring: sg.L.ring, inKeep: sg.L.inKeep, keepBroken: sg.L.keepBroken, keepMen: sg.L.keepMen,
      keepWater: sg.L.keepWater, keepCap: sg.L.keepCap, keepFood: sg.L.keepFood,
      aMor: Math.round(sg.L.aMor), dMor: Math.round(sg.L.dMor), aSick: sg.L.aSick, dSick: sg.L.dSick, aFood: sg.L.aFood, food: sg.L.food, water: sg.L.water, news: sg.L.news.slice(-8), relief: sg.L.relief ? { day: sg.L.relief.day, name: sg.L.relief.name } : null,
      ...(siegeBoardOdds(sg) || {}) } : null,
    psg: sg.passage ? { kind: sg.passage.kind, x: sg.passage.x, y: sg.passage.y } : null, entry: sg.entry || null, nb: sg.tres ? sg.tres.map((t) => [+t.x.toFixed(1), +t.y.toFixed(1), Math.min(60, G.time - t.fired)]) : null,
  };
}
// Kurzer Stand einer Figur, deren Aussehen der Gast schon kennt: Kennung, Lage, Leben, Merkmale
function encMemberKurz(m) {
  const fl = (m.mounted ? 1 : 0) | (m.swing > 0 ? 2 : 0) | (m.run ? 4 : 0) | (m.female ? 8 : 0);
  return [m.id, +m.x.toFixed(2), +m.y.toFixed(2), Math.max(0, Math.round(m.hp)), fl];
}
const memberKey = (m) => `${m.eq.waffe}|${m.eq.ruestung}|${m.eq.schild}|${m.eq.pferd}|${m.tunic}|${m.livery}|${m.look}|${m.level}|${m.wagon}|${Math.round(m.st.maxHp)}`;
// Wie viel hinübergeht: die nächsten Gruppen zuerst, höchstens so viele Gruppen und Figuren (sonst staut sich die
// Verbindung, und die Stände kommen gebündelt und springend an); ferne Gruppen nur jede Sekunde
const WV_GRUPPEN = 180, WV_FIGUREN = 1800, WV_JE_GRUPPE = 250, WV_NAH = 45, WV_FERN_ALLE = 1, WV_VOLL_ALLE = 4;
// p.seat: für wen; im Kampf heißt die Gruppe nur für den, gegen den sie kämpft (foes)
function encGroupFuer(g, p, now, st) {
  const lead = g.members[0];
  const fl = (g.engaged && (!g.foes || g.foes.has(p.seat)) ? 1 : 0) | (g.provoked ? 2 : 0) | (g.army ? 4 : 0) | (g.defender ? 8 : 0) | (g.zollHalt ? 16 : 0);
  const ms = [];
  for (const m of g.members.slice(0, WV_JE_GRUPPE)) {
    const k = memberKey(m), v = st.voll.get(m.id);
    if (!v || v.g !== g.id || v.k !== k || now - v.t > WV_VOLL_ALLE) { ms.push(encMember(m)); st.voll.set(m.id, { t: now, k, g: g.id }); } else ms.push(encMemberKurz(m));
  }
  return [g.id, g.type, fl, g.questId || 0, g.questOwner || '', g.herrHeer || '', g.faction || '', +lead.x.toFixed(2), +lead.y.toFixed(2), ms, g.leadSeat || '', g.herrId || ''];
}
// Jeder Gast bekommt seinen Stand im eigenen Takt (p.wvNext), die Gäste über die Bilder verteilt: Bei vielen Gästen
// rechnet der Gastgeber sonst alle im selben Bild und ruckelt. Ab fünf Gästen wird der Takt etwas länger (√n), die
// Figuren laufen beim Gast zwischen den Meldungen weiter (spiegelLage).
mpOnTick((mp, dt) => {
  if (!G.started || !G.s) return;
  if (mp.role !== 'host') { smoothMirrors(dt); return; }
  const n = mp.peers.size;
  if (!n) return;
  const now = performance.now() / 1000, takt = 0.25 * Math.max(1, Math.sqrt(n / 4));
  let sg, i = 0;
  for (const p of mp.peers.values()) {
    i++;
    if (p.wvNext == null || p.wvNext > now + takt * 2) p.wvNext = now + takt * (i / n);
    if (now < p.wvNext) continue;
    p.wvNext += takt;
    if (p.wvNext < now) p.wvNext = now + takt * 0.5;
    const h = p.unit;
    if (!h) continue;
    if (sg === undefined) sg = siegeOut();
    // Was dieser Gast schon hat: wann jede Gruppe zuletzt ging, welche Figuren er mit allen Angaben kennt
    const st = p.wv || (p.wv = { gT: new Map(), voll: new Map() });
    const nah = [];
    for (const g of G.groups) {
      if (!g.members.length || g.mirror) continue;
      const lead = g.members[0], d = Math.hypot(lead.x - h.x, lead.y - h.y);
      if (d < WORLD_VIEW) nah.push([d, g]);
    }
    nah.sort((a, b) => a[0] - b[0]);
    const list = [], ids = [], drin = new Set();
    let figuren = 0;
    for (const [d, g] of nah) {
      if (ids.length >= WV_GRUPPEN || figuren >= WV_FIGUREN) break;
      ids.push(g.id); drin.add(g.id);
      figuren += Math.min(g.members.length, WV_JE_GRUPPE);
      const zuletzt = st.gT.get(g.id);
      // Nahe und kämpfende Gruppen jedes Mal, ferne jede Sekunde (der Gast rechnet ihre Bewegung dazwischen weiter)
      if (zuletzt != null && d > WV_NAH && !g.engaged && now - zuletzt < WV_FERN_ALLE) continue;
      st.gT.set(g.id, now);
      list.push(encGroupFuer(g, p, now, st));
    }
    // Wer aus der Sicht ist, kommt beim nächsten Mal mit allen Angaben (der Gast hat ihn dann gelöscht)
    for (const id of st.gT.keys()) if (!drin.has(id)) st.gT.delete(id);
    if (st.voll.size > 6000) for (const [id, v] of st.voll) if (now - v.t > WV_VOLL_ALLE) st.voll.delete(id);
    mpSendTo(p.id, 'gruppen', { g: list, ids, sg });
  }
});

// ---------------------------------------------------------------- Gast: Spiegel
const numW = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
function mirrorMember(id) {
  for (const g of G.groups) if (g.mirror) for (const m of g.members) if (m.id === id) return m;
  return null;
}
G.mirrorMember = mirrorMember;
mpOn('gruppen', (mp, from, d) => {
  if (!isGuest() || from !== mp.hostId || !d || !Array.isArray(d.g) || !G.started) return;
  const old = new Map(G.groups.filter((g) => g.mirror).map((g) => [g.id, g]));
  // ids: alle Gruppen in deiner Sicht, auch die, deren Stand diesmal nicht mitkam (ferne gehen seltener)
  const seen = new Set(Array.isArray(d.ids) ? d.ids.slice(0, 400) : []);
  const now = performance.now() / 1000;
  let changed = false;
  for (const r of d.g.slice(0, 200)) {
    if (!Array.isArray(r) || !GROUP_TYPES[r[1]] || !Array.isArray(r[9])) continue;
    const [id, type, fl, questId, qOwner, herrHeer, faction, x, y, ms, leadSeat, herrId] = r;
    seen.add(id);
    let g = old.get(id);
    if (!g) {
      g = { id, type, mirror: true, members: [], fallen: [], x: numW(x), y: numW(y), home: { x: numW(x), y: numW(y) }, path: null, pathI: 0, wait: 0, aggro: 0 };
      G.groups.push(g);
      changed = true;
    }
    g.faction = FACTIONS[faction] ? faction : null; g.herrHeer = typeof herrHeer === 'string' && herrHeer ? herrHeer : null; g.questId = questId || null; g.questOwner = qOwner || null; g.leadSeat = leadSeat || null;
    // Ein Herr (herren.js): Die Begegnung rechnet der Gast mit seinem eigenen Verhältnis zu ihm
    g.herrId = typeof herrId === 'string' && herrId ? herrId : null;
    g.engaged = !!(fl & 1) || (g.localEngage || 0) > G.time; g.provoked = !!(fl & 2); g.army = !!(fl & 4); g.defender = fl & 8 ? 1 : null; g.zollStand = !!(fl & 16);
    g.tx = numW(x, g.x); g.ty = numW(y, g.y);
    const was = new Map(g.members.map((m) => [m.id, m])), keep = [];
    for (const q of ms.slice(0, 260)) {
      if (!Array.isArray(q)) continue;
      // Kurzer Stand: nur Lage, Leben und Merkmale einer Figur, die wir schon kennen
      if (q.length === 5) {
        const m = was.get(q[0]);
        if (!m) continue;
        spiegelLage(m, numW(q[1], m.x), numW(q[2], m.y), now);
        m.hp = Math.max(0, Math.min(m.st.maxHp, numW(q[3], m.hp)));
        const f = numW(q[4]);
        m.mounted = !!(f & 1); m.run = !!(f & 4); m.female = !!(f & 8);
        if ((f & 2) && !(m.swing > 0)) m.swing = 0.3;
        keep.push(m);
        continue;
      }
      if (!CLASSES[q[1]]) continue;
      const [mid, cls, mx, my, hp, mhp, mfl, w, ru, sc, pf, tunic, livery, look, lv, name, wagon] = q;
      const eq = { waffe: ITEMS[w] ? w : null, ruestung: ITEMS[ru] ? ru : null, schild: ITEMS[sc] ? sc : null, pferd: ITEMS[pf] ? pf : null };
      let m = was.get(mid);
      if (!m) {
        m = makeUnit({ kind: 'npc', cls, level: Math.max(1, numW(lv, 1)), eq, x: numW(mx), y: numW(my), name: String(name || '').slice(0, 24) || undefined, female: !!(mfl & 8) });
        m.id = mid; m.team = 'group'; m.group = g; m.mirror = true;
        changed = true;
      }
      const eqKey = JSON.stringify(eq);
      if (m._eqKey !== eqKey) { m._eqKey = eqKey; m.eq = eq; computeStats(m); }
      spiegelLage(m, numW(mx, m.x), numW(my, m.y), now);
      m.st.maxHp = Math.max(1, numW(mhp, 1)); m.hp = Math.max(0, Math.min(m.st.maxHp, numW(hp, 1)));
      m.mounted = !!(mfl & 1); m.run = !!(mfl & 4); m.female = !!(mfl & 8);
      if ((mfl & 2) && !(m.swing > 0)) m.swing = 0.3;
      m.tunic = typeof tunic === 'string' ? tunic : null; m.livery = typeof livery === 'string' ? livery : null; m.look = typeof look === 'string' ? look : null;
      m.wagon = typeof wagon === 'string' ? wagon : null;
      keep.push(m);
    }
    if (keep.length !== g.members.length) changed = true;
    g.members = keep;
  }
  for (const g of [...G.groups]) if (g.mirror && (!seen.has(g.id) || !g.members.length)) { G.groups.splice(G.groups.indexOf(g), 1); changed = true; }
  if (changed) rebuildUnits();
  applySiegeMirror(d.sg || null);
});
// Neuer Stand vom Gastgeber: Ziel setzen und aus den letzten zwei Ständen die Geschwindigkeit schätzen, mit der die Figur
// bis zum nächsten Stand weiterläuft (ferne Gruppen kommen nur jede Sekunde, sie sollen trotzdem gleichmäßig gehen)
function spiegelLage(m, x, y, now) {
  // Protokoll: wie weit die gespiegelte Figur vom neuen Stand des Gastgebers entfernt war
  if (G.plogSprung && m.tx != null) G.plogSprung(Math.hypot(x - m.x, y - m.y));
  if (m.rxT != null && m.rx != null) {
    const ddt = now - m.rxT;
    if (ddt > 0.08 && ddt < 2.5) {
      let vx = (x - m.rx) / ddt, vy = (y - m.ry) / ddt;
      const v = Math.hypot(vx, vy);
      if (v > 9) { vx = 0; vy = 0; }   // ein Sprung beim Gastgeber (Tor, Fähre): nicht hochrechnen
      m.vx = vx; m.vy = vy; m.vBis = now + Math.min(1.3, ddt * 1.3);
    }
  }
  m.rx = x; m.ry = y; m.rxT = now;
  m.tx = x; m.ty = y;
}
// Eine gespiegelte Figur ein Bild weiter: mit der geschätzten Geschwindigkeit weiter, dann gleitend zum Ziel; weit
// daneben (frisch in Sicht, Fähre) gleich hinsetzen, sonst je weiter, desto schneller. Auch für die Truppen der
// Mitspieler (pvp.js)
function spiegelGleiten(m, dt, now) {
  if (m.vBis > now && (m.vx || m.vy)) { m.tx += m.vx * dt; m.ty += m.vy * dt; }
  const dx = m.tx - m.x, dy = m.ty - m.y, dd = Math.hypot(dx, dy);
  if (dd > 12) { m.x = m.tx; m.y = m.ty; }
  else if (dd > 0.01) {
    const kk = Math.min(1, dt * (8 + dd * 3));
    m.x += dx * kk; m.y += dy * kk;
    m.dirX = dx / dd; m.dirY = dy / dd;
    const sx = dx - dy;
    if (Math.abs(sx) > 0.02) m.facing = sx >= 0 ? 1 : -1;
  }
  m.moving = dd > 0.03;
}
G.spiegelLage = spiegelLage;
G.spiegelGleiten = spiegelGleiten;
function smoothMirrors(dt) {
  const k = Math.min(1, dt * 8), now = performance.now() / 1000;
  for (const g of G.groups) {
    if (!g.mirror) continue;
    g.x += (g.tx - g.x) * k; g.y += (g.ty - g.y) * k;
    for (const m of g.members) spiegelGleiten(m, dt, now);
  }
  const sg = G.siege;
  if (sg && sg.mirror) for (const sh of sg.shots) sh.t += dt;
}

// Die Belagerung, die der Gastgeber rechnet: Lager, Trebuchet, Steine, Tore, Bresche und die Heere als Spiegel
function gateBlock(gates, on) {
  const W = G.world;
  if (!gates || !W) return;
  for (const [x, y] of gates) W.block[y * W.N + x] = on ? 1 : 0;
}
function applySiegeMirror(d) {
  let sg = G.siege;
  if (!d) {
    if (sg && sg.mirror) { if (sg.gatesClosed && sg.walls) gateBlock(sg.walls.gates, false); G.siege = null; }
    return;
  }
  const site = siteById(d.site);
  if (!site) return;
  if (!sg || !sg.mirror || sg.site !== site) {
    if (sg && sg.mirror && sg.gatesClosed && sg.walls) gateBlock(sg.walls.gates, false);
    if (sg && !sg.mirror) return;   // eine eigene Belagerung des Gastes (sollte es im Mehrspieler nicht geben)
    sg = G.siege = { mirror: true, site, t: 0, shots: [], tents: [], tre: { x: 0, y: 0, fired: -10 }, side: null };
  }
  const me = G.mp.seat;
  sg.stage = d.stage; sg.camp = d.camp; sg.tents = Array.isArray(d.tents) ? d.tents : [];
  sg.tre = { x: numW(d.tre && d.tre.x), y: numW(d.tre && d.tre.y), fired: G.time - numW(d.tre && d.tre.age, 60) };
  sg.shots = (Array.isArray(d.shots) ? d.shots : []).map(([x0, y0, x1, y1, t, dur, wall]) => ({ x0, y0, x1, y1, t, dur, wall: !!wall, hit: true }));
  sg.army = G.groups.find((g) => g.id === d.army) || { id: d.army, mirror: true, type: GROUP_TYPES[d.at] ? d.at : 'heer_john', faction: d.af, members: [], engaged: false };
  sg.def = G.groups.find((g) => g.id === d.def) || null;
  sg.lead = d.lead === me; sg.leadSeat = d.lead || null;
  sg.side = (d.sides && d.sides[me]) || sg.side || (sg.lead ? 'att' : null);
  sg.storm = !!d.storm;
  sg.L = d.led && typeof d.led === 'object' && d.led.works ? { ...d.led, news: Array.isArray(d.led.news) ? d.led.news : [], build: Array.isArray(d.led.build) ? d.led.build : [], rings: Array.isArray(d.led.rings) ? d.led.rings : [] } : null;
  sg.passage = d.psg && typeof d.psg === 'object' ? { kind: String(d.psg.kind), x: numW(d.psg.x), y: numW(d.psg.y), tiles: [] } : null;
  sg.entry = typeof d.entry === 'string' ? d.entry : null;
  sg.tres = Array.isArray(d.nb) ? d.nb.slice(0, 3).map(([x, y, age]) => ({ x: numW(x), y: numW(y), fired: G.time - numW(age, 60) })) : [sg.tre];
  if (d.gates) {
    const R = site.type === 'spieler' ? 4 : site.ringR || 4, rr = site.cityWall ? Math.max(4, (site.clear || 8) - 1.5) : R - 0.6;
    sg.walls = { gates: d.gates, st: d.st || { bx: site.x, by: site.y, dmg: 0, open: false }, square: !!d.sq, inside: d.sq ? (x, y) => castleYard(site, R, x, y, 0.6) : site.cityPlan ? (x, y) => cityInside(site, x, y) : (x, y) => Math.hypot(x - site.x, y - site.y) < rr };
    if (!!d.gc !== !!sg.gatesClosed) { sg.gatesClosed = !!d.gc; gateBlock(d.gates, sg.gatesClosed); }
    if (d.st && d.st.open && !sg.breach) { sg.breach = true; applyWallState(); }
  } else sg.walls = null;
}

// ---------------------------------------------------------------- Feindschaft und Treffer beim Gastgeber
// Wem eine Gruppe des Gastgebers feind ist (r: Held oder Gefolge eines Gastes, mit Platz, Feinden und Waldfreundschaft)
function worldFoe(g, r) {
  if (g.foes && g.foes.has(r.seat)) return true;
  const sg = G.siege;
  if (sg && !sg.mirror && sg.sides && sg.sides[r.seat]) {
    if (g === sg.army) return sg.sides[r.seat] === 'def';
    if (g === sg.def) return sg.sides[r.seat] === 'att';
  }
  if (g.leadSeat) return g.leadSeat !== r.seat && pvpState(g.leadSeat, r.seat) === 'fehde';
  const gt = GROUP_TYPES[g.type];
  if (gt.own || g.homeGuard) return pvpWith(r.seat) === 'fehde';
  if (g.ownerSeat) return pvpState(g.ownerSeat, r.seat) === 'fehde';
  if (gt.hostile) return !(g.type === 'banditen' && r.waldAlly);
  // Herren in Fehde mit ihm, oder er ist in Acht oder Bann (fehden.js)
  if (G.herrFeindMensch && G.herrFeindMensch(g, r.seat)) return true;
  return !!(g.faction && Array.isArray(r.feinde) && r.feinde.includes(g.faction));
}
G.worldFoe = worldFoe;
// Eine ruhende Gruppe sieht einen Menschen eines Gastes, dem sie feind ist, und greift an
G.worldAggro = (g, lead) => {
  if (!isHost()) return null;
  const ag = g.aggro || 6, ag2 = ag * ag;
  for (const r of G.menschenListe ? G.menschenListe() : G.remoteUnits || []) {
    if (r.dead || (r.rk !== 'held' && r.rk !== 'gefaehrte') || !r.seat) continue;
    const dx = r.x - lead.x, dy = r.y - lead.y;
    if (dx * dx + dy * dy < ag2 && worldFoe(g, r)) return r.seat;
  }
  return null;
};
// Erfahrung für den, der getroffen hat
G.onRemoteKill = (killer, t) => { if (isHost() && killer.peer) mpSendTo(killer.peer, 'erlegt', { lv: t.level || 1, aid: killer.aid || 'h' }); };
// Beute und Ehre für den, der den letzten Schlag geführt hat
G.onRemoteVictory = (g, items) => {
  const k = g.lastKiller;
  if (isHost() && k && k.peer) mpSendTo(k.peer, 'sieg', { type: g.type, items: items.slice(0, 24), herr: g.herrHeer || null, quest: !!g.questId });
};
// Ein Auftrag eines Gastes ist erledigt
G.onQuestDone = (g) => {
  if (!isHost() || !g.questOwner || g.questOwner === G.mp.seat) return;
  const pid = mpPeerOfSeat(g.questOwner);
  if (pid) mpSendTo(pid, 'auftragFertig', { questId: g.questId });
};
// Ein Gast greift eine Gruppe an oder fordert sie heraus
mpOn('kampf', (mp, from, d) => {
  if (!isHost() || !d) return;
  const g = G.groups.find((x) => x.id === d.gid && !x.mirror);
  if (!g) return;
  if (d.prov) g.provoked = true;
  engageGroup(g, mpSeatOf(from) || '?');
});

// ---------------------------------------------------------------- Gast: Meldungen an den Gastgeber und zurück
G.onMirrorEngage = (g) => { if (isGuest()) mpSendTo(G.mp.hostId, 'kampf', { gid: g.id }); };
G.onMirrorProvoke = (g) => { if (isGuest()) mpSendTo(G.mp.hostId, 'kampf', { gid: g.id, prov: 1 }); };
mpOn('erlegt', (mp, from, d) => {
  if (from !== mp.hostId || !d) return;
  const xp = 6 + Math.max(1, Math.min(30, d.lv | 0)) * 6;
  const party = partyMembers(), p = G.s.player;
  const killer = d.aid === 'h' ? p : party.find((c) => `c${c.id}` === d.aid) || p;
  grantXp(killer, xp);
  for (const c of party) if (c !== killer) grantXp(c, Math.round(xp / 3));
  if (killer !== p) grantXp(p, Math.round(xp / 3));
});
mpOn('sieg', (mp, from, d) => {
  if (from !== mp.hostId || !d || !GROUP_TYPES[d.type]) return;
  victorySpoils(d.type, (Array.isArray(d.items) ? d.items : []).filter((id) => ITEMS[id]), typeof d.herr === 'string' ? d.herr : null, !!d.quest);
});
mpOn('auftragFertig', (mp, from, d) => { if (from === mp.hostId && d) onQuestGroupDestroyed({ questId: d.questId }); });

// Aufträge: Der Gastgeber nimmt sie vom Brett und stellt ihre Bande auf (spec: [Gruppenart, Umkreis, Mindestabstand])
G.mpQuestGroup = (q, siteId, spec) => {
  if (!isGuest()) return false;
  mpCommand('auftrag', { site: siteId, id: q.id, spec: spec || null }, (r) => { if (r && r.ok && r.gid) { q.groupId = r.gid; q.tx = r.x; q.ty = r.y; } else if (r && !r.ok && r.msg) log(r.msg, 'bad'); });
  return true;
};
G.onQuestDropped = (q) => { if (isGuest() && q.groupId) mpCommand('auftragWeg', { questId: q.id }); };
mpAddCommand('auftrag', (mp, from, a) => {
  const town = G.s.towns && a && G.s.towns[a.site], site = a && siteById(a.site);
  if (!town || !site) return { ok: false };
  town.quests = town.quests.filter((q) => q.id !== a.id);
  mpWorldSoon(true);
  const spec = Array.isArray(a.spec) && GROUP_TYPES[a.spec[0]] ? a.spec : null;
  if (!spec) return { ok: true };
  const g = spawnGroup(spec[0], { near: { x: site.x, y: site.y, r: numW(spec[1], 22), rMin: numW(spec[2], 10) }, questId: a.id, scale: Math.min(2, Math.max(0.5, numW(spec[3], 1))) });
  if (!g) return { ok: true };
  g.questOwner = mpSeatOf(from);
  return { ok: true, gid: g.id, x: +g.x.toFixed(1), y: +g.y.toFixed(1) };
});
mpAddCommand('auftragWeg', (mp, from, a) => {
  const g = G.groups.find((x) => !x.mirror && x.questId === (a && a.questId));
  if (g) { g.questId = null; g.questOwner = null; }
  return { ok: true };
});

// ---------------------------------------------------------------- Belagerungen
// Seite und Sturm eines Gastes
G.onSiegeSide = (side) => { if (isGuest()) mpSendTo(G.mp.hostId, 'seite', { side }); };
G.onSiegeStorm = () => { if (isGuest()) mpSendTo(G.mp.hostId, 'sturm', {}); };
mpOn('seite', (mp, from, d) => {
  const sg = G.siege;
  if (!isHost() || !sg || sg.mirror || !d || (d.side !== 'att' && d.side !== 'def')) return;
  (sg.sides || (sg.sides = {}))[mpSeatOf(from)] = d.side;
});
// (ältere Gäste schicken den Sturm noch als eigene Meldung)
mpOn('sturm', (mp, from) => { if (isHost()) siegeActFor(mpSeatOf(from), 'sturm'); });
// Was ein Gast in der Belagerung tut: Werke, Sturm, Unterhändler, Abzug, Freikauf (siege.js, siegeActFor); die Antwort
// kommt zurück, der neue Stand mit der nächsten Meldung (gruppen)
G.mpSiegeAct = (act, id, cb) => mpCommand('belagerungTat', { act, id: id || null }, cb);
mpAddCommand('belagerungTat', (mp, from, a) => {
  const seat = mpSeatOf(from);
  if (!a || typeof a.act !== 'string') return { ok: false };
  return siegeActFor(seat, a.act, typeof a.id === 'string' ? a.id : null);
});
// ---------------------------------------------------------------- Unterhändler und Abzug zwischen Menschen
// Spieltest: „der Unterhändler geht nicht an den belagerten Spieler“. Steht auf der anderen Seite ein Mensch (beim
// Verhandeln der Burgherr, beim Freikauf der Anführer der Belagerer), würfelt der Gastgeber nicht, sondern fragt ihn.
// Er hat eine Minute Bedenkzeit; wer nicht antwortet, lehnt ab. Das Gold für den Abzug geht an den Anführer.
const VERH_FRIST = 60;
const verhOffen = new Map();
let verhNr = 0;
const verhJetzt = () => performance.now() / 1000;
function burgherrSeat(s) { const o = s ? shireOwner(s.id) : null; return o === 'spieler' ? (G.mp && G.mp.seat) || null : isHumanOwner(o) ? o.slice(2) : null; }
function siegeGegnerSeat(sg, art) {
  if (!G.mp || !sg) return null;
  return art === 'verhandeln' ? burgherrSeat(sg.site) : sg.leadSeat || (sg.lead ? G.mp.seat : null);
}
// Für die Belagerungstafel: der Name des Mitspielers, der auf der anderen Seite entscheidet (sonst null)
G.siegeGegner = (sg, art) => { const s = siegeGegnerSeat(sg, art); return s && G.mp && s !== G.mp.seat ? humanName(s) : null; };
// Gastgeber (siege.js): den Menschen auf der anderen Seite fragen. Gibt die Zwischenantwort zurück, oder null, wenn
// keiner da ist (dann wird gewürfelt wie bisher)
G.siegeMensch = (sg, art, von, price) => {
  if (!isHost() || !sg || sg.mirror || !von) return null;
  const ziel = siegeGegnerSeat(sg, art);
  if (!ziel || ziel === von) return null;
  const pid = ziel === G.mp.seat ? G.mp.id : mpPeerOfSeat(ziel);
  if (!pid) return null;
  for (const v of verhOffen.values()) if (v.art === art && v.von === von && v.site === sg.site.id) return { ok: false, msg: 'Dein Bote ist schon unterwegs.' };
  const nr = ++verhNr;
  verhOffen.set(nr, { nr, art, von, ziel, pid, site: sg.site.id, name: sg.site.name, price: price | 0, bis: verhJetzt() + VERH_FRIST });
  mpSendTo(pid, 'verhFrage', { nr, art, von: humanName(von), site: sg.site.name, price: price | 0, frist: VERH_FRIST });
  const wer = humanName(ziel);
  return { ok: false, wait: true, msg: art === 'verhandeln' ? `Dein Unterhändler reitet zum Tor von ${sg.site.name}. ${wer} entscheidet selbst, ob die Burg übergeben wird (eine Minute Bedenkzeit).` : `Dein Bote reitet ins Lager vor ${sg.site.name}. ${wer} entscheidet selbst, ob er ${price | 0} Gold nimmt und abzieht (eine Minute Bedenkzeit).` };
};
function verhAus(v, ja, stumm) {
  const sg = G.siege, aktiv = !!(sg && !sg.mirror && sg.site.id === v.site), ok = ja && aktiv;
  const vonPid = v.von === G.mp.seat ? G.mp.id : mpPeerOfSeat(v.von);
  if (vonPid) mpSendTo(vonPid, 'verhBescheid', { art: v.art, ok, stumm: !!stumm, vorbei: ja && !aktiv, wer: humanName(v.ziel), site: v.name, price: v.price });
  if (ok && v.art === 'freikauf') mpSendTo(v.pid, 'verhBescheid', { art: 'lohn', gold: v.price, wer: humanName(v.von), site: v.name });
  if (aktiv) siegeVerhAus(v.art, ok);
}
mpOn('verhAntwort', (mp, from, d) => {
  if (!isHost() || !d) return;
  const v = verhOffen.get(d.nr);
  if (!v) { mpSendTo(from, 'verhBescheid', { art: 'spaet' }); return; }
  if (from !== v.pid) return;
  verhOffen.delete(d.nr);
  verhAus(v, !!d.ja, false);
});
mpOnTick(() => {
  if (!verhOffen.size || !isHost()) return;
  const t = verhJetzt();
  for (const [nr, v] of [...verhOffen]) if (t > v.bis) { verhOffen.delete(nr); mpSendTo(v.pid, 'verhBescheid', { art: 'spaet' }); verhAus(v, false, true); }
});
// Der Mensch auf der anderen Seite: Frage zeigen (eine Minute)
mpOn('verhFrage', (mp, from, d) => {
  if (from !== mp.hostId || !d) return;
  const nr = d.nr, bis = verhJetzt() + Math.max(5, (Number(d.frist) || VERH_FRIST) - 3);
  const antwort = (ja) => { const m = G.mp; if (m) mpSendTo(m.hostId, 'verhAntwort', { nr, ja: !!ja }); };
  const von = String(d.von || 'Ein Mitspieler').slice(0, 40), site = String(d.site || '').slice(0, 40), price = Math.max(0, d.price | 0);
  const verh = d.art === 'verhandeln';
  const kern = verh ? `Ein Unterhändler von ${von} steht vor dem Tor von ${site}: Übergebt die Burg, und die Besatzung zieht frei mit Waffen und Ehre ab, die Bewohner werden geschont.`
    : `Ein Bote von ${von} kommt in dein Lager vor ${site}: ${price} Gold, wenn du das Lager abbrichst und heimziehst.`;
  log(`${kern} Du hast eine Minute Bedenkzeit.`, 'gold');
  const zeigen = () => {
    if (verhJetzt() > bis) return;
    if (!G.started || !G.uiConfirm) { antwort(false); return; }
    if (G.uiDialogOpen && G.uiDialogOpen()) { setTimeout(zeigen, 1500); return; }
    G.uiConfirm(`${kern} Nimmst du an? (Ohne Antwort gilt es nach einer Minute als Nein.)`, verh ? 'Burg übergeben' : `${price} Gold nehmen`, () => antwort(true), () => antwort(false));
  };
  zeigen();
});
// Bescheid an den, der gefragt hat (und das Gold an den Anführer)
mpOn('verhBescheid', (mp, from, d) => {
  if (from !== mp.hostId || !d || !G.s) return;
  const wer = String(d.wer || 'Der Mitspieler').slice(0, 40), site = String(d.site || '').slice(0, 40);
  if (d.art === 'spaet') { log('Zu spät: Der Bote hat nicht länger auf deine Antwort gewartet.', 'info'); return; }
  if (d.art === 'lohn') { const g = Math.max(0, d.gold | 0); G.s.gold += g; log(`${wer} zahlt dir ${g} Gold. Dein Heer bricht das Lager vor ${site} ab.`, 'gold'); return; }
  if (d.vorbei) { log(`Die Antwort kommt zu spät: Vor ${site} ist schon alles entschieden.`, 'info'); return; }
  if (d.art === 'verhandeln') {
    log(d.ok ? `${wer} nimmt an: ${site} wird übergeben. Freier Abzug für die Besatzung, Schonung für die Bewohner.`
      : d.stumm ? `${wer} antwortet nicht. Dein Unterhändler kehrt unverrichteter Dinge zurück.` : `${wer} schickt deinen Unterhändler zurück: „Holt sie euch doch!“`, d.ok ? 'gold' : 'bad');
    return;
  }
  if (d.art === 'freikauf') {
    if (d.ok) { const pay = Math.min(Math.max(0, G.s.gold), Math.max(0, d.price | 0)); G.s.gold -= pay; log(`${wer} nimmt ${pay} Gold und bricht das Lager vor ${site} ab.`, 'gold'); }
    else log(d.stumm ? `${wer} antwortet nicht auf dein Angebot.` : `${wer} lacht: „Wozu Gold, wenn ich bald alles habe?“`, 'bad');
  }
});

// Ende einer Belagerung: Die Gäste rechnen ihren Lohn als Verbündete selbst (sideOutcome)
G.onSiegeEnd = (sg, how) => { if (isHost()) mpBroadcast('belagerungEnde', { site: sg.site.id, how }); };
mpOn('belagerungEnde', (mp, from, d) => {
  const sg = G.siege;
  if (from !== mp.hostId || !sg || !sg.mirror || !d || sg.site.id !== d.site) return;
  const p = G.s.player, far = Math.hypot(sg.site.x - p.x, sg.site.y - p.y) > 80;
  // Die eigene Burg: Fällt sie, kommt die Nachricht vom Gastgeber (gepluendert, oder die Grafschaft wechselt)
  if (isOwnSite(sg.site)) { if (d.how !== 'gefallen') log(d.how === 'abgewehrt' ? `Die Belagerung deiner Burg ${sg.site.name} ist abgeschlagen!` : `Die Belagerer ziehen von ${sg.site.name} ab.`, 'good'); }
  else if (sg.side && !sg.lead) sideOutcome(sg, d.how, far);
  else if (!far && !sg.lead) log(d.how === 'gefallen' ? `${sg.site.name} ist gefallen.` : d.how === 'abgewehrt' ? `Die Belagerung von ${sg.site.name} ist abgeschlagen.` : `Die Belagerer ziehen von ${sg.site.name} ab.`);
  if (sg.gatesClosed && sg.walls) gateBlock(sg.walls.gates, false);
  G.siege = null;
});

// Ein Gast führt eine Belagerung an: Der Gastgeber stellt sein Aufgebot in seiner Farbe auf
// Verbündete Herren und Vasallen des Gastes (herrpolitik.js herrHelfer) schicken Männer in ihren Farben mit; hält ein Herr
// die Burg und liegt nicht mit dem Gast in Fehde, wird daraus jetzt eine
G.mpOwnSiege = (s, n, cost, camp = null) => {
  if (!isGuest()) return false;
  const hilfe = (G.herrHelferFuer ? G.herrHelferFuer(s) : []).map((h) => ({ n: h.n, color: h.color }));
  mpCommand('belagern', { site: s.id, n, color: G.s.color, hilfe, camp: camp ? { x: +camp.x, y: +camp.y } : null }, (r) => {
    if (r && r.ok) {
      G.s.gold -= cost;
      if (G.herrBelagerungBeginnt) G.herrBelagerungBeginnt(s);
      const hn = hilfe.reduce((a, h) => a + h.n, 0);
      log(`Dein Aufgebot (${n} Söldner mit Trebuchet${hn ? `, dazu ${hn} Mann deiner Vasallen und Verbündeten` : ''}) zieht vor ${s.name} und schlägt ein Feldlager auf. Im Lager gibst du das Zeichen zum Sturm.`, 'gold');
    } else log((r && r.msg) || `Vor ${s.name} findet sich kein Platz für ein Feldlager.`, 'bad');
  });
  return true;
};
mpAddCommand('belagern', (mp, from, a) => {
  const s = a && siteById(a.site), seat = mpSeatOf(from);
  if (!s || s.type !== 'burg' || !SHIRES[s.id] || !seat) return { ok: false };
  if (G.siege) return { ok: false, msg: 'Gerade wird schon anderswo belagert. Zwei Belagerungen zugleich gibt das Land nicht her.' };
  const o = shireOwner(s.id);
  if (o === `p:${seat}`) return { ok: false, msg: `${s.name} gehört dir schon.` };
  const victim = o === 'spieler' ? mp.seat : isHumanOwner(o) ? o.slice(2) : null;
  if (victim && pvpState(seat, victim) !== 'fehde') return { ok: false, msg: `Mit ${humanName(victim)} herrscht keine Fehde.` };
  const n = Math.max(6, Math.min(30, a.n | 0)), col = typeof a.color === 'string' ? a.color : '#888';
  const hilfe = Array.isArray(a.hilfe) ? a.hilfe.slice(0, 4).map((h) => ({ n: Math.max(0, Math.min(9, h && h.n | 0)), color: h && typeof h.color === 'string' ? h.color.slice(0, 16) : '#888' })) : [];
  const make = (pos) => {
    const out = [], bonus = Math.floor((G.s.day - 1) / 8) + 1, mix = ['soldat', 'soeldner', 'armbrust', 'soldat', 'soeldner'];
    for (let k = 0; k < n; k++) { const m = makeNpc(mix[k % mix.length], pos.x + rand(-1, 1), pos.y + rand(-1, 1), bonus); m.tunic = col; m.livery = col; out.push(m); }
    for (const h of hilfe) for (let j = 0; j < h.n; j++) { const m = makeNpc(j % 3 === 2 ? 'armbrust' : 'soldat', pos.x + rand(-1, 1), pos.y + rand(-1, 1), bonus); m.tunic = h.color; m.livery = h.color; m.ally = 'herr'; out.push(m); }
    return out;
  };
  // Lagerplatz des Gastes (W3): nur, wenn er im erlaubten Band vor der Burg liegt (startSiege prüft das)
  const camp = a.camp && Number.isFinite(+a.camp.x) && Number.isFinite(+a.camp.y) ? { x: +a.camp.x, y: +a.camp.y } : null;
  if (!startSiege(s, 'heer_spieler', null, { makeUnits: make, camp })) return { ok: false };
  const sg = G.siege;
  sg.leadSeat = seat; sg.sides = { [seat]: 'att' };
  if (victim && victim !== mp.seat) sg.sides[victim] = 'def';
  if (victim === mp.seat) sg.side = 'def';
  if (sg.army) sg.army.leadSeat = seat;
  noteAttack(s, seat);
  return { ok: true };
});
// Gastgeber: Der Herr einer belagerten Burg erfährt es
export function noteAttack(s, bySeat) {
  const o = shireOwner(s.id);
  if (!isHumanOwner(o)) return;
  const sg = G.siege;
  if (sg && sg.site === s) (sg.sides || (sg.sides = {}))[o.slice(2)] = 'def';
  const pid = mpPeerOfSeat(o.slice(2));
  if (pid) mpSendTo(pid, 'angriff', { site: s.id, by: bySeat });
}
// Der Gastgeber selbst zieht gegen die Burg eines Gastes (holdings.js, startOwnSiege)
G.noteAttack = (s) => { if (isHost()) noteAttack(s, G.mp.seat); };
mpOn('angriff', (mp, from, d) => {
  const s = d && siteById(d.site);
  if (s) log(`${humanName(d.by)} zieht mit einem Aufgebot gegen deine Burg ${s.name}! Eile hin und verteidige sie.`, 'bad');
});

// Ausgang einer Belagerung, die ein Mensch angeführt hat (siege.js, endSiege). Gibt true zurück, wenn es erledigt ist.
// Eine eroberte Burg eines Mitspielers wechselt den Herrn; seine Heimburg wird nur geplündert.
G.pvpSiegeEnd = (sg, how) => {
  if (!isHost()) return false;
  const s = sg.site, lead = sg.leadSeat || (sg.lead ? G.mp.seat : null);
  const o = shireOwner(s.id), victim = o === 'spieler' ? G.mp.seat : isHumanOwner(o) ? o.slice(2) : null;
  if (!lead) {
    // Ein Heer der Welt vor der Heimburg eines Gastes: Fällt sie, plündert es; die Burg bleibt seine
    if (s.mpHome !== 'peer') return false;
    const vp = victim && mpPeerOfSeat(victim), herr = sg.army && sg.army.herrHeer ? sg.army.herrHeer : null;
    if (vp && how === 'gefallen') mpSendTo(vp, 'gepluendert', { site: s.id, by: null, army: sg.army ? sg.army.type : null, herr, herrName: herr && GROUP_TYPES.heer_herr ? GROUP_TYPES.heer_herr.nom : null });
    // Das Heer eines Herrn: Hält die Burg, verliert er Männer, und der Gast hat ihn geschlagen (herrpolitik.js)
    if (vp && herr && how !== 'gefallen') mpSendTo(vp, 'herrAbgewehrt', { herr, site: s.id });
    return true;
  }
  const leadPid = lead === G.mp.seat ? null : mpPeerOfSeat(lead);
  // Ein Gast führt: Nachricht an ihn; gefallen ist die Burg dann seine (oder geplündert)
  if (how !== 'gefallen') {
    if (leadPid) mpSendTo(leadPid, 'feldzug', { site: s.id, how });
    return !!leadPid;
  }
  const home = !!victim && (s.mpHome || (victim === G.mp.seat && s.type === 'burg' && s.id === G.s.seat));
  if (victim && home) {
    if (victim === G.mp.seat) plundered(s, humanName(lead));
    else { const vp = mpPeerOfSeat(victim); if (vp) mpSendTo(vp, 'gepluendert', { site: s.id, by: lead }); }
    if (leadPid) mpSendTo(leadPid, 'feldzug', { site: s.id, how, pluender: 1 });
    else plunderGain(s);
    return true;
  }
  if (leadPid) {
    // Hielt ein Herr die Burg, rechnet der Gast Lösegeld und Knie (herrpolitik.js herrErobert)
    const herr = !victim && G.burgHerr ? G.burgHerr(s) : null;
    if (victim === G.mp.seat) dropHolding(s, `${humanName(lead)} hat ${s.name} erobert. Die Burg ist nicht mehr in deiner Hand.`);
    claimShire(s.id, `p:${lead}`, true);
    mpWorldSoon();
    mpSendTo(leadPid, 'feldzug', { site: s.id, how, erobert: 1, from: victim, herr });
    return true;
  }
  return false;   // der Gastgeber selbst: wie bisher (conquer)
};
function plunderGain(s) {
  const gold = Math.round(rand(120, 260) / 10) * 10;
  G.s.gold += gold;
  log(`${s.name} ist gestürmt! Die Burg selbst bleibt in der Hand ihres Herrn, aber dein Aufgebot plündert: ${gold} Gold.`, 'gold');
}
mpOn('feldzug', (mp, from, d) => {
  const s = d && siteById(d.site);
  if (from !== mp.hostId || !s) return;
  if (d.how !== 'gefallen') { log(d.how === 'abgewehrt' ? `Dein Sturm auf ${s.name} ist gescheitert. Die Überlebenden deines Aufgebots zerstreuen sich.` : `Dein Aufgebot zieht von ${s.name} ab, ohne die Burg genommen zu haben.`, 'bad'); return; }
  if (d.pluender) { plunderGain(s); return; }
  if (d.erobert) {
    const herr = typeof d.herr === 'string' && d.herr ? d.herr : null;
    holdings()[s.id] = { since: G.s.day, from: s.faction, fromHerr: herr, castellan: null, order: 'ausgewogen', garrison: 10, dmg: 0.5, works: 0, progress: 0, level: s.castleLevel || 2, lastAttack: G.s.day };
    claimShire(s.id, 'spieler', true);
    applyHoldings();
    const gold = Math.round(rand(180, 320) / 10) * 10;
    G.s.gold += gold;
    log(`${s.name} ist dein${d.from ? `, ${humanName(d.from)} hat die Burg verloren` : ''}! Dein Banner weht über dem Bergfried. Im Burgschatz: ${gold} Gold. Setz einen Kastellan ein (E an der Burg).`, 'gold');
    if (herr && G.herrErobert) G.herrErobert(herr, s);
  }
});
// Deine Heimburg ist gestürmt: Gold und Vorräte sind zum Teil fort, die Burg bleibt deine
function plundered(s, by) {
  const lost = Math.floor(G.s.gold * 0.2 * (G.keepPlunder ? G.keepPlunder() : 1));
  G.s.gold -= lost;
  for (const k of Object.keys(G.s.castle.storage)) G.s.castle.storage[k] = Math.floor(G.s.castle.storage[k] * 0.6);
  log(`${by} hat ${s.name} gestürmt und geplündert! Verloren: ${lost} Gold und ein Teil der Vorräte. Die Burg bleibt deine.`, 'bad');
  // Gestürmt: Vor den Mauern brennt es, im Hof wüten die Plünderer (alle sehen es über den Stand deiner Burg, mp.js storeCastle)
  burnOuterPlots(0.5, by, 'alle', 0.3);
}
// Gastgeber: Die Belagerung der Heimburg eines Gastes läuft hier; was dabei niederbrennt, brennt bei ihm (siege.js heimBrand)
G.mpHeimBrand = (s, by, frac, vorburg, innen) => {
  if (!isHost()) return;
  const o = shireOwner(s.id), seat = isHumanOwner(o) ? o.slice(2) : s.id, vp = mpPeerOfSeat(seat);
  if (vp) mpSendTo(vp, 'heimBrand', { site: s.id, by, f: frac, v: vorburg, i: innen });
};
mpOn('heimBrand', (mp, from, d) => {
  const s = d && siteById(d.site);
  if (from !== mp.hostId || !s || s.id !== G.s.seat) return;
  const f = (x) => Math.max(0, Math.min(0.8, +x || 0));
  burnOuterPlots(f(d.f), typeof d.by === 'string' ? d.by.slice(0, 80) : 'Die Belagerer', d.v === 'alle' ? 'alle' : !!d.v, f(d.i));
});
mpOn('gepluendert', (mp, from, d) => {
  const s = d && siteById(d.site);
  if (from !== mp.hostId || !s) return;
  const g0 = G.s.gold;
  plundered(s, d.by ? humanName(d.by) : typeof d.herrName === 'string' ? d.herrName.slice(0, 80) : (GROUP_TYPES[d.army] && GROUP_TYPES[d.army].nom) || 'Ein feindliches Heer');
  // Das Heer eines Herrn: die Beute in seine Kasse (fehden.js herrWelt)
  if (typeof d.herr === 'string' && G.herrWeltOp) G.herrWeltOp({ k: 'kasse', id: d.herr, gold: Math.max(0, g0 - G.s.gold) });
});

// Gastgeber-Wechsel: Der neue Gastgeber rechnet die Gruppen, die er bisher nur gespiegelt hat, selbst weiter
G.onBecomeHost = () => {
  for (const g of G.groups) {
    if (!g.mirror) continue;
    g.mirror = false; g.path = null; g.wait = 1; g.home = { x: g.x, y: g.y }; g.aggro = GROUP_TYPES[g.type].hostile ? 7 : GROUP_TYPES[g.type].army ? 12 : 6;
    for (const m of g.members) m.mirror = false;
  }
  if (G.siege && G.siege.mirror) { if (G.siege.gatesClosed && G.siege.walls) gateBlock(G.siege.walls.gates, false); G.siege = null; }
};

// Umgekehrt (nach einer Trennung führten zwei die Partie, wir treten zurück, mp.js abtreten): Die eigenen Gruppen und
// die eigene Belagerung fallen weg, die des neuen Gastgebers kommen als Spiegel
G.onBecomeGuest = () => {
  let weg = 0;
  for (let i = G.groups.length - 1; i >= 0; i--) if (!G.groups[i].mirror) { G.groups.splice(i, 1); weg++; }
  if (G.siege && !G.siege.mirror) { if (G.siege.gatesClosed && G.siege.walls) gateBlock(G.siege.walls.gates, false); G.siege = null; }
  if (weg) rebuildUnits();
};

// Für die Anzeige der Herrenfarbe an der Besatzung einer Burg, die ein Mensch hält (und für Freund und Feind)
export function humanOwnerColor(s) { const o = s && SHIRES[s.id] ? shireOwner(s.id) : null; return isHumanOwner(o) ? ownerColor(o) : null; }
export function humanOwnerSeat(s) { const o = s && SHIRES[s.id] ? shireOwner(s.id) : null; return isHumanOwner(o) ? o.slice(2) : null; }

// Das Heer eines Herrn in der Fehde gegen die Heimburg eines Gastes (herrpolitik.js hpZugAnkunft); done(ok)
G.mpHerrHeimBelagerung = (home, herr, scale, done) => {
  if (!isGuest()) return false;
  mpCommand('heimBelagerung', { army: 'heer_herr', scale, herr }, (r) => {
    if (r && r.ok) log(`${r.name || 'Das Heer eines Herrn'} zieht vor ${home.name} und schlägt ein Feldlager auf. Die Belagerung beginnt! Schließ das Tor und sammle deine Leute.`, 'bad');
    if (done) done(!!(r && r.ok));
  });
  return true;
};
mpOn('herrAbgewehrt', (mp, from, d) => { if (from === mp.hostId && d && typeof d.herr === 'string' && G.herrHeimAbgewehrt) G.herrHeimAbgewehrt(d.herr, siteById(d.site)); });
// Ein Heer zieht gegen die Heimburg eines Gastes: Der Gastgeber rechnet die Belagerung, alle sehen sie
G.mpHomeSiege = (home, t, scale) => {
  if (!isGuest()) return false;
  mpCommand('heimBelagerung', { army: t.army, scale }, (r) => { if (r && r.ok) log(`${t.by} ziehen vor ${home.name} und schlagen ein Feldlager auf. Die Belagerung beginnt! Schließ das Tor und sammle deine Leute.`, 'bad'); });
  return true;
};
mpAddCommand('heimBelagerung', (mp, from, a) => {
  const seat = mpSeatOf(from), s = seat && siteById(seat);
  if (!s || s.mpHome !== 'peer' || G.siege || G.battle || !a || !GROUP_TYPES[a.army] || !GROUP_TYPES[a.army].army) return { ok: false };
  // Das Heer eines Herrn (herrpolitik.js): Name, Farbe und Herr vor dem Aufstellen
  const herr = a.army === 'heer_herr' && typeof a.herr === 'string' && G.herrHeerTyp ? a.herr : null;
  if (a.army === 'heer_herr' && !herr) return { ok: false };
  if (herr) G.herrHeerTyp(herr);
  if (!startSiege(s, a.army, Math.max(0.2, Math.min(0.8, +a.scale || 0.4)))) return { ok: false };
  G.siege.sides = { [seat]: 'def' };   // der Herr verteidigt seine Burg
  if (herr && G.siege.army) G.siege.army.herrHeer = herr;
  return { ok: true, name: herr ? GROUP_TYPES.heer_herr.nom : null };
});
// Für Tests
if (typeof window !== 'undefined') window.__ritterWelt = { siegeOut, worldFoe, humanDist };
