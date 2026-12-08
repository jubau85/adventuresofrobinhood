// Mehrspieler: Dorfleben und Tiere für alle gleich. Der Gastgeber rechnet die Bewohner der Orte (life.js) und die
// Tiere (animals.js) um jeden Helden herum; jeder Gast bekommt zweimal je Sekunde, wer und was um seinen Helden zu
// sehen ist (dorf), und zeigt es als Spiegel (v.mirror, a.mirror): Die Figuren gleiten zwischen den Meldungen, rechnen
// aber nichts selbst.
// - Bewohner: Aussehen einmal (r: Rolle, Ort, Kleider), danach nur Platz, Blick, Tätigkeit und Last (v). Wer im Haus
//   ist, fehlt in der Meldung und ist beim Gast verborgen. Was ein Bewohner sagt, entsteht bei jedem selbst (life.js).
// - Tiere: Art, Platz, Gangart und Hof (a). Ein Schuss des Gastes geht an den Gastgeber (tierSchuss); der rechnet den
//   Treffer, die Flucht und den Tod, die Beute bekommt der Schütze (tierErlegt). Greift ein Wolf, Bär oder Keiler an,
//   steht das in der Meldung (wütend: der Gast wehrt sich dagegen), und ein Biss in den Helden eines Gastes geht an
//   diesen Gast (tierBiss).
// - Erschlägt ein Gast einen Bewohner, zählt der Gastgeber den Toten (dorfTot); plündert er einen Ort, fliehen die
//   Bewohner auch beim Gastgeber, und der Ort steht für alle leer (dorfPluendern).
import { G } from './state.js';
import { makeUnit, rebuildUnits, unitLook } from './units.js';
import { mpOn, mpOnTick, mpSendTo, mpAddCommand, mpCommand, mpWorldSoon } from './mp.js';

const DORF_EVERY = 0.5;       // so oft schickt der Gastgeber das Dorfleben (Sekunden)
const DORF_VIEW = 46;         // so weit um einen Gast (Felder, je Achse)
const DORF_KEEP = 130;        // weiter weg fallen verborgene Spiegel aus der Liste der Bewohner
const mpdHost = () => !!(G.mp && G.mp.role === 'host');
const mpdGuest = () => !!(G.mp && G.mp.role === 'guest');
const numD = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const strD = (v, n = 24) => (typeof v === 'string' ? v.slice(0, n) : null);

// ---------------------------------------------------------------- Gastgeber: senden
// Wer bekommt welches Aussehen schon: je Mitspieler die Kennungen der Bewohner
const dorfSent = new Map();
// Eben gestorbene Bewohner und erlegte Tiere: Die Gäste in der Nähe sehen den Toten fallen (by: wer ihn erlegt hat)
// n: laufende Nummer, damit jeder Gast in seinem eigenen Takt genau das bekommt, was seit seiner letzten Meldung geschah
const dorfRecent = [];
let dorfSeq = 0;

const LOOK_KEYS = ['scarf', 'cap', 'apron', 'hat', 'small', 'helm', 'tool', 'bow', 'patches', 'crutch', 'beard', 'staff'];
function encLook(v) {
  return [v.id, v.home ? v.home.id : null, v.role || null, v.name || '', v.female ? 1 : 0, v.tunic || null, v.look || null, v.hair || null, v.tracht || null,
    LOOK_KEYS.map((k) => v[k] ?? null), v.stall || 0];
}
function encPos(v) {
  const t = v.task;
  const fl = (v.moving ? 1 : 0) | (v.run ? 2 : 0) | (v.quench ? 4 : 0) | (t && t.anvil ? 8 : 0) | (t && t.repair ? 16 : 0) | ((v.facing ?? 1) < 0 ? 32 : 0);
  return [v.id, +v.x.toFixed(2), +v.y.toFixed(2), +(v.dirX ?? 0).toFixed(2), +(v.dirY ?? 1).toFixed(2), fl, v.act || null, v.carry || null];
}
function encAnimal(a) {
  const fl = (a.moving ? 1 : 0) | (a.facing < 0 ? 2 : 0) | (a.away ? 4 : 0) | (a.flee > 0 ? 8 : 0) | (a.angriff ? 16 : 0);
  return [a.id, a.kind, +a.x.toFixed(2), +a.y.toFixed(2), fl, a.site || null];
}
const nearD = (o, h, r) => Math.abs(o.x - h.x) < r && Math.abs(o.y - h.y) < r;
// Raster der Bewohner und Tiere (Zellen so groß wie die Sicht), alle DORF_RASTER_S Sekunden neu: Jeder Gast schaut nur in
// die neun Zellen um sich, statt durch alle Bewohner und Tiere Europas (bei 15 Gästen sonst der größte Posten beim Gastgeber)
const DORF_RASTER_S = 0.25;
let dorfRaster = null, dorfRasterT = -1;
function dorfZellen() {
  if (dorfRaster && G.time >= dorfRasterT && G.time - dorfRasterT < DORF_RASTER_S) return dorfRaster;
  dorfRasterT = G.time;
  const R = new Map();
  const dazu = (o, art) => {
    if (!Number.isFinite(o.x) || !Number.isFinite(o.y)) return;
    const k = Math.floor(o.x / DORF_VIEW) * 65536 + Math.floor(o.y / DORF_VIEW);
    let z = R.get(k);
    if (!z) R.set(k, (z = { v: [], a: [] }));
    z[art].push(o);
  };
  for (const u of G.peasants || []) if (!u.dead && !u.hidden && !u.mirror) dazu(u, 'v');
  for (const t of G.animals || []) if (!t.dead) dazu(t, 'a');
  return (dorfRaster = R);
}

