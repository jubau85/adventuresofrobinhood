// Galgen und Hinrichtungen: Wer beim Wildern oder Stehlen erwischt wird, hängt. Vor Burgen,
// Städten und Marktflecken steht ein Galgen. Die Wachen führen den Verurteilten hinaus, das Urteil
// wird verlesen, der Priester betet, das Volk schaut zu. Danach wird der Tote begraben.
// Wer den Mut hat, schneidet ihn vorher los, und die Wachen greifen an.

import { G, log } from './state.js';
import { T, dirText, MAP_K } from './data.js';
import { rand, randInt, pick } from './rng.js';
import { isWalkable, landAt } from './world.js';
import { hourOf, passHours } from './sim.js';
import { makeVillager, graveSlot, graveCount } from './life.js';
import { trachtOf } from './trachten.js';
import { ortHalter, halterName } from './lehen.js';
import { herrById } from './herren.js';
import { makeNpc, spawnGroup, rebuildUnits, chaseTo, partyMembers } from './units.js';
import { isoX, isoY } from './iso.js';
import { changeRep, addRenown } from './politics.js';
import { DEFENDER_NPC, countDead, nearestCemeterySite } from './siege.js';
import { isBlighted } from './dynamics.js';
import { freedToCamp } from './camps.js';
import { sfxAt } from './audio.js';

const GALLOWS_TYPES = { burg: 1, stadt: 1, markt: 1 };
const CRIMES = [['Wilderei im Bannforst', 'Wilderer'], ['Diebstahl', 'Dieb'], ['Viehdiebstahl', 'Viehdieb'], ['Straßenraub', 'Wegelagerer']];
const LAST = ['Ich bin unschuldig!', 'Es war doch nur ein Hase …', 'Sagt meiner Frau, dass ich sie liebe.', 'Gott vergebe euch allen.', 'Meine Kinder hatten Hunger!'];

