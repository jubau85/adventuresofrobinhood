// Klangbild der Welt mit den Kennungen der Geräuschliste (geraeusche.js). Man hört von der Bildmitte aus.
// - Klangbetten (Art b) nach Gegend, Stunde, Jahreszeit und Wetter: Wald, Heide, Moor, Gebirge, Küste, Dorf, Stadt,
//   Burghof, Kloster, Schlacht, Belagerung, Turnier; darüber Regen, Sturm, Schneesturm, Grillen und Zikaden.
// - Einzelne Rufe der Umgebung: Vögel nach Tageszeit und Gegend, Hunde und Hähne in der Ferne, Ausrufer und Nachtwächter
//   in der Stadt, Möwen an der Küste, Donner beim Gewitter, Eis und Schnee im Winter.
// - Schleifen an Orten (Art o): Brände, Lagerfeuer, Wirtshaus am Abend, Marktstände, Brunnen, Klostergesang, Wagen,
//   marschierende Trupps, Schritte und Hufe des Helden nach dem Boden.
// - Glocken zur sechsten, zwölften und achtzehnten Stunde, Münzen beim Geldwechsel.
// Ohne Aufnahme bleibt eine Kennung still oder nimmt den erzeugten Ersatz (audio.js). Neue Aufnahmen in
// assets/sound/id/ sind ohne weitere Änderung an ihrer Stelle zu hören.

import { G } from './state.js';
import { T } from './data.js';
import { sitesNear, cityInside, fordAt, iceAt } from './world.js';
import { hourOf, seasonIndex, darkness } from './sim.js';
import { precip, weatherKind, snowLevel, regnetEs, windNow } from './weather.js';
import { flotte, flotteAnBord } from './flotte.js';
import { bodenAnteile } from './boden.js';
import { screenToWorld } from './iso.js';
import { nahListe } from './naehe.js';
import { castleSite, castleLayout, castlePlots } from './castle.js';
import { fairAt } from './wirtschaft.js';
import { sfx, sfxAt, loopAt, setBeds, hatAufnahme } from './audio.js';
// Ein Kampf läuft (wie inCombat in units.js, ohne dieses Modul zu laden)
const kbKampf = () => G.groups.some((g) => g.engaged);

const KB = { lageT: 0, lage: null, rufT: 4, lastHour: null, glocken: [], gold: null, schallT: 0, bgW: null, bgN: -1, bg: null, segel: null, spaeter: [], feld: null };

// Gebäude, die klingen (Feuer, Wirtshaus, Schmiede, Kloster, Markt, Brunnen, Schiff), in einem Raster von 16 Feldern
const KB_ZELLE = 16;
function kbRaster(W) {
  if (KB.bgW === W && KB.bgN === W.buildings.length) return KB.bg;
  const m = new Map();
  for (const b of W.buildings) {
    if (!(b.tavern || b.smithy || b.kloster || b.kind === 'stall' || b.lm === 'kathedrale' || b.kind === 'well' || b.kind === 'ship' || b.kind === 'church' || b.kind === 'fire' || b.kind === 'house' || b.kind === 'landmark' || b.muehle)) continue;
    const k = Math.floor(b.x / KB_ZELLE) * 65536 + Math.floor(b.y / KB_ZELLE);
    let l = m.get(k);
    if (!l) m.set(k, (l = []));
    l.push(b);
  }
  KB.bgW = W; KB.bgN = W.buildings.length; KB.bg = m;
  return m;
}
function kbGebaeude(W, x, y, r, pr) {
  const m = kbRaster(W), out = [];
  const x0 = Math.floor((x - r) / KB_ZELLE), x1 = Math.floor((x + r) / KB_ZELLE), y0 = Math.floor((y - r) / KB_ZELLE), y1 = Math.floor((y + r) / KB_ZELLE);
  for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) {
    const l = m.get(i * 65536 + j);
    if (l) for (const b of l) if (Math.abs(b.x - x) < r && Math.abs(b.y - y) < r && pr(b)) out.push(b);
  }
  return out;
}

// Was um die Bildmitte liegt: Anteile von Wald, Wasser, Meer und Hügeln, der nächste Ort, Zeit und Wetter
function kbLageNeu() {
  const W = G.world, c = screenToWorld(G.view.w / 2, G.view.h / 2, G.cam, G.view.w, G.view.h);
  let wald = 0, wasser = 0, meer = 0, huegel = 0, n = 0;
  for (let dy = -9; dy <= 9; dy += 3) for (let dx = -9; dx <= 9; dx += 3) {
    const x = Math.floor(c.x + dx), y = Math.floor(c.y + dy);
    n++;
    if (x < 0 || y < 0 || x >= W.N || y >= W.N) { wasser++; meer++; continue; }
    const i = y * W.N + x, t = W.tiles[i];
    if (t === T.FOREST) wald++;
    else if (t === T.WATER) { wasser++; if (W.sea && W.sea[i]) meer++; } else if (t === T.HILLS) huegel++;
  }
  let ort = null, od = 1e9;
  for (const s of sitesNear(W, c.x, c.y, 40)) {
    const d = Math.hypot(s.x - c.x, s.y - c.y) - (s.clear || 6);
    if (d < od) { od = d; ort = s; }
  }
  const inStadt = !!ort && ort.type === 'stadt' && cityInside(ort, c.x, c.y);
  // Brücke in der Nähe (die nächste Brückenkachel im Umkreis von sechs Feldern)
  let bruecke = null, bd = 7;
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    const x = Math.floor(c.x + dx), y = Math.floor(c.y + dy);
    if (x < 0 || y < 0 || x >= W.N || y >= W.N || W.tiles[y * W.N + x] !== T.BRIDGE) continue;
    const d = Math.hypot(dx, dy);
    if (d < bd) { bd = d; bruecke = { x: x + 0.5, y: y + 0.5 }; }
  }
  // Gaukler mit Zuschauern, ein Aufruhr, Pilger: Gruppen nahe der Bildmitte
  let gaukler = false, aufruhr = false;
  for (const g of G.groups) {
    if (!g.members.length || Math.abs(g.x - c.x) > 16 || Math.abs(g.y - c.y) > 16) continue;
    if (g.type === 'gaukler' && !g.path) gaukler = true;
    if (g.type === 'aufstand') aufruhr = true;
  }
  // Pferdestall der eigenen Burg
  let stall = null;
  const cs = castleSite();
  if (cs && G.s.castle && Math.abs(cs.x - c.x) < 20 && Math.abs(cs.y - c.y) < 20) {
    const pl = castlePlots(), lay = castleLayout(), i = pl.findIndex((q) => q && q.id === 'stall');
    if (i >= 0 && lay[i]) stall = { x: lay[i].x, y: lay[i].y };
  }
  const z = bodenAnteile(W, c.x, c.y);
  const h = hourOf();
  return {
    x: c.x, y: c.y, wald: wald / n, wasser: wasser / n, meer: meer / n, huegel: huegel / n,
    ort, ortD: od, inStadt, moor: z.moor, trocken: z.trocken, weide: z.weide, steppe: z.steppe,
    h, jz: seasonIndex(), nacht: darkness() > 0.35, regen: regnetEs() ? precip() : 0, gewitter: weatherKind() === 'gewitter',
    schneit: weatherKind() === 'schnee' ? precip() : 0, nebel: weatherKind() === 'nebel', schnee: snowLevel(),
    kampf: kbKampf(), bord: flotteAnBord(), wind: windNow().str, bruecke, gaukler, aufruhr, stall,
    messe: !!ort && od < 4 && !!fairAt(ort),
  };
}