// Jeder Gast in seinem eigenen Takt (p.dorfNext), die Gäste über die Bilder verteilt; bei vielen Gästen etwas seltener
mpOnTick((mp, dt) => {
  if (!G.started || !G.s) return;
  if (mp.role !== 'host') { if (mp.role === 'guest') dorfGlide(); return; }
  for (let i = dorfRecent.length - 1; i >= 0; i--) if (G.time - dorfRecent[i].t > 4) dorfRecent.splice(i, 1);
  const n = mp.peers.size;
  if (!n) return;
  for (const id of [...dorfSent.keys()]) if (!mp.peers.has(id)) dorfSent.delete(id);
  const now = performance.now() / 1000, takt = DORF_EVERY * Math.max(1, Math.sqrt(n / 6));
  let i = 0;
  for (const p of mp.peers.values()) {
    i++;
    if (p.dorfNext == null || p.dorfNext > now + takt * 2) p.dorfNext = now + takt * (i / n);
    if (now < p.dorfNext) continue;
    p.dorfNext += takt;
    if (p.dorfNext < now) p.dorfNext = now + takt * 0.5;
    const h = p.unit;
    if (!h) continue;
    let sent = dorfSent.get(p.id);
    if (!sent) dorfSent.set(p.id, sent = new Set());
    const v = [], r = [], a = [], vt = [], at = [];
    const R = dorfZellen(), cx = Math.floor(h.x / DORF_VIEW), cy = Math.floor(h.y / DORF_VIEW);
    for (let zx = cx - 1; zx <= cx + 1; zx++) for (let zy = cy - 1; zy <= cy + 1; zy++) {
      const z = R.get(zx * 65536 + zy);
      if (!z) continue;
      for (const u of z.v) {
        if (u.dead || u.hidden || !nearD(u, h, DORF_VIEW)) continue;
        if (!sent.has(u.id)) { sent.add(u.id); r.push(encLook(u)); }
        v.push(encPos(u));
      }
      for (const t of z.a) if (!t.dead && nearD(t, h, DORF_VIEW)) a.push(encAnimal(t));
    }
    for (const k of dorfRecent) {
      if (k.n <= (p.dorfN || 0) || k.by === p.id || !nearD(k, h, DORF_VIEW)) continue;
      if (k.v) vt.push(k.id); else at.push([k.kind, +k.x.toFixed(2), +k.y.toFixed(2), k.facing < 0 ? -1 : 1, k.away ? 1 : 0, k.dur]);
    }
    p.dorfN = dorfSeq;
    mpSendTo(p.id, 'dorf', { v, r, a, vt, at });
  }
});

// Ein Bewohner oder ein Tier ist beim Gastgeber gestorben (units.js, animals.js)
G.mpDorfDeath = (o, by = null) => {
  if (!mpdHost()) return;
  if (o.kind === 'peasant') dorfRecent.push({ v: true, id: o.id, x: o.x, y: o.y, t: G.time, by, n: ++dorfSeq });
  else dorfRecent.push({ kind: o.kind, x: o.x, y: o.y, facing: o.facing, away: o.away, dur: o.dur || 30, t: G.time, by, n: ++dorfSeq });
};

