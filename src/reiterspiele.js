// Reiterspiele in al-Andalus (F3): Vor den Orten unter den Almohaden wird nicht tjostiert. Dort halten die Herren zwei
// Spiele zu Pferd, eigener Entwurf nach den Reiterspielen, die für al-Andalus und den Maghreb bezeugt sind (der stumpfe
// Wurfstab, arabisch ǧarīd, später in Kastilien das juego de cañas; der Lederschild, die adarga):
//   1. Zielwurf im Galopp: Jeder Reiter galoppiert zweimal an einer Scheibe auf einem Pfahl vorbei und wirft dabei einen
//      Rohrspeer. Mitte 3 Punkte, Scheibe 2, Rand 1.
//   2. Rohrspeerspiel: Die Reiter bilden zwei Gruppen, die Weißen und die Grünen (nach dem Zielwurf gemischt, damit beide
//      gleich stark sind). In jedem Anritt jagt eine Gruppe die andere: Die Gejagten reiten an, wenden und fliehen, die
//      Jäger werfen ihnen die Rohre nach. Ein Treffer bringt dem Werfer 2 Punkte; wer das Rohr mit dem Lederschild
//      abfängt, bekommt 1, wer es gar mit der Hand fängt, 2. Nach jedem Anritt tauschen die Gruppen. Jeder Reiter der
//      Gruppe mit den meisten Treffern bekommt am Ende 1 Punkt dazu.
// Die meisten Punkte gewinnen den Preis (Rangliste), der Zweite bekommt ein Drittel. Herold, Startgeld, Liste und das
// Ausrichten bleiben wie beim Turnier (tournament.js); dieses Modul führt nur den Ablauf am Spieltag. Der Spieler wirft
// und hebt den Schild mit derselben Marke wie beim Tjost (Leertaste oder Klick im goldenen Feld).
// Mehrspieler: Der Gastgeber führt und wertet, er schickt bei jeder Wendung und jede Sekunde den ganzen Stand
// ('turnier' mit e 'rs'); ein Gast, der mitreitet, schickt, wie gut sein Wurf oder sein Schild kam ('lanze' mit rs 1).

import { G, log } from './state.js';
import { rand, clamp } from './rng.js';
import { laufPlus } from './units.js';
import { changeRep, addRenown } from './politics.js';
import { sfxAt } from './audio.js';
import { tjSend, tjToHost, tjHear, tjRemote, tjPresent, shout, face, rideTo, playerZone } from './tournament.js';

// Bahn und Scheibe (Felder, vom Mittelpunkt des Platzes)
export const RS_ZIEL = { dx: 0, dy: -1.6 };   // die Scheibe auf dem Pfahl, zwischen Bahn und Tribüne
const RS_BAHN = 0.2;          // Bahn des Zielwurfs
const RS_START = 5.6, RS_WARTE = 6.5, RS_WEG = 10.4;
const RS_WURFX = 1.8;         // so weit vor der Scheibe fliegt der Speer
const RS_ZW_LAEUFE = 2;
const RS_ZW_T = 4.4;          // Sekunden je Lauf (Computer-Reiter; wer selbst wirft, reitet etwas ruhiger)
const RS_HEIM = 5.6;          // Abstand der beiden Gruppen von der Mitte
const RS_GASSEN = [-0.95, -0.32, 0.32, 0.95];
const RS_ANRITTE = 4;
const RS_AR_T = 5.6;
const RS_AR_WURF = 0.62;      // Anteil des Anritts bis zum Wurf
const RS_ZW_PTS = { mitte: 3, scheibe: 2, rand: 1, vorbei: 0, fehlt: 0 };
const RS_ZW_RUF = { mitte: 'Mitten ins Ziel!', scheibe: 'Getroffen!', rand: 'Am Rand!', vorbei: 'Vorbei', fehlt: '' };
const RS_AR_RUF = { treffer: 'Getroffen!', schild: 'Mit dem Schild!', gefangen: 'Gefangen!', vorbei: 'Vorbei' };
const RS_GRUPPE = { '-1': { name: 'Weißen', kurz: 'Weiße', col: '#e6dfcc' }, '1': { name: 'Grünen', kurz: 'Grüne', col: '#3f6b2f' } };

const rsEase = (k) => 0.35 * k * k + 0.65 * k;
const rsEaseInv = (e) => (Math.sqrt(0.4225 + 1.4 * e) - 0.65) / 0.7;
const rsGlatt = (k) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };
// Zeitpunkt des Wurfs im Lauf: wenn der Reiter RS_WURFX Felder vor der Scheibe ist
const RS_ZW_KW = rsEaseInv((RS_START - RS_WURFX) / RS_WEG);

export function rsArt(site) { return site && site.realm === 'an' ? 'reiter' : 'tjost'; }

