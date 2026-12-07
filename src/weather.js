// Wetter: Wolken, Regen, Gewitter, Nebel und Schneefall je nach Jahreszeit. Schnee bleibt liegen und taut
// nach und nach wieder. So gehen die Jahreszeiten fließend ineinander über: Der Winter beginnt
// grau und kahl, der erste Schnee bleibt in Flecken liegen, im Frühling taut er im Regen weg.

import { G, log } from './state.js';
import { DAY_LEN, DAYS_PER_SEASON } from './data.js';
import { seasonIndex, hourOf, yearOf } from './sim.js';
import { rand } from './rng.js';
import { sfxFern } from './audio.js';
import { screenToWorld } from './iso.js';
import { siteHouses, standing, igniteHouse } from './dynamics.js';
import { winterKaelte } from './boden.js';

// Das Wetter gilt für die ganze Karte (im Mehrspieler für alle gleich), aber nicht jede Gegend kennt Schnee: Im warmen
// Süden (Mittelmeerzone, boden.js) fällt statt Schnee Regen und kein Dach wird weiß, außer hoch im Gebirge. Wie
// winterlich es ist, richtet sich nach der Stelle, auf die man gerade schaut (Mitte des Bildes); die Schneedecke selbst
// (G.s.snow) wächst und taut für den kalten Norden. Der Boden prüft jedes Feld selbst (render.js, schneefreiAt).
let kalt = 1, kaltReal = 0, winterHier = true;
export function kaltHier() {
  const now = performance.now();
  if (now - kaltReal < 250) return kalt;
  kaltReal = now;
  const W = G.world;
  if (!W || !W.elev || !G.view || !G.cam || !G.view.w) return kalt;
  const c = screenToWorld(G.view.w / 2, G.view.h / 2, G.cam, G.view.w, G.view.h);
  if (Number.isFinite(c.x) && Number.isFinite(c.y)) kalt = winterKaelte(W, c.x, c.y);
  // Mit etwas Spielraum, damit am Rand der Zone nichts hin und her springt
  if (winterHier && kalt < 0.4) winterHier = false;
  else if (!winterHier && kalt > 0.6) winterHier = true;
  return kalt;
}
// Schneit es hier, und tragen Dächer und Bäume hier Schnee?
export function schneeHier() { kaltHier(); return winterHier; }

export const WEATHER_NAME = { klar: '', wolken: 'bewölkt', regen: 'Regen', gewitter: 'Gewitter', schnee: 'Schneefall', nebel: 'Nebel' };

const absHours = () => G.s.day * 24 + (G.s.time / DAY_LEN) * 24;
const dayInSeason = () => (G.s.day - 1) % DAYS_PER_SEASON;

function chooseWeather() {
  const se = seasonIndex(), d = dayInSeason(), h = hourOf();
  let table;
  // Im Frühling schneit es nicht mehr (das Spiel beginnt am ersten Frühlingstag); Schnee vom Winter taut nur noch weg
  if (se === 0) table = { klar: 4, wolken: 3, regen: d < 2 ? 4 : 2.5, nebel: h < 10 ? 1.4 : 0, gewitter: d >= 4 && h >= 12 ? 0.5 : 0 };
  else if (se === 1) table = { klar: 7, wolken: 2, regen: 1.5, nebel: 0, gewitter: h >= 12 && h < 21 ? 1.4 : 0.35 };
  else if (se === 2) table = { klar: 3, wolken: 3, regen: 3.4, nebel: h < 11 ? 2 : 0.4, schnee: d >= 4 ? 1.2 : 0, gewitter: d < 2 && h >= 11 ? 0.5 : 0 };
  else table = { klar: 3, wolken: 2.5, schnee: d === 0 ? 1.4 : 4, regen: d === DAYS_PER_SEASON - 1 ? 1.2 : 0.3, nebel: 0.6 };
  let sum = 0;
  for (const v of Object.values(table)) sum += v;
  let r = Math.random() * sum;
  for (const [k, v] of Object.entries(table)) { r -= v; if (r <= 0) return k; }
  return 'klar';
}