// Ein Gast kennt das Aussehen einiger Bewohner nicht (etwa nach einem Neustart): beim nächsten Mal mitschicken
mpOn('dorfNeu', (mp, from, d) => {
  if (!mpdHost() || !d || !Array.isArray(d.k)) return;
  const sent = dorfSent.get(from);
  if (sent) for (const id of d.k.slice(0, 400)) sent.delete(id);
});

// Ein Gast hat ein Tier getroffen: hier rechnen, die Beute bekommt er
mpOn('tierSchuss', (mp, from, d) => {
  if (!mpdHost() || !d) return;
  const a = (G.animals || []).find((x) => x.id === d.k);
  if (!a || a.dead || !G.hitAnimalFrom) return;
  const killed = G.hitAnimalFrom(a, Math.max(1, Math.min(60, numD(d.dmg, 1))), { x: numD(d.x, a.x), y: numD(d.y, a.y) }, from);
  if (killed) mpSendTo(from, 'tierErlegt', { kind: a.kind, site: a.site || null, x: +a.x.toFixed(2), y: +a.y.toFixed(2), facing: a.facing, away: !!a.away });
});

// Ein Gast hat einen Bewohner erschlagen: der Ort trauert für alle (die Folgen für sein Ansehen trägt er selbst)
mpAddCommand('dorfTot', (mp, from, a) => {
  const v = (G.peasants || []).find((x) => x.id === a.k && !x.mirror);
  if (v && !v.dead) {
    v.dead = true; v.hidden = true;
    dorfRecent.push({ v: true, id: v.id, x: v.x, y: v.y, t: G.time, by: from, n: ++dorfSeq });
    if (G.villagerKilledShared) G.villagerKilledShared(v.home);
    rebuildUnits();
    mpWorldSoon();
  }
  return { ok: !!v };
});
// Ein Gast plündert einen Ort: Die Leute fliehen, der Ort steht leer, ein paar Häuser brennen (dynamics.js)
mpAddCommand('dorfPluendern', (mp, from, a) => {
  const s = G.world.sites.find((x) => x.id === a.site);
  if (!s || !G.plunderShared) return { ok: false };
  G.plunderShared(s);
  mpWorldSoon();
  return { ok: true };
});

// ---------------------------------------------------------------- Gast: Spiegel
// Alle Bewohner, die der Gast schon gesehen hat (Aussehen), nach der Kennung beim Gastgeber
const dorfLooks = new Map();
const tierSpiegel = new Map();
let dorfHomes = null;
function dorfHomeOf(id) {
  if (!dorfHomes || dorfHomes.W !== G.world) {
    dorfHomes = new Map();
    dorfHomes.W = G.world;
    for (const s of G.world.sites.concat(G.world.farms || [], G.world.camps || [])) dorfHomes.set(s.id, s);
  }
  return dorfHomes.get(id) || null;
}
function mirrorVillager(r) {
  const [hid, homeId, role, name, fem, tunic, look, hair, tracht, extra, stall] = r;
  const v = makeUnit({ kind: 'peasant', cls: 'zivil', name: strD(name) || 'Bewohner', female: !!fem, tunic: strD(tunic, 16), look: strD(look, 16), hair: strD(hair, 16) || undefined });
  const ex = Array.isArray(extra) ? extra : [];
  LOOK_KEYS.forEach((k, i) => { const x = ex[i]; if (x != null && (typeof x === 'string' || typeof x === 'boolean' || typeof x === 'number')) v[k] = typeof x === 'string' ? x.slice(0, 24) : x; });
  v.tracht = strD(tracht, 16);
  v.role = strD(role, 16) || 'bauer'; v.home = dorfHomeOf(homeId); v.stall = numD(stall) | 0; v.task = null;
  v.mirror = true; v.hid = hid; v.noSep = true; v.sayT = 4 + Math.random() * 26;
  v.hidden = true; v.listed = false;
  return v;
}
function dorfGlideTo(o, x, y) {
  if (!o.listed && o.kind === 'peasant') { o.x = x; o.y = y; }
  else if (Math.hypot(x - o.x, y - o.y) > 6) { o.x = x; o.y = y; }
  o.fx = o.x; o.fy = o.y; o.tx = x; o.ty = y; o.gt = G.time;
}
// Gleiten: in der Zeit bis zur nächsten Meldung gleichmäßig vom letzten Platz zum neuen
function dorfGlide() {
  const now = G.time;
  for (const v of dorfLooks.values()) {
    if (!v.listed || v.dead || v.gt == null) continue;
    const k = Math.min(1, (now - v.gt) / DORF_EVERY);
    v.x = v.fx + (v.tx - v.fx) * k; v.y = v.fy + (v.ty - v.fy) * k;
    // Gang und Lauf wie beim Gastgeber (units.js setzt beides in jedem Bild neu, dies kommt danach)
    v.moving = !!v.mmov && k < 1; v.run = !!v.mrun;
  }
  for (const a of tierSpiegel.values()) {
    if (a.gt == null) continue;
    const k = Math.min(1, (now - a.gt) / DORF_EVERY);
    a.x = a.fx + (a.tx - a.fx) * k; a.y = a.fy + (a.ty - a.fy) * k;
  }
}