function rsNeu(t) {
  const K = t.knights.length;
  t.rs = { st: 'zielwurf', ph: 'aufstellen', pt: 0, n: 0, zw: new Array(K).fill(0), pts: new Array(K).fill(0), grp: new Array(K).fill(0), gasse: new Array(K).fill(-1),
    res: null, rid: 0, fxId: t.mirror ? -1 : 0, q: {}, hit: false, resolved: false, hitT: 0, myQ: undefined, sentQ: false, stecken: [], rang: null, wg: 0, gesagt: {} };
  return t.rs;
}
const rsZiel = (t) => ({ x: t.lx + RS_ZIEL.dx, y: t.ly + RS_ZIEL.dy });
const rsDir = (k) => (k.i % 2 === 0 ? 1 : -1);
function rsReiter(t) { const K = t.knights.length; return t.knights[t.rs.n % K]; }
function rsStart(t, k) { const d = rsDir(k); return { x: t.lx - d * RS_START, y: t.ly + RS_BAHN, dir: d }; }
const rsIch = (t) => t.knights.find((k) => k.me) || null;
const rsImSpiel = (t, k) => !!k && t.rs.st === 'rohr' && t.rs.grp[k.i] !== 0;
const rsAngreifer = (t) => (t.rs.n % 2 === 0 ? -1 : 1);
function rsHeim(t, k) { const sd = t.rs.grp[k.i], g = RS_GASSEN[t.rs.gasse[k.i]]; return { x: t.lx + sd * RS_HEIM, y: t.ly + (g ?? 0), sd }; }
export function rsSumme(t, k) { const rs = t.rs; return rs ? rs.zw[k.i] + rs.pts[k.i] + (rs.wg && rs.grp[k.i] === rs.wg ? 1 : 0) : 0; }
function rsGruppenPunkte(t, sd) { const rs = t.rs; let n = 0; t.knights.forEach((k) => { if (rs.grp[k.i] === sd) n += rs.pts[k.i]; }); return n; }

// ---------------------------------------------------------------- Beginn (Gastgeber; beim Gast auf seine Meldung)
export function rsBegin(t) {
  if (!t.rs) rsNeu(t);
  t.stage = 'spiel'; t.t = 0;
  if (tjHear(t)) log(`Trommeln und Zurnas! Die Reiterspiele von ${t.site.name} beginnen. Zuerst der Zielwurf im Galopp, dann das Rohrspeerspiel in zwei Gruppen.`, 'gold');
  sfxAt('TUR-002', t.lx, t.ly, 1, 40);
  shout(t, ['Es geht los!', 'Seht die Pferde!', 'Ya Allah, wie schön!']);
  if (!t.mirror) { rsPhase(t, 'aufstellen'); rsSend(t); }
}

// Neue Phase: Lauf (Zielwurf), Sammeln und Anritt (Rohrspeerspiel)
function rsPhase(t, ph, tt = 0) {
  const rs = t.rs;
  rs.ph = ph; rs.pt = tt;
  rs.hit = false; rs.resolved = false; rs.hitT = 0; rs.myQ = undefined; rs.sentQ = false;
  t.aim = null;
  for (const k of t.knights) k.u.rsWeg = null;
  const ich = rsIch(t);
  if (ph === 'lauf' || ph === 'anritt') sfxAt('TUR-010', t.lx, t.ly, 0.9, 30);
  if (ph === 'lauf' && rsReiter(t).me) rsZielen(t, 'wurf');
  if (ph === 'anritt' && rsImSpiel(t, ich)) rsZielen(t, t.rs.grp[ich.i] === rsAngreifer(t) ? 'wurf' : 'schild');
  if (ph === 'aufstellen' && rsReiter(t).me) {
    const key = `zw${rs.n}`;
    if (!rs.gesagt[key]) { rs.gesagt[key] = 1; log(`Der Herold ruft dich zum Zielwurf (Lauf ${Math.floor(rs.n / t.knights.length) + 1} von ${RS_ZW_LAEUFE}). Wirf den Rohrspeer, wenn die Marke im goldenen Feld ist (Leertaste oder Klick)!`, 'gold'); }
  }
}
function rsZielen(t, art) {
  t.aim = { m: 0, c: rand(0.78, 0.88), w: playerZone(), pressed: null, art,
    label: art === 'schild' ? 'Schild hoch: Leertaste oder Klick im goldenen Feld' : 'Rohrspeer werfen: Leertaste oder Klick im goldenen Feld',
    nach: art === 'schild' ? 'Der Schild ist oben …' : 'Der Speer fliegt …' };
}
// Wie gut Wurf oder Schild kamen (0–1); anders als beim Tjost schadet ein viel zu früher Wurf niemandem
function rsGuete(aim) {
  const w = aim && aim.art === 'schild';
  if (!aim || aim.pressed === null) return { q: 0, why: w ? 'Der Schild kam nicht hoch!' : 'Nicht geworfen!' };
  const d = Math.abs(aim.pressed - aim.c);
  if (d > aim.w / 2) return { q: 0, why: aim.pressed < aim.c ? (w ? 'Zu früh gehoben!' : 'Zu früh geworfen!') : (w ? 'Zu spät gehoben!' : 'Zu spät geworfen!') };
  return { q: 1 - d / (aim.w / 2), why: null };
}
// Der Spieler hat gedrückt (tournament.js, joustPress): Als Gast gleich dem Gastgeber sagen, wie gut es kam
export function rsGedrueckt(t) {
  const rs = t.rs;
  if (rs && t.mirror && !rs.sentQ) { rs.sentQ = true; tjToHost('lanze', { s: t.sig, rs: 1, st: rs.st, n: rs.n, q: rsGuete(t.aim).q }); }
}
// Der eigene Wurf oder Schild zum Zeitpunkt des Wurfs
function rsMeinWurf(t) {
  const rs = t.rs, r = rsGuete(t.aim), p = G.s.player;
  rs.myQ = r.q;
  if (r.why) G.fx.push({ kind: 'text', x: p.x, y: p.y + 0.6, text: r.why, color: '#ff9a80', t: -0.4, dur: 1.8 });
  if (t.mirror && !rs.sentQ) { rs.sentQ = true; tjToHost('lanze', { s: t.sig, rs: 1, st: rs.st, n: rs.n, q: r.q }); }
  t.aim = null;
}
const rsNpcQ = (k, def = false) => clamp(k.skill * (def ? 0.9 : 1) + rand(-0.32, 0.22), 0, 1);
function rsQ(t, k) { const rs = t.rs; return k.me ? (rs.myQ ?? 0) : k.human ? (rs.q[`${rs.st}:${k.i}:${rs.n}`] ?? 0) : null; }

