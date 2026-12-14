// Eigene Schiffe (Flotte): In jedem Hafen gibt es eine Werft. Dort kaufst du Schiffe der Seegegend, gehst mit Gefolge,
// Bannern, Pferden und Karren an Bord und steuerst selbst: W A S D gibt die Fahrtrichtung vor (wie beim Gehen), ein
// Mausklick aufs Wasser setzt einen Kurs. Mehrere Schiffe fahren als Kolonne im Kielwasser des ersten. Mit E legst du
// in einem Hafen oder an jeder Küste an; die Schiffe bleiben dort liegen, bis du wieder an Bord gehst.
//
// Fassungsvermögen nach den Quellen um 1190: Die großen Transportschiffe (Busse/Nef) der Flotte Richards I. nahmen
// je etwa 40 Ritter mit 40 Pferden, 40 Fußknechte und 15 Seeleute auf; Galeeren trugen neben den Ruderern rund
// 50 Bewaffnete; eine Kogge dieser Zeit (noch kleiner als die Hansekoggen des 14. Jahrhunderts) gut 60, eine Knorr
// 20 bis 30 Menschen. Ein Langschiff (Snekke, 20 Ruderbänke) fuhr mit rund 40 Mann.
// Ein Pferd braucht außerhalb eines Stalls (nur die Busse hat Pferdeställe) den Platz von zwei Männern, ein Karren vier.
//
// Zustand: G.s.flotte = { schiffe: [{ id, art, gg, name }], pos: [{ x, y, h }], spur: [[x, y], …], see, v, h, ziel,
//   hafen (Ort, in dem die Flotte liegt, sonst null), steg (Liegeplatz dort), land (wo ihr an Land gegangen seid), nid }
import { G, log, playerColor } from './state.js';
import { T } from './data.js';
import { isWalkable, iceTile, inEngland } from './world.js';
import { siteById } from './economy.js';
import { partyMembers, placeNear, inCombat } from './units.js';
import { troopList, garrisonBanners } from './banner.js';
import { fuhrDabei } from './fuhrpark.js';
import { windNow, windName, windStufe, segelFahrt } from './weather.js';

export const FL_ARTEN = {
  knorr: {
    name: 'Knorr', plaetze: 30, stall: 0, v: 3.2, dreh: 1.0, rigg: 'rah', ruder: 0.22, preis: 450, unterhalt: 2, art: 'handel', gg: 'skandinavien', sc: 0.8,
    see: ['skandinavien', 'nord', 'keltisch', 'atlantik'],
    text: 'Breites, hochbordiges Handelsschiff der Nordleute mit Rahsegel. Wenig Tiefgang, billig im Unterhalt.',
  },
  snekke: {
    name: 'Langschiff', plaetze: 40, stall: 0, v: 3.6, dreh: 1.35, rigg: 'rah', ruder: 0.55, preis: 750, unterhalt: 3, art: 'krieg', gg: 'skandinavien', sc: 0.9,
    see: ['skandinavien', 'keltisch', 'nord'],
    text: 'Schmale Snekke mit zwanzig Ruderbänken. Schnell und wendig, auch gegen den Wind, aber eng für Pferde.',
  },
  kogge: {
    name: 'Kogge', plaetze: 60, stall: 0, v: 3.0, dreh: 0.85, rigg: 'rah', ruder: 0.1, preis: 1100, unterhalt: 4, art: 'handel', gg: 'nord', sc: 1.0,
    see: ['nord', 'atlantik', 'skandinavien'],
    text: 'Bauchiges Frachtschiff mit flachem Boden, Heckruder und Kastellen. Viel Platz für Männer und Ladung.',
  },
  busse: {
    name: 'Busse', plaetze: 80, stall: 40, v: 2.6, dreh: 0.75, rigg: 'latein', ruder: 0.1, preis: 1700, unterhalt: 6, art: 'handel', gg: 'atlantik', sc: 1.15,
    see: ['atlantik', 'mittelmeer', 'nord', 'andalus'],
    text: 'Großes Transportschiff (Nef) mit Pferdeställen im Bauch. So setzte König Richard 1190 sein Heer über.',
  },
  galeere: {
    name: 'Galeere', plaetze: 50, stall: 0, v: 3.8, dreh: 1.3, rigg: 'latein', ruder: 0.62, preis: 1900, unterhalt: 9, art: 'krieg', gg: 'mittelmeer', sc: 1.05,
    see: ['mittelmeer', 'andalus'],
    text: 'Gerudertes Kriegsschiff des Mittelmeers mit Rammsporn. Die schnellste Wahl, aber die Ruderer wollen Lohn.',
  },
};
export const FL_ARTEN_IDS = Object.keys(FL_ARTEN);
const FL_SEE_NAME = { nord: 'Nord- und Ostsee', atlantik: 'Atlantik und Kanal', skandinavien: 'Skandinavien', keltisch: 'Irische See', mittelmeer: 'Mittelmeer', andalus: 'al-Andalus' };
// Seegegend nach Reich (wie in render.js)
const FL_SEE = {
  en: 'atlantik', wa: 'atlantik', fr: 'atlantik', nd: 'atlantik', aq: 'atlantik', ka: 'atlantik', le: 'atlantik', na: 'atlantik',
  sc: 'keltisch', ir: 'keltisch', dk: 'skandinavien', se: 'skandinavien', no: 'skandinavien',
  it: 'mittelmeer', si: 'mittelmeer', ok: 'mittelmeer', ar: 'mittelmeer', ko: 'mittelmeer', an: 'andalus', pt: 'andalus',
};
const FL_NAMEN = ['Sankt Nikolaus', 'Gottesgabe', 'Marienknecht', 'Seeadler', 'Heilig Geist', 'Schwan', 'Sankt Jakob', 'Gute Fahrt',
  'Sankt Peter', 'Kreuzträger', 'Möwe', 'Sankt Clemens', 'Morgenstern', 'Sankt Brendan', 'Wellenreiter', 'Sankt Olaf'];