// Tageszeit in vier Abschnitten: Morgen, Tag, Abend, Nacht
const kbZeit = (L) => (L.nacht ? 'nacht' : L.h < 9 ? 'morgen' : L.h >= 18 ? 'abend' : 'tag');

// Klangbetten für die Lage: [[Kennung, Lautstärke], ...]
function kbBetten(L) {
  const out = [], zt = kbZeit(L), winter = L.jz === 3 || L.schnee >= 0.5;
  const s = L.ort, nah = s && L.ortD < 2, tafel = G.ui && G.ui.panel;
  // Im Kerker: nur Tropfen, Ketten und Stille
  if (G.s.captive || tafel === 'kerker') return [['BRG-015', 0.7]];
  // In der Halle der eigenen Burg (Burgtafel offen): leer oder beim Festmahl voller Stimmen; Regen aufs Holzdach
  if (tafel === 'castle') {
    out.push([G.celebrate ? 'BRG-011' : 'BRG-012', 0.55]);
    if (L.regen > 0.3 && G.s.castle && (G.s.castle.level || 0) <= 1) out.push(['NAT-024', 0.5]);
  }
  // An Bord: Fahrt durchs Wasser, ruhige See oder Wellen am Rumpf, im Sturm die tobende See; der Rumpf knarrt, nachts
  // vor Anker hört man es unter Deck; bei Tag arbeiten die Seeleute
  if (L.bord) {
    const f = flotte(), v = f ? f.v : 0, sturm = L.wind >= 0.8 || L.gewitter;
    out.push([sturm ? 'SEE-015' : v > 0.3 ? 'SEE-012' : L.wind < 0.35 ? 'SEE-014' : 'SEE-013', 0.8]);
    out.push([L.nacht && v < 0.05 ? 'SEE-007' : 'SEE-001', 0.5]);
    if (!L.nacht && f && f.segel && !sturm) out.push(['SEE-008', 0.45]);
    if (L.regen > 0.15) out.push([L.regen > 0.55 ? 'NAT-023' : 'NAT-022', 0.6]);
    return out;
  }
  // Krieg geht allem vor: Belagerung, Schlacht, Turnier
  const sg = G.siege;
  if (sg && sg.site && Math.hypot(sg.site.x - L.x, sg.site.y - L.y) < 45) {
    out.push([L.nacht ? 'BEL-021' : 'BEL-020', 0.8]);
    // Im Heerlager selbst: Zelte, Feuer, Stimmen; Regen trommelt auf die Planen
    if (sg.camp && Math.hypot(sg.camp.x - L.x, sg.camp.y - L.y) < 14 && !sg.storm) {
      out.push([L.nacht ? 'SLA-013' : 'SLA-012', 0.65]);
      if (L.regen > 0.2) out.push(['NAT-025', 0.6]);
    }
  }
  // Die Banner stehen in Schlachtreihe und warten (Aufstellung); nach der Schlacht ziehen Plünderer über das Feld
  if (G.bb && G.bb.pause) out.push(['SLA-015', 0.7]);
  if (KB.feld && KB.feld.bis > G.time && !G.bb && Math.hypot(KB.feld.x - L.x, KB.feld.y - L.y) < 30) out.push(['SLA-010', 0.6]);
  const kaempfer = L.kampf ? kbKaempfer(L) : 0;
  if (kaempfer >= 12 && L.regen > 0.45) out.push(['SLA-008', 0.85]);
  else if (kaempfer >= 40) out.push(['SLA-001', 0.9]);
  else if (kaempfer >= 12) out.push(['SLA-004', 0.75]);
  else if (L.kampf && kbKaempfer(L, 70) >= 20) out.push(['SLA-003', 0.6]);
  const tr = G.s.tourney;
  if (G.tour && tr && tr.lx !== undefined && Math.hypot(tr.lx - L.x, tr.ly - L.y) < 25) { out.push(['TUR-001', 0.8]); if (L.regen > 0.2) out.push(['NAT-025', 0.5]); }
  // Gaukler mit Zuschauern, Aufruhr, Messe mit Viehmarkt
  if (L.aufruhr) out.push(['STA-029', 0.8]);
  if (L.gaukler && !L.nacht) out.push(['TUR-008', 0.6]);
  if (L.messe && !L.nacht) out.push(['STA-011', 0.55], ['DRF-009', 0.45]);
  // Hinrichtung: Die Menge drängt sich um den Galgen
  const ex = G.exec;
  if (ex && ex.g && (ex.stage === 'urteil' || ex.stage === 'gebet' || ex.stage === 'strang' || ex.stage === 'haengen') && Math.hypot(ex.g.x - L.x, ex.g.y - L.y) < 16) out.push(['DRF-009', 0.6]);
  // Im Pferdestall der eigenen Burg
  if (L.stall && Math.hypot(L.stall.x - L.x, L.stall.y - L.y) < 4) out.push(['PFD-025', 0.6]);
  // Wind heult um den Burgturm
  if (nah && (s.type === 'burg' || s.type === 'spieler') && L.wind >= 0.6) out.push(['NAT-032', 0.55]);
  // Orte
  if (L.inStadt) {
    // Gerberviertel riecht man nicht, aber man hört es; mehrere Werkstätten machen eine Handwerkergasse
    if (L.h >= 7 && L.h < 18) {
      const werke = kbGebaeude(G.world, L.x, L.y, 10, (b) => b.werk);
      if (werke.some((b) => b.werk === 'gerberei')) out.push(['STA-013', 0.45]);
      else if (werke.length >= 2) out.push(['STA-012', 0.45]);
    }
    if (zt === 'morgen' && s.port && L.meer > 0.05 && kbMarktNah(L)) out.push(['STA-010', 0.6]);
    if (kbBrennt(L) >= 3) out.push(['STA-028', 0.9]);
    else if (L.regen > 0.3) out.push(['STA-006', 0.75]);
    else if (winter) out.push(['STA-007', 0.7]);
    else if (zt === 'tag' && kbDomNah(L)) out.push(['STA-017', 0.75]);
    else if (zt === 'tag' && !kbMarktNah(L) && kbStrasse(L)) out.push(['STA-003', 0.75]);
    else out.push([zt === 'morgen' ? 'STA-001' : zt === 'tag' ? (kbMarktNah(L) ? 'STA-009' : 'STA-002') : zt === 'abend' ? 'STA-004' : 'STA-005', 0.75]);
    if (s.port && L.meer > 0.05) out.push(['SEE-020', 0.6]);
  } else if (s && s.type === 'stadt' && L.ortD < 22) {
    out.push(['STA-008', 0.5]);
  } else if (nah && (s.type === 'dorf' || s.type === 'markt' || s.type === 'hof' || s.type === 'halle')) {
    if (L.regen > 0.3) out.push(['DRF-005', 0.7]);
    else if (winter) out.push(['DRF-006', 0.7]);
    else if (s.type === 'markt' && zt === 'tag') out.push(['DRF-007', 0.7]);
    else out.push([zt === 'morgen' ? 'DRF-001' : zt === 'tag' ? 'DRF-002' : zt === 'abend' ? 'DRF-003' : 'DRF-004', 0.7]);
    if (G.world.buildings && kbBrennt(L) >= 3) out.push(['FEU-013', 0.85], ['DRF-016', 0.75]);
  } else if (nah && (s.type === 'burg' || s.type === 'spieler') && !L.nacht) {
    out.push(['BRG-009', 0.65]);
  } else if (nah && s.type === 'abtei' && !L.nacht) {
    out.push(['KIR-011', 0.6]);
  }
  // Land darunter, leiser in Orten
  const leise = out.length ? 0.45 : 0.75;
  if (L.meer > 0.25) out.push([L.huegel > 0.2 ? 'SEE-022' : 'SEE-023', 0.75]);
  else if (winter) out.push([L.nacht ? 'NAT-036' : 'NAT-035', leise]);
  else if (L.wald > 0.35) {
    if (L.wasser > 0.04) out.push(['NAT-006', leise]);
    else if (L.nacht) out.push(['NAT-003', leise]);
    else if (L.jz === 0 && L.h < 10) out.push(['NAT-001', leise]);
    else if (L.jz === 2) out.push(['NAT-004', leise]);
    else if (L.moor > 0.4 || kbNordwald(L)) out.push(['NAT-005', leise]);
    else out.push(['NAT-002', leise]);
  } else if (L.huegel > 0.45) out.push(['NAT-009', leise]);
  else if (L.moor > 0.5) out.push(['NAT-007', leise]);
  else if (!L.nacht) out.push([hatAufnahme('NAT-008') || L.jz > 1 || L.regen > 0.35 ? 'NAT-008' : 'wiese_tag', leise]);
  else out.push(['NAT-003', leise * 0.8]);
  // Wasser: Fluss oder Bach (Meer schon oben)
  if (L.meer < 0.1 && L.wasser > 0.15) out.push(['NAT-016', 0.55]);
  else if (L.meer < 0.1 && L.wasser > 0.03 && !winter) out.push(['NAT-015', 0.5]);
  // Insekten: Grillen in der Sommernacht, Zikaden in der Mittagshitze des Südens
  if (L.jz === 1 && L.nacht && !L.inStadt && L.regen < 0.2) out.push(['WLD-031', 0.55]);
  if (L.jz === 1 && L.trocken > 0.5 && L.h >= 10 && L.h < 18 && L.regen < 0.2) out.push(['WLD-032', 0.6]);
  if ((L.jz === 1 || L.jz === 0) && L.wasser > 0.03 && L.meer < 0.1 && (zt === 'abend' || L.nacht)) out.push(['WLD-034', 0.35]);
  // Wetter
  if (L.gewitter) out.push(['NAT-026', 0.85], [L.regen > 0.9 ? 'NAT-031' : 'NAT-023', 0.65]);
  else if (L.regen > 0.85) out.push(['NAT-031', 0.8]);
  else if (L.regen > 0.55) out.push(['NAT-023', 0.75]);
  else if (L.regen > 0.15) out.push(['NAT-022', 0.6]);
  if (L.schneit > 0.75) out.push(['NAT-037', 0.8]);
  else if ((L.huegel > 0.35 || L.meer > 0.2) && L.regen < 0.55) out.push(['NAT-030', 0.45]);
  return out;
}
// Skandinavien und das Baltikum: Nadelwald
const KB_NORD = new Set(['se', 'no', 'pr', 'dk']);
function kbNordwald(L) { return !!L.ort && KB_NORD.has(L.ort.realm); }
// Ein paar Tiere einer Art in der Nähe (für Melken und Schafschur)
function kbTiere(L, kind) {
  const p = G.s.player;
  if (!p) return false;
  let n = 0;
  for (const a of nahListe('tiere', G.animals, 60, G.heroes && G.heroes.length ? G.heroes : [p])) if (a.kind === kind && !a.dead && Math.abs(a.x - L.x) < 14 && Math.abs(a.y - L.y) < 14 && ++n >= 2) return true;
  return false;
}
function kbMarktNah(L) { return kbGebaeude(G.world, L.x, L.y, 9, (b) => b.kind === 'stall').length > 0; }
// Vor dem Dom: eine Kathedrale ganz nah bei der Bildmitte
function kbDomNah(L) { return kbGebaeude(G.world, L.x, L.y, 8, (b) => b.kind === 'landmark' && b.lm === 'kathedrale').length > 0; }
// Auf einer Straße der Stadt (gepflasterter Weg unter der Bildmitte)
function kbStrasse(L) { const W = G.world, x = Math.floor(L.x), y = Math.floor(L.y); return x >= 0 && y >= 0 && x < W.N && y < W.N && W.tiles[y * W.N + x] === T.ROAD; }
function kbBrennt(L) { return kbGebaeude(G.world, L.x, L.y, 14, (b) => b.fire > G.time).length; }
function kbKaempfer(L, r = 25) {
  let n = 0;
  for (const u of G.combatants || G.units) {
    if (!u.dead && u.combatT > 0 && Math.abs(u.x - L.x) < r && Math.abs(u.y - L.y) < r && ++n >= 40) break;
  }
  return n;
}