mpOn('dorf', (mp, from, d) => {
  if (!mpdGuest() || from !== mp.hostId || !d || !G.started || !G.s) return;
  let changed = false;
  for (const r of Array.isArray(d.r) ? d.r.slice(0, 600) : []) {
    if (!Array.isArray(r) || !Number.isFinite(+r[0]) || dorfLooks.has(+r[0])) continue;
    dorfLooks.set(+r[0], mirrorVillager(r));
  }
  // In der Nähe einer eigenen Bannerschlacht bleiben alle im Haus (wie beim Gastgeber, banner.js)
  const bc = G.bb && G.bb.center;
  const seen = new Set(), missing = [];
  for (const q of Array.isArray(d.v) ? d.v.slice(0, 600) : []) {
    if (!Array.isArray(q)) continue;
    const v = dorfLooks.get(+q[0]);
    if (!v) { missing.push(+q[0]); continue; }
    if (v.dead) continue;
    const [, x, y, dx, dy, fl, act, carry] = q;
    if (bc && Math.abs(numD(x) - bc.x) + Math.abs(numD(y) - bc.y) < 60) continue;
    seen.add(v);
    dorfGlideTo(v, numD(x, v.x), numD(y, v.y));
    v.dirX = numD(dx, 0); v.dirY = numD(dy, 1); v.facing = fl & 32 ? -1 : 1;
    v.mmov = !!(fl & 1); v.mrun = !!(fl & 2); v.quench = !!(fl & 4);
    v.task = fl & 24 ? { kind: 'work', anvil: !!(fl & 8), repair: !!(fl & 16) } : null;
    v.act = strD(act, 16); v.carry = strD(carry, 16);
    if (v.hidden) { v.hidden = false; v.inside = false; }
    if (!v.listed) { v.listed = true; G.peasants.push(v); changed = true; }
  }
  const p = G.s.player;
  for (const v of dorfLooks.values()) {
    if (!v.listed || seen.has(v)) continue;
    v.hidden = true; v.say = null; v.moving = false;
    if (v.dead || Math.abs(v.x - p.x) > DORF_KEEP || Math.abs(v.y - p.y) > DORF_KEEP) { v.listed = false; changed = true; }
  }
  if (changed) {
    const keep = new Set([...dorfLooks.values()].filter((v) => v.listed));
    G.peasants = G.peasants.filter((v) => !v.mirror || keep.has(v));
  }
  if (missing.length) mpSendTo(mp.hostId, 'dorfNeu', { k: missing.slice(0, 400) });
  // Tote: Wer beim Gastgeber gestorben ist, fällt auch hier
  for (const id of Array.isArray(d.vt) ? d.vt.slice(0, 40) : []) {
    const v = dorfLooks.get(+id);
    if (!v || v.dead) continue;
    if (v.listed && !v.hidden) G.fx.push({ kind: 'corpse', x: v.x, y: v.y, look: unitLook(v), t: 0, dur: 25, typ: 'braun', v: 1 + Math.floor(Math.random() * 4), flip: Math.random() < 0.5 });
    v.dead = true; v.hidden = true;
    changed = true;
  }
  if (changed) rebuildUnits();
  // Tiere
  const aseen = new Set();
  for (const q of Array.isArray(d.a) ? d.a.slice(0, 400) : []) {
    if (!Array.isArray(q) || !G.animalKinds || !G.animalKinds[q[1]]) continue;
    const [id, kind, x, y, fl, site] = q;
    let a = tierSpiegel.get(id);
    if (!a || a.kind !== kind) {
      a = { id, kind, x: numD(x), y: numD(y), home: { x: numD(x), y: numD(y) }, r: 2, site: strD(site, 24), hp: 1, goal: null, wait: 0, facing: 1, anim: Math.random() * 10, moving: false, v: Math.random(), flee: 0, flash: 0, dead: false, mirror: true, tier: true };
      tierSpiegel.set(id, a);
      G.animals.push(a);
    }
    aseen.add(a);
    dorfGlideTo(a, numD(x, a.x), numD(y, a.y));
    a.moving = !!(fl & 1); a.facing = fl & 2 ? -1 : 1; a.away = !!(fl & 4); a.flee = fl & 8 ? 1 : 0; a.wuetend = !!(fl & 16);
  }
  for (const [id, a] of tierSpiegel) if (!aseen.has(a)) { tierSpiegel.delete(id); a.dead = true; }
  if (G.animals.some((a) => a.mirror && a.dead)) G.animals = G.animals.filter((a) => !(a.mirror && a.dead));
  for (const [kind, x, y, f, aw, dur] of Array.isArray(d.at) ? d.at.slice(0, 40) : []) {
    if (G.animalKinds && G.animalKinds[kind]) G.fx.push({ kind: 'kadaver', x: numD(x), y: numD(y), animal: kind, facing: f < 0 ? -1 : 1, away: !!aw, t: 0, dur: Math.max(1, Math.min(30, numD(dur, 30))) });
  }
});