// ---------------------------------------------------------------- Ablauf je Bild
export function rsUpdate(t, dt) {
  const rs = t.rs || rsNeu(t);
  rs.pt += dt;
  const ich = rsIch(t), p = G.s.player;
  // Gesperrt ist der Held, solange er selbst reitet: im eigenen Lauf und im ganzen Rohrspeerspiel
  const lock = !!ich && ((rs.st === 'zielwurf' && rsReiter(t) === ich) || rsImSpiel(t, ich));
  if (lock && !t.lock) { p.path = null; p.attackTarget = null; p.huntTarget = null; p.mounted = true; }
  if (!lock && t.lock) { p.mounted = !!p.st.horse; p.moving = false; p.run = false; }
  t.lock = lock;
  if (rs.st === 'zielwurf') rsZielwurf(t, dt);
  else if (rs.st === 'rohr') rsRohr(t, dt);
}

// Wer gerade nicht reitet, wartet an seinem Zelt. Quer über den Platz reitet keiner durch die Bahn: erst nach vorn in
// die Gasse vor den Zuschauern, dann seitwärts
function rsIdle(t, k, dt) {
  const u = k.u;
  if (k.human || u.downT > 0) return;
  const tent = k.tent;
  if (Math.hypot(tent.x - u.x, tent.y - u.y) <= 0.2) { u.moving = false; u.run = false; u.mounted = true; u.rsWeg = null; face(u, t.lx - u.x, 0); return; }
  if (!u.rsWeg) {
    const quer = Math.abs(u.x - tent.x) > 3 && Math.abs(u.y - t.ly) < 1.25;
    const innen = tent.x - Math.sign(tent.x - t.lx) * 0.8;
    u.rsWeg = quer ? [{ x: u.x, y: t.ly + 1.3 }, { x: innen, y: t.ly + 1.3 }] : [];
  }
  while (u.rsWeg.length && Math.hypot(u.rsWeg[0].x - u.x, u.rsWeg[0].y - u.y) < 0.15) u.rsWeg.shift();
  const q = u.rsWeg[0] || tent;
  rideTo(u, q.x, q.y, dt, 2.2);
}
// Zu einem Platz reiten (Computer-Reiter und der eigene Held); true, wenn er dort steht
function rsHin(u, x, y, dt, v, fx, fy) {
  u.rsWeg = null;
  if (Math.hypot(x - u.x, y - u.y) > 0.15) { rideTo(u, x, y, dt, v); return false; }
  u.moving = false; u.run = false; face(u, fx, fy);
  return true;
}
function rsBereit(k, x, y) {
  // Ein Mitspieler reitet selbst hin; bereit, sobald sein Held dort ist (fehlt er, wartet niemand auf ihn)
  const u = k.u;
  return u.stand || Math.hypot(x - u.x, y - u.y) <= 0.9;
}