// Einzelne Rufe der Umgebung: [Kennung, Gewicht], nach der Lage gewählt
function kbRufe(L) {
  const r = [], zt = kbZeit(L), winter = L.jz === 3, land = !L.inStadt, nass = L.regen > 0.5;
  // An Bord: Schritte auf Deck, das Segel bläht sich, Möwen; im Sturm bricht eine Welle über Deck, selten geht einer über Bord
  if (L.bord) {
    const f = flotte(), sturm = L.wind >= 0.8 || L.gewitter;
    r.push(['SEE-006', 1]);
    if (f && f.segel) r.push(['SEE-004', sturm ? 0.5 : 1]);
    if (sturm) r.push(['SEE-016', 2], ['SEE-019', 0.08]);
    if (L.meer > 0.05 && !sturm) r.push(['SEE-021', 1]);
    return r;
  }
  if (nass) return r;
  if (!L.nacht && !winter && land) {
    if (zt === 'morgen' || zt === 'abend') r.push(['WLD-022', 4]);
    if (L.wald > 0.3) { r.push(['WLD-020', 2], ['NAT-011', 1], ['WLD-015', 1]); if (L.jz === 0) r.push(['WLD-021', 3]); }
    if (L.wald < 0.2 && L.meer < 0.2 && (L.jz === 0 || L.jz === 1)) r.push(['WLD-024', 3], ['WLD-035', 1]);
    if (L.wald < 0.3) r.push(['WLD-025', 1]);
    if (L.huegel > 0.3) r.push(['WLD-026', 1]);
    if (L.jz === 2) r.push(['WLD-029', 1], ['WLD-028', 1]);
    if (L.wasser > 0.05 && L.meer < 0.1) r.push(['WLD-030', 0.5]);
    r.push(['WLD-027', 0.5]);
  }
  if (!L.nacht && (L.jz >= 2 || L.wald < 0.2)) r.push(['WLD-016', 1], ['WLD-017', L.jz >= 2 ? 1 : 0.3]);
  if (L.nacht && land) {
    if (L.wald > 0.2) r.push(['WLD-018', 3], ['NAT-012', 0.6]);
    if (L.huegel > 0.2 || L.wald > 0.4) r.push(['WLD-019', 1]);
    if (L.jz === 0 || (L.jz === 1 && L.h < 2)) r.push(['WLD-023', 2]);
    if (L.wald > 0.3) r.push(['NAT-011', 0.7]);
  }
  if (L.wald > 0.4 && L.regen < 0.2 && (L.huegel > 0.2 || L.meer > 0.1)) r.push(['NAT-013', 0.5]);
  if (L.meer > 0.05) r.push(['SEE-021', 4]);
  // Orte
  const s = L.ort;
  if (s && L.ortD < 30 && (s.type === 'dorf' || s.type === 'hof' || s.type === 'halle' || s.type === 'markt' || s.type === 'stadt')) {
    r.push(['HOF-035', 1.5]);
    if (L.h >= 4.5 && L.h < 8) r.push(['HOF-026', 3]);
    if (L.weide > 0.4 || s.realm === 'ch' || s.realm === 'at') r.push(['HOF-008', 1.5]);
  }
  // Dorfleben am Tag: Türen, Fensterläden, Wasser vor die Tür, ein Pfiff nach dem Hund, Kinder, Arbeit nach der Jahreszeit
  if (s && L.ortD < 6 && !L.nacht && (s.type === 'dorf' || s.type === 'hof' || s.type === 'halle' || s.type === 'markt')) {
    r.push(['DRF-018', 0.4], ['DRF-019', 0.4], ['MEN-012', 0.4], ['MEN-006', 0.15], ['MEN-015', 0.15], ['MEN-013', 0.3]);
    if (zt === 'morgen') r.push(['DRF-023', 1], ['DRF-025', 0.8], ['MEN-008', 0.3]);
    if (zt === 'morgen' && kbTiere(L, 'kuh')) r.push(['HOF-009', 1]);
    if (L.jz === 0 && zt === 'tag' && kbTiere(L, 'schaf')) r.push(['HOF-014', 0.8]);
    if (L.jz === 0 && zt !== 'abend') r.push(['HWK-022', 0.6]);
    if (L.jz === 2 && zt === 'tag') r.push(['HWK-018', 1], ['HWK-019', 0.5], ['HWK-020', 0.8], ['HWK-021', 0.5]);
    if (L.jz === 3 && zt === 'tag') r.push(['HWK-021', 0.6]);
    if (s.type === 'markt') r.push(['HWK-026', 0.4], ['HWK-027', 0.4]);
  }
  // Holzfäller im Wald: ein Baum fällt
  if (!L.nacht && !winter && L.wald > 0.35 && s && L.ortD < 25) r.push(['HWK-007', 0.4], ['NAT-014', 0.2]);
  // Vor der Stadt: die Klapper eines Aussätzigen
  if (s && s.type === 'stadt' && !L.inStadt && L.ortD < 12 && !L.nacht) r.push(['DRF-027', 0.3]);
  if (L.inStadt) {
    if (!L.nacht) r.push(['STA-021', 0.6], ['SIG-007', 0.3], ['STA-023', 0.4], ['MEN-004', 0.4], ['MEN-001', 0.4], ['MEN-002', 0.3], ['MEN-014', 0.2],
      ['MEN-003', 0.3], ['MEN-005', 0.15], ['MEN-006', 0.15], ['MEN-015', 0.15], ['STA-026', 0.12], ['DRF-018', 0.3], ['DRF-020', 0.15],
      ['HWK-010', 0.2], ['HWK-011', 0.2], ['HWK-026', 0.25], ['HWK-027', 0.25], ['MEN-013', 0.25]);
    if (L.h >= 6 && L.h < 9) r.push(['STA-024', 0.3], ['DRF-023', 0.4]);
    if (L.nacht) r.push(['STA-022', 1.5], ['HOF-045', 0.4], ['MEN-016', 0.15]);
    if (s && s.port) r.push(['SEE-009', 0.4]);
  }
  if (winter && L.ort && L.ortD < 4) r.push(['NAT-040', 0.5], ['NAT-041', 0.5]);
  if (winter && G.world.frozen && L.wasser > 0.05 && L.meer < 0.1) r.push(['NAT-038', 1.5]);
  if (L.regen > 0.15 && L.ort && L.ortD < 4) r.push(['NAT-033', 0.5]);
  return r;
}
// Eine Kennung nach Gewicht aus [[Kennung, Gewicht], ...]
function kbWahl(r) {
  let sum = 0;
  for (const e of r) sum += e[1];
  let k = Math.random() * sum, id = r[0][0];
  for (const e of r) { k -= e[1]; if (k <= 0) { id = e[0]; break; } }
  return id;
}
function kbRufen(L) {
  const r = kbRufe(L);
  if (!r.length) return;
  const id = kbWahl(r);
  // Irgendwo im Bild oder knapp daneben: von dort kommt der Ruf (links, rechts, nah, fern)
  const a = Math.random() * Math.PI * 2, d = 6 + Math.random() * 14;
  sfxAt(id, L.x + Math.cos(a) * d, L.y + Math.sin(a) * d, 0.8, 30);
}