// Ein Schuss auf ein gespiegeltes Tier geht an den Gastgeber (animals.js)
G.mpAnimalShot = (a, dmg, shooter) => {
  const mp = G.mp;
  if (!mp || !a.mirror) return false;
  mpSendTo(mp.hostId, 'tierSchuss', { k: a.id, dmg: Math.round(dmg), x: +shooter.x.toFixed(2), y: +shooter.y.toFixed(2) });
  return true;
};
// Beim Gastgeber beißt ein Tier den Helden eines Gastes: Der Gast rechnet den Biss an seinem Helden (units.js)
G.mpTierBiss = (a, t, dmg) => {
  if (!mpdHost() || !t.peer) return;
  mpSendTo(t.peer, 'tierBiss', { kind: a.kind, x: +a.x.toFixed(2), y: +a.y.toFixed(2), dmg: Math.round(dmg) });
};
mpOn('tierBiss', (mp, from, d) => {
  if (!mpdGuest() || from !== mp.hostId || !d || !G.animalKinds || !G.animalKinds[d.kind] || !G.animalBite || !G.s) return;
  G.animalBite({ kind: d.kind, x: numD(d.x), y: numD(d.y) }, G.s.player, Math.max(1, Math.min(20, numD(d.dmg, 3))));
});
mpOn('tierErlegt', (mp, from, d) => {
  if (!mpdGuest() || from !== mp.hostId || !d || !G.animalKinds || !G.animalKinds[d.kind]) return;
  const a = { kind: d.kind, site: strD(d.site, 24), x: numD(d.x), y: numD(d.y), facing: d.facing < 0 ? -1 : 1, away: !!d.away };
  G.fx.push({ kind: 'kadaver', x: a.x, y: a.y, animal: a.kind, facing: a.facing, away: a.away, t: 0, dur: 30 });
  if (G.animalReward) G.animalReward(a);
});
// Ein gespiegelter Bewohner ist beim Gast gefallen (units.js): der Gastgeber zählt ihn
G.mpVillagerDown = (v) => { if (mpdGuest() && v.mirror && v.hid != null) mpCommand('dorfTot', { k: v.hid }); };
// Der Gast plündert einen Ort (dynamics.js): beim Gastgeber fliehen die Leute, der Ort steht für alle leer
G.mpPlunder = (s) => { if (mpdGuest()) mpCommand('dorfPluendern', { site: s.id }); };

// Neue Partie: die Spiegel vergessen
export function resetDorfMirrors() { dorfLooks.clear(); tierSpiegel.clear(); dorfHomes = null; dorfSent.clear(); dorfRecent.length = 0; }
G.resetDorfMirrors = resetDorfMirrors;