function rsZielwurf(t, dt) {
  const rs = t.rs, K = t.knights.length, k = rsReiter(t), s = rsStart(t, k), u = k.u;
  const naechster = rs.n + 1 < K * RS_ZW_LAEUFE ? t.knights[(rs.n + 1) % K] : null;
  for (const o of t.knights) {
    if (o === k) continue;
    // Der nächste Reiter stellt sich schon hinter dem Start auf
    if (o === naechster && !o.human && (rs.ph === 'lauf' || rs.ph === 'aufstellen')) { const ns = rsStart(t, o); rsHin(o.u, t.lx - ns.dir * RS_WARTE, ns.y, dt, 2.0, ns.dir, 0); continue; }
    rsIdle(t, o, dt);
  }
  if (rs.ph === 'aufstellen') {
    let ready = true;
    if (k.human && !k.me) ready = rsBereit(k, s.x, s.y);
    else ready = rsHin(u, s.x, s.y, dt, k.me ? 2.6 : 2.2, s.dir, 0);
    if (t.mirror) return;
    // Wer nicht bei der Bahn ist, wenn der Herold ruft, wirft nicht
    if (k.human && !tjPresent(t, k)) { rsZwWerten(t, k, 'fehlt'); rsWeiter(t); return; }
    if (ready || rs.pt > 25) { rsPhase(t, 'lauf'); rsSend(t); }
    return;
  }
  if (rs.ph !== 'lauf') return;
  const dur = k.human ? RS_ZW_T * 1.25 : RS_ZW_T, q = Math.min(1, rs.pt / dur), e = rsEase(q);
  if (!u.stand) {
    u.x = s.x + s.dir * RS_WEG * e; u.y = s.y + (q > 0.8 ? ((q - 0.8) / 0.2) * 0.85 : 0);
    face(u, s.dir, q > 0.8 ? 0.5 : 0); u.moving = q < 1; u.run = q < 1; u.mounted = true; u.anim = (u.anim || 0) + dt * (0.6 + q);
    if (k.human && !k.me) u.tjHold = G.time + 0.25;
  }
  if (t.aim && k.me) t.aim.m = Math.min(1, q / RS_ZW_KW);
  if (!rs.hit && q >= RS_ZW_KW) { rs.hit = true; rs.hitT = 0; if (k.me) rsMeinWurf(t); }
  if (rs.hit && !rs.resolved && !t.mirror) {
    rs.hitT += dt;
    const wait = k.human && !k.me && rs.q[`${rs.st}:${k.i}:${rs.n}`] === undefined && tjRemote(k.seat);
    if (!wait || rs.hitT > 1.2) { rs.resolved = true; rsZwWerten(t, k); }
  }
  if (q >= 1 && !t.mirror && rs.resolved) rsWeiter(t);
}
function rsZwWerten(t, k, r) {
  const rs = t.rs;
  if (!r) { const q = rsQ(t, k) ?? rsNpcQ(k); r = q >= 0.8 ? 'mitte' : q >= 0.45 ? 'scheibe' : q > 0.05 ? 'rand' : 'vorbei'; }
  rs.zw[k.i] += RS_ZW_PTS[r];
  rs.res = { id: ++rs.rid, a: 'zw', k: k.i, r };
  rsFx(t);
  rsSend(t);
}
// Nach einem Lauf: der nächste Reiter, nach dem letzten das Rohrspeerspiel
function rsWeiter(t) {
  const rs = t.rs, K = t.knights.length;
  rs.n++;
  if (rs.n < K * RS_ZW_LAEUFE) { rsPhase(t, 'aufstellen'); rsSend(t); return; }
  rsRohrStart(t);
}