const FL_ABST = 3.4;     // Abstand der Schiffe in der Kolonne (Felder): ein Schiff ist gut drei Felder lang
const FL_MAX = 12;       // so viele Schiffe höchstens
const flEsc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function flotte() { const f = G.s && G.s.flotte; return f && f.schiffe && f.schiffe.length ? f : null; }
export function flotteAnBord() { const f = flotte(); return !!(f && f.see); }
export function flSeegegend(site) { return (site && FL_SEE[site.realm]) || 'nord'; }
export function flArtenHier(site) { const g = flSeegegend(site); return FL_ARTEN_IDS.filter((a) => FL_ARTEN[a].see.includes(g)); }
function flPlaetze(f = flotte()) { return f ? f.schiffe.reduce((a, s) => a + FL_ARTEN[s.art].plaetze, 0) : 0; }
function flStall(f = flotte()) { return f ? f.schiffe.reduce((a, s) => a + FL_ARTEN[s.art].stall, 0) : 0; }
export function flUnterhalt(f = flotte()) { return f ? f.schiffe.reduce((a, s) => a + FL_ARTEN[s.art].unterhalt, 0) : 0; }
// Die Kolonne fährt so schnell und wendet so eng wie ihr langsamstes Schiff
function flTempo(f) { return f.schiffe.reduce((a, s) => Math.min(a, FL_ARTEN[s.art].v), 9); }
function flDreh(f) { return f.schiffe.reduce((a, s) => Math.min(a, FL_ARTEN[s.art].dreh), 9); }

// Wer und was muss mit an Bord: du, das Gefolge, die Banner im Feld (ohne Garnison, mit Verwundeten im Tross),
// ihre Pferde und deine Karren
function flMitTruppen() {
  const gar = new Set(garrisonBanners().map((b) => b.id));
  return troopList().filter((u) => (!u.dead || u.wounded) && !gar.has(u.banner));
}
export function flotteBedarf() {
  const p = G.s.player, party = partyMembers().filter((c) => !c.dead), tr = flMitTruppen();
  const maenner = 1 + party.length + tr.length;
  const pferde = (p.eq && p.eq.pferd ? 1 : 0) + party.filter((c) => c.eq && c.eq.pferd).length + tr.filter((u) => !u.dead && u.st && u.st.horse).length;
  const karren = fuhrDabei().length;
  const stall = flStall(), frei = Math.max(0, pferde - stall);
  return { maenner, pferde, karren, stall: Math.min(stall, pferde), platz: maenner + frei * 2 + karren * 4 };
}
export function flotteBlock() {
  const f = flotte();
  if (!f) return 'Du hast noch kein Schiff.';
  if (inCombat()) return 'Mitten im Kampf geht niemand an Bord.';
  if (G.bb || G.s.captive || (G.tour && G.tour.lock)) return 'Jetzt nicht.';
  const b = flotteBedarf(), pl = flPlaetze(f);
  if (b.platz > pl) return `Zu wenig Platz: Ihr braucht ${b.platz} Plätze, deine Schiffe haben ${pl}. Kauf noch ein Schiff oder lass ein Banner als Garnison daheim.`;
  return '';
}