// ---------------------------------------------------------------- Namen der Verurteilten
// Einfache Leute aus der Gegend: Rufname wie um 1190 üblich, dazu ein Beiname nach Handwerk, Haar oder Gestalt,
// nach dem Vater oder nach dem Dorf, aus dem er kommt. In Ungarn steht der Beiname vorn.
const VU_NAMEN = {
  en: { m: ['Wat', 'Hob', 'Dickon', 'Hal', 'Gib', 'Jack', 'Ned', 'Wilkin', 'Hodge', 'Perkin', 'Simkin', 'Watkin', 'Hamo', 'Osbert', 'Godric', 'Edric', 'Alric', 'Wulfric'],
    b: ['Carter', 'Tanner', 'Fletcher', 'Miller', 'Smith', 'Webbe', 'Thatcher', 'Cooper', 'Shepherd', 'Fowler', 'Bakere', 'atte Welle', 'atte Wode', 'Brown', 'Short', 'Longe', 'Swift'] },
  wa: { m: ['Ieuan', 'Madog', 'Rhys', 'Gwilym', 'Hywel', 'Cadwgan', 'Einion', 'Llywarch', 'Iorwerth', 'Goronwy', 'Meurig', 'Tudur'],
    b: ['Goch', 'Fychan', 'Llwyd', 'Du', 'Bach', 'Hir'], pat: 'ap' },
  gael: { m: ['Donnchad', 'Cathal', 'Áed', 'Fáelán', 'Gilla Pátraic', 'Muiredach', 'Flann', 'Niall', 'Conall', 'Fergal', 'Dubgall', 'Somairle', 'Fearchar', 'Gille Brigde'],
    b: ['Ruad', 'Dub', 'Bec', 'Mór', 'Cáech', 'Bacach'], pat: 'mac' },
  fr: { m: ['Gautier', 'Jehan', 'Huon', 'Garin', 'Thibaut', 'Perrin', 'Colin', 'Guiot', 'Renier', 'Aubert', 'Gervais', 'Hamon', 'Osmont', 'Raoul', 'Godefroy', 'Robin'],
    b: ['le Meunier', 'le Fèvre', 'le Charron', 'le Tonnelier', 'le Roux', 'le Bossu', 'Boulanger', 'Pastourel', 'le Cordier', 'de la Fosse', 'Malet', 'le Grant', 'Petit', 'le Tondu'] },
  ok: { m: ['Peire', 'Bernat', 'Arnaut', 'Guilhem', 'Ramon', 'Pons', 'Bertran', 'Uc', 'Esteve', 'Folquet', 'Isarn', 'Aimeric'],
    b: ['Faure', 'Molinier', 'Teissier', 'Pastre', 'de la Font', 'del Pech', 'Rossel', 'Barrau', 'Sabatier', 'Calvet'] },
  nl: { m: ['Wouter', 'Lambert', 'Boudewijn', 'Clais', 'Jan', 'Gerrit', 'Dirk', 'Willem', 'Hughe', 'Wenemar', 'Folpert', 'Gillis'],
    b: ['de Smet', 'de Visscher', 'de Backere', 'de Wevere', 'de Molenare', 'de Vos', 'de Rode', 'van den Dijke', 'de Lange', 'de Cuper'] },
  de: { m: ['Hensel', 'Kunz', 'Heinz', 'Ulrich', 'Dietrich', 'Lutz', 'Rüdiger', 'Seyfried', 'Eberhard', 'Wolfram', 'Hartmut', 'Gerold', 'Ortwin', 'Otte', 'Walther', 'Volkmar'],
    b: ['Weber', 'Müller', 'Schmied', 'Gerber', 'Fischer', 'Wagner', 'Hirte', 'Köhler', 'Zimmermann', 'der Lange', 'Rotbart', 'Krummbein', 'vom Bach', 'am Steg', 'Schwarz', 'Kahlkopf'] },
  dk: { m: ['Toke', 'Asser', 'Gunne', 'Ketil', 'Thorkil', 'Sven', 'Ulf', 'Bo', 'Gorm', 'Eskil', 'Tyge', 'Aage'], b: ['Hvide', 'Skjalm', 'Bonde', 'Ræv', 'Lange', 'Smed'], pat: 'søn' },
  sv: { m: ['Gunnar', 'Ketil', 'Torsten', 'Orm', 'Halvard', 'Sigurd', 'Eskil', 'Sune', 'Ulf', 'Holmger', 'Toste', 'Tord'], b: ['Smed', 'Bonde', 'Lange', 'Rød', 'Hvite', 'Skalle'], pat: 'sson' },
  pl: { m: ['Bogusz', 'Mszczuj', 'Sieciech', 'Dobiesław', 'Wojsław', 'Bolko', 'Sobiesław', 'Żyrosław', 'Mirosz', 'Radost', 'Przybysław', 'Gniewomir', 'Jaksa', 'Stojgniew', 'Wszebor', 'Dzierżek'],
    b: ['Kowal', 'Rybak', 'Łysy', 'Kulawy', 'Rudy', 'Młynarz', 'Bartnik', 'Garbarz', 'Smolarz', 'Kmieć', 'Wilk', 'Sowa'] },
  pr: { m: ['Glande', 'Monte', 'Nalube', 'Kodrune', 'Sambor', 'Warpode', 'Tawtil', 'Kante', 'Diwan', 'Pomande', 'Swirtil', 'Sclode'],
    b: ['der Lange', 'der Rote', 'Krummbein', 'der Stumme', 'Bärenfell', 'der Fischer'] },
  hu: { m: ['Csépán', 'Örs', 'Vata', 'Ugrin', 'Bodó', 'Pósa', 'Botond', 'Keve', 'Fülöp', 'Miklós', 'Lőrinc', 'Benedek', 'Pál', 'Tamás', 'Csima', 'Kocsárd'],
    b: ['Kovács', 'Halász', 'Molnár', 'Szabó', 'Fazekas', 'Vörös', 'Fekete', 'Kis', 'Nagy', 'Sánta', 'Csonka', 'Vadász'], vor: true },
  hr: { m: ['Dragoš', 'Radoslav', 'Bogdan', 'Hrvoje', 'Desimir', 'Stjepan', 'Miroslav', 'Budislav', 'Dobroslav', 'Vukas'], b: ['Kovač', 'Ribar', 'Crni', 'Mali', 'Mlinar', 'Kosac'] },
  it: { m: ['Cecco', 'Bindo', 'Gherardo', 'Lapo', 'Nuccio', 'Vanni', 'Puccio', 'Ciolo', 'Meo', 'Dino', 'Tano', 'Guido', 'Bonaccorso', 'Ugolino', 'Rinaldo'],
    b: ['il Mugnaio', 'Ferraio', 'Tessitore', 'il Rosso', 'lo Zoppo', 'Pescatore', 'del Ponte', 'Sarto', 'Calzolaio', 'Malpelo', 'Bracco', 'Gambacorta'] },
  maur: { m: ['Yusuf', 'Ali', 'Hasan', 'Umar', 'Said', 'Ibrahim', 'Musa', 'Abd Allah', 'Ahmad', 'Khalaf', 'Marwan', 'Utman'], b: ['al-Haddad', 'al-Sabbagh', 'al-Fakhkhar', 'al-Najjar', 'al-Khayyat', 'al-Attar'], pat: 'ibn' },
  ka: { m: ['Pero', 'Domingo', 'Martín', 'Sancho', 'Gil', 'Munio', 'Diego', 'Juan', 'Vela', 'Fortún', 'Nuño', 'Esteban'],
    b: ['Pérez', 'Martínez', 'Sánchez', 'Muñoz', 'Díaz', 'Núñez', 'Fernández', 'Domínguez', 'Gómez', 'el Herrero', 'el Molinero', 'Zapatero', 'el Rojo', 'de la Puente'] },
  na: { m: ['Íñigo', 'García', 'Fortún', 'Jimeno', 'Lope', 'Sancho', 'Aznar', 'Eneco', 'Ochoa', 'Semén'], b: ['López', 'Garcés', 'Jiménez', 'Aznárez', 'Íñiguez', 'Ortiz', 'de Echarri', 'el Pastor'] },
  ca: { m: ['Pere', 'Bernat', 'Guillem', 'Arnau', 'Ramon', 'Berenguer', 'Bonanat', 'Jaume', 'Ponç', 'Galceran'], b: ['Ferrer', 'Moliner', 'Teixidor', 'Pastor', 'Fuster', 'Sabater', 'Roig', 'de la Font', 'Mas', 'Vidal'] },
  pt: { m: ['Pêro', 'Mem', 'Soeiro', 'Paio', 'Gonçalo', 'Martim', 'Vasco', 'Lourenço', 'Estêvão', 'Fernão'], b: ['Peres', 'Mendes', 'Soares', 'Pais', 'Gonçalves', 'Martins', 'Fernandes', 'o Ferreiro', 'o Moleiro'] },
};
const VU_REICH = { en: 'en', sc: 'en', wa: 'wa', ir: 'gael', nd: 'fr', fr: 'fr', aq: 'fr', ok: 'ok', fl: 'nl', nl: 'nl', rh: 'de', de: 'de', at: 'de', ch: 'de',
  dk: 'dk', se: 'sv', no: 'sv', pl: 'pl', pr: 'pr', hu: 'hu', it: 'it', ko: 'it', si: 'it', ka: 'ka', le: 'ka', na: 'na', ar: 'ca', pt: 'pt', an: 'maur' };