// ---------------------------------------------------------------- Rohrspeerspiel
// Zwei gleich starke Gruppen: nach dem Zielwurf der Reihe nach W, G, G, W, W, G, G, W; die Gassen nach dem Rang
function rsRohrStart(t) {
  const rs = t.rs;
  const da = t.knights.filter((k) => !k.human || tjPresent(t, k));
  for (const k of t.knights) if (!da.includes(k)) { rs.res = { id: ++rs.rid, a: 'fehlt', k: k.i }; rsFx(t); }
  const order = da.slice().sort((a, b) => rs.zw[b.i] - rs.zw[a.i] || (b.skill || 0) - (a.skill || 0));
  if (order.length % 2) order.pop();
  order.slice(0, 8).forEach((k, r) => { rs.grp[k.i] = r % 4 === 0 || r % 4 === 3 ? -1 : 1; });
  for (const sd of [-1, 1]) t.knights.filter((k) => rs.grp[k.i] === sd).sort((a, b) => order.indexOf(a) - order.indexOf(b)).forEach((k, j) => { rs.gasse[k.i] = j; });
  rs.st = 'rohr'; rs.n = 0;
  rsRohrAnsage(t);
  rsPhase(t, 'sammeln');
  rsSend(t);
}
function rsRohrAnsage(t) {
  const rs = t.rs, ich = rsIch(t);
  const wer = (sd) => t.knights.filter((k) => rs.grp[k.i] === sd).map((k) => (k.me ? 'du' : k.name)).join(', ');
  // Die Computer-Reiter ziehen den Überwurf ihrer Gruppe an
  for (const k of t.knights) if (!k.human && rs.grp[k.i]) k.u.lookObj = { tunic: RS_GRUPPE[rs.grp[k.i]].col, trim: k.col };
  const vorne = [...t.knights].sort((a, b) => rs.zw[b.i] - rs.zw[a.i])[0];
  if (tjHear(t)) log(`Nach dem Zielwurf ${vorne.me ? 'führst du' : `führt ${vorne.name}`} mit ${rs.zw[vorne.i]} Punkten. Nun das Rohrspeerspiel: die Weißen (${wer(-1)}) gegen die Grünen (${wer(1)}).`, 'gold');
  if (rsImSpiel(t, ich)) log(`Du reitest bei den ${RS_GRUPPE[rs.grp[ich.i]].name}. Greift deine Gruppe an, wirf den Rohrspeer im goldenen Feld; wirst du gejagt, heb dort den Lederschild (Leertaste oder Klick).`, 'gold');
  else if (ich && tjHear(t)) log('Du reitest im Rohrspeerspiel nicht mit und schaust vom Rand aus zu.', 'info');
}
function rsRohr(t, dt) {
  const rs = t.rs;
  for (const k of t.knights) if (!rs.grp[k.i]) rsIdle(t, k, dt);
  const spieler = t.knights.filter((k) => rs.grp[k.i]);
  if (rs.ph === 'sammeln') {
    let ready = true;
    for (const k of spieler) {
      const h = rsHeim(t, k);
      if (k.human && !k.me) { if (!rsBereit(k, h.x, h.y)) ready = false; continue; }
      if (!rsHin(k.u, h.x, h.y, dt, k.me ? 2.6 : 2.3, -h.sd, 0)) ready = false;
    }
    if (!t.mirror && (ready || rs.pt > 25)) { rsPhase(t, 'anritt'); rsSend(t); }
    return;
  }
  if (rs.ph !== 'anritt') return;
  const att = rsAngreifer(t), mensch = spieler.some((k) => k.human);
  const dur = mensch ? RS_AR_T * 1.15 : RS_AR_T, q = Math.min(1, rs.pt / dur);
  for (const k of spieler) {
    const u = k.u, h = rsHeim(t, k);
    if (u.stand) continue;
    let off;
    if (h.sd === att) {
      // Die Jäger galoppieren an, werfen und parieren dann durch
      off = q < RS_AR_WURF ? (5.9 * rsEase(q)) / rsEase(RS_AR_WURF) : 5.9 + 1.7 * (1 - (1 - (q - RS_AR_WURF) / (1 - RS_AR_WURF)) ** 2);
      face(u, -h.sd, 0); u.run = q < 0.85;
    } else if (q < 0.36) {
      // Die Gejagten reiten ein Stück entgegen, wenden nach außen und fliehen
      off = 3.0 * rsGlatt(q / 0.36); face(u, -h.sd, 0); u.run = true;
    } else if (q < 0.46) {
      const w = (q - 0.36) / 0.1, out = h.y >= t.ly ? 1 : -1;
      off = 3.0; face(u, -h.sd * Math.cos(Math.PI * w), out * Math.sin(Math.PI * w)); u.run = false;
    } else {
      off = 3.0 - 3.6 * rsGlatt((q - 0.46) / 0.54); face(u, h.sd, 0); u.run = q < 0.92;
    }
    u.x = h.x - h.sd * off; u.y = h.y; u.moving = q < 1; u.mounted = true; u.anim = (u.anim || 0) + dt * (0.6 + q);
    if (k.human && !k.me) u.tjHold = G.time + 0.25;
  }
  if (t.aim) t.aim.m = Math.min(1, q / RS_AR_WURF);
  if (!rs.hit && q >= RS_AR_WURF) { rs.hit = true; rs.hitT = 0; if (rsImSpiel(t, rsIch(t))) rsMeinWurf(t); }
  if (rs.hit && !rs.resolved && !t.mirror) {
    rs.hitT += dt;
    const wait = spieler.some((k) => k.human && !k.me && rs.q[`${rs.st}:${k.i}:${rs.n}`] === undefined && tjRemote(k.seat));
    if (!wait || rs.hitT > 1.2) { rs.resolved = true; rsArWerten(t); }
  }
  if (q >= 1 && !t.mirror && rs.resolved) {
    rs.n++;
    if (rs.n >= RS_ANRITTE) { rsEnde(t); return; }
    rsPhase(t, 'sammeln'); rsSend(t);
  }
}
// Ein Anritt wird gewertet: jeder Jäger gegen den Gejagten in seiner Gasse
function rsArWerten(t) {
  const rs = t.rs, att = rsAngreifer(t), l = [];
  for (const a of t.knights) {
    if (rs.grp[a.i] !== att) continue;
    const d = t.knights.find((o) => rs.grp[o.i] === -att && rs.gasse[o.i] === rs.gasse[a.i]);
    if (!d) continue;
    const qa = rsQ(t, a) ?? rsNpcQ(a), qd = rsQ(t, d) ?? rsNpcQ(d, true);
    let r;
    if (qa <= 0.05) r = 'vorbei';
    else {
      const off = qa + rand(-0.12, 0.12), def = qd + rand(-0.12, 0.12);
      if (qd > 0.85 && qa < 0.9 && Math.random() < 0.3) r = 'gefangen';
      else r = def >= off ? 'schild' : 'treffer';
    }
    if (r === 'treffer') rs.pts[a.i] += 2;
    else if (r === 'schild') rs.pts[d.i] += 1;
    else if (r === 'gefangen') rs.pts[d.i] += 2;
    l.push([a.i, d.i, r]);
  }
  rs.res = { id: ++rs.rid, a: 'ar', l };
  rsFx(t);
  rsSend(t);
}