// Schleifen an Orten in der Nähe der Bildmitte
function kbOrte(L) {
  const W = G.world, zt = kbZeit(L);
  let n = 0;
  for (const b of kbGebaeude(W, L.x, L.y, 18, (b) => b.fire > G.time)) { loopAt(`brand${b.x},${b.y}`, 'FEU-011', b.x, b.y, 0.9, 18); if (++n >= 3) break; }
  n = 0;
  for (const c of W.camps || []) {
    if (Math.abs(c.x - L.x) > 16 || Math.abs(c.y - L.y) > 16) continue;
    loopAt(`lager${c.id}`, 'FEU-001', c.x, c.y, 0.75, 14);
    if (++n >= 2) break;
  }
  // Wirtshaus am Abend: Spielmann und Stimmen, gedämpft durch die Wand
  if (L.h >= 17 || L.h < 1) {
    const t = kbGebaeude(W, L.x, L.y, 12, (b) => b.tavern)[0];
    if (t) {
      loopAt('wirtshaus', 'TAV-012', t.x, t.y, 0.7, 14);
      // Drinnen: Krüge stoßen an, Würfel fallen, es wird gelacht, selten geht ein Krug zu Bruch oder eine Bank um
      if (!G.fast && Math.random() < 0.2 * 0.12) sfxAt(kbWahl([['TAV-003', 3], ['TAV-007', 2], ['MEN-003', 2], ['TAV-004', 1], ['TAV-005', 1], ['TAV-011', 0.4], ['TAV-010', 0.2]]), t.x, t.y, 0.6, 14);
    }
  }
  // Markt bei Tag: Händler preisen an, es wird gefeilscht
  if (zt === 'tag' || (zt === 'morgen' && L.h >= 7)) {
    const st = kbGebaeude(W, L.x, L.y, 12, (b) => b.kind === 'stall');
    if (st.length) { loopAt('markt1', 'DRF-010', st[0].x, st[0].y, 0.7, 14); if (st.length > 2) loopAt('markt2', 'DRF-011', st[2].x, st[2].y, 0.6, 12); }
  }
  // Brunnen in der Stadt plätschert, im Dorf quietscht ab und zu die Winde
  if (!L.nacht) {
    const w = kbGebaeude(W, L.x, L.y, 8, (b) => b.kind === 'well')[0];
    if (w) {
      if (L.inStadt) loopAt('brunnen', 'STA-018', w.x, w.y, 0.55, 9);
      else {
        if (Math.random() < 0.02) sfxAt('DRF-024', w.x, w.y, 0.7, 12);
        // Am Dorfbrunnen wird geschwatzt, nebenan spielen Kinder (nicht bei Regen)
        if (L.regen < 0.3) { loopAt('plausch', 'DRF-008', w.x + 1, w.y, 0.45, 10); if (zt === 'tag') loopAt('kinder', 'DRF-012', w.x - 2, w.y + 2, 0.45, 12); }
      }
    }
  }
  // Klostergesang zu den Stundengebeten
  const hora = (L.h >= 5 && L.h < 6.5) || (L.h >= 11.5 && L.h < 12.5) || (L.h >= 17.5 && L.h < 19) || L.h >= 23 || L.h < 0.5;
  if (hora) {
    const k = kbGebaeude(W, L.x, L.y, 14, (b) => b.kloster)[0];
    if (k) loopAt('kloster', 'KIR-006', k.x, k.y, 0.7, 16);
  }
  // Schmiede bei der Arbeit (Esse, Blasebalg); die Schläge selbst kommen aus playWork
  if (L.h >= 7 && L.h < 18) {
    const sm = kbGebaeude(W, L.x, L.y, 10, (b) => b.smithy)[0];
    if (sm) {
      loopAt('schmiede', 'HWK-002', sm.x, sm.y, 0.5, 12);
      if (!G.fast && Math.random() < 0.2 * 0.05) sfxAt(Math.random() < 0.6 ? 'HWK-003' : 'HWK-005', sm.x, sm.y, 0.6, 12);
    }
  }
  // Schiffe am Kai: Tauwerk knarrt, Segel schlagen im Wind
  const sh = kbGebaeude(W, L.x, L.y, 10, (b) => b.kind === 'ship')[0];
  if (sh) loopAt('schiff', 'SEE-005', sh.x, sh.y, 0.6, 12);
  kbHerden(L);
  kbSchiff(L);
  kbStaetten(L);
  // Während der Aufstellung schlagen Männer die Waffen auf die Schilde
  if (G.bb && G.bb.pause && Math.random() < 0.2 * 0.08) sfxAt('RUE-004', L.x + (Math.random() - 0.5) * 8, L.y + (Math.random() - 0.5) * 8, 0.6, 20);
  // Frösche am Wasser in Frühling und Sommer, abends und nachts
  if ((L.jz === 0 || L.jz === 1) && L.wasser > 0.03 && L.meer < 0.1 && (zt === 'abend' || L.nacht)) loopAt('froesche', 'WLD-033', L.x + 3, L.y - 2, 0.55, 20);
}