// Wer im Namen des Herrn richtet (das Amt der Gegend)
const VU_AMT = { en: 'Sheriff', sc: 'Sheriff', ir: 'Sheriff', wa: 'Vogt', nd: 'Vicomte', fr: 'Prévôt', aq: 'Prévôt', ok: 'Viguier', fl: 'Baljuw', nl: 'Schout',
  rh: 'Vogt', de: 'Vogt', at: 'Landrichter', ch: 'Vogt', dk: 'Vogt', se: 'Vogt', no: 'Sysselmann', pl: 'Kastellan', pr: 'Vogt', hu: 'Gespan',
  it: 'Podestà', ko: 'Podestà', si: 'Justitiar', ka: 'Merino', le: 'Merino', na: 'Merino', ar: 'Veguer', pt: 'Meirinho', an: 'Qadi' };

function vuGegend(s) {
  const t = trachtOf(s);
  if (t === 'gael' || t === 'maur') return t;
  if (s.realm === 'ch' && (s.lon || 8) < 7.3) return 'fr';
  if (s.realm === 'hu' && (s.lat || 47) < 45.9) return 'hr';
  // Gotland gehört zur Baltikum-Gegend der Karte, dort lebten aber Gotländer
  if (s.realm === 'pr' && (s.lon || 20) < 19.5 && (s.lat || 54) > 56.5) return 'sv';
  return VU_REICH[s.realm] || 'en';
}
// Rufname eines Mannes aus der Gegend um den Ort s (für Veteranen mit Beinamen aus dem Feld)
export function leuteVorname(s) { return pick((VU_NAMEN[vuGegend(s)] || VU_NAMEN.en).m); }
export function vuAmt(s) { return VU_AMT[s && s.realm] || 'Vogt'; }
// Name eines Verurteilten aus der Gegend um den Ort s
export function vuName(s) {
  const L = VU_NAMEN[vuGegend(s)] || VU_NAMEN.en;
  const f = pick(L.m), r = Math.random();
  if (L.pat && r < 0.4) {
    const v = pick(L.m.filter((x) => x !== f));
    return L.pat === 'søn' || L.pat === 'sson' ? `${f} ${v}${L.pat}` : `${f} ${L.pat} ${v}`;
  }
  if (r < 0.72) return L.vor ? `${pick(L.b)} ${f}` : `${f} ${pick(L.b)}`;
  // Herkunft: ein Dorf oder Ort in der Nähe
  const near = G.world.sites.filter((o) => (o.type === 'dorf' || o.type === 'markt' || o === s) && Math.abs(o.x - s.x) < 40 * MAP_K && Math.abs(o.y - s.y) < 40 * MAP_K);
  if (!near.length) return `${f} ${pick(L.b)}`;
  near.sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y));
  return `${f} aus ${pick(near.slice(0, 6)).name}`;
}
function vuTat(s) {
  const [crime, who] = pick(CRIMES);
  // In England und den Ländern des Hauses Anjou gilt das Forstrecht des Königs
  const forst = ['en', 'wa', 'nd', 'aq'].includes(s.realm);
  return [forst && who === 'Wilderer' ? 'Wilderei im Forst des Königs' : crime, who];
}
// Wer das Urteil spricht: der Herr des Ortes (bei Bischof und Abt deren Vogt), sonst das Amt der Gegend
function vuRichter(s) {
  const amt = vuAmt(s), p = G.s.player;
  let h = null;
  try { h = ortHalter(s); } catch (e) { h = null; }
  if (h === 'spieler' || (G.mp && G.mp.seat && h === `p:${G.mp.seat}`)) return `${p.female ? 'Unsere Herrin' : 'Unser Herr'} ${p.name} spricht Recht`;
  const l = h ? herrById(h) : null;
  if (l && (l.kind === 'bischof' || l.kind === 'abt')) return `Der Vogt ${l.kind === 'abt' ? 'des Klosters' : 'des Bischofs'} spricht Recht`;
  if (l || (typeof h === 'string' && h.startsWith('p:'))) {
    let n = halterName(h);
    if (l && l.kind === 'sheriff' && !/^der /i.test(n)) n = `der ${n}`;
    return `${n.charAt(0).toUpperCase()}${n.slice(1)} spricht Recht`;
  }
  return `Der ${amt} von ${s.name} spricht Recht`;
}
function vuLetzte(s) { return Math.random() < 0.18 ? `Der ${vuAmt(s)} soll verflucht sein!` : pick(LAST); }