// ---------------------------------------------------------------- Was zu sehen und zu hören ist
function rsFx(t) {
  const rs = t.rs, res = rs.res;
  if (!res || res.id <= rs.fxId) return;
  rs.fxId = res.id;
  const ich = rsIch(t), nach = (s, f) => setTimeout(() => { if (G.tour === t) f(); }, s * 1000);
  const text = (x, y, s, col, d = 0) => G.fx.push({ kind: 'text', x, y: y - 0.2, text: s, color: col, t: -d, dur: 1.6 });
  if (res.a === 'fehlt') {
    const k = t.knights[res.k];
    if (k && k.me) log('Der Herold ruft deinen Namen, doch du bist nicht auf dem Platz. Du gehst leer aus.', 'bad');
    return;
  }
  if (res.a === 'zw') {
    const k = t.knights[res.k];
    if (!k) return;
    if (res.r === 'fehlt') { if (k.me) log('Der Herold ruft dich zum Zielwurf, doch du bist nicht bei der Bahn. Der Wurf zählt nichts.', 'bad'); return; }
    const u = k.u, z = rsZiel(t), d = rsDir(k);
    const off = { mitte: [0, 0], scheibe: [rand(-0.12, 0.12), rand(-0.08, 0.08)], rand: [rand(-0.25, 0.25), 0.2], vorbei: [d * 1.1, -0.7] }[res.r] || [0, 0];
    const tx = z.x + off[0], ty = z.y + off[1], dur = 0.35;
    G.projectiles.push({ x: u.x, y: u.y, tx, ty, target: null, visual: true, t: 0, dur, pk: 'rohr' });
    const pts = RS_ZW_PTS[res.r];
    text(z.x, z.y, `${RS_ZW_RUF[res.r]}${pts ? ` +${pts}` : ''}`, res.r === 'vorbei' ? '#e8dcc8' : '#ffd84a', dur);
    nach(dur, () => {
      if (res.r !== 'vorbei') { sfxAt('TUR-011', z.x, z.y, 0.8, 30); rs.stecken.push({ dx: off[0], dy: off[1], a: rand(-0.5, 0.5) + (d > 0 ? 0.4 : -0.4) }); if (rs.stecken.length > 12) rs.stecken.shift(); }
      sfxAt(res.r === 'mitte' ? 'TUR-004' : res.r === 'vorbei' ? 'TUR-005' : 'TUR-004', t.lx, t.ly, res.r === 'mitte' ? 0.9 : 0.5, 40);
      if (res.r === 'mitte') { t.cheer = 2.2; shout(t, ['Mitten hinein!', 'Was für ein Wurf!', 'Bravo!']); }
    });
    if (k.me) log(res.r === 'vorbei' ? 'Dein Rohrspeer fliegt an der Scheibe vorbei.' : `Dein Rohrspeer trifft ${res.r === 'mitte' ? 'mitten in die Scheibe' : res.r === 'rand' ? 'den Rand der Scheibe' : 'die Scheibe'}: ${pts} ${pts === 1 ? 'Punkt' : 'Punkte'}.`, res.r === 'vorbei' ? 'bad' : 'good');
    return;
  }
  if (res.a === 'ar') {
    let treffer = 0, alle = 0;
    for (const [ai, di, r] of res.l) {
      const a = t.knights[ai], d = t.knights[di];
      if (!a || !d) continue;
      alle++;
      if (r !== 'vorbei') treffer++;
      // Der Speer fliegt dem Fliehenden nach (er ist bis dahin ein Stück weiter)
      const sd = t.rs.grp[d.i] || 1, dur = 0.3;
      const tx = d.u.x + sd * 0.35 + (r === 'vorbei' ? sd * 0.8 : 0), ty = d.u.y + (r === 'vorbei' ? 0.5 : 0);
      G.projectiles.push({ x: a.u.x, y: a.u.y, tx, ty, target: null, visual: true, t: 0, dur, pk: 'rohr' });
      text(tx, ty, RS_AR_RUF[r], r === 'treffer' ? '#ffd84a' : r === 'vorbei' ? '#e8dcc8' : '#9ad6ff', dur);
      if (a.me) log(r === 'treffer' ? `Dein Rohrspeer trifft ${d.name}: 2 Punkte.` : r === 'schild' ? `${d.name} fängt deinen Wurf mit dem Lederschild ab.` : r === 'gefangen' ? `${d.name} fängt deinen Rohrspeer mit der Hand!` : 'Dein Rohrspeer geht ins Leere.', r === 'treffer' ? 'good' : 'info');
      if (d.me) log(r === 'treffer' ? `Der Rohrspeer von ${a.name} trifft dich.` : r === 'schild' ? `Du fängst den Wurf von ${a.name} mit dem Lederschild ab: 1 Punkt.` : r === 'gefangen' ? `Du fängst den Rohrspeer von ${a.name} mit der Hand: 2 Punkte!` : `Der Wurf von ${a.name} geht an dir vorbei.`, r === 'treffer' ? 'bad' : r === 'vorbei' ? 'info' : 'good');
    }
    nach(0.3, () => {
      if (treffer) sfxAt('TUR-011', t.lx, t.ly, 0.9, 30);
      sfxAt(treffer ? 'TUR-004' : 'TUR-005', t.lx, t.ly, 0.8, 40);
      if (treffer) { t.cheer = 2.2; shout(t, ['Getroffen!', 'Gut geworfen!', 'Weiter so!', 'Seht den Schild!']); }
    });
    if (ich && !rsImSpiel(t, ich) && tjHear(t, 40) && alle) {
      const W = rsGruppenPunkte(t, -1), E = rsGruppenPunkte(t, 1);
      log(`Rohrspeerspiel: Weiße ${W}, Grüne ${E}.`);
    }
  }
}