export function initWeather() {
  if (!G.s.weather) G.s.weather = { kind: 'klar', int: 0.5, until: absHours() + rand(3, 8) };
  if (G.s.snow === undefined) G.s.snow = seasonIndex() === 3 ? 0.5 : 0;
  if (G.s.ice === undefined) G.s.ice = seasonIndex() === 3 && G.s.snow >= 0.5 ? 0.6 : 0;
  if (G.world) G.world.frozen = (G.s.ice || 0) >= ICE_HOLDS;
}

function change(w) {
  const prev = w.kind;
  w.kind = chooseWeather();
  w.int = rand(0.35, 1);
  w.until = absHours() + rand(3, 10);
  // Ein Gewitter ist heftig und kurz
  if (w.kind === 'gewitter') { w.int = rand(0.75, 1); w.until = absHours() + rand(1.5, 3.5); w.haus = 0; }
  windZiel(w);
  if (w.kind === prev) return;
  const p = G.s, kind = weatherKind();
  if (prev === 'gewitter' && Math.random() < 0.5) log('Das Gewitter zieht ab, der Donner wird leiser.');
  if (kind === 'schnee' && (p.snow || 0) < 0.05) log(seasonIndex() === 3 ? 'Es schneit. Der erste Schnee bleibt liegen.' : 'Ein paar Schneeflocken fallen.', 'gold');
  else if (kind === 'gewitter') log('Ein Gewitter zieht auf! Schwarze Wolken, Wind und die ersten schweren Tropfen.', 'gold');
  else if (kind === 'regen' && Math.random() < 0.3) log(w.int > 0.75 ? 'Ein Wolkenbruch! Es schüttet wie aus Eimern.' : 'Es fängt an zu regnen.');
  else if (kind === 'nebel' && Math.random() < 0.3) log('Nebel zieht auf.');
}