// Weitere Orte, die klingen: Galgen, Stadttor, Brücke, Burgbaustelle, Werkstätten, Hafenkran, Heerlager und
// Belagerungswerke, Söldnerlager, Burg (Banner, Tauben, Wache, Stall), Kloster, Turnierplatz
const KB_WERK = { backhaus: 'HWK-025', toepferei: 'HWK-024' };
function kbStaetten(L) {
  const W = G.world, zt = kbZeit(L), s = L.ort, ruhig = !G.fast;
  // Am Galgen knarrt der Strick im Wind, im Sommer summen Fliegen
  const ex = G.exec;
  if (ex && ex.g && ex.hanged && Math.abs(ex.g.x - L.x) < 20 && Math.abs(ex.g.y - L.y) < 20) {
    loopAt('galgen', 'DRF-026', ex.g.x, ex.g.y, 0.6, 14);
    if (L.jz === 1) loopAt('fliegen', 'HOF-046', ex.g.x, ex.g.y, 0.4, 6);
  }
  // Stadttor mit Verkehr bei Tag
  if (s && s.type === 'stadt' && s.cityPlan && s.cityPlan.gates && !L.nacht && L.ortD < 14) {
    let best = null, bd = 14;
    for (const [gx, gy] of s.cityPlan.gates) { const d = Math.hypot(gx - L.x, gy - L.y); if (d < bd) { bd = d; best = [gx, gy]; } }
    if (best) loopAt('stadttor', 'STA-014', best[0] + 0.5, best[1] + 0.5, 0.6, 12);
  }
  // Brücke: Wasser unter den Bögen, Leute darauf
  if (L.bruecke && !L.nacht && L.jz !== 3) loopAt('bruecke', 'STA-015', L.bruecke.x, L.bruecke.y, 0.5, 10);
  // Baustelle der eigenen Burg bei Tageslicht; ab und zu hebt der Flaschenzug eine Last
  const con = G.s.castle && G.s.castle.construction;
  if (con && L.h >= 6 && L.h < 19) {
    const cs = castleSite();
    if (cs && Math.abs(cs.x - L.x) < 30 && Math.abs(cs.y - L.y) < 30) {
      const q = con.plot != null ? castleLayout()[con.plot] : null, bx = q ? q.x : cs.x, by = q ? q.y : cs.y;
      loopAt('baustelle', 'HWK-012', bx, by, 0.65, 18);
      if (ruhig && Math.random() < 0.2 * 0.04) sfxAt('HWK-014', bx, by, 0.6, 16);
    }
  }
  // Werkstätten der Betriebe: Backofen, Töpferscheibe, Hobel in der Zimmerei
  if (L.h >= 7 && L.h < 18 && (L.inStadt || L.ortD < 4)) {
    let n = 0;
    for (const b of kbGebaeude(W, L.x, L.y, 10, (q) => q.werk)) {
      const id = KB_WERK[b.werk];
      if (id && n < 2) { loopAt(`werk${b.werk}`, id, b.x, b.y, 0.5, 10); n++; }
      if (b.werk === 'zimmerei' && ruhig && Math.random() < 0.2 * 0.06) sfxAt('HWK-010', b.x, b.y, 0.55, 10);
    }
  }
  // Mühlen (world.js placeMills): Das Wasserrad klappert, solange der Fluss offen ist; die Bockwindmühle knarrt und
  // rauscht nur, wenn ihre Flügel im Wind gehen (wie im Bild, render.js muehleBild)
  const mu = kbGebaeude(W, L.x, L.y, 12, (b) => b.muehle)[0];
  if (mu) {
    if (mu.muehle === 'wind') { if (windNow().str >= 0.25) loopAt('muehle', 'HWK-016', mu.x, mu.y, 0.6, 14); }
    else if (!iceAt(W, mu.x + (mu.flip ? 0 : 1), mu.y + (mu.flip ? 1 : 0))) loopAt('muehle', 'HWK-015', mu.x, mu.y, 0.65, 13);
  }
  // Hafen bei Tag: Der Tretkran lädt die Schiffe
  if (s && s.port && !L.nacht && (L.inStadt || L.ortD < 6)) {
    const sh = kbGebaeude(W, L.x, L.y, 12, (b) => b.kind === 'ship')[0];
    if (sh) loopAt('hafenkran', 'STA-016', sh.x, sh.y, 0.5, 12);
  }
  // Heerlager vor der belagerten Burg: Fackeln bei Nacht, einer schnarcht, morgens wird gegähnt; die Werke
  const sg = G.siege;
  if (sg && sg.camp && !sg.mirror && Math.abs(sg.camp.x - L.x) < 24 && Math.abs(sg.camp.y - L.y) < 24) {
    const c = sg.camp;
    if (L.nacht) { loopAt('fackel', 'FEU-003', c.x + 1, c.y - 1, 0.5, 10); if (ruhig && Math.random() < 0.2 * 0.03) sfxAt('MEN-007', c.x + 2, c.y + 1, 0.5, 10); }
    else if (zt === 'morgen' && ruhig && Math.random() < 0.2 * 0.02) sfxAt('MEN-008', c.x - 1, c.y + 2, 0.5, 10);
    const Lb = sg.L, w = sg.walls, vor = w && w.breachOut ? w.breachOut : { x: (c.x + sg.site.x) / 2, y: (c.y + sg.site.y) / 2 };
    if (Lb && Lb.build && Lb.build.some((b) => b.id === 'stollen')) loopAt('mineure', 'BEL-017', (vor.x + c.x) / 2, (vor.y + c.y) / 2, 0.6, 14);
    // Der Belagerungsturm rollt im Sturm heran
    if (sg.storm && sg.entry === 'turm' && sg.t < 14 && w) loopAt('belturm', 'BEL-015', w.breachOut.x, w.breachOut.y, 0.8, 30);
    // Von Brandpfeilen getroffen: Turm oder Ramme brennen vor der Mauer
    if (sg.brennt && sg.brennt.bis > G.time) loopAt('belbrand', 'BEL-019', sg.brennt.x, sg.brennt.y, 0.75, 22);
  }
  // Lager in der Wildnis: abends brodelt der Kessel; im Söldnerlager ist Heerlager-Betrieb
  if (L.h >= 17 && L.h < 21) {
    for (const c of W.camps || []) {
      if (Math.abs(c.x - L.x) > 12 || Math.abs(c.y - L.y) > 12) continue;
      loopAt('kessel', 'BRG-014', c.x + 0.6, c.y, 0.5, 8);
      break;
    }
  }
  // Burg: Banner im Wind, Tauben bei Tag, die Wache macht nachts die Runde; im eigenen Stall fressen die Pferde
  if (s && (s.type === 'burg' || s.type === 'spieler') && L.ortD < 6) {
    if (L.wind >= 0.35) loopAt('burgbanner', 'NAT-034', s.x, s.y - 1, 0.5, 14);
    if (L.nacht) loopAt('wache', 'BRG-017', s.x + 2, s.y + 2, 0.5, 14);
    else if (L.jz !== 3) loopAt('tauben', 'HOF-031', s.x - 2, s.y - 1, 0.4, 10);
  }
  if (L.stall && !L.nacht) loopAt('hafer', 'PFD-024', L.stall.x, L.stall.y, 0.5, 8);
  // Kaminfeuer in der Halle, wenn die Burgtafel offen ist (abends, nachts, im Winter)
  if (G.ui && G.ui.panel === 'castle' && (L.nacht || L.h >= 17 || L.jz === 3)) { const cs = castleSite(); if (cs) loopAt('kamin', 'FEU-002', L.x, L.y, 0.45, 30); }
  // Kloster: Bienen im Klostergarten (Sommer), außerhalb der Stundengebete leises Beten in der Kirche
  if (s && s.type === 'abtei' && L.ortD < 6) {
    if (L.jz === 1 && !L.nacht && L.regen < 0.2) loopAt('bienen', 'HOF-044', s.x + 3, s.y + 3, 0.45, 8);
    const k = kbGebaeude(W, L.x, L.y, 8, (b) => b.kloster)[0];
    const hora = (L.h >= 5 && L.h < 6.5) || (L.h >= 11.5 && L.h < 12.5) || (L.h >= 17.5 && L.h < 19) || L.h >= 23 || L.h < 0.5;
    if (k && !hora && !L.nacht) loopAt('beten', 'KIR-008', k.x, k.y, 0.35, 6);
  }
  // Turnierplatz: viele Banner im Wind
  const tr = G.s.tourney;
  if (G.tour && tr && tr.lx !== undefined && Math.abs(tr.lx - L.x) < 20 && Math.abs(tr.ly - L.y) < 20) loopAt('turnierbanner', 'TUR-009', tr.lx, tr.ly - 3, 0.55, 18);
}