// ---------------------------------------------------------------- Ende und Rangliste
function rsEnde(t) {
  const rs = t.rs;
  const W = rsGruppenPunkte(t, -1), E = rsGruppenPunkte(t, 1);
  rs.wg = W > E ? -1 : E > W ? 1 : 0;
  const los = t.knights.map(() => Math.random());
  const rang = t.knights.slice().sort((a, b) => rsSumme(t, b) - rsSumme(t, a) || rs.zw[b.i] - rs.zw[a.i] || los[a.i] - los[b.i]);
  rs.rang = rang.map((k) => k.i);
  rs.st = 'ende';
  rsSend(t);
  rsKrone(t);
}
function rsKrone(t) {
  const rs = t.rs, s = t.site, p = G.s.player, ich = rsIch(t);
  t.stage = 'ende'; t.t = 0; t.aim = null;
  if (t.lock) { t.lock = false; p.mounted = !!p.st.horse; p.moving = false; p.run = false; }
  // Wer im Rohrspeerspiel mitgeritten ist, steht danach vorn bei den Zuschauern
  if (ich && rs.grp[ich.i]) { p.x = t.lx + rand(-1, 1); p.y = t.ly + 2.4; }
  const rang = (rs.rang || []).map((i) => t.knights[i]).filter(Boolean);
  const k = rang[0];
  if (ich) { laufPlus(p, 'turniere'); if (k === ich) laufPlus(p, 'turnierSiege'); }
  if (!k) { if (!t.mirror) t.tr.done = true; return; }
  if (!t.mirror && G.herrenTurnierSieger) G.herrenTurnierSieger(k);
  const name = (x) => (x.me ? p.name : x.name);
  if (tjHear(t) || ich) {
    if (rs.wg) log(`Die ${RS_GRUPPE[rs.wg].name} gewinnen das Rohrspeerspiel (${rsGruppenPunkte(t, rs.wg)} zu ${rsGruppenPunkte(t, -rs.wg)}); jeder ihrer Reiter bekommt einen Punkt dazu.`, 'info');
    log(`Rangliste der Reiterspiele von ${s.name}: ${rang.slice(0, 3).map((x, j) => `${j + 1}. ${name(x)} (${rsSumme(t, x)} Punkte)`).join(', ')}.`, 'gold');
  }
  if (ich) {
    const platz = rang.indexOf(ich) + 1;
    if (platz === 1) {
      const prize = t.tr.prize;
      G.s.gold += prize;
      log(`Du gewinnst die Reiterspiele von ${s.name}! Die Menge jubelt, der Herold ruft deinen Namen. Preis: ${prize} Gold.`, 'gold');
      addRenown(20);
      if (s.faction) changeRep(s.faction, 8);
      G.s.flags.champion = (G.s.flags.champion || 0) + 1;
      G.celebrate = { label: `Bester Reiter von ${s.name}`, t0: G.time, x: p.x, y: p.y };
    } else if (platz === 2) {
      const prize = Math.round(t.tr.prize / 3);
      G.s.gold += prize; addRenown(6);
      log(`Du wirst Zweiter der Reiterspiele und erhältst ${prize} Gold.`, 'good');
    } else if (platz === 3) { addRenown(3); log('Du wirst Dritter der Reiterspiele. Man spricht von deinen Würfen.', 'good'); }
    else if (platz > 0) log(`Du wirst ${platz}. der Reiterspiele.`, 'info');
  } else if (tjHear(t)) log(`${k.name} gewinnt die Reiterspiele von ${s.name}!`, 'gold');
  t.cheer = 6;
  shout(t, [`Hoch lebe ${name(k)}!`, 'Was für ein Reiter!', 'Bravo! Bravo!']);
}

