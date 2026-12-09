// Tiere: Schafe und Kühe auf den Weiden, Hühner bei den Häusern, Hirsche im Wald, Enten auf dem Wasser.
// Mit dem Bogen lassen sie sich jagen. Die Bestände werden nicht gespeichert, sie wachsen täglich nach.
// Dazu Hof und Wald (Bögen aus tools/tiere.py): Hofhunde, Katzen, Ziegen, Schweine, Gänse und Esel bei den Orten, im
// Wald Wölfe, Bären, Luchse, Füchse, Wildschweine und Hasen. Sie entstehen nur um die Helden herum (wildUmHelden,
// hofLeben) und verschwinden wieder, wenn alle weit fort sind; die Karte ist für einen festen Bestand zu groß.
// Herden ziehen gemeinsam (neueHerde, herdenZiehen): Schafe, Kühe, Ziegen, Schweine und Gänse grasen um einen
// Mittelpunkt, der langsam über die Weide zieht und abends heimkommt; Hirten gehen mit (life.js). Rotwild zieht in
// Rudeln, Wildschweine in Rotten, Wölfe im Rudel; Bär, Luchs und Fuchs streifen allein.
// Wölfe im Rudel fallen bei Nacht und im Winter einsame Wanderer an, ein Bär brummt erst und greift an, wenn man ihm zu
// nahe bleibt, ein angeschossener Keiler oder Bär wehrt sich. Gegen sie hilft auch die Klinge (units.js).

import { G, log } from './state.js';
import { nahListe, nahRaus, nahHat } from './naehe.js';
import { T, GOODS, CASTLE_LAYOUT, ITEMS } from './data.js';
import { bLevel, workingPlots, pasturesOf, castleSite } from './castle.js';
import { isWalkable, tileAt, sitesNear } from './world.js';
import { rand, randInt } from './rng.js';
import { addCargo, cargoFree } from './economy.js';
import { changeRep, isAlly, addRenown } from './politics.js';
import { sfxAt } from './audio.js';
import { hourOf, seasonIndex, darkness } from './sim.js';

// Ruhiger Gang je Art als Anteil von ANIMAL_SPEED (Flucht unverändert): Das Reh setzt seine Läufe nach der Strecke
// (nah3d_tiere.js vorlauf, 0,69 m je Doppelschritt); mit vollem Tempo trippelte es 2,6 Doppelschritte je Sekunde
const GEH_TEMPO = { reh: 0.55 };
const ANIMAL_SPEED = { schaf: 0.25, kuh: 0.2, huhn: 0.4, hirsch: 0.55, reh: 0.6, ente: 0.22, klepper: 0.28, packpferd: 0.24, schlachtross: 0.3,
  hund: 0.45, katze: 0.3, ziege: 0.28, schwein: 0.2, gans: 0.22, esel: 0.2, wolf: 0.5, baer: 0.32, luchs: 0.45, fuchs: 0.45, wildschwein: 0.4, hase: 0.55,
  auerochse: 0.3, wisent: 0.28, elch: 0.4, steinbock: 0.35, gaemse: 0.5, wildpferd: 0.5, rentier: 0.45 };
// Wild ermüdet auf der Flucht: Frisch ist es schneller als ein Reiter, nach einer Hetzjagd von etwa zehn Sekunden holt
// ein Pferd es ein (a.puste 1 frisch … 0 erschöpft; in Ruhe kommt die Puste in gut einer halben Minute wieder)
const PUSTE_WEG = 10, PUSTE_DA = 35;
function fluchtTempo(a, dt) {
  if (!WILD[a.kind]) return 4.5;
  a.puste = Math.max(0, (a.puste ?? 1) - dt / PUSTE_WEG);
  return 1.5 + 3 * a.puste;
}
function pusteHolen(a, dt) { if (a.puste != null && a.puste < 1 && !(a.flee > 0)) a.puste = Math.min(1, a.puste + dt / PUSTE_DA); }
// Wild im Wald: Es flieht, wenn du ihm zu nahe kommst (Abstand in Feldern, zu Pferd anderthalbmal so weit). Der Bär weicht
// nicht, er droht (baerDroht).
const WILD = { hirsch: 1, reh: 1, fuchs: 1, hase: 1, luchs: 1, wildschwein: 1, wolf: 1, baer: 1,
  auerochse: 1, wisent: 1, elch: 1, steinbock: 1, gaemse: 1, wildpferd: 1, rentier: 1 };
const SCHEU = { hirsch: 4.5, reh: 5.6, fuchs: 5, hase: 4, luchs: 6, wildschwein: 3.5, wolf: 6.5, baer: 0,
  auerochse: 4, wisent: 3.5, elch: 4.5, steinbock: 5, gaemse: 6.5, wildpferd: 7, rentier: 6 };
// Hochwild nach dem Forstrecht: Wer es ohne Recht erlegt, wildert
const HOCHWILD = { hirsch: 1, reh: 1, wildschwein: 1, auerochse: 1, wisent: 1, elch: 1 };
// Wehrt sich, statt zu fliehen; Laufgeschwindigkeit im Angriff (Felder je Sekunde) und Pause zwischen zwei Bissen
// Ur, Wisent und Elch fliehen meist, doch verwundet gehen sie oft auf den Schützen los (WEHR_P: wie oft), mit wenigen
// schweren Stößen (BISSE: höchstens so viele, dann trollen sie sich)
const WEHRHAFT = { wolf: 1, baer: 1, wildschwein: 1, auerochse: 1, wisent: 1, elch: 1 };
const ANGRIFF_V = { wolf: 2.4, baer: 2.1, wildschwein: 2.3, auerochse: 2.4, wisent: 2.2, elch: 2.3 };
const BISS_PAUSE = { wolf: 1.1, baer: 1.6, wildschwein: 1.2, auerochse: 1.5, wisent: 1.6, elch: 1.4 };
const BISSE = { wildschwein: 2, baer: 4, auerochse: 3, wisent: 2, elch: 2 };
const WEHR_P = { auerochse: 0.8, wisent: 0.6, elch: 0.5 };
const ANGRIFF_LAUT = { baer: 'WLD-005', wildschwein: 'WLD-013', auerochse: 'WLD-041', wisent: 'WLD-042', elch: 'WLD-043' };
const ANGRIFF_TEXT = { baer: 'Der Bär greift an!', wildschwein: 'Ein Keiler geht auf dich los!', auerochse: 'Ein Ur senkt die Hörner und stürmt auf dich los!',
  wisent: 'Ein Wisent geht auf dich los!', elch: 'Ein Elch schlägt mit den Vorderläufen nach dir!' };
// Große Tiere reichen weiter
const GROSS = { baer: 1, auerochse: 1, wisent: 1, elch: 1 };
// Ur und Wisent geben erst schwer verwundet auf (Anteil der Lebenskraft), und ihr Ansturm trifft gleich beim Aufprall
const STUR = { auerochse: 0.2, wisent: 0.25 };
// Getroffen: Aufjaulen, Quieken, Brüllen, Fauchen
// Laut bei einem Treffer (Kennungen der Geräuschliste, geraeusche.js; ohne Aufnahme der erzeugte Ersatz)
const AUA = { hund: 'HOF-038', wolf: 'HOF-038', fuchs: 'HOF-038', schwein: 'HOF-019', wildschwein: 'HOF-019', baer: 'WLD-005', katze: 'HOF-042',
  luchs: 'WLD-007', gans: 'HOF-029', esel: 'HOF-032', ziege: 'HOF-015', hase: 'WLD-038', schaf: 'HOF-010', huhn: 'HOF-027', kuh: 'HOF-001',
  reh: 'WLD-010', hirsch: 'WLD-010', klepper: 'PFD-006', packpferd: 'PFD-006', schlachtross: 'PFD-006',
  auerochse: 'WLD-041', wisent: 'WLD-042', elch: 'WLD-043', steinbock: 'HOF-015', gaemse: 'WLD-044', wildpferd: 'PFD-006', rentier: 'WLD-048' };
// Laut beim Davonlaufen: das Reh schreckt, Wild bricht durchs Unterholz, der Hase hoppelt davon, Hühner flattern auf,
// die Gämse pfeift, unter dem Steinbock kollern Steine, Wildpferde galoppieren davon
const FLUCHT = { reh: 'WLD-010', hirsch: 'WLD-011', wildschwein: 'WLD-014', hase: 'WLD-037', fuchs: 'WLD-011', luchs: 'WLD-011', huhn: 'HOF-027',
  auerochse: 'WLD-011', wisent: 'WLD-011', elch: 'WLD-011', rentier: 'WLD-011', gaemse: 'WLD-044', steinbock: 'WLD-045', wildpferd: 'WLD-047' };