// Herden in der Nähe: ab drei Tieren einer Art klingt die Herde als Schleife an ihrer Mitte (Rinder auf der Weide,
// Schafe, Ziegen mit Glocken, Schweine am Trog, Hühnerschar); nachts ruhen sie
const KB_HERDE = { kuh: 'HOF-003', schaf: 'HOF-012', ziege: 'HOF-048', schwein: 'HOF-017', huhn: 'HOF-023' };
function kbHerden(L) {
  if (L.nacht) return;
  const p = G.s.player;
  if (!p) return;
  const sum = {};
  for (const a of nahListe('tiere', G.animals, 60, G.heroes && G.heroes.length ? G.heroes : [p])) {
    const id = KB_HERDE[a.kind];
    if (!id || a.dead || Math.abs(a.x - L.x) > 16 || Math.abs(a.y - L.y) > 16) continue;
    const e = sum[a.kind] || (sum[a.kind] = { x: 0, y: 0, n: 0 });
    e.x += a.x; e.y += a.y; e.n++;
  }
  for (const k in sum) { const e = sum[k]; if (e.n >= 3) loopAt(`herde_${k}`, k === 'schwein' && L.inStadt ? 'STA-025' : KB_HERDE[k], e.x / e.n, e.y / e.n, k === 'huhn' ? 0.5 : 0.6, 16); }
}