// ---------------------------------------------------------------- Status und Mehrspieler
export function rsStatus(t) {
  const rs = t.rs, s = t.site.name;
  if (t.stage === 'warten' || !rs) return `Reiterspiele in ${s}: Beginn zur zehnten Stunde`;
  if (t.stage === 'ende' || rs.st === 'ende') { const w = rs.rang && t.knights[rs.rang[0]]; return `Reiterspiele in ${s}: vorbei${w ? ` · Bester Reiter: ${w.me ? 'Du' : w.name}` : ''}`; }
  const ich = rsIch(t), mine = ich ? ` · Du: <b>${rsSumme(t, ich)}</b> Punkte` : '';
  if (rs.st === 'zielwurf') { const k = rsReiter(t); return `Zielwurf, Lauf ${Math.floor(rs.n / t.knights.length) + 1}/${RS_ZW_LAEUFE}: ${k.me ? 'Du wirfst' : `${k.name} wirft`}${mine}`; }
  return `Rohrspeerspiel, Anritt ${Math.min(RS_ANRITTE, rs.n + 1)}/${RS_ANRITTE}: Weiße <b>${rsGruppenPunkte(t, -1)}</b> : <b>${rsGruppenPunkte(t, 1)}</b> Grüne${mine}`;
}
// Steckende Rohre in der Scheibe (render.js)
export function rsStecken() { const t = G.tour; return t && t.rs && t.rs.st !== 'ende' ? t.rs.stecken : null; }

// Der ganze Stand für die Gäste
function rsMsg(t) {
  const rs = t.rs;
  return { e: 'rs', st: rs.st, ph: rs.ph, t: +rs.pt.toFixed(2), n: rs.n, zw: rs.zw, pts: rs.pts, grp: rs.grp, gasse: rs.gasse, res: rs.res, rang: rs.rang, wg: rs.wg };
}
function rsSend(t) { if (G.mp && !t.mirror) tjSend(t, rsMsg(t)); }
export function rsSnap(t) { return t.rs ? rsMsg(t) : null; }
// Beim Gast: eine Meldung des Gastgebers
let rsLetzte = null;
export function rsMerk(d) { rsLetzte = { ...d, at: performance.now() }; }
// Wer später zum Platz kommt, übernimmt den letzten Stand
export function rsSpaet(t) { if (rsLetzte && rsLetzte.s === t.sig && performance.now() - rsLetzte.at < 3000) rsApply(t, rsLetzte); }
const RS_STUFEN = { zielwurf: 1, rohr: 1, ende: 1 }, RS_PHASEN = { aufstellen: 1, lauf: 1, sammeln: 1, anritt: 1 };
export function rsApply(t, d) {
  if (!d || !RS_STUFEN[d.st]) return;
  const rs = t.rs || rsNeu(t), K = t.knights.length;
  const arr = (a, f) => (Array.isArray(a) && a.length === K ? a.map((v) => f(v)) : null);
  if (t.stage === 'warten') rsBegin(t);
  rs.zw = arr(d.zw, (v) => v | 0) || rs.zw;
  rs.pts = arr(d.pts, (v) => v | 0) || rs.pts;
  if (d.st !== 'zielwurf' && rs.st === 'zielwurf') {
    rs.grp = arr(d.grp, (v) => (v < 0 ? -1 : v > 0 ? 1 : 0)) || rs.grp;
    rs.gasse = arr(d.gasse, (v) => clamp(v | 0, -1, 3)) || rs.gasse;
    rs.st = 'rohr';
    rsRohrAnsage(t);
  }
  // Ältere Ergebnisse, die der Gast verpasst hat, nicht nachspielen
  const res = d.res && typeof d.res === 'object' && Number.isInteger(d.res.id) ? d.res : null;
  if (res && rs.fxId < 0) rs.fxId = res.id;
  if (d.st === 'ende') {
    if (rs.st === 'ende') return;
    if (res) { rs.res = res; rsFx(t); }
    rs.rang = Array.isArray(d.rang) ? d.rang.filter((i) => Number.isInteger(i) && t.knights[i]) : [];
    rs.wg = d.wg < 0 ? -1 : d.wg > 0 ? 1 : 0;
    rs.st = 'ende';
    rsKrone(t);
    return;
  }
  const n = d.n | 0;
  if (RS_PHASEN[d.ph] && (rs.n !== n || rs.ph !== d.ph)) { rs.n = n; rsPhase(t, d.ph, +d.t || 0); }
  else if (Math.abs(rs.pt - (+d.t || 0)) > 0.6) rs.pt = +d.t || 0;
  if (res && res.id > rs.fxId) { rs.res = res; rsFx(t); }
}
// Beim Gastgeber: Ein Gast sagt, wie gut sein Wurf oder Schild kam
export function rsLance(t, seat, d) {
  const rs = t.rs;
  if (!rs || t.mirror || !d || d.rs !== 1 || d.s !== t.sig || d.st !== rs.st || d.n !== rs.n || rs.resolved) return;
  const k = t.knights.find((x) => x.human && x.seat === seat);
  if (!k) return;
  const key = `${rs.st}:${k.i}:${rs.n}`;
  if (rs.q[key] === undefined) rs.q[key] = clamp(+d.q || 0, 0, 1);
}