const fluchtT = {};
function fluchtLaut(a) {
  const id = FLUCHT[a.kind];
  if (!id || G.time - (fluchtT[id] || -99) < 3) return;
  fluchtT[id] = G.time;
  sfxAt(id, a.x, a.y, 0.8, 26);
}
// Hoftiere, die vor einem Schützen davonlaufen
const FLUECHTIG = { ente: 1, huhn: 1, hund: 1, katze: 1, gans: 1, ziege: 1, schwein: 1, esel: 1, schaf: 1, kuh: 1 };
// Artikel für die Meldungen (Akkusativ)
const AKK = { der: 'den', die: 'die', das: 'das' };

// Jagdbeute: Fleisch und Felle, Hof-Tiere gehören einem Ort
export const ANIMAL_INFO = {
  hirsch: { name: 'Hirsch', art: 'der', hp: 12, fleisch: [6, 9], felle: [1, 2] },
  reh: { name: 'Reh', art: 'das', hp: 7, fleisch: [3, 5], felle: [1, 1] },
  ente: { name: 'Ente', art: 'die', hp: 4, fleisch: [1, 2] },
  schaf: { name: 'Schaf', art: 'das', hp: 10, fleisch: [3, 5], felle: [1, 1], farm: true },
  kuh: { name: 'Kuh', art: 'die', hp: 20, fleisch: [8, 12], felle: [1, 2], farm: true },
  huhn: { name: 'Huhn', art: 'das', hp: 3, fleisch: [1, 1], farm: true },
  // Pferde auf der Weide (Paket 8, Teil 2): Klepper bei Hallen, Dörfern und Höfen, Packpferde bei Märkten und Städten,
  // Schlachtrösser in der Schabracke des Burgherrn
  klepper: { name: 'Klepper', art: 'der', hp: 22, fleisch: [8, 12], felle: [1, 2], farm: true },
  packpferd: { name: 'Packpferd', art: 'das', hp: 24, fleisch: [8, 12], felle: [1, 2], farm: true },
  schlachtross: { name: 'Schlachtross', art: 'das', hp: 30, fleisch: [10, 14], felle: [1, 2], farm: true },
  // Hof (hofLeben): Hund und Katze geben nichts her, ihr Tod erzürnt nur die Leute
  hund: { name: 'Hund', art: 'der', hp: 8, farm: true },
  katze: { name: 'Katze', art: 'die', hp: 3, farm: true },
  ziege: { name: 'Ziege', art: 'die', hp: 9, fleisch: [3, 4], felle: [1, 1], farm: true },
  schwein: { name: 'Schwein', art: 'das', hp: 14, fleisch: [6, 9], farm: true },
  gans: { name: 'Gans', art: 'die', hp: 4, fleisch: [1, 2], farm: true },
  esel: { name: 'Esel', art: 'der', hp: 18, fleisch: [5, 8], felle: [1, 1], farm: true },
  // Wald (wildUmHelden); biss: Schaden je Biss
  wolf: { name: 'Wolf', art: 'der', hp: 18, felle: [1, 1], biss: 4 },
  baer: { name: 'Bär', akk: 'Bären', art: 'der', hp: 45, fleisch: [10, 16], felle: [2, 3], biss: 8 },
  luchs: { name: 'Luchs', art: 'der', hp: 10, felle: [1, 1] },
  fuchs: { name: 'Fuchs', art: 'der', hp: 5, felle: [1, 1] },
  wildschwein: { name: 'Wildschwein', art: 'das', hp: 24, fleisch: [6, 10], felle: [1, 1], biss: 5 },
  hase: { name: 'Hase', akk: 'Hasen', art: 'der', hp: 3, fleisch: [1, 1] },
  // Seltenes und regionales Wild: Ur und Wisent in den Wäldern im Osten, der Elch im Norden und Osten, Wildpferde
  // (Tarpane) auf den Grasländern Polens und Ungarns, Steinbock und Gämse im Gebirge, das Rentier im Fjell
  auerochse: { name: 'Auerochse', akk: 'Auerochsen', art: 'der', hp: 80, fleisch: [12, 18], felle: [2, 3], biss: 9 },
  wisent: { name: 'Wisent', art: 'der', hp: 75, fleisch: [12, 18], felle: [2, 3], biss: 8 },
  elch: { name: 'Elch', art: 'der', hp: 50, fleisch: [10, 15], felle: [1, 2], biss: 6 },
  steinbock: { name: 'Steinbock', art: 'der', hp: 14, fleisch: [4, 6], felle: [1, 1] },
  gaemse: { name: 'Gämse', art: 'die', hp: 8, fleisch: [3, 4], felle: [1, 1] },
  wildpferd: { name: 'Wildpferd', art: 'das', hp: 22, fleisch: [8, 12], felle: [1, 2] },
  rentier: { name: 'Rentier', art: 'das', hp: 14, fleisch: [5, 8], felle: [1, 2] },
};
export const animalAkk = (a) => { const i = ANIMAL_INFO[a.kind]; return `${AKK[i.art] || 'den'} ${i.akk || i.name}`; };
// Greift gerade an (beim Gast: der Gastgeber meldet es als „wütend“, mpdorf.js)
export function animalHostile(a) { return !!(a && !a.dead && (a.angriff || a.wuetend)); }
// Wolf, Bär, Wildschwein, Ur, Wisent, Elch: auch mit der Klinge anzugehen
export function animalWehrhaft(a) { return !!(a && WEHRHAFT[a.kind]); }

const DEER_TARGET = 130, DUCK_TARGET = 80;
// Mehrspieler (mpdorf.js): Beim Gast kommen die Tiere vom Gastgeber; jedes Tier hat dafür eine Kennung
const tierGast = () => !!(G.mp && G.mp.role === 'guest');
let animalSeq = 0;
G.animalKinds = ANIMAL_INFO;