// An Bord: Riemen bei Flaute oder gegen den Wind (auf der Galeere mit Taktgeber), das Segel schlägt bei schwachem Wind;
// wechselt die Flotte von den Riemen aufs Segel, wird es gesetzt
function kbSchiff(L) {
  const f = L.bord ? flotte() : null;
  if (!f) { KB.segel = null; return; }
  const p = G.s.player;
  if (!f.segel && f.v > 0.05) {
    loopAt('rudern', 'SEE-017', p.x, p.y, 0.65, 16);
    if (f.schiffe.some((sch) => sch.art === 'galeere')) loopAt('takt', 'SEE-018', p.x, p.y, 0.6, 16);
  } else if (f.segel && L.wind < 0.25) loopAt('segel', 'SEE-002', p.x, p.y, 0.5, 14);
  if (KB.segel === false && f.segel && !G.fast) sfxAt('SEE-003', p.x, p.y, 0.7, 16);
  KB.segel = !!f.segel;
}

// Unterwegs: Wagen und marschierende Trupps in der Nähe
function kbUnterwegs(L) {
  let karren = 0, trupps = 0;
  for (const g of G.groups) {
    if (!g.members.length) continue;
    let mx = 0, my = 0, n = 0, reiter = 0;
    for (const m of g.members) {
      if (m.dead || !m.moving || Math.abs(m.x - L.x) > 24 || Math.abs(m.y - L.y) > 24) continue;
      if (m.wagon && karren < 3) {
        const W = G.world, t = W.tiles[Math.floor(m.y) * W.N + Math.floor(m.x)];
        const stadt = L.inStadt || t === T.BRIDGE;
        loopAt(`karren${m.id || karren}`, stadt ? 'PFD-028' : m.wagon === 'karren' ? 'HOF-007' : 'PFD-027', m.x, m.y, 0.75, 16);
        // Im Regen bleibt ein Karren auf dem Feldweg ab und zu im Schlamm stecken
        if (!stadt && L.regen > 0.45 && t !== T.ROAD && !G.fast && Math.random() < 0.2 * 0.01) sfxAt('PFD-029', m.x, m.y, 0.7, 16);
        karren++;
        continue;
      }
      mx += m.x; my += m.y; n++;
      if (m.mounted) reiter++;
    }
    // Pilger singen auf dem Weg; ein Reitertrupp donnert ab und zu im Galopp vorbei
    if ((n >= 6 || (g.type === 'pilger' && n >= 3)) && trupps < 2) {
      loopAt(`trupp${trupps}`, g.type === 'pilger' ? 'KIR-012' : reiter > n / 2 ? 'PFD-018' : n >= 20 ? 'SLA-014' : 'SCH-016', mx / n, my / n, 0.8, 26);
      if (reiter > n / 2 && g.run !== false && !G.fast && !(G.time - (g.galoppT || -99) < 30) && Math.random() < 0.2 * 0.02) { g.galoppT = G.time; sfxAt('PFD-019', mx / n, my / n, 0.75, 26); }
      trupps++;
    }
  }
  // Eigene Banner auf dem Marsch
  let mx = 0, my = 0, n = 0, reiter = 0;
  for (const u of G.s.troops || []) {
    if (u.dead || !u.moving || Math.abs(u.x - L.x) > 24 || Math.abs(u.y - L.y) > 24) continue;
    mx += u.x; my += u.y; n++;
    if (u.mounted) reiter++;
  }
  if (n >= 6) loopAt('eigene', reiter > n / 2 ? 'PFD-018' : n >= 20 ? 'SLA-014' : 'SCH-016', mx / n, my / n, 0.8, 26);
}