// ---------------------------------------------------------------- Wind
// Der Wind gehört zum Wetter (w.wind, mit dem Wetter für alle Mitspieler gleich): dir ist die Richtung, in die er weht
// (Bogenmaß auf der Karte: 0 nach Osten, π/2 nach Süden), str die Stärke von 0 (Flaute) bis 1 (Sturm). Über Europa
// wehen meist Westwinde aus West bis Südwest; im Gewitter stürmt es, bei Nebel und an klaren Tagen fällt oft Flaute ein.
// Richtung und Stärke laufen dem Ziel des Wetters langsam nach, so dreht und frischt der Wind über Stunden.
export const WIND_STUFEN = [[0.08, 'Flaute'], [0.3, 'schwacher Wind'], [0.55, 'frischer Wind'], [0.8, 'starker Wind'], [9, 'Sturm']];
const WIND_HER = ['Westwind', 'Nordwestwind', 'Nordwind', 'Nordostwind', 'Ostwind', 'Südostwind', 'Südwind', 'Südwestwind'];
function windZiel(w) {
  const wi = w.wind || (w.wind = { dir: rand(-0.7, 0.5), str: rand(0.25, 0.55) });
  const k = w.kind;
  // Meist aus Westen bis Südwesten (weht nach Osten bis Nordosten), selten aus Norden oder Osten
  const r = Math.random();
  wi.sollDir = r < 0.62 ? rand(-0.9, 0.25) : r < 0.8 ? rand(0.25, 1.4) : r < 0.92 ? rand(2.4, 3.6) : rand(-2.2, -0.9);
  if (k === 'gewitter') wi.sollDir = rand(-0.2, 0.8);
  wi.soll = k === 'gewitter' ? rand(0.82, 1) : k === 'nebel' ? rand(0, 0.06) : k === 'regen' ? rand(0.35, 0.75) : k === 'schnee' ? rand(0.25, 0.65)
    : k === 'wolken' ? rand(0.2, 0.65) : Math.random() < 0.3 ? rand(0, 0.07) : rand(0.15, 0.55);
}
function windStep(w, dh) {
  if (!w.wind || w.wind.soll === undefined) windZiel(w);
  const wi = w.wind, a = Math.min(1, dh * 0.6);
  let d = wi.sollDir - wi.dir;
  while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  wi.dir += d * Math.min(1, dh * 0.25) + (Math.random() - 0.5) * 0.4 * Math.min(1, dh);
  if (wi.dir > Math.PI) wi.dir -= Math.PI * 2; else if (wi.dir < -Math.PI) wi.dir += Math.PI * 2;
  wi.str = Math.max(0, Math.min(1, wi.str + (wi.soll - wi.str) * a + (Math.random() - 0.5) * 0.08 * Math.min(1, dh)));
}
// Wind jetzt: { dir, str } (ohne Wetterstand: leichter Westwind)
export function windNow() { const wi = G.s && G.s.weather && G.s.weather.wind; return wi ? { dir: wi.dir, str: wi.str } : { dir: 0, str: 0.3 }; }
export function windStufe(str = windNow().str) { return WIND_STUFEN.find(([g]) => str < g)[1]; }
// Woher der Wind kommt, als Name (Westwind kommt aus Westen; auf der Karte ist Norden -y)
export function windName(dir = windNow().dir) {
  const a = Math.PI - Math.atan2(Math.sin(dir), -Math.cos(dir));   // Herkunft, im Uhrzeigersinn von Westen gezählt
  return WIND_HER[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

// Segeln und Rudern: Anteil der Höchstfahrt eines Schiffs auf Kurs h (Bogenmaß auf der Karte) bei diesem Wind.
// th = Winkel zwischen Kurs und Windrichtung (0 = Wind von achtern, π = Wind von vorn). Ein Rahsegel (Knorr, Kogge,
// Langschiff) läuft vor dem Wind am besten und kommt kaum höher als quer zum Wind; das Lateinersegel des Südens (Busse,
// Galeere) kann etwas höher an den Wind. Ohne Segelwind greift die Mannschaft zu den Riemen (ruder = Anteil der
// Höchstfahrt unter Riemen): Ruderschiffe kommen so gut voran, schwere Segler nur sehr langsam, gegen den Wind langsamer.
const SEGEL_POLAR = {
  rah: [[0, 0.95], [0.8, 1], [1.6, 0.82], [1.95, 0.4], [2.15, 0]],
  latein: [[0, 0.82], [0.8, 0.95], [1.6, 0.95], [2.1, 0.45], [2.4, 0]],
};
function segelPolar(rigg, th) {
  const P = SEGEL_POLAR[rigg] || SEGEL_POLAR.rah;
  for (let k = 1; k < P.length; k++) if (th <= P[k][0]) { const [a, va] = P[k - 1], [b, vb] = P[k]; return va + (vb - va) * (th - a) / (b - a); }
  return 0;
}
export function segelFahrt(h, rigg = 'rah', ruder = 0.15) {
  const wd = windNow();
  let th = Math.abs(h - wd.dir) % (Math.PI * 2);
  if (th > Math.PI) th = Math.PI * 2 - th;
  // Segelkraft: bei Flaute nichts, bei frischem Wind volle Fahrt, im Sturm etwas mehr
  const kraft = wd.str < 0.08 ? 0 : Math.min(1.2, (wd.str - 0.04) / 0.46);
  const sv = segelPolar(rigg, th) * kraft, rv = ruder * (1 - 0.6 * wd.str * Math.max(0, -Math.cos(th)));
  return sv >= rv ? { f: sv, segel: true } : { f: rv, segel: false };
}

// Stündlich weiter: Schneedecke wächst bei Schneefall und schmilzt sonst je nach Jahreszeit
function advance(dh) {
  const w = G.s.weather;
  if (absHours() >= w.until) change(w);
  windStep(w, dh);
  const se = seasonIndex(), h = hourOf();
  const before = G.s.snow || 0;
  if (w.kind === 'schnee') G.s.snow = Math.min(1, before + dh * 0.085 * w.int);
  else {
    let melt = [0.05, 0.3, 0.035, 0.004][se];
    if (w.kind === 'regen' || w.kind === 'gewitter') melt *= 2.2;
    if (w.kind === 'klar' && h > 10 && h < 16) melt *= 1.4;
    G.s.snow = Math.max(0, before - dh * melt);
  }
  if (before >= 0.3 && G.s.snow < 0.3 && se === 0 && G.s.flags.thaw !== yearOf() && schneeHier()) { G.s.flags.thaw = yearOf(); log('Tauwetter: Der Schnee schmilzt, die Bäche schwellen an.', 'gold'); }
  // Eis auf Flüssen und Seen: wächst bei Frost im Winter (in drei, vier Tagen trägt es), Regen und Frühling tauen es.
  // Ab einer halben Eisdecke trägt es Mensch und Pferd (world.js, W.frozen)
  const ice0 = G.s.ice || 0;
  if (se === 3) G.s.ice = Math.max(0, Math.min(1, ice0 + dh * (w.kind === 'regen' || w.kind === 'gewitter' ? -0.03 : w.kind === 'schnee' ? 0.018 : (h < 8 || h > 18 ? 0.016 : 0.008))));
  else G.s.ice = Math.max(0, ice0 - dh * (se === 0 ? 0.03 : 0.2));
  syncIce();
}
// Die Welt kennt den Frost: zugefrorene Flüsse tragen; wer beim Tauwetter auf dem Eis steht, rettet sich ans Ufer
const ICE_HOLDS = 0.5;
G.syncIce = () => syncIce();
export function syncIce() {
  const W = G.world;
  if (!W || !G.s) return;
  const frozen = (G.s.ice || 0) >= ICE_HOLDS;
  if (!!W.frozen === frozen) return;
  W.frozen = frozen;
  if (frozen) log(schneeHier() ? 'Die Flüsse sind zugefroren! Das Eis trägt jetzt Mensch und Pferd, nur das Meer bleibt offen.' : 'Aus dem Norden kommt Kunde: Dort sind die Flüsse zugefroren. Hier im Süden fließen sie weiter.', 'gold');
  else { log('Das Eis auf den Flüssen bricht auf. Wer jetzt noch drüber will, braucht eine Brücke, eine Furt oder ein Boot.', 'info'); if (G.onThaw) G.onThaw(); }
}

export function updateWeather(dt) {
  if (!G.s.weather) initWeather();
  advance((dt / DAY_LEN) * 24);
  updateGewitter();
}

// Gewitter: Blitze in unregelmäßigen Abständen, der Donner folgt je nach Entfernung später (Schall ist langsamer
// als Licht). Gezählt wird in echter Zeit, damit der Zeitraffer kein Dauerfeuer macht. Blitz und Donner sind nur
// Bild und Klang, jeder Rechner hat seine eigenen; ein naher Blitz kann ein Dach in Brand setzen, das aber nur beim
// Gastgeber (oder allein), denn der Schaden gehört zur gemeinsamen Welt. render.js zeichnet Schein und Strahl.
export const blitzLage = { t: -99, stark: 0, x: 0.5, wx: null, wy: null, seed: 1 };
let blitzT = 3, blitzReal = 0;
const donnerQ = [];
export function updateGewitter() {
  const now = performance.now() / 1000;
  const rdt = Math.min(0.25, Math.max(0, now - (blitzReal || now)));
  blitzReal = now;
  for (let i = donnerQ.length - 1; i >= 0; i--) {
    const d = donnerQ[i];
    if (now < d.at) continue;
    donnerQ.splice(i, 1);
    sfxFern('NAT-027', d.vol, d.fern, (Math.random() - 0.5) * 0.6);
  }
  if (weatherKind() !== 'gewitter') { blitzT = Math.max(blitzT, 3); return; }
  blitzT -= rdt;
  if (blitzT > 0) return;
  const w = G.s.weather;
  blitzT = rand(5, 16) / (0.6 + 0.4 * w.int);
  const r = Math.random(), nah = r < 0.22, mittel = !nah && r < 0.6;
  Object.assign(blitzLage, { t: now, stark: nah ? 1 : mittel ? 0.6 : 0.3, x: rand(0.12, 0.88), wx: null, wy: null, seed: Math.floor(Math.random() * 1e6) + 1 });
  if (nah) blitzEinschlag(w);
  donnerQ.push({ at: now + (nah ? rand(0.1, 0.45) : mittel ? rand(1.2, 2.8) : rand(3.5, 6.5)), vol: nah ? 1 : mittel ? 0.75 : 0.5, fern: nah ? 0.1 : mittel ? 0.45 : 0.85 });
}
// Höchstens ein Einschlag je Gewitter, in ein Haus nahe der Bildmitte
function blitzEinschlag(w) {
  if ((G.mp && G.mp.role === 'guest') || w.haus || G.siege || G.raid || !G.world || !G.view || Math.random() > 0.15) return;
  const c = screenToWorld(G.view.w / 2, G.view.h / 2, G.cam, G.view.w, G.view.h);
  const cand = [];
  for (const s of G.world.sites) {
    if (s.type === 'spieler' || Math.abs(s.x - c.x) > 26 || Math.abs(s.y - c.y) > 26) continue;
    for (const b of siteHouses(s.id)) if (standing(b) && !b.tavern && !(b.fire > G.time) && Math.hypot(b.x - c.x, b.y - c.y) < 18) cand.push([b, s]);
  }
  if (!cand.length) return;
  const [b, s] = cand[Math.floor(Math.random() * cand.length)];
  w.haus = 1;
  igniteHouse(b, rand(30, 50));
  blitzLage.wx = b.x; blitzLage.wy = b.y;
  log(`Ein Blitz fährt in ein Dach in ${s.name}! Trotz des Regens schlagen Flammen hoch.`, 'bad');
}
// Für Tests: sofort einen Blitz (nah = mit Strahl und Einschlagchance)
export function blitzJetzt() { blitzT = 0; return blitzLage.t; }

// Für Zeitsprünge (Rasten, Übernachten): in Stundenschritten
export function passWeather(hours) {
  if (!G.s.weather) initWeather();
  for (let k = 0; k < hours; k++) advance(1);
}

// Schneedecke in Stufen (0, ¼, ½, ¾, 1): Das Gelände wird nur bei einer neuen Stufe neu gemalt
export function snowLevel() { return Math.round((G.s.snow || 0) * 4) / 4; }

// Aussehen der Landschaft: 0 Frühling, 1 Sommer, 2 Herbst, 3 verschneit, 4 kahler Winter ohne Schnee
export function lookSeason() {
  const lv = snowLevel(), se = seasonIndex();
  if (lv >= 0.75) return 3;
  return se === 3 ? 4 : se;
}

// Aussehen der Dinge an der Stelle, auf die man schaut (Häuser, Burgen, Zäune): Im Süden bleibt der Winter kahl
export function objSeason() {
  const l = lookSeason();
  return l === 3 && !schneeHier() ? 4 : l;
}
// Schneedecke auf den Dingen hier (für das Weißen der Farben)
export function snowHier() { return schneeHier() ? snowLevel() : 0; }

// Bäume tragen schon ab der halben Schneedecke Schnee
export function treeSeason() {
  const lv = snowLevel(), se = seasonIndex();
  if (lv >= 0.5) return 3;
  return se === 3 ? 4 : se;
}

export function precip() {
  const w = G.s && G.s.weather;
  return w && (w.kind === 'regen' || w.kind === 'gewitter' || w.kind === 'schnee') ? w.int : 0;
}
// Regen fällt (auch im Gewitter)
export function regnetEs() { const k = weatherKind(); return k === 'regen' || k === 'gewitter'; }

// Wetter hier: Im warmen Süden regnet es, wo es im Norden schneit
export function weatherKind() {
  const k = (G.s && G.s.weather && G.s.weather.kind) || 'klar';
  return k === 'schnee' && !schneeHier() ? 'regen' : k;
}