function animalOk(kind, x, y) {
  if (!(x >= 0 && y >= 0)) return false;   // NaN-fest (sonst gälte ein kaputter Punkt für Enten als Wasser)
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

// ---------------------------------------------------------------- Herden
// Alle Tiere einer Herde teilen sich ihren Mittelpunkt (a.home). Er zieht langsam über die Weide oder durch den Wald,
// die Tiere grasen um ihn herum und holen auf, wenn sie zurückbleiben; scheut eines, flieht die ganze Herde. Hoftiere
// ziehen nur um ihre Weide (Grundpunkt bx, by) und stehen bei Nacht dort eng beisammen; Tiere im Pferch, Hühner,
// Hunde, Katzen, Esel und Enten bleiben, wo sie sind (fest).
// Zug je Art: [wie weit der Mittelpunkt vom Grundpunkt wandert (Felder), seine Geschwindigkeit im Verhältnis zum Tier]
const ZUG = { schaf: [7, 0.45], kuh: [6, 0.4], ziege: [8, 0.5], gans: [3.5, 0.45], schwein: [5, 0.45], klepper: [4, 0.35], packpferd: [3, 0.35],
  hirsch: [14, 0.5], reh: [10, 0.5], wildschwein: [12, 0.55], wolf: [26, 0.75], baer: [16, 0.55], luchs: [14, 0.6], fuchs: [12, 0.6], hase: [5, 0.6],
  auerochse: [14, 0.45], wisent: [14, 0.45], elch: [16, 0.5], steinbock: [8, 0.5], gaemse: [10, 0.55], wildpferd: [20, 0.6], rentier: [24, 0.6] };
function neueHerde(kind, home, r, fest) {
  return { herde: true, k: kind, x: home.x, y: home.y, bx: home.x, by: home.y, r, fest: !!(fest || !ZUG[kind]), t: rand(5, 30), ziel: null, eng: 1, zieht: false, flucht: 0 };
}
// Die Herde eines Ortes: Sie bleibt draußen vor den Häusern, wenn ihre Weide draußen liegt
function herdeOrt(list, s) {
  const hm = list.length ? list[0].home : null;
  if (!hm || hm.ox != null) return;
  const cl = s.clear || 4;
  hm.ox = s.x; hm.oy = s.y; hm.ocl = cl; hm.draussen = Math.hypot(hm.bx - s.x, hm.by - s.y) >= cl - 1;
}
// Ein Stück Weg ohne Wasser, Straße oder Haus dazwischen
function wegFrei(kind, x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  for (let i = 1; i < n; i++) if (!animalOk(kind, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false;
  return true;
}
// Wohin der Mittelpunkt als Nächstes zieht: irgendwo im Umkreis des Grundpunkts, im Winter näher am Ort; Schweine
// treibt man im Herbst weiter hinaus in den Wald zur Eichelmast
function herdenZiel(hm, farm, se) {
  const z = ZUG[hm.k], mast = hm.k === 'schwein' && se === 2;
  const R = z[0] * (farm && se === 3 ? 0.6 : mast ? 2 : 1);
  for (let k = 0; k < 8; k++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R;
    const x = hm.bx + Math.cos(a) * r, y = hm.by + Math.sin(a) * r;
    if (!animalOk(hm.k, x, y)) continue;
    if (hm.draussen && Math.hypot(x - hm.ox, y - hm.oy) < hm.ocl - 1) continue;
    if (mast && k < 6 && tileAt(G.world, x, y) !== T.FOREST) continue;
    if (!wegFrei(hm.k, hm.x, hm.y, x, y)) continue;
    return { x, y };
  }
  return null;
}
// Die Mittelpunkte der Herden, bei denen ein Held in der Nähe ist, ziehen weiter: ein Stück, dann eine lange Weile
// grasen. Bei Nacht kommt das Vieh heim auf seine Weide; Wölfe streifen nachts schneller.
let herdenAktiv = new Set();
function herdenZiehen(dt) {
  const h = hourOf(), nacht = h >= 20 || h < 5.5, se = seasonIndex(), dunkel = darkness() > 0.45;
  for (const hm of herdenAktiv) {
    const farm = !!ANIMAL_INFO[hm.k].farm;
    if (farm && nacht) { hm.ziel = { x: hm.bx, y: hm.by }; hm.eng = 0.6; } else hm.eng = 1;
    if (!hm.ziel) {
      hm.zieht = false;
      if ((hm.t -= dt) > 0) continue;
      hm.ziel = herdenZiel(hm, farm, se);
      if (!hm.ziel) { hm.t = rand(3, 8); continue; }
    }
    const dx = hm.ziel.x - hm.x, dy = hm.ziel.y - hm.y, d = Math.hypot(dx, dy);
    const v = ANIMAL_SPEED[hm.k] * ZUG[hm.k][1] * (hm.k === 'wolf' && dunkel ? 1.5 : 1) * dt;
    if (d <= v) { hm.x = hm.ziel.x; hm.y = hm.ziel.y; hm.ziel = null; hm.zieht = false; hm.t = rand(10, 30); continue; }
    hm.x += (dx / d) * v; hm.y += (dy / d) * v; hm.zieht = true;
  }
  herdenAktiv = new Set();
}
// Scheut ein Tier, flieht die ganze Herde mit ihm in dieselbe Richtung (ux, uy); ihr Mittelpunkt springt mit, und
// Wild sucht sich ein Stück weiter einen neuen Einstand
function herdeFlieht(a, ux, uy, weit, dauer) {
  const hm = a.home;
  if (hm.fest) { a.goal = { x: a.x + ux * weit, y: a.y + uy * weit }; a.flee = dauer; a.wait = 0; return; }
  if (G.time > hm.flucht) {
    hm.flucht = G.time + dauer;
    for (const f of [1, 0.6, 0.3]) {
      const x = hm.x + ux * weit * f, y = hm.y + uy * weit * f;
      if (!animalOk(hm.k, x, y)) continue;
      hm.x = x; hm.y = y;
      if (!ANIMAL_INFO[hm.k].farm) { hm.bx += ux * weit * f * 0.6; hm.by += uy * weit * f * 0.6; }
      break;
    }
    hm.ziel = null; hm.zieht = false; hm.t = rand(10, 25);
  }
  for (const b of G.animals) {
    if (b.home !== hm || b.dead || b.angriff || b.flee > 0) continue;
    b.goal = { x: b.x + ux * weit + rand(-0.6, 0.6), y: b.y + uy * weit + rand(-0.6, 0.6) };
    b.flee = dauer * rand(0.85, 1.15); b.wait = 0;
  }
}
// Für die Hirten (life.js): eine Herde des Ortes, die ein Hirte dieser Arten hütet (Schafe und Kühe, Gänse, Schweine,
// Ziegen), am liebsten eine, bei der noch keiner steht
export function herdeFuer(s, arten, v) {
  const da = new Map();
  for (const a of G.animals) if (a.site === s.id && !a.dead && !a.mirror && arten.includes(a.kind)) da.set(a.home, (da.get(a.home) || 0) + 1);
  let best = null, bw = -1e9;
  for (const [hm, n] of da) {
    const h = hm.hueter, belegt = h && h !== v && !h.dead && !h.hidden;
    const w = n - (belegt ? 100 : 0) - (hm.fest ? 5 : 0);
    if (w > bw) { bw = w; best = hm; }
  }
  if (best) best.hueter = v;
  return best;
}
// Im Süden und im Gebirge gibt es viel mehr Ziegen (hofHerden), dort hat jedes Dorf einen Ziegenhirten (life.js)
export const ziegenLand = (realm) => !!SUED[realm];

// fest: im Pferch; home: ein Punkt oder eine schon bestehende Herde, der die neuen Tiere sich anschließen
function addHerd(kind, home, n, r, site = null, farFromPlayer = 0, fest = false) {
  const p0 = G.s && G.s.player, out = [];
  const hm = home.herde ? home : neueHerde(kind, home, r, fest);
  for (let k = 0; k < n; k++) {
    const p = spotNear(hm.x, hm.y, 0, r, kind);
    if (!p) continue;
    if (farFromPlayer && p0 && Math.hypot(p.x - p0.x, p.y - p0.y) < farFromPlayer) continue;
    // tier: kennzeichnet ein Tier für units.js (Hieb und Pfeil auf ein Tier statt auf eine Figur)
    const a = {
      id: ++animalSeq, kind, x: p.x, y: p.y, home: hm, r, site, hp: ANIMAL_INFO[kind].hp,
      goal: null, wait: rand(0, 6), facing: Math.random() < 0.5 ? 1 : -1, anim: rand(0, 10),
      moving: false, v: Math.random(), flee: 0, flash: 0, dead: false, tier: true,
    };
    G.animals.push(a); out.push(a);
  }
  return out;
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
    schaf: pens.length ? { n: pens.reduce((a, q) => a + q.n, 0), pens, r: pens[0].r } : { n: { dorf: 5, halle: 4, abtei: 6, spieler: 3, markt: 3, burg: 2, hof: 3 }[s.type] || 0, rMin: s.clear - 1, rMax: s.clear + 4, r: 1.9 },
    kuh: { n: { dorf: 2, halle: 3, spieler: 2, hof: 1 }[s.type] || 0, rMin: s.clear - 2, rMax: s.clear + 3, r: 1.9 },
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

// Kleine Kampagne (kampagne.js, Jagdlehre): ein paar Stück Wild im Wald nahe x, y (r0 bis r1 Felder entfernt).
// Gibt zurück, ob ein Platz im Wald gefunden wurde.
export function wildBei(kind, x0, y0, r0, r1) {
  if (tierGast() || !G.world) return false;
  const W = G.world;
  for (let k = 0; k < 400; k++) {
    const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0);
    const x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r;
    if (tileAt(W, x, y) !== T.FOREST) continue;
    addHerd(kind, { x, y }, kind === 'hirsch' ? 2 : 3, 5);
    return true;
  }
  return false;
}

// Die kleinen Dörfer in den Lücken (doerfer.js) bekommen ihr Vieh erst, wenn ein Held in die Nähe kommt
// (life.js dorfBeleben), und es verschwindet wieder, wenn alle weit fort sind.
const kleinLeer = (s) => !!s.klein && !(G.kleinVoll && G.kleinVoll.has(s.id));
function siteHerds(s) {
  for (const [kind, h] of Object.entries(farmHerds(s))) {
    if (!h.n) continue;
    if (h.pens) { for (const q of h.pens) addHerd(kind, { x: q.x, y: q.y }, q.n, q.r, s.id, 0, true); continue; }
    const home = h.home || spotNear(s.x, s.y, h.rMin, h.rMax, kind);
    if (home) herdeOrt(addHerd(kind, home, h.n, h.r, s.id), s);
  }
}
export function dorfHerden(s) { if (!tierGast()) siteHerds(s); }
export function dorfHerdenWeg(s) { if (!tierGast()) { G.animals = G.animals.filter((a) => a.site !== s.id); hofDa.delete(s.id); } }

export function spawnAnimals() {
  G.animals = [];
  hofDa.clear(); wildT = 0;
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
  for (const q of castlePastures(s)) addHerd('schaf', { x: q.x, y: q.y }, q.n, q.r, s.id, 0, true);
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
        addHerd(kind, { x: q.x, y: q.y }, 1, q.r, s.id, 12, true);
        continue;
      }
      // Nachwuchs schließt sich der Herde an, die schon da ist
      const home = (have.n ? have.home : null) || h.home || spotNear(s.x, s.y, h.rMin, h.rMax, kind);
      if (home) herdeOrt(addHerd(kind, home, 1, h.r, s.id, 12), s);
    }
  }
}