// ---------------------------------------------------------------- Wasser und Kielwasser
function flWasser(x, y) {
  const W = G.world, i = Math.floor(x), j = Math.floor(y);
  if (i < 1 || j < 1 || i >= W.N - 1 || j >= W.N - 1) return false;
  const k = j * W.N + i, t = W.tiles[k];
  // Unter Brücken hindurch (nicht über Furten): sonst sperrt jede Brücke den Weg flussab zum Meer
  return (t === T.WATER || (t === T.BRIDGE && !(W.ford && W.ford[k]))) && !iceTile(W, k);
}
// Punkt im Abstand d hinter dem ersten Schiff, entlang der Spur (älteste Punkte vorn, der jüngste ist das erste Schiff)
function flSpurPunkt(spur, d) {
  let acc = 0;
  for (let k = spur.length - 1; k > 0; k--) {
    const a = spur[k], b = spur[k - 1], seg = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (seg > 0 && acc + seg >= d) {
      const t = (d - acc) / seg;
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, h: Math.atan2(a[1] - b[1], a[0] - b[0]) };
    }
    acc += seg;
  }
  const z = spur[0], z1 = spur[1] || z;
  return { x: z[0], y: z[1], h: spur.length > 1 ? Math.atan2(z1[1] - z[1], z1[0] - z[0]) : 0 };
}
// Liegeplätze vor einem Hafen: vom Steg aus eine Kette über das Wasser hinaus (weicht Land aus)
function flKette(site, laenge, steg = 0) {
  const b = (site.berths && (site.berths[steg] || site.berths[0])) || (site.dock && site.quay ? { dock: site.dock, quay: site.quay } : null);
  if (!b) return null;
  let h = Math.atan2(b.dock.y - b.quay.y, b.dock.x - b.quay.x), x = b.dock.x, y = b.dock.y;
  // Am Steg liegt schon das Schiff des Hafens: ein Stück hinaus
  for (let k = 0; k < 4; k++) { const nx = x + Math.cos(h) * 0.5, ny = y + Math.sin(h) * 0.5; if (!flWasser(nx, ny)) break; x = nx; y = ny; }
  const pts = [[x, y]];
  let L = 0;
  for (let it = 0; it < 600 && L < laenge; it++) {
    let ok = false;
    for (const dh of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8, 2.4, -2.4]) {
      const hh = h + dh, nx = x + Math.cos(hh) * 0.5, ny = y + Math.sin(hh) * 0.5;
      if (!flWasser(nx, ny) || !flWasser(nx + Math.cos(hh) * 0.7, ny + Math.sin(hh) * 0.7)) continue;
      // nicht zurück in die eigene Kette
      let nah = false;
      for (let q = 0; q < pts.length - 3; q++) if (Math.hypot(pts[q][0] - nx, pts[q][1] - ny) < 0.45) { nah = true; break; }
      if (nah) continue;
      x = nx; y = ny; h = hh; pts.push([x, y]); L += 0.5; ok = true; break;
    }
    if (!ok) break;
  }
  return pts.reverse();
}
function flSetzeAusSpur(f) {
  f.pos = f.schiffe.map((s, k) => { const q = flSpurPunkt(f.spur, k * FL_ABST); return { x: q.x, y: q.y, h: q.h }; });
  f.h = f.pos[0].h;
}
// steg: welcher Liegeplatz des Hafens (am ersten, wenn nichts anderes gemerkt ist)
function flLegeAn(f, site, steg = f.steg || 0) {
  const sp = flKette(site, f.schiffe.length * FL_ABST + 2, steg);
  if (!sp) return false;
  f.spur = sp; f.hafen = site.id; f.steg = steg; f.v = 0; f.ziel = null;
  const b = (site.berths && (site.berths[steg] || site.berths[0])) || site;
  if (b.quay) f.land = { x: b.quay.x, y: b.quay.y };
  flSetzeAusSpur(f);
  return true;
}