// Schritte und Hufe des Helden nach dem Boden: Erde, Gras, Laub, Kies, Stein, Holz, Schlamm, Schnee, Wasser
function kbSchritte(L) {
  const p = G.s.player, W = G.world;
  if (!p || p.dead || p.hidden || !p.moving) return;
  const i = Math.floor(p.y) * W.N + Math.floor(p.x), t = W.tiles[i];
  const s = L.ort, stein = (L.inStadt && s && cityInside(s, p.x, p.y)) || (s && (s.type === 'burg' || s.type === 'spieler') && Math.hypot(s.x - p.x, s.y - p.y) < 4);
  const schnee = snowLevel() >= 0.5 && !stein, nass = L.regen > 0.4;
  const furt = fordAt(W, p.x, p.y) || (t === T.WATER && !iceAt(W, p.x, p.y));
  let id;
  if (p.mounted) {
    if (furt) id = 'PFD-015';
    else if (t === T.BRIDGE) id = 'PFD-013';
    else if (schnee) id = 'PFD-016';
    else if (stein) id = p.run ? 'PFD-012' : 'PFD-011';
    else if (nass && (t === T.ROAD || t === T.FIELD)) id = 'PFD-014';
    else id = p.run ? 'PFD-010' : 'PFD-008';
  } else {
    if (furt) id = 'SCH-009';
    else if (t === T.BRIDGE) id = 'SCH-006';
    else if (schnee || iceAt(W, p.x, p.y)) id = 'SCH-008';
    else if (p.run) id = 'SCH-012';
    else if (stein) id = 'SCH-005';
    else if (nass && (t === T.ROAD || t === T.FIELD)) id = 'SCH-007';
    else if (t === T.SAND) id = 'SCH-004';
    else if (t === T.FOREST) id = L.jz === 2 ? 'SCH-003' : 'SCH-001';
    else if (t === T.ROAD) id = 'SCH-001';
    else id = 'SCH-002';
    // In Kettenrüstung klirrt es bei jedem Schritt mit
    if ((p.st.armorDef || 0) >= 4) loopAt('ruestung', p.run ? 'SCH-015' : 'SCH-014', p.x, p.y, 0.5, 20);
  }
  loopAt('schritte', id, p.x, p.y, 0.6, 20);
}

// Glocken zur sechsten, zwölften und achtzehnten Stunde: in der Stadt Mittags- und Vesperläuten, im Kloster die
// kleine Glocke, sonst die Kirchenglocken; ohne Aufnahme drei Schläge der erzeugten Glocke
function kbGlocken(L) {
  const W = G.world, p = G.s.player, h = Math.floor(hourOf());
  if (KB.lastHour !== null && h !== KB.lastHour && (h === 6 || h === 12 || h === 18) && !G.fast) {
    if (!W.churchSpots) W.churchSpots = W.buildings.filter((b) => b.kind === 'church' || (b.kind === 'landmark' && b.lm === 'kathedrale') || b.kloster);
    let best = null, bd = 30;
    for (const c of W.churchSpots) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
    if (best) {
      const id = best.kloster ? 'KIR-005' : best.lm === 'kathedrale' ? 'STA-031' : L.inStadt && h === 12 ? 'STA-032' : L.inStadt && h === 18 ? 'STA-033' : 'KIR-002';
      if (hatAufnahme(id)) sfxAt(id, best.x, best.y, 0.85, 40);
      else for (let k = 0; k < 3; k++) KB.glocken.push({ at: G.time + k * 1.7, x: best.x, y: best.y });
    }
  }
  KB.lastHour = h;
  while (KB.glocken.length && KB.glocken[0].at <= G.time) { const b = KB.glocken.shift(); sfxAt('KIR-001', b.x, b.y, 0.8, 30); }
}

// Münzen: wenig klimpert eine Münze, mehr der Beutel, viel wird gezählt
function kbMuenzen() {
  if (G.goldStill) G.goldStill = false;
  else if (KB.gold !== null && G.s.gold !== KB.gold && !G.fast) {
    const d = Math.abs(G.s.gold - KB.gold);
    sfx(d < 10 ? 'UI-003' : d < 200 ? 'UI-001' : 'UI-002', Math.min(1, 0.45 + d / 300));
  }
  KB.gold = G.s.gold;
}

// Ein Klang etwas später (das „Amen“ nach dem Segen); läuft in Echtzeit, auch während die Schlacht ruht
export function klangNach(id, sek, vol = 0.7) { KB.spaeter.push({ id, at: G.time + sek, vol }); }
// Nach einer Schlacht: Eine Minute lang ziehen Plünderer über das Feld
export function klangSchlachtfeld(x, y) { KB.feld = { x, y, bis: G.time + 60 }; }

// In jedem Bild aus main.js: Lage einmal je Sekunde, Schleifen alle Fünftelsekunde, Rufe in unregelmäßigen Abständen
export function soundscape(dt) {
  if (!G.s || !G.world) return;
  kbMuenzen();
  for (let i = KB.spaeter.length - 1; i >= 0; i--) { const k = KB.spaeter[i]; if (G.time >= k.at) { KB.spaeter.splice(i, 1); sfx(k.id, k.vol); } }
  KB.lageT -= dt;
  if (KB.lageT <= 0 || !KB.lage) { KB.lageT = 1; KB.lage = kbLageNeu(); setBeds(kbBetten(KB.lage)); }
  const L = KB.lage;
  KB.schallT -= dt;
  if (KB.schallT <= 0) {
    KB.schallT = 0.2;
    kbOrte(L);
    kbUnterwegs(L);
    kbSchritte(L);
  }
  KB.rufT -= dt;
  if (KB.rufT <= 0) { KB.rufT = 3 + Math.random() * 7; if (!G.fast) kbRufen(L); }
  kbGlocken(L);
}
// Für den Titel und den Vorspann: kein Klangbett
export function soundscapeAus() { setBeds([]); KB.lage = null; }
// Für Tests: die zuletzt gewählte Lage
export function soundscapeLage() { return KB.lage; }