// ---------------------------------------------------------------- Galgen vor dem Ort
const gcache = new Map();
let gworld = null;
export function gallowsFor(s) {
  if (!s || !GALLOWS_TYPES[s.type]) return null;
  if (gworld !== G.world) { gcache.clear(); gworld = G.world; }
  if (gcache.has(s.id)) return gcache.get(s.id);
  const W = G.world, N = W.N;
  const near = W.buildings.filter((b) => Math.abs(b.x - s.x) < 32 && Math.abs(b.y - s.y) < 32);
  const bad = (x, y) => {
    const t = W.tiles[Math.floor(y) * N + Math.floor(x)];
    return !isWalkable(W, x, y) || t === T.FOREST || t === T.WATER || t === T.BRIDGE || t === T.ROAD || landAt(W, x, y) !== s.land || (W.solid && W.solid[Math.floor(y) * N + Math.floor(x)]);
  };
  // Nachbarorte (in fester Reihenfolge nach Kennung) stellen ihren Galgen zuerst auf; zu diesen Abstand halten,
  // sonst stehen bei York und Torquilstone zwei Galgen nebeneinander
  const others = W.sites.filter((o) => o !== s && o.id < s.id && GALLOWS_TYPES[o.type] && Math.abs(o.x - s.x) < 45 * MAP_K && Math.abs(o.y - s.y) < 45 * MAP_K).map((o) => gallowsFor(o)).filter(Boolean);
  let best = null;
  for (let k = 0; k < 140 && !best; k++) {
    const a = 0.6 + k * 2.399, r = (s.clear || 7) + 2.5 + (k % 6) * 0.8;
    const gx = Math.floor(s.x + Math.cos(a) * r) + 0.5, gy = Math.floor(s.y + Math.sin(a) * r) + 0.5;
    let ok = true;
    for (let y = gy - 1.5; y <= gy + 2.5 && ok; y += 1) for (let x = gx - 2; x <= gx + 2 && ok; x += 1) if (bad(x, y)) ok = false;
    if (!ok || near.some((b) => Math.abs(b.x - gx) < 2.4 && Math.abs(b.y - gy) < 2.4)) continue;
    if (others.some((g) => Math.hypot(g.x - gx, g.y - gy) < 8)) continue;
    let road = false;
    for (let y = gy - 3; y <= gy + 3 && !road; y += 1) for (let x = gx - 3; x <= gx + 3; x += 1) if (W.tiles[Math.floor(y) * N + Math.floor(x)] === T.ROAD) { road = true; break; }
    if (road || k > 90) best = { x: gx, y: gy, site: s };
  }
  gcache.set(s.id, best);
  return best;
}