// ---------------------------------------------------------------- Werft: kaufen und verkaufen
export function flotteKaufBlock(site, art) {
  const A = FL_ARTEN[art], f = flotte();
  if (!A || !site || !site.port) return 'Hier gibt es keine Werft.';
  if (!flArtenHier(site).includes(art)) return `In der Seegegend ${FL_SEE_NAME[flSeegegend(site)]} baut niemand dieses Schiff.`;
  if (f && f.see) return 'Du bist auf See.';
  if (f && f.hafen !== site.id) { const s = siteById(f.hafen); return `Deine Schiffe liegen ${s ? `in ${s.name}` : 'vor einer Küste'}. Neue Schiffe kommen dazu, wo die Flotte liegt: Fahr sie hierher.`; }
  if (f && f.schiffe.length >= FL_MAX) return `Mehr als ${FL_MAX} Schiffe kannst du nicht bemannen.`;
  if (G.s.gold < A.preis) return `Das kostet ${A.preis} Gold.`;
  return '';
}
export function flotteKaufen(site, art) {
  const why = flotteKaufBlock(site, art);
  if (why) { log(why, 'bad'); return false; }
  const A = FL_ARTEN[art], g = flSeegegend(site);
  let f = flotte();
  if (!f) f = G.s.flotte = { schiffe: [], pos: [], spur: [], see: false, v: 0, h: 0, ziel: null, hafen: site.id, steg: 0, nid: 1 };
  // Das Bild nach der Seegegend: in Irland und Schottland das Langschiff als Birlinn, in al-Andalus die eigene Galeere
  const gg = art === 'snekke' && g === 'keltisch' ? 'keltisch' : art === 'galeere' && g === 'andalus' ? 'andalus' : art === 'busse' && (g === 'mittelmeer' || g === 'andalus') ? 'mittelmeer' : A.gg;
  const n = f.nid++;
  f.schiffe.push({ id: n, art, gg, name: FL_NAMEN[(n - 1) % FL_NAMEN.length] });
  G.s.gold -= A.preis;
  if (!flLegeAn(f, site)) { f.pos.push({ x: site.dock.x, y: site.dock.y, h: 0 }); }
  log(`Die ${A.name} „${f.schiffe[f.schiffe.length - 1].name}“ gehört jetzt dir (${A.preis} Gold). Unterhalt der Flotte: ${flUnterhalt(f)} Gold am Tag.`, 'good');
  return true;
}
export function flotteVerkaufPreis(i) { const f = flotte(), s = f && f.schiffe[i]; return s ? Math.round(FL_ARTEN[s.art].preis * 0.5) : 0; }
export function flotteVerkaufen(site, i) {
  const f = flotte();
  if (!f || f.see || f.hafen !== site.id || !f.schiffe[i]) return false;
  const s = f.schiffe[i], wert = flotteVerkaufPreis(i);
  f.schiffe.splice(i, 1);
  G.s.gold += wert;
  log(`Du verkaufst die ${FL_ARTEN[s.art].name} „${s.name}“ für ${wert} Gold.`, 'good');
  if (!f.schiffe.length) G.s.flotte = null;
  else flLegeAn(f, site);
  return true;
}