// ---------------------------------------------------------------- Jagd
export function animalTitle(a) {
  const info = ANIMAL_INFO[a.kind];
  if (animalHostile(a)) return `${info.name} · greift an! Mit Waffe oder Bogen abwehren`;
  if (WEHRHAFT[a.kind]) return `${info.name} · gefährlich · mit Bogen oder Waffe jagen`;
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
  if (AUA[a.kind]) sfxAt(AUA[a.kind], a.x, a.y, 0.8, 26);
  // Ein Tier des Gastgebers (mpdorf.js): Er rechnet den Treffer, die Beute kommt zurück
  if (a.mirror) { if (G.mpAnimalShot) G.mpAnimalShot(a, dmg, shooter); return; }
  if (woundAnimal(a, dmg, shooter, shooter && shooter.st ? shooter : null)) {
    killAnimal(a);
    // Kleine Kampagne: Robert Locksleys Jagdlehre (kampagne.js) zählt, was du und deine Leute erlegen
    if (G.kampagneJagd && shooter && shooter.team === 'player') G.kampagneJagd(a.kind);
  }
}
// Treffer: Flucht vor dem Schützen, oder (Wolf, Bär, Keiler) Angriff auf ihn; wahr, wenn das Tier fällt
function woundAnimal(a, dmg, shooter, ziel = null) {
  a.hp -= dmg;
  if (a.hp <= 0) return true;
  if (WEHRHAFT[a.kind] && ziel && !ziel.dead && a.hp > ANIMAL_INFO[a.kind].hp * (STUR[a.kind] || 0.35) && (a.kind !== 'wolf' || rudelZahl(a) >= 3 || Math.random() < 0.3)
    && (a.angriff || Math.random() < (WEHR_P[a.kind] || 1))) {
    if (!a.angriff || a.angriff.t !== ziel) angreifen(a, ziel, BISSE[a.kind] || 99);
    if (a.kind === 'wolf') rudelMit(a, ziel);
    return false;
  }
  if (WILD[a.kind] || FLUECHTIG[a.kind]) {
    const d = Math.hypot(a.x - shooter.x, a.y - shooter.y) || 0.01;
    if (a.flee <= 0) fluchtLaut(a);
    a.angriff = null; a.flee = 0;
    herdeFlieht(a, (a.x - shooter.x) / d, (a.y - shooter.y) / d, 8, 3);
  }
  return false;
}
// Beim Gastgeber: Ein Gast hat getroffen (mpdorf.js). Fällt das Tier, verschwindet es hier; die Beute bekommt der Gast.
G.hitAnimalFrom = (a, dmg, from, peer) => {
  if (a.dead) return false;
  a.flash = 0.2;
  if (AUA[a.kind]) sfxAt(AUA[a.kind], a.x, a.y, 0.8, 26);
  // Wer geschossen hat, ist hier der Held des Gastes: gegen ihn wendet sich ein Wolf, Bär oder Keiler
  const held = peer ? (G.remoteUnits || []).find((u) => u.rk === 'held' && u.peer === peer && !u.dead) : null;
  if (!woundAnimal(a, dmg, from, held)) return false;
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

// Fällt ein Reiter (units.js unitDown), bleibt sein Pferd: Manchmal ist es mitgetroffen und liegt neben ihm, meist
// scheut es und läuft ein Stück davon. Ein herrenloses Pferd kannst du einfangen (hinreiten oder -gehen): Es kommt in
// dein Gepäck. Wer sich nicht darum kümmert, dem läuft es fort (verschwindet fern vom Helden wie anderes Wild).
const ROSS_TIER = { klepper: 'klepper', zelter: 'klepper', renner: 'klepper', saumpferd: 'packpferd', maultier: 'packpferd', schlachtross: 'schlachtross', kastilier: 'schlachtross', packpferd: 'packpferd' };
const LEDIG_MAX = 24;
G.reiterFaellt = (t, killer) => {
  if (!G.animals || tierGast() || !t.eq || !t.eq.pferd) return;
  const kind = ROSS_TIER[t.eq.pferd] || 'klepper', side = Math.random() < 0.5 ? 1 : -1;
  const x = t.x + 0.7 * side, y = t.y + 0.3;
  const ledig = G.animals.filter((a) => a.ledig).length;
  if (Math.random() < 0.3 || ledig >= LEDIG_MAX) { G.fx.push({ kind: 'kadaver', x, y, animal: kind, facing: side, away: Math.random() < 0.5, t: 0, dur: 25 }); return; }
  let ux = killer ? x - killer.x : side, uy = killer ? y - killer.y : 0.4;
  const d = Math.hypot(ux, uy) || 1; ux /= d; uy /= d;
  const weit = rand(6, 11);
  let ziel = { x: x + ux * weit, y: y + uy * weit };
  if (!animalOk(kind, ziel.x, ziel.y)) ziel = { x, y };
  const a = { id: ++animalSeq, kind, x, y, home: neueHerde(kind, ziel, 2.5, true), r: 2.5, site: null, hp: ANIMAL_INFO[kind].hp,
    goal: ziel, wait: 0, facing: ux >= 0 ? 1 : -1, anim: 0, moving: true, v: Math.random(), flee: 4, flash: 0, dead: false, tier: true,
    lokal: 'wild', ledig: true, item: ITEMS[t.eq.pferd] ? t.eq.pferd : 'klepper', ledigT: G.time };
  G.animals.push(a);
  sfxAt('PFD-006', x, y, 0.8, 30);
};
// Herrenloses Pferd einfangen: wer bis auf gut ein Feld herankommt, während es nicht mehr scheut
function ledigFangen(a, p, d) {
  if (!a.ledig || a.flee > 0 || d > 1.3 || p.dead || G.time - (a.ledigT || 0) < 2) return false;
  G.s.inventory.push(a.item || 'klepper');
  a.dead = true;
  G.animals = G.animals.filter((x) => x !== a);
  log(`Du fängst ein herrenloses Pferd ein (${(ITEMS[a.item] || ITEMS.klepper).name}). Es ist jetzt in deinem Gepäck.`, 'good');
  return true;
}

// Ein Jäger aus dem Dorf erlegt ein Tier: kein Ertrag für dich, nur ein Tier weniger im Wald
export function takeAnimal(a) {
  if (a.dead || a.mirror) return;
  dropAnimal(a, 3);
}

function killAnimal(a) {
  // Hochwild oder Bär erlegt: das Jagdhorn verkündet die Strecke
  if (HOCHWILD[a.kind] || a.kind === 'baer') sfxAt('JAG-001', a.x, a.y, 0.7, 40);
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
  const nichts = !info.fleisch && !info.felle;
  const msg = nichts ? `${info.name} getötet.` : loot.length ? `${info.name} erlegt: ${loot.join(', ')}.` : `${info.name} erlegt, aber du kannst nichts mehr tragen.`;
  log(`${msg}${lost && loot.length ? ` ${lost} bleiben liegen, die Ladung ist voll.` : ''}`, loot.length ? 'good' : nichts ? undefined : 'bad');
  // Folgen
  if (info.farm) {
    const s = G.world.sites.find((x) => x.id === a.site);
    if (s && s.faction) {
      if (nichts) { log(`Die Leute von ${s.name} sind empört über ${a.kind === 'katze' ? 'ihre tote Katze' : 'ihren toten Hund'}.`, 'bad'); changeRep(s.faction, -3); }
      else { log(`Viehdiebstahl! ${s.name} wird das nicht vergessen.`, 'bad'); changeRep(s.faction, -6); }
    }
  } else if (a.kind === 'baer' || a.kind === 'wolf') {
    // Wer einen Bären oder einen Wolf erlegt, von dem erzählt man sich in den Dörfern
    if (a.kind === 'baer') { log('Man wird sich in den Dörfern lange von deinem Bären erzählen.', 'good'); addRenown(3); }
    else if (Math.random() < 0.3) { log('Die Hirten danken dir: ein Wolf weniger.', 'good'); addRenown(1); }
  } else {
    // Ur und Wisent sind seltene Beute, von der man spricht
    if (a.kind === 'auerochse') { log('Ein Ur! Seine Hörner wird man als Trinkhorn fassen, und man wird davon erzählen.', 'good'); addRenown(2); }
    else if (a.kind === 'wisent') { log('Ein Wisent, die Jagd der Fürsten. Man wird davon erzählen.', 'good'); addRenown(2); }
    if (HOCHWILD[a.kind] && !isAlly('normannen') && Math.random() < 0.35) {
      log('Ein Förster hat dich beim Wildern gesehen. Das Hochwild gehört nach dem Forstrecht dem Landesherrn.', 'bad');
      changeRep('normannen', -2);
      if (Math.random() < 0.5) changeRep('waldleute', 1);
    }
  }
}
G.animalReward = animalReward;

// Wie Wild auf Störung reagiert: Hirsche fliehen, wenn du zu nahe kommst
// Tierlaute: Kühe muhen, Schafe blöken, Hühner gackern, und der Hahn kräht (am Morgen viel öfter). Jede Art hat eine
// eigene Pause, damit es nicht durcheinander lärmt; zu hören ist nur, was in der Nähe der Bildmitte ist.
// Hof und Wald: Schweine grunzen, Ziegen meckern, Gänse schnattern, der Esel schreit selten, die Katze maunzt; Wölfe
// heulen nur bei Nacht (weit zu hören), der Fuchs schreit nachts, der Hirsch röhrt im Herbst (Brunft).
// Stimmen nach der Geräuschliste: [Kennung, Häufigkeit je Sekunde, Mindestabstand s]
const VOICE = { kuh: ['HOF-001', 1 / 45, 5], schaf: ['HOF-010', 1 / 35, 3.5], huhn: ['HOF-021', 1 / 40, 4],
  schwein: ['HOF-016', 1 / 30, 4], ziege: ['HOF-015', 1 / 35, 4], gans: ['HOF-028', 1 / 30, 5], esel: ['HOF-032', 1 / 100, 14], katze: ['HOF-041', 1 / 80, 10],
  hund: ['HOF-034', 1 / 70, 8], wildschwein: ['WLD-012', 1 / 30, 5], baer: ['WLD-006', 1 / 50, 9], ente: ['HOF-030', 1 / 45, 6],
  klepper: ['PFD-004', 1 / 70, 8], packpferd: ['PFD-004', 1 / 70, 8], schlachtross: ['PFD-001', 1 / 90, 10],
  auerochse: ['WLD-041', 1 / 70, 10], wisent: ['WLD-042', 1 / 50, 8], wildpferd: ['WLD-046', 1 / 60, 9], rentier: ['WLD-048', 1 / 40, 6] };
// Ab und zu eine andere Stimme derselben Art: Lamm, Kalb, Kuh kaut wieder, Stier, Zicklein, Ziegenbock, Ferkel, Sau im
// Schlamm, Küken, Henne nach dem Legen, Maultier schnaubt, raufende Hunde, Pferd scharrt ([Kennung, Anteil], der Reihe nach)
const VOICE_ALT = { 'HOF-010': [['HOF-011', 0.3]], 'HOF-001': [['HOF-005', 0.15], ['HOF-004', 0.15], ['HOF-006', 0.06]],
  'HOF-015': [['HOF-047', 0.25], ['HOF-049', 0.12]], 'HOF-016': [['HOF-018', 0.2], ['HOF-017', 0.1], ['HOF-020', 0.08]],
  'HOF-021': [['HOF-024', 0.15], ['HOF-022', 0.1]], 'PFD-004': [['PFD-001', 0.3], ['PFD-017', 0.15]],
  'HOF-032': [['HOF-033', 0.35]], 'HOF-034': [['HOF-040', 0.05]] };
const voiceT = {};
function animalVoices(dt) {
  const p = G.s.player, now = G.time;
  const nacht = darkness() > 0.45, herbst = seasonIndex() === 2;
  // Weiter als 60 Felder hört man keines: nur die Tiere in der Nähe eines Helden (naehe.js), es sind Zehntausende
  for (const a of nahListe('tiere', G.animals, 60, G.heroes && G.heroes.length ? G.heroes : [p])) {
    if (a.dead || Math.abs(a.x - p.x) + Math.abs(a.y - p.y) > 60) continue;
    let v = VOICE[a.kind];
    if (a.kind === 'wolf') v = nacht ? [rudelZahl(a) >= 3 ? 'WLD-002' : 'WLD-001', 1 / 40, 10] : null;
    else if (a.kind === 'fuchs') v = nacht ? ['WLD-008', 1 / 90, 14] : null;
    else if (a.kind === 'hirsch') v = herbst ? ['WLD-009', 1 / 50, 9] : null;
    else if (a.kind === 'elch') v = herbst ? ['WLD-043', 1 / 70, 12] : null;
    if (!v) continue;
    const weit = a.kind === 'wolf' ? 60 : a.kind === 'hirsch' ? 45 : 30;
    if (Math.abs(a.x - p.x) + Math.abs(a.y - p.y) > weit) continue;
    // Jeder fünfte „Hahn“ unter den Hühnern kräht, morgens zwischen fünf und acht fast jede Minute
    let kind = v[0], rate = v[1], gap = v[2];
    if (a.kind === 'huhn' && a.v < 0.2) {
      const h = hourOf(), dawn = h >= 5 && h < 8.5;
      kind = 'HOF-025'; rate = dawn ? 1 / 25 : 1 / 160; gap = 8;
    }
    if (Math.random() > rate * dt) continue;
    if (now - (voiceT[kind] || -99) < gap) continue;
    voiceT[kind] = now;
    const alt = VOICE_ALT[kind];
    if (alt) { let w = Math.random(); for (const [k, q] of alt) { if (w < q) { kind = k; break; } w -= q; } }
    // Der Hütehund treibt bellend die Schafe; nachts fallen die anderen Hunde ein oder einer heult den Mond an
    if (kind === 'HOF-034' && a.hirte && a.moving) kind = 'HOF-013';
    else if (kind === 'HOF-034' && nacht) { const w = Math.random(); if (w < 0.25) kind = 'HOF-039'; else if (w < 0.55) kind = 'HOF-036'; }
    const fern = kind === 'HOF-025' || kind === 'WLD-001' || kind === 'WLD-002' || kind === 'WLD-009';
    const laut = kind === 'HOF-025' ? 0.9 : kind === 'WLD-001' || kind === 'WLD-002' ? 0.8 : 0.75;
    sfxAt(kind, a.x, a.y, laut, kind === 'HOF-025' ? 32 : kind === 'WLD-009' ? 45 : fern ? 60 : 22);
  }
}

// Blickrichtung nach einer Bewegung oder zu einem Ziel hin
function tierBlick(a, dx, dy) {
  const sx = dx - dy;
  if (Math.abs(sx) > 0.02) a.facing = sx > 0 ? 1 : -1;
  // vom Betrachter weg (nach oben im Bild) oder auf ihn zu: Rücken- oder Vorderansicht
  if (Math.abs(dx + dy) > 0.02) a.away = dx + dy < 0;
}
// Pause nach einem Gang: Die Katze döst lange, der Hütehund ist ständig unterwegs
function tierPause(a) {
  if (a.hirte) return rand(0.3, 1.5);
  // Zieht die Herde gerade weiter, grasen die Tiere nur kurz
  if (a.home.zieht) return rand(1, 4);
  if (a.kind === 'katze') return rand(6, 20);
  if (a.kind === 'hund' || a.kind === 'hase') return rand(1.5, 6);
  return rand(2, 9);
}

// Rudel (Wölfe) und Rotten (Wildschweine): Zahl der lebenden Mitglieder, einmal je Sekunde gezählt (updateAnimals)
let rudelZ = new Map(), tierZaehlT = -99, tierZaehlL = null;
// Tiere im Angriff: Sie werden gerechnet, auch wenn sie aus der Nähe der Helden geraten
const tierAngreifer = new Set();
function rudelZahl(a) { return a.rudel ? rudelZ.get(a.rudel) || 1 : 1; }
// Das ganze Rudel fällt über dasselbe Ziel her
function rudelMit(a, t) {
  if (!a.rudel) return;
  for (const b of G.animals) if (b !== a && b.rudel === a.rudel && !b.dead && !b.angriff && Math.abs(b.x - a.x) + Math.abs(b.y - a.y) < 20) angreifen(b, t, 99, true);
}
// Angriff auf eine Figur (den Helden, einen Gefährten, beim Gastgeber auch den Helden eines Gastes); n: höchstens so
// viele Bisse, dann trollt sich das Tier
function angreifen(a, t, n = 99, still = false) {
  if (!t || t.dead || a.dead) return;
  a.angriff = { t, bis: G.time + 30, biss: G.time + (STUR[a.kind] ? rand(0.1, 0.25) : rand(0.3, 0.8)), n };
  tierAngreifer.add(a);
  a.flee = 0; a.wait = 0; a.goal = null; a.droh = 0;
  // Wechselt das Tier nur das Ziel (Held, Gefährte, Held), kommen Laut und Meldung nicht jedes Mal wieder
  if (still) return;
  if (!(G.time - a.angriffLaut < 10)) { a.angriffLaut = G.time; sfxAt(ANGRIFF_LAUT[a.kind] || 'WLD-004', a.x, a.y, 0.95, 32); }
  if (t === G.s.player && !(G.time - a.angriffMeld < 10)) {
    a.angriffMeld = G.time;
    log(a.kind === 'wolf' ? (rudelZahl(a) >= 3 ? 'Ein Rudel Wölfe fällt über dich her!' : 'Ein Wolf greift dich an!') : ANGRIFF_TEXT[a.kind] || 'Ein Tier geht auf dich los!', 'bad');
  }
}
// Im Angriff: heran, beißen, und abziehen, wenn das Ziel fort ist, das Tier schwer verwundet ist, das Rudel zur Hälfte
// gefallen ist oder die Bisse aufgebraucht sind. Wahr, solange der Angriff läuft.
function tierAngriff(a, dt) {
  const q = a.angriff, t = q.t, info = ANIMAL_INFO[a.kind];
  const d = t && !t.dead && !t.hidden ? Math.hypot(t.x - a.x, t.y - a.y) : 99;
  const rudelWeg = a.rudel && a.rudel0 >= 3 && rudelZahl(a) * 2 <= a.rudel0;
  if (d > 18 || G.time > q.bis || q.n <= 0 || a.hp < info.hp * (STUR[a.kind] || 0.35) || rudelWeg) {
    a.angriff = null;
    if (d < 18) { const dd = d || 0.01; a.ruheBis = G.time + 60; fluchtLaut(a); herdeFlieht(a, (a.x - t.x) / dd, (a.y - t.y) / dd, 10, 4); }
    return false;
  }
  const reach = GROSS[a.kind] ? 1.0 : 0.85;
  if (d > reach) {
    const v = Math.min((ANGRIFF_V[a.kind] || 2) * dt, d - reach * 0.8);
    const nx = a.x + ((t.x - a.x) / d) * v, ny = a.y + ((t.y - a.y) / d) * v;
    if (animalOk(a.kind, nx, ny)) { a.x = nx; a.y = ny; a.moving = true; a.anim += dt; }
    tierBlick(a, t.x - a.x, t.y - a.y);
  } else {
    tierBlick(a, t.x - a.x, t.y - a.y);
    if (G.time >= q.biss) {
      q.biss = G.time + (BISS_PAUSE[a.kind] || 1.2) * rand(0.85, 1.15);
      q.n--;
      if (G.animalBite) G.animalBite(a, t, info.biss || 3);
    }
  }
  return true;
}
// Wie viele Gefährten und Knechte bei einem Helden sind (gegen ein Gefolge wagt sich kein Rudel)
function begleiter(p) {
  let n = 0;
  for (const u of G.combatants || []) {
    if (u === p || u.dead || Math.abs(u.x - p.x) + Math.abs(u.y - p.y) > 10) continue;
    if (p.team === 'player' ? u.team === 'player' : u.peer && u.peer === p.peer) n++;
  }
  return n;
}
// Wölfe: Ein Rudel ab drei fällt bei Nacht oder im Winter einen an, der zu Fuß und fast allein unterwegs ist; erst
// lauern sie eine Weile in der Nähe
function wolfsHunger(a, p, dt) {
  if (p.mounted || p.dead || p.hidden || (a.ruheBis && G.time < a.ruheBis)) return false;
  if (!(darkness() > 0.45 || seasonIndex() === 3) || rudelZahl(a) < 3) return false;
  if (Math.random() > dt * 0.25) return false;
  return begleiter(p) < 3;
}
// Bär: Kommt man ihm nahe, stellt er sich und brummt; bleibt man, greift er an. Wahr, wenn er angreift.
function baerDroht(a, p, d, dt) {
  if (a.flee > 0 || p.dead || p.hidden) return false;
  if (d < 3.2) {
    a.droh = (a.droh || 0) + dt;
    a.goal = null; a.wait = 0.6;
    tierBlick(a, p.x - a.x, p.y - a.y);
    if (!a.brummT || G.time - a.brummT > 3.5) { a.brummT = G.time; sfxAt('WLD-006', a.x, a.y, 0.95, 28); }
    if (a.droh > 1.8 && d < 2.6) { angreifen(a, p, 4); return true; }
  } else a.droh = Math.max(0, (a.droh || 0) - dt * 0.5);
  return false;
}
// Hofhund: bellt Fremde an (dreimal, dann gibt er Ruhe, bis sie fort sind) und schlägt an, wenn ein Wolf oder Bär naht
function hundWacht(a, p, d) {
  let raeuber = null;
  for (const r of G.tierRaeuber || []) if (Math.abs(r.x - a.x) + Math.abs(r.y - a.y) < 14) { raeuber = r; break; }
  if (d > 10 && !raeuber) { a.bellN = 0; return; }
  const ziel = raeuber || (d < 6 && (a.bellN || 0) < 3 ? p : null);
  if (!ziel || (a.bellT && G.time - a.bellT < rand(2.5, 4.5))) return;
  a.bellT = G.time; a.bellN = (a.bellN || 0) + 1;
  sfxAt(raeuber && Math.random() < 0.4 ? 'HOF-037' : 'HOF-034', a.x, a.y, 0.85, 28);
  a.goal = null; a.wait = 1.2;
  tierBlick(a, ziel.x - a.x, ziel.y - a.y);
}

// Sicherung: Ein Tier ohne gültige Lage (NaN) wird entfernt und einmal ins Protokoll geschrieben, statt später den Ton
// oder die Zeichnung zu stören
let tierLageGemeldet = 0;
function tierLageWeg(kaputt) {
  if (tierLageGemeldet++ < 5 && G.plog) {
    const a = kaputt[0], hm = a.home || {};
    G.plog('warnung', `Tier ohne gültige Lage entfernt (${kaputt.length})`, { art: a.kind, ort: a.site, lokal: a.lokal, ziel: a.goal, herde: { x: hm.x, y: hm.y, bx: hm.bx, by: hm.by, ziel: hm.ziel } });
  }
  const weg = new Set(kaputt);
  G.animals = G.animals.filter((a) => !weg.has(a));
}
export function updateAnimals(dt) {
  animalVoices(dt);
  // Beim Gast gleiten die Tiere des Gastgebers (mpdorf.js); hier nur das Aufblitzen nach einem Treffer und wer angreift
  if (tierGast()) {
    const ang = [];
    for (const a of G.animals) { if (a.flash > 0) a.flash -= dt; if (a.moving) a.anim += dt; if (a.wuetend && !a.dead) ang.push(a); }
    G.tierAngreifer = ang;
    return;
  }
  const heroes = G.heroes || [G.s.player];
  wildUmHelden(dt, heroes);
  const ang = [], raeuber = [];
  // Ohne gültige Lage: am Ende des Durchgangs entfernen (tierLageWeg)
  let kaputt = null;
  // Einmal je Sekunde über alle Tiere (und gleich, wenn eines fort ist): Rudel zählen, ungültige Lagen finden
  if (!(G.time - tierZaehlT < 1 && G.time >= tierZaehlT) || tierZaehlL !== G.animals) {
    tierZaehlT = G.time; tierZaehlL = G.animals;
    const rz = new Map();
    for (const a of G.animals) {
      if (!(Number.isFinite(a.x) && Number.isFinite(a.y))) { (kaputt || (kaputt = [])).push(a); continue; }
      if (a.rudel) rz.set(a.rudel, (rz.get(a.rudel) || 0) + 1);
    }
    rudelZ = rz;
  }
  // Sonst nur die Tiere in der Nähe eines Helden (naehe.js) und die, die gerade angreifen; wer aus der Nähe fällt, steht
  const nahe = nahListe('tiere', G.animals, 60, heroes);
  for (const a of nahRaus('tiere')) a.moving = false;
  let liste = nahe;
  if (tierAngreifer.size) {
    let extra = null;
    for (const a of tierAngreifer) {
      if (!a.angriff || a.dead) { tierAngreifer.delete(a); if (!nahHat('tiere', a)) a.moving = false; continue; }
      if (!nahHat('tiere', a)) (extra || (extra = [])).push(a);
    }
    if (extra) liste = nahe.concat(extra);
  }
  // Bei vielen Helden (Mehrspieler) ein Raster mit Zellen von 55 Feldern: Jedes Tier prüft nur die Helden seiner Zelle
  let HZ = null;
  if (heroes.length > 2) {
    HZ = new Map();
    for (const h of heroes) {
      if (!Number.isFinite(h.x) || !Number.isFinite(h.y)) continue;
      for (let zx = Math.floor((h.x - 55) / 55); zx <= Math.floor((h.x + 55) / 55); zx++) for (let zy = Math.floor((h.y - 55) / 55); zy <= Math.floor((h.y + 55) / 55); zy++) {
        const k = zx * 65536 + zy, l = HZ.get(k);
        if (l) l.push(h); else HZ.set(k, [h]);
      }
    }
  }
  for (const a of liste) {
    if (!(Number.isFinite(a.x) && Number.isFinite(a.y))) { (kaputt || (kaputt = [])).push(a); continue; }
    a.moving = false;
    if (a.flash > 0) a.flash -= dt;
    if (a.angriff) { if (tierAngriff(a, dt)) { ang.push(a); raeuber.push(a); continue; } }
    // Der nächste Held (beim Gastgeber auch die der Gäste): Fern von allen ruht das Tier
    let p = null, pd = 55;
    const hl = HZ ? HZ.get(Math.floor(a.x / 55) * 65536 + Math.floor(a.y / 55)) : heroes;
    if (hl) for (const h of hl) { const m = Math.abs(a.x - h.x) + Math.abs(a.y - h.y); if (m <= pd) { pd = m; p = h; } }
    if (!p) continue;
    // Von außen eingesetzte Tiere (Proben, ältere Stände) bekommen ihre eigene Herde
    const hm = a.home.herde ? a.home : (a.home = neueHerde(a.kind, a.home, a.r, false));
    if (!hm.fest) herdenAktiv.add(hm);
    const d = Math.hypot(a.x - p.x, a.y - p.y) || 0.01;
    if (WILD[a.kind]) {
      if (a.kind === 'wolf' || a.kind === 'baer') raeuber.push(a);
      if (a.kind === 'baer' && baerDroht(a, p, d, dt)) { ang.push(a); continue; }
      if (a.kind === 'wolf' && a.flee <= 0 && d < 10 && wolfsHunger(a, p, dt)) { angreifen(a, p); rudelMit(a, p); ang.push(a); continue; }
      // Ein Wolf schleicht nah heran und knurrt, ehe das Rudel zuschlägt (oder es bleibt beim Knurren)
      if (a.kind === 'wolf' && a.flee <= 0 && d < 7 && !p.hidden && (darkness() > 0.45 || seasonIndex() === 3) && !(G.time - (a.knurrT || -99) < 12) && Math.random() < dt * 0.15) { a.knurrT = G.time; sfxAt('WLD-003', a.x, a.y, 0.85, 24); }
      const sd = (SCHEU[a.kind] || 0) * (p.mounted ? 1.5 : 1);
      if (d < sd && a.flee <= 0) {
        fluchtLaut(a);
        herdeFlieht(a, (a.x - p.x) / d, (a.y - p.y) / d, 7, 2.5);
      }
    } else if (a.kind === 'hund') hundWacht(a, p, d);
    else if (a.kind === 'gans' && d < 2.5 && (!a.zischT || G.time - a.zischT > 4)) {
      // Gänse zischen jeden an, der ihnen zu nahe kommt
      a.zischT = G.time; sfxAt('HOF-029', a.x, a.y, 0.7, 18); a.goal = null; a.wait = 1; tierBlick(a, p.x - a.x, p.y - a.y);
    } else if (a.kind === 'huhn' && d < 1.6 && p.moving && a.flee <= 0) {
      // Wer durch die Hühner läuft, scheucht sie auf
      a.goal = { x: a.x + ((a.x - p.x) / d) * 2.5, y: a.y + ((a.y - p.y) / d) * 2.5 };
      a.flee = 1.5; a.wait = 0;
      fluchtLaut(a);
    }
    if (a.ledig && ledigFangen(a, p, d)) continue;
    if (a.flee > 0) a.flee -= dt;
    pusteHolen(a, dt);
    // Zurückgeblieben: Wer zu weit vom Mittelpunkt seiner Herde steht, holt im schnelleren Schritt auf
    a.eile = 1;
    if (!hm.fest && a.flee <= 0 && Math.abs(a.x - hm.x) + Math.abs(a.y - hm.y) > a.r * 1.8 + 1) {
      a.eile = 1.7;
      if (a.wait > 0.4) a.wait = 0.4;
      if (a.goal && Math.abs(a.goal.x - hm.x) + Math.abs(a.goal.y - hm.y) > a.r * 1.4) a.goal = null;
    }
    if (a.wait > 0) { a.wait -= dt; continue; }
    if (!a.goal) {
      const rr = a.r * hm.eng * (a.eile > 1 ? 0.6 : 1);
      a.goal = { x: hm.x + rand(-rr, rr), y: hm.y + rand(-rr, rr) };
      if (!animalOk(a.kind, a.goal.x, a.goal.y)) { a.goal = null; a.wait = a.eile > 1 ? 0.2 : 1; continue; }
    }
    const dx = a.goal.x - a.x, dy = a.goal.y - a.y, dd = Math.hypot(dx, dy);
    const v = ANIMAL_SPEED[a.kind] * (a.flee > 0 ? fluchtTempo(a, dt) : a.eile * (GEH_TEMPO[a.kind] || 1)) * dt;
    if (dd < 0.08 + v) { a.goal = null; a.wait = tierPause(a); continue; }
    const nx = a.x + (dx / dd) * v, ny = a.y + (dy / dd) * v;
    if (animalOk(a.kind, nx, ny)) {
      a.x = nx; a.y = ny; a.moving = true; a.anim += dt * (a.flee > 0 ? 1 : a.eile);
      tierBlick(a, dx, dy);
    } else { a.goal = null; a.wait = 1; }
  }
  if (kaputt) tierLageWeg(kaputt);
  herdenZiehen(dt);
  // Für units.js (Abwehr) und die Hofhunde
  G.tierAngreifer = ang; G.tierRaeuber = raeuber;
}

// ---------------------------------------------------------------- Wild und Hofleben um die Helden
// Die Karte ist zu groß für einen festen Wildbestand: Alle vier Sekunden bekommt jeder Held, um den zu wenig Wild lebt,
// ein Rudel, eine Rotte oder einen Einzelgänger dazu, außer Sicht (32 bis 50 Felder weit). Was weiter als 130 Felder von
// allen Helden fort ist, verschwindet wieder.
let wildT = 0, rudelSeq = 0;
const WILD_NAH = 55, WILD_ZIEL = 14, LOKAL_WEG = 130;
// Wo um 1190 welche Tiere lebten: Bär und Luchs sind auf den britischen Inseln, an der Nordseeküste, in Dänemark und auf
// Korsika längst ausgerottet, das Wildschwein in Irland; in England gibt es nur noch wenige Wölfe, viele dagegen in
// Schottland, Irland, Skandinavien und im Osten. Bären vor allem im Norden, im Osten und in den Alpen.
const OHNE_BAER = { en: 1, wa: 1, sc: 1, ir: 1, nl: 1, fl: 1, dk: 1, ko: 1 };
const WOLFSLAND = { sc: 1, ir: 1, no: 1, se: 1, pl: 1, pr: 1, hu: 1 };
const BAERENLAND = { no: 1, se: 1, pl: 1, pr: 1, hu: 1, at: 1, ch: 1 };
// Süden und Gebirge: viel mehr Ziegen, Esel auch im Dorf
const SUED = { it: 1, si: 1, ka: 1, le: 1, ar: 1, na: 1, pt: 1, an: 1, ok: 1, ch: 1, at: 1, ko: 1 };
const HERDE_R = { wolf: 5, wildschwein: 4, reh: 6, hirsch: 6, hase: 3, fuchs: 4, baer: 5, luchs: 4,
  auerochse: 5, wisent: 5, elch: 4, steinbock: 4, gaemse: 4, wildpferd: 6, rentier: 6 };
// Seltenes Wild nach Gegend: Ur und Wisent in den Urwäldern im Osten (der Wisent auch noch in Deutschland), der Elch im
// Norden und Osten, Wildpferde auf dem Grasland Polens und Ungarns, Steinbock und Gämse in Alpen und Pyrenäen, das
// Rentier im norwegischen Fjell
const OSTWALD = { pl: 1, pr: 1, hu: 1 };
const ELCHLAND = { pl: 0.6, pr: 0.6, no: 0.8, se: 0.8 };
const GEBIRGE = { at: 1, ch: 1, it: 0.6, ar: 0.8, na: 0.8, ok: 0.6 };
function realmNahe(W, x, y) {
  let realm = null, bd = 1e9;
  for (const s of sitesNear(W, x, y, 160)) { if (!s.realm) continue; const d = Math.abs(s.x - x) + Math.abs(s.y - y); if (d < bd) { bd = d; realm = s.realm; } }
  return realm;
}
function wildArt(W, x, y, t) {
  const realm = realmNahe(W, x, y), winter = seasonIndex() === 3;
  const w = t === T.FOREST ? { reh: 3, hirsch: 2, wildschwein: 2, fuchs: 1.5, hase: 0.5, wolf: 1, baer: 0.5, luchs: 0.4 }
    : t === T.HILLS ? { reh: 1, hirsch: 1, hase: 1.5, fuchs: 1, wolf: 1.1, baer: 0.45, luchs: 0.35 }
      : { hase: 3, fuchs: 1, reh: 0.6, hirsch: 0.3 };
  if (t === T.FOREST) {
    if (OSTWALD[realm]) { w.auerochse = 0.45; w.wisent = 0.7; }
    if (realm === 'de') w.wisent = 0.08;
    if (ELCHLAND[realm]) w.elch = ELCHLAND[realm];
    if (GEBIRGE[realm]) w.gaemse = 0.2 * GEBIRGE[realm];
  } else if (t === T.HILLS) {
    if (GEBIRGE[realm]) { w.steinbock = 0.7 * GEBIRGE[realm]; w.gaemse = 0.9 * GEBIRGE[realm]; }
    if (realm === 'no') w.rentier = 0.8;
    if (realm === 'se') w.rentier = 0.15;
    if (ELCHLAND[realm]) w.elch = 0.3 * ELCHLAND[realm];
  } else if (OSTWALD[realm]) w.wildpferd = 0.8;
  if (OHNE_BAER[realm]) { w.baer = 0; w.luchs = 0; }
  if (realm === 'ir') w.wildschwein = 0;
  if (realm === 'en') { w.wolf = (w.wolf || 0) * 0.15; w.wildschwein = (w.wildschwein || 0) * 0.6; }
  if (realm === 'wa') w.wolf = (w.wolf || 0) * 0.5;
  if (WOLFSLAND[realm]) w.wolf = (w.wolf || 0) * 1.5;
  if (BAERENLAND[realm]) w.baer = (w.baer || 0) * 1.6;
  // Im Winter ziehen die Wölfe näher an die Dörfer, die Bären halten Winterruhe
  if (winter) { w.wolf = (w.wolf || 0) * 1.8; w.baer = (w.baer || 0) * 0.15; }
  let sum = 0;
  for (const k in w) sum += w[k];
  let r = Math.random() * sum;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return null;
}
function rudelGroesse(kind) {
  if (kind === 'wolf') return seasonIndex() === 3 ? randInt(4, 6) : randInt(3, 5);
  if (kind === 'wildschwein') return randInt(3, 6);
  if (kind === 'reh') return randInt(1, 3);
  if (kind === 'hirsch') return randInt(2, 4);
  if (kind === 'hase') return randInt(1, 2);
  if (kind === 'auerochse') return randInt(2, 5);
  if (kind === 'wisent') return randInt(3, 6);
  if (kind === 'elch') return randInt(1, 2);
  if (kind === 'steinbock') return randInt(3, 6);
  if (kind === 'gaemse') return randInt(3, 8);
  if (kind === 'wildpferd') return randInt(4, 8);
  if (kind === 'rentier') return randInt(5, 9);
  return 1;
}
function wildUmHelden(dt, heroes) {
  wildT -= dt;
  if (wildT > 0) return;
  wildT = 4;
  const W = G.world;
  if (!W || !W.N) return;
  const nah = (a, r) => { for (const h of heroes) if (Math.abs(a.x - h.x) + Math.abs(a.y - h.y) < r) return true; return false; };
  let weg = false;
  for (const a of G.animals) if (a.lokal === 'wild' && !a.angriff && !nah(a, LOKAL_WEG)) { a.dead = true; weg = true; }
  if (weg) G.animals = G.animals.filter((a) => !a.dead);
  hofLeben(W, heroes);
  for (const h of heroes) {
    let n = 0;
    for (const a of G.animals) if (a.lokal === 'wild' && Math.abs(a.x - h.x) + Math.abs(a.y - h.y) < WILD_NAH) n++;
    if (n >= WILD_ZIEL) continue;
    for (let k = 0; k < 12; k++) {
      const ang = Math.random() * Math.PI * 2, r = rand(32, 50);
      const x = h.x + Math.cos(ang) * r, y = h.y + Math.sin(ang) * r;
      if (x < 3 || y < 3 || x > W.N - 3 || y > W.N - 3) continue;
      const t = tileAt(W, x, y);
      if (t !== T.FOREST && t !== T.HILLS && t !== T.GRASS && t !== T.FIELD) continue;
      if (!isWalkable(W, x, y, true) || sitesNear(W, x, y, 8).length) continue;
      let zuNah = false;
      for (const o of heroes) if (Math.hypot(o.x - x, o.y - y) < 28) zuNah = true;
      if (zuNah) continue;
      const kind = wildArt(W, x, y, t);
      if (!kind) continue;
      const neu = addHerd(kind, { x, y }, rudelGroesse(kind), HERDE_R[kind] || 5);
      const rid = ++rudelSeq;
      for (const a of neu) { a.lokal = 'wild'; if (neu.length > 1) { a.rudel = rid; a.rudel0 = neu.length; } }
      break;
    }
  }
}

// Hofleben: Hunde, Katzen, Ziegen, Schweine, Gänse und Esel kommen in einen Ort, sobald ein Held auf 60 Felder heran ist,
// und gehen wieder, wenn alle über 130 Felder fort sind
const hofDa = new Map();
function hofHerden(s) {
  const n = (t) => t[s.type] || 0, sued = !!SUED[s.realm];
  return {
    hund: n({ dorf: 1, halle: 2, spieler: 2, burg: 1, hof: 1, markt: 1, stadt: 2, abtei: 1 }),
    katze: n({ dorf: 1, stadt: 2, abtei: 2, halle: 1, markt: 1, hof: 1, spieler: 1 }),
    ziege: n({ dorf: 1, hof: 1, abtei: 1 }) * (sued ? 3 : 1),
    schwein: n({ dorf: 2, hof: 2, stadt: 2, abtei: 2, halle: 2, spieler: 2 }),
    gans: n({ dorf: 2, hof: 2, abtei: 2, halle: 2 }),
    esel: n({ markt: 1, abtei: 1, hof: 1, stadt: 1 }) + (sued && s.type === 'dorf' ? 1 : 0),
  };
}
const HOF_R = { hund: 3, katze: 2.5, ziege: 2.5, schwein: 2, gans: 2.2, esel: 2 };
function hofTiere(s) {
  const cl = s.clear || 4;
  for (const [kind, n0] of Object.entries(hofHerden(s))) {
    let n = n0;
    if (!n) continue;
    const neu = [];
    // Der erste Hund hütet die Schafe des Ortes
    if (kind === 'hund') {
      const sch = G.animals.find((a) => a.kind === 'schaf' && a.site === s.id);
      if (sch) { const h = addHerd('hund', sch.home, 1, sch.r + 1.5, s.id); for (const a of h) a.hirte = true; neu.push(...h); n--; }
    }
    if (n > 0) {
      const home = kind === 'katze' || kind === 'gans' ? spotNear(s.x, s.y, 0.6, Math.max(2, cl * 0.7), kind) : spotNear(s.x, s.y, cl - 1, cl + 3, kind);
      if (home) { const h = addHerd(kind, home, n, HOF_R[kind], s.id); herdeOrt(h, s); neu.push(...h); }
    }
    for (const a of neu) a.lokal = 'hof';
  }
}
function hofLeben(W, heroes) {
  for (const h of heroes) {
    const cand = sitesNear(W, h.x, h.y, 60);
    for (const f of W.farms || []) if (Math.abs(f.x - h.x) < 60 && Math.abs(f.y - h.y) < 60) cand.push(f);
    for (const s of cand) {
      if (hofDa.has(s.id) || kleinLeer(s)) continue;
      hofDa.set(s.id, s);
      hofTiere(s);
    }
  }
  const fort = [];
  for (const [id, s] of hofDa) {
    let nah = false;
    for (const h of heroes) if (Math.abs(s.x - h.x) + Math.abs(s.y - h.y) < LOKAL_WEG) { nah = true; break; }
    if (!nah) { fort.push(id); hofDa.delete(id); }
  }
  if (fort.length) { const f = new Set(fort); G.animals = G.animals.filter((a) => !(a.lokal === 'hof' && f.has(a.site))); }
}