// ---------------------------------------------------------------- Urteile über den Tag verteilt
export function dailyJustice() {
  const h = G.s.hanging;
  if (h && h.day < G.s.day) { if (!h.done) unseen(h); G.s.hanging = null; }
  if (G.exec) endExec();
  if (G.s.hanging || Math.random() > 0.35) return;
  const p = G.s.player, land = landAt(G.world, p.x, p.y);
  const cand = G.world.sites.filter((s) => GALLOWS_TYPES[s.type] && s.land === land && Math.hypot(s.x - p.x, s.y - p.y) < 70 * MAP_K && !isBlighted(s) && gallowsFor(s));
  if (!cand.length) return;
  const s = pick(cand), [crime, who] = vuTat(s);
  const hh = { site: s.id, day: G.s.day, hour: randInt(11, 15), crime, who, name: vuName(s), done: false };
  G.s.hanging = hh;
  if (Math.hypot(s.x - p.x, s.y - p.y) < 45) log(`Ausrufer in ${s.name}: Heute zur ${hh.hour}. Stunde wird ein ${who} am Galgen gehängt.`);
}

// Testmodus: Hinrichtung am nächsten Galgen, jetzt gleich, du stehst schon davor
export function cheatHanging() {
  const p = G.s.player, land = landAt(G.world, p.x, p.y);
  if (hourOf() >= 17.5 || hourOf() < 8) passHours(((11 - hourOf()) + 24) % 24);
  const cand = G.world.sites.filter((s) => GALLOWS_TYPES[s.type] && s.land === land && gallowsFor(s)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  const s = cand[0];
  if (!s) { log('Kein Galgen in der Nähe.', 'bad'); return false; }
  if (G.exec) endExec();
  const [crime, who] = vuTat(s);
  G.s.hanging = { site: s.id, day: G.s.day, hour: Math.floor(hourOf()), crime, who, name: vuName(s), done: false };
  const g = gallowsFor(s);
  p.x = g.x + 1.5; p.y = g.y + 4; p.path = null;
  for (const c of partyMembers()) { c.x = p.x + 0.6; c.y = p.y + 0.4; }
  G.cam.x = isoX(p.x, p.y); G.cam.y = isoY(p.x, p.y) - 12;
  log(`Testmodus: Gleich wird am Galgen von ${s.name} ein ${who} gehängt.`, 'gold');
  return true;
}

// Ohne Zuschauer geschieht es trotzdem, der Tote wird begraben
function unseen(h) {
  const s = G.world.sites.find((x) => x.id === h.site);
  const g = gallowsFor(s);
  if (g) countDead({ x: g.x, y: g.y });
  h.done = true;
}

export function hangingToday(s) { const h = G.s.hanging; return h && h.site === s.id && h.day === G.s.day && !h.done ? h : null; }

// ---------------------------------------------------------------- Die Szene
function startExec(h, s, g) {
  const dx = g.x - s.x, dy = g.y - s.y, d = Math.hypot(dx, dy) || 1;
  const start = { x: s.x + (dx / d) * Math.max(2, (s.clear || 6) - 2), y: s.y + (dy / d) * Math.max(2, (s.clear || 6) - 2) };
  const mk = (role, x, y) => { const v = makeVillager(s, role); v.x = x; v.y = y; v.task = null; v.noSep = true; G.peasants.push(v); return v; };
  const e = { h, site: s, g, stage: 'zug', t: 0, hanged: false };
  e.con = mk('bauer', start.x, start.y);
  e.con.name = `${h.name}, ${h.who}`; e.con.tunic = '#d8d0bc'; e.con.hat = null; e.con.condemned = true; e.con.act = 'gefesselt';
  e.guards = [mk('wache', start.x - 0.5, start.y + 0.3), mk('wache', start.x + 0.5, start.y - 0.3)];
  e.priest = mk('priester', start.x + 0.4, start.y + 0.6);
  e.hangman = mk('bauer', g.x + 0.9, g.y + 0.9);
  e.hangman.name = 'Henker'; e.hangman.hat = null; e.hangman.lookObj = { tunic: '#2a2628', trim: '#4a3a2a', hood: '#1a181a' };
  for (const v of [e.con, ...e.guards, e.priest, e.hangman]) v.execution = e;
  // Eine Frau aus dem Ort gehört zu ihm und geht nachher mit zum Grab
  const frau = G.peasants.find((v) => v.home === s && !v.execution && !v.funeral && !v.hidden && !v.mirror && (v.role === 'baeuerin' || v.role === 'magd'));
  if (frau) { e.frau = frau; frau.execution = e; frau.task = null; frau.act = null; frau.carry = null; }
  G.exec = e;
  // Das Volk läuft zusammen
  for (const v of G.peasants) if (v.home === s && !v.execution && !v.funeral && !v.hidden && v.role !== 'wache' && v.role !== 'bettler') v.task = null;
  rebuildUnits();
  log(`Am Galgen von ${s.name} versammelt sich das Volk. Die Wachen führen ${h.name} hinaus.`);
}

export function endExec() {
  const e = G.exec;
  if (!e) return;
  // Schon gehängt, aber noch nicht im Grab (Tageswechsel, du bist weitergezogen): er wird trotzdem begraben
  if (e.h.done && !e.buried && e.stage !== 'befreit' && e.fs !== undefined) vuBestatten(e, true);
  if (e.frau) { e.frau.execution = null; e.frau.act = null; e.frau.task = null; }
  const temp = [e.con, ...e.guards, e.priest, e.hangman];
  G.peasants = G.peasants.filter((v) => !temp.includes(v) || v.freed);
  G.exec = null;
  rebuildUnits();
}

const speak = (v, text, dur = 3.6) => { if (v && !v.dead) v.say = { text, t: 0, dur }; };

export function updateJustice(dt) {
  const h = G.s.hanging, p = G.s.player;
  if (!h || h.day !== G.s.day) { if (G.exec) endExec(); return; }
  const s = G.world.sites.find((x) => x.id === h.site), g = gallowsFor(s);
  if (!g) return;
  const dist = Math.hypot(g.x - p.x, g.y - p.y);
  if (!G.exec) {
    if (h.done) return;
    if (dist < 45 && hourOf() >= h.hour - 0.4 && hourOf() < 19) startExec(h, s, g);
    else if (hourOf() >= h.hour + 1) unseen(h);
    return;
  }
  const e = G.exec;
  e.t += dt;
  if (dist > 75) { if (!h.done && e.stage !== 'befreit') unseen(h); endExec(); return; }
  const front = { x: g.x, y: g.y + 1.3 };
  if (e.stage === 'zug') {
    chaseTo(e.priest, front.x + 0.9, front.y + 0.4, dt, 0.15, 0.6); e.priest.act = 'kreuz';
    chaseTo(e.con, front.x, front.y, dt, 0.1, 0.55); e.con.act = 'gefesselt';
    e.guards.forEach((v, k) => chaseTo(v, e.con.x + (k ? 0.55 : -0.55), e.con.y + (k ? -0.15 : 0.25), dt, 0.1, 0.62));
    if (e.frau) chaseTo(e.frau, front.x - 1.6, front.y + 1.3, dt, 0.2, 0.6);
    if (Math.hypot(e.con.x - front.x, e.con.y - front.y) < 0.35 || e.t > 45) { e.stage = 'urteil'; e.t = 0; speak(e.guards[0], `${vuRichter(s)}: ${h.name}, für ${h.crime} zum Tod durch den Strang verurteilt!`, 5.5); }
    return;
  }
  if (e.stage === 'urteil') {
    e.priest.act = 'beten';
    if (e.t > 6) { e.stage = 'gebet'; e.t = 0; speak(e.priest, 'Gott sei deiner armen Seele gnädig.'); }
    return;
  }
  if (e.stage === 'gebet') {
    e.priest.act = 'segnen';
    if (e.t > 3 && e.t - dt <= 3) speak(e.con, vuLetzte(s), 3.4);
    if (e.t > 7.5) { e.stage = 'strang'; e.t = 0; e.priest.act = 'beten'; }
    return;
  }
  if (e.stage === 'strang') {
    chaseTo(e.con, g.x, g.y + 0.25, dt, 0.08, 0.45);
    chaseTo(e.hangman, g.x + 0.7, g.y + 0.35, dt, 0.08, 0.5);
    if (e.t > 4) {
      e.stage = 'haengen'; e.t = 0; e.hanged = true;
      e.con.hidden = true;
      sfxAt('KIR-004', g.x, g.y, 0.9);
      crowdSay(['Oh!', 'Gott steh ihm bei.', 'Armer Kerl.', 'So geht es Dieben.']);
    }
    return;
  }
  if (e.stage === 'haengen') {
    if (e.frau && e.t > 2 && e.t - dt <= 2) speak(e.frau, pick(['Nein! Gott, nein …', 'Mein Mann!', 'Herr im Himmel …']), 3);
    if (e.t > 14) {
      // Abnehmen: Henker und Wache legen ihn auf die Bahre
      e.stage = 'abnahme'; e.t = 0; e.hanged = false;
      e.leiche = { x: front.x + 0.2, y: front.y - 0.3 };
      e.leicheFx = { kind: 'corpse', x: e.leiche.x, y: e.leiche.y, look: { tunic: '#d8d0bc', trim: '#8a7a5a' }, t: 0, dur: 60, typ: 'braun', v: 2, flip: false };
      G.fx.push(e.leicheFx);
      h.done = true;
      vuGrabWahl(e);
      speak(e.priest, e.fs ? `Bringt ihn auf den Friedhof${e.fs === s ? '' : ` von ${e.fs.name}`}.` : 'Begrabt ihn hier beim Galgen.');
    }
    return;
  }
  if (e.stage === 'abnahme') {
    chaseTo(e.hangman, e.leiche.x + 0.55, e.leiche.y + 0.1, dt, 0.1, 0.55);
    chaseTo(e.guards[0], e.leiche.x - 0.55, e.leiche.y - 0.1, dt, 0.1, 0.55);
    e.priest.act = 'beten';
    if (e.frau) { chaseTo(e.frau, e.leiche.x - 0.2, e.leiche.y + 0.8, dt, 0.2, 0.6); e.frau.act = 'beten'; }
    if (e.t > 6) {
      e.stage = 'tragen'; e.t = 0;
      G.fx = G.fx.filter((f) => f !== e.leicheFx);
      e.hangman.carry = 'bahre'; e.priest.act = 'kreuz';
      if (e.frau) e.frau.act = null;
    }
    return;
  }
  if (e.stage === 'tragen') {
    // Vorneweg der Priester mit dem Kreuz, dann der Henker mit der Bahre, die Wachen und die Frau dahinter
    const zug = vuZug(e);
    chaseTo(e.priest, e.grave.x, e.grave.y - 0.75, dt, 0.15, 0.55);
    zug.slice(1).forEach((v, k) => {
      const lead = zug[k], dx = lead.x - v.x, dy = lead.y - v.y, d = Math.hypot(dx, dy);
      if (d > 0.75) chaseTo(v, lead.x - (dx / d) * 0.7, lead.y - (dy / d) * 0.7, dt, 0.1, 0.62);
    });
    if (Math.hypot(e.priest.x - e.grave.x, e.priest.y - e.grave.y + 0.75) < 0.45 || e.t > 90) { e.stage = 'grab'; e.t = 0; e.priest.act = 'beten'; }
    return;
  }
  if (e.stage === 'grab') {
    // Der Henker hebt das Grab aus, die anderen stehen dabei
    const dig = e.hangman, zug = vuZug(e);
    dig.carry = null;
    chaseTo(dig, e.grave.x + 0.45, e.grave.y + 0.1, dt, 0.1, 0.6);
    dig.act = 'hacke'; dig.grave = true;
    zug.forEach((v, k) => { if (v !== dig && v !== e.priest) { const a = 0.6 + (k / zug.length) * Math.PI * 1.6; chaseTo(v, e.grave.x + Math.cos(a) * 0.95, e.grave.y + Math.sin(a) * 0.75, dt, 0.1, 0.6); v.act = v === e.frau ? 'beten' : null; } });
    if (e.t > 7) { e.stage = 'segen'; e.t = 0; dig.act = null; dig.grave = false; sfxAt('KIR-029', e.grave.x, e.grave.y, 0.7, 22); }
    return;
  }
  if (e.stage === 'segen') {
    e.priest.act = 'segnen';
    const lines = [[0.5, e.priest, 'Herr, sei seiner armen Seele gnädig.'], [4.5, e.frau || e.guards[1], e.frau ? 'Ruhe in Frieden …' : 'Amen.'], [7.5, e.priest, 'Requiescat in pace.']];
    for (const [at, who, text] of lines) if (who && e.t >= at && e.t - dt < at) speak(who, text);
    if (e.t > 10) { vuBestatten(e, false); e.stage = 'heim'; e.t = 0; e.priest.act = null; if (e.frau) e.frau.act = null; }
    return;
  }
  if (e.stage === 'heim' || e.stage === 'befreit') {
    for (const v of [e.priest, ...e.guards, e.hangman]) if (!v.dead) chaseTo(v, s.x, s.y, dt, 0.5, 0.6);
    if (e.con.freed) { const fx = e.con.fleeTo; chaseTo(e.con, fx.x, fx.y, dt, 0.3, 1.6); }
    if (e.t > 10) endExec();
  }
}

function vuZug(e) { return [e.priest, e.hangman, e.guards[0], e.guards[1], e.frau].filter((v) => v && !v.dead); }

// Wo er begraben wird: auf dem Friedhof des Ortes oder dem nächsten in der Gegend, sonst beim Galgen
function vuGrabWahl(e) {
  const s = e.site;
  const fs = s.cemetery ? s : nearestCemeterySite(e.g.x, e.g.y);
  e.fs = fs || null;
  e.grave = fs ? graveSlot(fs, graveCount(fs)) : { x: e.g.x + 2.2, y: e.g.y + 1.6 };
}
function vuBestatten(e, still) {
  if (e.buried) return;
  e.buried = true;
  // Gräber gehören zur gemeinsamen Welt: Beim Gast kommen sie vom Gastgeber
  if (e.fs && !(G.mp && G.mp.role === 'guest')) {
    G.s.graves = G.s.graves || {};
    G.s.graves[e.fs.id] = (G.s.graves[e.fs.id] || 0) + 1;
    G.staticDirty = true;
  }
  if (!still) log(e.fs ? `${e.h.name} ist auf dem Friedhof von ${e.fs.name} begraben.` : `${e.h.name} liegt nun in einem Grab beim Galgen von ${e.site.name}.`);
}

// Ein offenes Grab beim Ausheben und beim Segen (render.js zeichnet es mit den Begräbnissen)
export function vuOffenesGrab() {
  const e = G.exec;
  return e && e.grave && (e.stage === 'grab' || e.stage === 'segen') ? { x: e.grave.x, y: e.grave.y } : null;
}

function crowdSay(lines) {
  const e = G.exec;
  const vs = G.peasants.filter((v) => v.home === e.site && !v.execution && !v.hidden && Math.hypot(v.x - e.g.x, v.y - e.g.y) < 6);
  for (let k = 0; k < 2 && vs.length; k++) speak(vs.splice(Math.floor(Math.random() * vs.length), 1)[0], pick(lines), 2.8);
}

// Wohin die Leute gehen, um zuzusehen
export function hangWatch(s) {
  const e = G.exec;
  if (!e || e.site !== s || !['zug', 'urteil', 'gebet', 'strang', 'haengen', 'abnahme'].includes(e.stage)) return null;
  const a = Math.PI * (0.15 + Math.random() * 0.7);
  return { x: e.g.x + Math.cos(a) * rand(2.2, 3.6) - 0.3, y: e.g.y + 1.2 + Math.sin(a) * rand(1.6, 2.8) };
}

// ---------------------------------------------------------------- Befreien
export function canRescue(u) {
  const e = G.exec;
  return !!e && u === e.con && ['zug', 'urteil', 'gebet', 'strang'].includes(e.stage);
}

export function rescueCondemned(u) {
  const e = G.exec;
  if (!canRescue(u)) return false;
  const s = e.site, h = e.h;
  e.stage = 'befreit'; e.t = 0; e.hanged = false;
  const c = e.con;
  c.freed = true; c.condemned = false; c.act = null; c.hidden = false;
  const dx = c.x - s.x, dy = c.y - s.y, d = Math.hypot(dx, dy) || 1;
  c.fleeTo = { x: c.x + (dx / d) * 14, y: c.y + (dy / d) * 14 };
  setTimeout(() => { G.peasants = G.peasants.filter((v) => v !== c); rebuildUnits(); }, 12000);
  speak(c, 'Gott segne Euch! Ich vergesse das nie!', 3.4);
  // Die Wachen greifen an: aus den beiden Wachen wird ein echter Trupp
  const types = DEFENDER_NPC[s.faction] || ['wache'];
  const members = [];
  for (const gv of e.guards) { members.push(makeNpc(types[0], gv.x, gv.y, Math.floor(G.s.day / 10))); gv.hidden = true; }
  for (let k = 0; k < 2; k++) members.push(makeNpc(types[k % 2 ? 1 : 0] || types[0], e.g.x + rand(-1, 1), e.g.y + rand(0.5, 1.5), Math.floor(G.s.day / 10)));
  const grp = spawnGroup('verteidiger', { pos: { x: e.g.x, y: e.g.y + 1 }, membersUnits: members });
  if (grp) { grp.faction = s.faction; grp.engaged = true; grp.provoked = true; grp.wait = 99999; grp.path = null; }
  h.done = true;
  log(`Du schneidest ${h.name} vom Strick los! Er rennt in die Wälder. Die Wachen gehen auf dich los!`, 'gold');
  // Er wartet im nächsten Waldlager und dient dir dort ohne Handgeld
  const camp = freedToCamp(h.name, c.x, c.y);
  if (camp) log(`${h.name} ruft dir zu: „Ich warte ${/(lager|bruch)$/.test(camp.name) ? 'im' : 'am'} ${camp.name}, ${dirText(s, camp)}! Ich stehe in Eurer Schuld.“ Dort kannst du ihn ohne Handgeld anwerben.`, 'good');
  if (s.faction) changeRep(s.faction, -12);
  changeRep('waldleute', 6);
  if (s.faction === 'normannen') changeRep('sachsen', 3);
  addRenown(3);
  rebuildUnits();
  return true;
}