// ---------------------------------------------------------------- An Bord und an Land
function flVerstecke(L) {
  const p = G.s.player;
  p.onShip = true; p.hidden = true; p.path = null; p.attackTarget = null; p.huntTarget = null; p.chase = null;
  for (const c of partyMembers()) { c.hidden = true; c.x = L.x; c.y = L.y; c.path = null; c.chase = null; }
  for (const u of flMitTruppen()) { u.hidden = true; u.x = L.x; u.y = L.y; u.chase = null; u.path = null; }
}
export function flotteNahe() {
  const f = flotte(), p = G.s.player;
  if (!f || f.see) return false;
  // Nah an einem Schiff oder dort, wo ihr an Land gegangen seid (Kaje oder Ufer)
  if (f.land && Math.hypot(f.land.x - p.x, f.land.y - p.y) < 4.5) return true;
  return f.pos.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 5.5);
}
export function flotteEinschiffen() {
  const why = flotteBlock();
  if (why) { log(why, 'bad'); return false; }
  const f = flotte();
  f.see = true; f.v = 0; f.ziel = null;
  f.h = f.pos[0].h;
  // Leinen los, das Segel wird gesetzt
  if (G.sfx) { G.sfx('SEE-011', 0.7); G.sfx('SEE-003', 0.55); }
  G.pendingSite = null; G.pendingBuild = null; G.pendingPostern = null; G.clickMarker = null;
  flVerstecke(f.pos[0]);
  const b = flotteBedarf(), zahl = {};
  for (const s of f.schiffe) zahl[s.art] = (zahl[s.art] || 0) + 1;
  const liste = Object.entries(zahl).map(([a, n]) => `${n} ${FL_ARTEN[a].name}`).join(', ');
  log(`Alle Mann an Bord (${liste}): ${b.maenner} Männer${b.pferde ? `, ${b.pferde} Pferde` : ''}${b.karren ? `, ${b.karren} Karren` : ''}. Steuern mit W A S D oder einem Klick aufs Wasser, mit E legst du an.`, 'good');
  return true;
}
export function flotteAnlanden() {
  const f = flotte(), p = G.s.player;
  if (!f || !f.see) return false;
  const L = f.pos[0];
  // Ein Hafen in der Nähe: an seiner Kaje
  let ziel = null, hafen = null, steg = 0;
  for (const s of G.world.sites) {
    if (!s.port || Math.abs(s.x - L.x) + Math.abs(s.y - L.y) > 40) continue;
    (s.berths || (s.dock ? [{ dock: s.dock, quay: s.quay }] : [])).forEach((b, k) => {
      const d = Math.hypot(b.dock.x - L.x, b.dock.y - L.y);
      if (d < 6.5 && (!ziel || d < ziel.d)) { ziel = { x: b.quay.x, y: b.quay.y, d }; hafen = s; steg = k; }
    });
  }
  // Sonst irgendwo an der Küste: das nächste begehbare Feld bis drei Felder vom Bug
  if (!ziel) {
    for (let r = 0.8; r <= 3.01 && !ziel; r += 0.4) {
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * Math.PI * 2, x = L.x + Math.cos(a) * r, y = L.y + Math.sin(a) * r;
        if (isWalkable(G.world, x, y)) { ziel = { x, y, d: r }; break; }
      }
    }
  }
  // Kleine Kampagne: an fremden Küsten (Schottland, Irland, Festland) geht niemand an Land
  if (ziel && !inEngland(G.world, ziel.x, ziel.y)) { log('Diese Küste liegt jenseits der Grenze. Die kleine Kampagne spielt in England und Wales: Fahr an die englische oder walisische Küste.', 'bad'); return false; }
  if (!ziel) { log('Kein Ufer in Reichweite. Fahr dichter an Land (bis auf zwei, drei Felder) oder in einen Hafen.', 'bad'); return false; }
  f.see = false; f.v = 0; f.ziel = null; f.hafen = hafen ? hafen.id : null; f.land = { x: ziel.x, y: ziel.y };
  if (G.sfx) G.sfx('SEE-010', 0.7); // Anker fällt
  // Im Hafen legen sich die Schiffe ordentlich an den Steg
  if (hafen) flLegeAn(f, hafen, steg);
  p.onShip = false; p.hidden = false; p.x = ziel.x; p.y = ziel.y; p.path = null;
  for (const c of partyMembers()) { c.hidden = false; placeNear(c, ziel.x, ziel.y, 1.6); c.path = null; c.chase = null; }
  for (const u of flMitTruppen()) { u.hidden = false; placeNear(u, ziel.x, ziel.y, 2.6); u.chase = null; }
  G.s.safeTime = Math.max(G.s.safeTime || 0, 6);
  log(hafen ? `Ihr legt in ${hafen.name} an. Die Schiffe bleiben im Hafen liegen.` : 'Ihr geht an der Küste an Land. Die Schiffe ankern vor dem Ufer, mit E gehst du wieder an Bord.', 'good');
  return true;
}

// Sofortreise (Testmodus) auf See: Die Flotte reist mit. Liegt das Ziel auf dem Wasser, liegen die Schiffe dort und
// alle bleiben an Bord ('see'); an Land ankern sie am nächsten Wasser und alle gehen am Ziel von Bord ('land').
// Ohne Flotte auf See: null (dann gilt die gewöhnliche Sofortreise).
export function flotteSofort(x, y) {
  const f = flotte(), p = G.s.player;
  if (!f || !f.see) return null;
  const imWasser = flWasser(x, y);
  let w = imWasser ? { x, y } : null;
  for (let r = 1; r <= 14 && !w; r += 0.5) {
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, qx = x + Math.cos(a) * r, qy = y + Math.sin(a) * r; if (flWasser(qx, qy)) { w = { x: qx, y: qy }; break; } }
  }
  if (w) {
    // Kielwasser vom Ziel aus rückwärts, so weit Wasser ist, damit die Kolonne dahinter Platz hat
    const need = f.schiffe.length * FL_ABST + 2, pts = [[w.x, w.y]];
    let bx = w.x, by = w.y, hh = (f.h || 0) + Math.PI, L = 0;
    for (let it = 0; it < 400 && L < need; it++) {
      let ok = false;
      for (const dh of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 2.6, -2.6]) {
        const a = hh + dh, nx = bx + Math.cos(a) * 0.5, ny = by + Math.sin(a) * 0.5;
        if (!flWasser(nx, ny)) continue;
        let nah = false;
        for (let q = 0; q < pts.length - 3; q++) if (Math.hypot(pts[q][0] - nx, pts[q][1] - ny) < 0.45) { nah = true; break; }
        if (nah) continue;
        bx = nx; by = ny; hh = a; pts.push([bx, by]); L += 0.5; ok = true; break;
      }
      if (!ok) break;
    }
    f.spur = pts.reverse(); f.v = 0; f.ziel = null; f.hafen = null;
    flSetzeAusSpur(f);
  }
  if (imWasser) { flVerstecke(f.pos[0]); p.x = f.pos[0].x; p.y = f.pos[0].y; return 'see'; }
  // An Land: alle von Bord (die Sofortreise stellt sie ans Ziel)
  f.see = false; f.v = 0; f.ziel = null; f.land = { x, y };
  p.onShip = false; p.hidden = false; p.path = null;
  for (const c of partyMembers()) { c.hidden = false; c.path = null; c.chase = null; }
  for (const u of flMitTruppen()) { u.hidden = false; placeNear(u, x, y, 2.6); u.chase = null; }
  if (!w) log('Am Ziel gibt es kein Wasser: Die Schiffe bleiben, wo sie zuletzt lagen.', 'info');
  return 'land';
}

// ---------------------------------------------------------------- Steuern
export function flotteKlick(x, y) {
  const f = flotte();
  if (!f || !f.see) return;
  if (flWasser(x, y)) { f.ziel = { x, y }; G.clickMarker = { x, y, t: 0 }; return; }
  if (Math.hypot(x - f.pos[0].x, y - f.pos[0].y) < 4) { flotteAnlanden(); return; }
  if (!(f.landT > G.time)) { f.landT = G.time + 4; log('Dort ist Land. Klick aufs Wasser, um Kurs zu setzen; dicht am Ufer legst du mit E an.', 'info'); }
}
function flWinkel(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
// Fahrt der Flotte auf Kurs h: die des langsamsten Schiffs, je Schiff Segel oder Riemen, was schneller ist
// (Segel und Riemen je Schiffsart: weather.js segelFahrt)
export function flFahrt(f, h) {
  let v = 99, segel = true;
  for (const s of f.schiffe) {
    const A = FL_ARTEN[s.art], q = segelFahrt(h, A.rigg, A.ruder), w = A.v * q.f;
    if (w < v) { v = w; segel = q.segel; }
  }
  return { v: v === 99 ? 0 : v, segel };
}
export function flotteTick(dt) {
  const f = flotte(), p = G.s.player;
  if (!f || !f.see || p.dead) return;
  const L = f.pos[0];
  if (!f.spur || f.spur.length < 2) f.spur = [[L.x - Math.cos(f.h) * 0.5, L.y - Math.sin(f.h) * 0.5], [L.x, L.y]];
  const inp = G.input, vmax = flTempo(f), dreh = flDreh(f);
  let soll = null, gas = 0;
  if (inp.dx || inp.dy) { soll = Math.atan2(inp.dy, inp.dx); gas = 1; f.ziel = null; G.clickMarker = null; }
  else if (f.ziel) {
    const dx = f.ziel.x - L.x, dy = f.ziel.y - L.y, d = Math.hypot(dx, dy);
    if (d < 1.2) { f.ziel = null; G.clickMarker = null; }
    else { soll = Math.atan2(dy, dx); gas = Math.min(1, 0.25 + d / 6); }
  }
  // Eis: Auf zugefrorenen Seen und Flüssen liegen die Schiffe fest
  const W = G.world, ti = Math.floor(L.y) * W.N + Math.floor(L.x);
  if (iceTile(W, ti)) { gas = 0; f.v = 0; if (!(f.warnT > G.time)) { f.warnT = G.time + 6; log('Das Eis hält die Schiffe fest. Geh an Land (E), bis es taut.', 'bad'); } }
  let diff = 0;
  if (soll !== null) {
    diff = flWinkel(soll - f.h);
    const st = dreh * dt * (0.4 + 0.6 * Math.min(1, f.v / Math.max(0.1, vmax) + 0.35));
    f.h = flWinkel(f.h + Math.max(-st, Math.min(st, diff)));
  }
  // Wind und Riemen bestimmen die Fahrt auf diesem Kurs; beim scharfen Wenden nimmt das Schiff Fahrt heraus
  const fa = flFahrt(f, f.h);
  f.segel = fa.segel;
  const ziel = fa.v * gas * (0.35 + 0.65 * Math.max(0, Math.cos(Math.min(Math.PI / 2, Math.abs(diff)))));
  f.v += ziel > f.v ? Math.min(ziel - f.v, vmax * 0.22 * dt) : Math.max(ziel - f.v, -vmax * 0.5 * dt);
  if (f.v > 0.001) {
    const cx = Math.cos(f.h), cy = Math.sin(f.h), nx = L.x + cx * f.v * dt, ny = L.y + cy * f.v * dt;
    if (flWasser(nx, ny) && flWasser(nx + cx * 0.9, ny + cy * 0.9)) { L.x = nx; L.y = ny; }
    else {
      f.v = 0;
      if (!(f.warnT > G.time)) { f.warnT = G.time + 5; log('Land voraus! Dreh bei (W A S D) oder leg mit E an.', 'info'); }
    }
  }
  L.h = f.h;
  // Kielwasser: Der jüngste Punkt ist immer das erste Schiff; alle 0,4 Felder ein neuer
  const sp = f.spur, n = sp.length;
  if (n >= 2 && Math.hypot(sp[n - 2][0] - L.x, sp[n - 2][1] - L.y) < 0.4) sp[n - 1] = [L.x, L.y];
  else sp.push([L.x, L.y]);
  // Nur so lang, wie die Kolonne braucht
  const need = (f.schiffe.length - 1) * FL_ABST + 3;
  let len = 0;
  for (let k = sp.length - 1; k > 0; k--) len += Math.hypot(sp[k][0] - sp[k - 1][0], sp[k][1] - sp[k - 1][1]);
  while (sp.length > 2) { const seg = Math.hypot(sp[1][0] - sp[0][0], sp[1][1] - sp[0][1]); if (len - seg < need) break; len -= seg; sp.shift(); }
  for (let k = 1; k < f.schiffe.length; k++) {
    const q = flSpurPunkt(sp, k * FL_ABST), o = f.pos[k] || (f.pos[k] = { x: q.x, y: q.y, h: q.h });
    o.x = q.x; o.y = q.y;
    o.h = flWinkel(o.h + flWinkel(q.h - o.h) * Math.min(1, dt * 3));
  }
  // Held, Gefolge und Banner reisen an Bord des ersten Schiffs mit; die Kamera folgt dem Helden
  flVerstecke(L);
  p.x = L.x; p.y = L.y;
  p.moving = f.v > 0.05; p.dirX = Math.cos(f.h); p.dirY = Math.sin(f.h);
}

// Statuszeile auf See
export function flottePrompt() {
  const f = flotte();
  if (!f) return null;
  const kn = Math.round(f.v * 2), wd = windNow(), st = windStufe(wd.str);
  const wind = st === 'Flaute' ? 'Flaute' : `${windName(wd.dir)}, ${st}`;
  const antrieb = f.v < 0.05 ? '' : flFahrt(f, f.h).segel ? ' · unter Segel' : ' · die Mannschaft rudert';
  return `<b>Auf See</b> · ${f.schiffe.length > 1 ? `${f.schiffe.length} Schiffe in Kolonne` : `${FL_ARTEN[f.schiffe[0].art].name} „${flEsc(f.schiffe[0].name)}“`} · Fahrt ${kn} Knoten${antrieb} · Wind: ${wind} · <kbd>W A S D</kbd> steuern, Klick aufs Wasser: Kurs · <kbd>E</kbd> am Ufer anlegen`;
}

// Täglicher Unterhalt: Mannschaft, Ruderer, Ausbesserung
export function dailyFlotte() {
  const f = flotte();
  if (!f) return;
  G.s.gold = Math.max(0, G.s.gold - flUnterhalt(f));
}

// Zum Zeichnen (render.js): eigene Schiffe und die der Mitspieler (mp.js: Held mit .flotte)
export function flotteBilder() {
  const out = [], f = flotte();
  if (f) {
    const col = playerColor();
    f.schiffe.forEach((s, k) => {
      const q = f.pos[k];
      if (!q) return;
      const A = FL_ARTEN[s.art];
      out.push({ x: q.x, y: q.y, dir: q.h - Math.PI / 2, art: A.art, gg: s.gg || A.gg, sc: A.sc, color: col, eigen: true });
    });
  }
  for (const o of G.remoteUnits || []) {
    if (!o.flotte || o.rk !== 'held') continue;
    for (const q of o.flotte) {
      const A = FL_ARTEN[FL_ARTEN_IDS[q[3]]] || FL_ARTEN.kogge;
      out.push({ x: q[0], y: q[1], dir: q[2] - Math.PI / 2, art: A.art, gg: q[4] || A.gg, sc: A.sc, color: o.tunic || '#a8382c' });
    }
  }
  return out;
}
// Für die Mitspieler: die Schiffe, solange du auf See bist (sonst liegt die Flotte und wird nicht gesendet)
export function flotteMp() {
  const f = flotte();
  if (!f || !f.see) return null;
  return f.schiffe.map((s, k) => { const q = f.pos[k] || f.pos[0]; return [+q.x.toFixed(2), +q.y.toFixed(2), +q.h.toFixed(2), FL_ARTEN_IDS.indexOf(s.art), s.gg]; });
}

// ---------------------------------------------------------------- Tafel „Werft“ im Hafen
export function werftView(site) {
  const f = flotte(), g = flSeegegend(site), hier = f && !f.see && f.hafen === site.id;
  const b = flotteBedarf(), pl = flPlaetze(f), stall = flStall(f);
  let html = `<p class="lede">Die Werft von ${flEsc(site.name)} baut und verkauft Schiffe der Seegegend ${FL_SEE_NAME[g]}. Ein eigenes Schiff steuerst du selbst (<kbd>W A S D</kbd> oder ein Klick aufs Wasser), mit Gefolge und Bannern an Bord. Mehrere Schiffe fahren als Kolonne hintereinander.</p>`;
  // Eigene Flotte
  html += '<h3>Deine Schiffe</h3>';
  if (!f) html += '<p class="muted">Du hast noch kein Schiff.</p>';
  else {
    const wo = f.see ? 'auf See' : f.hafen === site.id ? 'hier im Hafen' : f.hafen && siteById(f.hafen) ? `im Hafen von ${flEsc(siteById(f.hafen).name)}` : 'vor Anker an einer Küste';
    html += `<p>${f.schiffe.length} ${f.schiffe.length === 1 ? 'Schiff liegt' : 'Schiffe liegen'} ${wo}. Platz an Bord: <b>${pl}</b>${stall ? `, dazu ${stall} Pferdeställe` : ''}. Unterhalt ${flUnterhalt(f)} Gold am Tag.</p>`;
    html += f.schiffe.map((s, i) => {
      const A = FL_ARTEN[s.art];
      return `<div class="action"><div><b>${A.name} „${flEsc(s.name)}“</b><p>${A.plaetze} Plätze${A.stall ? `, ${A.stall} Pferdeställe` : ''} · Unterhalt ${A.unterhalt} Gold am Tag</p></div>${hier ? `<button class="btn sm" data-act="fverk" data-i="${i}">Verkaufen (+${flotteVerkaufPreis(i)} Gold)</button>` : ''}</div>`;
    }).join('');
  }
  // Was muss mit
  const reicht = f && b.platz <= pl;
  html += `<div class="notice${f && !reicht ? ' bad' : ''}"><p><b>Mit an Bord müssen:</b> ${b.maenner} ${b.maenner === 1 ? 'Mann (du)' : 'Männer (du, Gefolge, Banner im Feld)'}${b.pferde ? `, ${b.pferde} Pferde${b.stall ? ` (${b.stall} davon im Stall)` : ''}` : ''}${b.karren ? `, ${b.karren} Karren` : ''}. Das sind <b>${b.platz} Plätze${f ? ` von ${pl}` : ''}</b>.</p><p class="meta">Ein Pferd ohne Stall braucht den Platz von zwei Männern, ein Karren mit Zugtier den von vier. Banner in der Garnison bleiben daheim.</p>${f && !reicht ? `<p>Es fehlen ${b.platz - pl} Plätze: Kauf noch ein Schiff.</p>` : ''}</div>`;
  if (hier) {
    const why = flotteBlock();
    html += `<div class="actions"><div class="action"><div><b>An Bord gehen und ablegen</b><p>Alle gehen an Bord. Danach steuerst du die Flotte selbst.</p></div><button class="btn" data-act="fbord" ${why ? `disabled title="${flEsc(why)}"` : ''}>An Bord</button></div></div>`;
  }
  // Angebot
  html += '<h3>Schiffe kaufen</h3>';
  html += flArtenHier(site).map((a) => {
    const A = FL_ARTEN[a], why = flotteKaufBlock(site, a);
    return `<div class="action"><div><b>${A.name} (${A.preis} Gold)</b><p>${A.text}</p><p class="meta">${A.plaetze} Plätze${A.stall ? ` und ${A.stall} Pferdeställe` : ''} · Fahrt bis ${Math.round(A.v * 2)} Knoten${A.dreh > 1.1 ? ' · wendig' : ''} · Unterhalt ${A.unterhalt} Gold am Tag</p></div><button class="btn" data-act="fkauf" data-art="${a}" ${why ? `disabled title="${flEsc(why)}"` : ''}>Kaufen</button></div>`;
  }).join('');
  html += '<p class="hint">Um 1190 setzte König Richard sein Heer auf großen Transportschiffen über: je etwa 40 Ritter mit ihren Pferden, 40 Fußknechte und 15 Seeleute. Galeeren trugen neben den Ruderern rund 50 Bewaffnete, Koggen und Knorren deutlich weniger.</p>';
  return html;
}

if (typeof window !== 'undefined') window.__ritterFlotte = { flotte, flotteKaufen, flotteVerkaufen, flotteEinschiffen, flotteAnlanden, flotteKlick, flotteBedarf, flotteBlock, flotteNahe, dailyFlotte, flArtenHier, flotteBilder, flFahrt, flottePrompt };
