// Gesandtschaften: Deine Gemahlin (oder dein Gemahl) reist in der Kutsche mit Leibwache an einen Hof, um Freundschaft zu
// pflegen, wie es die großen Damen der Zeit taten (Eleonore von Aquitanien, Mathilde, Konstanze). Ziele sind die Burgen
// der Herren in der Nähe (herren.js) und die Höfe der Parteien (ihre Hauptstädte), soweit sie über Land zu erreichen sind.
// - Aufbruch auf der Burgtafel, Reiter „Familie“: Ziel, Leibwache (2 oder 4 Mann, Sold für die Reise) und auf Wunsch ein
//   Geschenk (Gold). Die Kutsche fährt sichtbar über die Straßen (Gruppe „gesandtschaft“, Wagen wie der Steuereintreiber).
// - Am Hof bleibt sie zwei Tage: Das Verhältnis zum Herrn oder das Ansehen bei der Partei steigt, mit Geschenk mehr, dazu Ruhm.
// - Unterwegs kann sie überfallen werden: Die Leibwache wehrt das meist ab, mit vier Mann fast immer. Misslingt es, ist das
//   Geschenk verloren, und sie kehrt um. Ihr selbst geschieht nichts.
// - Zurück auf der Burg: eine Kunde oben im Bild. Solange sie fort ist, werden keine Kinder geboren.
// - Im Mehrspieler rechnet der Gastgeber die Gruppen auf den Straßen; die Gesandtschaft eines Gastes reist darum nicht
//   sichtbar, sondern nach Tagen (etwa 30 km am Tag), mit denselben Gefahren und demselben Empfang.
import { G, log, homeName } from './state.js';
import { FACTIONS, GROUP_TYPES, NPC_TYPES } from './data.js';
import { spawnGroup, removeGroup } from './units.js';
import { siteById } from './economy.js';
import { landAt } from './world.js';
import { changeRep, addRenown } from './politics.js';
import { castleSite } from './castle.js';
import { ringR } from './plots.js';
import { herren } from './herren.js';
import { herrHeldRel, changeHerrRel } from './fehden.js';
import { herrDa, herrName, herrInFehde, herrGefangen } from './herrpolitik.js';
import { family } from './familie.js';
import { TAX_CAPITALS } from './verkehr.js';

export const GESANDT_GESCHENK = 100, GESANDT_WACHE = { 2: 20, 4: 45 };
const AM_HOF_TAGE = 2;
const gsGast = () => !!(G.mp && G.mp.role === 'guest');
// Reisetage für die Gesandtschaft eines Gastes: etwa 150 Felder (30 km) am Tag
const gsReiseTage = (a, b) => (a && b ? Math.max(1, Math.min(12, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 150))) : 3);

// Die Kutsche und die Leibwache (Wagen wie beim Steuereintreiber, render.js WAGONS.kutsche)
NPC_TYPES.gemahlin = { cls: 'zivil', name: 'Gemahlin', eq: { pferd: 'zelter' }, lv: [1, 1], look: 'vogt', wagon: 'kutsche' };
NPC_TYPES.leibwache = { cls: 'soldat', name: 'Leibwächter', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, lv: [2, 3], look: 'soldat' };
GROUP_TYPES.gesandtschaft = {
  name: 'Gesandtschaft', nom: 'Die Gesandtschaft deines Hauses', acc: 'die Gesandtschaft deines Hauses', pl: false, faction: null,
  members: [['gemahlin', 1, 1], ['leibwache', 2, 2]], gold: [0, 0], renown: 0, count: 0, spawn: 'route', speed: 1.15, gemahlin: true,
};

const reise = () => family().reise || null;
export function spouseAway() { return !!reise(); }

// Mögliche Ziele: die zehn nächsten Herren (ohne Fehde) und die Höfe der Parteien, auf derselben Insel wie deine Burg
export function gesandtZiele() {
  const home = castleSite(), f = family();
  if (!home || !f.spouse) return [];
  const land = home.land != null ? home.land : landAt(G.world, home.x, home.y);
  const out = [];
  const herrZiele = [];
  for (const l of herren()) {
    const s = siteById(l.seat);
    if (!herrDa(l.id) || !s || s.land !== land || s.id === home.id) continue;
    const why = herrInFehde(l.id) ? 'Mitten in einer Fehde empfängt er niemanden aus deinem Haus.' : herrGefangen(l.id) ? 'Er ist in Gefangenschaft.' : null;
    herrZiele.push({ kind: 'herr', id: l.id, site: s.id, name: `${herrName(l.id)} in ${s.name}`, why, rel: herrHeldRel(l.id), dist: Math.hypot(s.x - home.x, s.y - home.y) });
  }
  out.push(...herrZiele.sort((a, b) => a.dist - b.dist).slice(0, 10));
  for (const [fid, caps] of Object.entries(TAX_CAPITALS)) {
    if (!FACTIONS[fid] || fid === 'almohaden') continue;
    let best = null, bd = Infinity;
    for (const cid of caps) { const c = siteById(cid); if (!c || c.land !== land) continue; const d = Math.hypot(c.x - home.x, c.y - home.y); if (d < bd) { bd = d; best = c; } }
    if (!best) continue;
    const rep = (G.s.rep || {})[fid] ?? 0;
    out.push({ kind: 'hof', id: fid, site: best.id, name: `Hof der ${FACTIONS[fid].short} in ${best.name}`, why: rep <= -40 ? `Die ${FACTIONS[fid].short} sind deinem Haus zu feindlich (${rep}).` : null, rep, dist: bd });
  }
  return out.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'herr' ? -1 : 1) || (a.dist || 0) - (b.dist || 0));
}

export function gesandtBlock() {
  const f = family();
  if (!f.spouse) return 'Du bist nicht verheiratet.';
  if (reise()) return `${f.spouse.name} ist schon unterwegs.`;
  if (G.s.hochzeit) return `Erst wird Hochzeit gefeiert: ${f.spouse.name} bleibt bis zum Fest auf ${homeName()}.`;
  if (!castleSite()) return 'Ohne Burg kein Hof, von dem eine Gesandtschaft aufbrechen kann.';
  return null;
}

// Aufbruch: wache 2 oder 4, geschenk true/false
export function sendGesandtschaft(zielKey, wache = 2, geschenk = false) {
  const why = gesandtBlock();
  if (why) { log(why, 'bad'); return false; }
  const z = gesandtZiele().find((t) => `${t.kind}:${t.id}` === zielKey);
  if (!z) return false;
  if (z.why) { log(z.why, 'bad'); return false; }
  const cost = (GESANDT_WACHE[wache] || 20) + (geschenk ? GESANDT_GESCHENK : 0);
  if (G.s.gold < cost) { log(`Für Leibwache${geschenk ? ' und Geschenk' : ''} fehlen dir ${cost - G.s.gold} Gold.`, 'bad'); return false; }
  if (G.sfx) G.sfx('BRG-024', 0.7);
  if (gsGast()) {
    const s = siteById(z.site), f = family(), tage = gsReiseTage(castleSite(), s);
    G.s.gold -= cost;
    f.reise = { gid: null, abstrakt: true, kind: z.kind, id: z.id, site: z.site, wache, geschenk, phase: 'hin', since: G.s.day, ankunft: G.s.day + tage };
    log(`${f.spouse.name} bricht in der Kutsche auf, mit ${wache} Mann Leibwache${geschenk ? ` und einem Geschenk (${GESANDT_GESCHENK} Gold)` : ''}: zum ${z.name}. Die Reise dauert etwa ${tage} ${tage === 1 ? 'Tag' : 'Tage'}.`, 'gold');
    return true;
  }
  const home = castleSite(), R = ringR() || 4, f0 = family();
  const g = spawnGroup('gesandtschaft', { pos: { x: home.x + 0.5, y: home.y + R + 2 }, scale: 1 });
  if (!g) { log('Die Kutsche findet keinen Weg aus der Burg.', 'bad'); return false; }
  // Leibwache: zwei oder vier Mann in deiner Farbe
  while (g.members.filter((m) => m.npcType === 'leibwache').length > wache) { const m = g.members.find((x) => x.npcType === 'leibwache'); m.dead = true; g.members.splice(g.members.indexOf(m), 1); G.units.splice(G.units.indexOf(m), 1); }
  if (wache > 2) {
    const extra = spawnGroup('gesandtschaft', { pos: { x: home.x + 0.5, y: home.y + R + 2 } });
    if (extra) for (const m of extra.members.filter((x) => x.npcType === 'leibwache').slice(0, wache - 2)) { extra.members.splice(extra.members.indexOf(m), 1); m.group = g; g.members.push(m); }
    if (extra) removeGroup(extra);
  }
  const col = G.s.color || null;
  for (const m of g.members) {
    if (col && m.npcType === 'leibwache') { m.tunic = col; m.livery = col; }
    if (m.npcType === 'gemahlin') { m.female = !!(f0.spouse && f0.spouse.female); m.look = 'buerger'; m.name = f0.spouse ? f0.spouse.name : m.name; if (col) m.tunic = col; }
    m.own = true;
  }
  G.s.gold -= cost;
  const s = siteById(z.site), f = family();
  g.gesandt = true; g.forced = { x: s.x + 0.5, y: s.y + 2 }; g.path = null; g.wait = 0;
  f.reise = { gid: g.id, kind: z.kind, id: z.id, site: z.site, wache, geschenk, phase: 'hin', since: G.s.day };
  log(`${f.spouse.name} bricht in der Kutsche auf, mit ${wache} Mann Leibwache${geschenk ? ` und einem Geschenk (${GESANDT_GESCHENK} Gold)` : ''}: zum ${z.name}.`, 'gold');
  return true;
}

function groupOf(r) { return G.groups.find((g) => g.id === r.gid) || null; }

// Ankunft: am Hof oder wieder daheim (units.js ruft G.onGesandtArrive für Gruppen mit g.gesandt)
G.onGesandtArrive = (g) => {
  const r = reise();
  if (!r || r.gid !== g.id) { removeGroup(g); return; }
  if (r.phase === 'hof') { g.wait = 99999; return; }
  // Angekommen ist sie am Platz vor dem Ziel (am Hof zwei Felder vor dem Ort, daheim vor dem Burgtor), nicht in der Mitte
  const tgt = r.phase === 'hin' ? siteById(r.site) : castleSite();
  const spot = tgt && { x: tgt.x + 0.5, y: tgt.y + (r.phase === 'hin' ? 2 : (ringR() || 4) + 2) };
  if (spot && Math.hypot(g.x - spot.x, g.y - spot.y) > 4) { g.forced = spot; g.path = null; g.wait = 0; return; }
  if (r.phase === 'hin') { r.phase = 'hof'; r.until = G.s.day + AM_HOF_TAGE; g.wait = 99999; atCourt(r); return; }
  homecoming(r, g);
};

function atCourt(r) {
  const f = family(), sp = f.spouse, gift = r.geschenk;
  let txt;
  if (r.kind === 'herr') {
    const n = 12 + (gift ? 10 : 0) + (r.wache >= 4 ? 2 : 0), nm = herrName(r.id);
    changeHerrRel(r.id, n, `Besuch von ${sp.name}`);
    r.result = `${nm.charAt(0).toUpperCase() + nm.slice(1)} empfängt sie mit allen Ehren (Verhältnis +${n})`;
    txt = `${sp.name} ist bei ${nm} angekommen. ${r.result}.`;
  } else {
    const n = 8 + (gift ? 7 : 0);
    changeRep(r.id, n);
    r.result = `Am Hof der ${FACTIONS[r.id].short} spricht man gut von deinem Haus (Ansehen +${n})`;
    txt = `${sp.name} ist am Hof der ${FACTIONS[r.id].short} angekommen. ${r.result}.`;
  }
  const ruhm = gift ? 3 : 2;
  addRenown(ruhm);
  r.result += `, Ruhm +${ruhm}`;
  log(`${txt} Ruhm +${ruhm}.`, 'gold');
}

function homecoming(r, g) {
  const f = family(), sp = f.spouse;
  if (g) removeGroup(g);
  f.reise = null;
  const titel = r.failed ? `${sp.name} ist zurück` : `${sp.name} ist heimgekehrt`;
  const text = r.failed ? `${r.failed} Sie ist wohlbehalten auf ${homeName()} angekommen.` : `${r.result || 'Die Reise ist gut verlaufen'}. Die Kutsche ist wieder auf ${homeName()}.`;
  log(`${titel}: ${text}`, r.failed ? 'info' : 'good');
  if (G.onKunde) G.onKunde(titel, text);
}

// Täglich: Aufenthalt am Hof beenden, Gefahren unterwegs, verlorene Kutschen
export function dailyGesandte() {
  const r = reise();
  if (!r) return;
  // Steht die Hochzeit an (ältere Spielstände), bricht sie die Reise ab und ist spätestens am Vortag des Festes daheim
  const hz = G.s.hochzeit, fam = family();
  if (hz && fam.spouse) {
    const gg = r.abstrakt ? null : groupOf(r), heim = castleSite();
    if (hz.day != null && G.s.day >= hz.day - 1) { r.failed = null; r.result = r.result || 'Die Reise endet vor der Zeit'; homecoming(r, gg); return; }
    if (r.phase !== 'heim') {
      r.phase = 'heim';
      if (r.abstrakt) r.ankunft = G.s.day + 1;
      else if (gg && heim) { gg.wait = 0; gg.path = null; gg.forced = { x: heim.x + 0.5, y: heim.y + (ringR() || 4) + 2 }; }
      log(`${fam.spouse.name} bricht die Reise ab und kehrt heim: Die Hochzeit steht an.`, 'info');
    }
  }
  if (r.abstrakt) { gsReiseTag(r); return; }
  const g = groupOf(r), home = castleSite(), f = family();
  if (!g || !g.members.some((m) => !m.dead && m.npcType === 'gemahlin')) {
    // Die Kutsche ist nicht mehr da (Kampf, Spielstand ohne Gruppen): sie kommt allein heim
    f.reise = null;
    log(`${f.spouse ? f.spouse.name : 'Deine Gemahlin'} kommt auf Umwegen heim nach ${homeName()}.`, 'info');
    if (G.onKunde && f.spouse) G.onKunde(`${f.spouse.name} ist zurück`, `Die Kutsche ist verloren, doch sie kommt auf Umwegen wohlbehalten heim.`);
    return;
  }
  if (r.phase === 'hof' && G.s.day >= r.until && home) {
    r.phase = 'heim'; g.wait = 0; g.path = null; g.forced = { x: home.x + 0.5, y: home.y + (ringR() || 4) + 2 };
    log(`${f.spouse.name} verabschiedet sich vom Hof und tritt die Heimreise an.`);
    return;
  }
  // Wegelagerer unterwegs: die Leibwache wehrt sie meist ab
  if ((r.phase === 'hin' || r.phase === 'heim') && Math.random() < 0.08) {
    const guards = g.members.filter((m) => !m.dead && m.npcType === 'leibwache').length;
    gsUeberfall(r, guards, () => { g.wait = 0; g.path = null; g.forced = home ? { x: home.x + 0.5, y: home.y + (ringR() || 4) + 2 } : g.forced; });
  }
}
// Ein Überfall: hält die Leibwache nicht stand, ist das Geschenk fort, und sie kehrt um (umkehren)
function gsUeberfall(r, guards, umkehren) {
  const f = family();
  const holds = Math.random() < (guards >= 4 ? 0.93 : guards >= 2 ? 0.72 : 0.4);
  if (holds) { addRenown(1); log(`Wegelagerer überfallen die Kutsche von ${f.spouse.name}. Die Leibwache schlägt sie in die Flucht. Ruhm +1.`, 'good'); return; }
  const lost = r.geschenk && r.phase === 'hin';
  r.geschenk = false;
  r.failed = `Wegelagerer haben die Kutsche überfallen${lost ? ' und das Geschenk geraubt' : ''}; die Leibwache konnte sie nicht aufhalten.`;
  if (r.phase === 'hin') { r.phase = 'heim'; umkehren(); }
  log(`Überfall! ${r.failed} ${f.spouse.name} kehrt um.`, 'bad');
}
// Die Gesandtschaft eines Gastes (ohne Kutsche auf der Straße): Ankunft, Aufenthalt, Heimkehr nach Tagen
function gsReiseTag(r) {
  const f = family();
  if (!f.spouse) { f.reise = null; return; }
  if (r.phase === 'hin' && G.s.day >= r.ankunft) { r.phase = 'hof'; r.until = G.s.day + AM_HOF_TAGE; atCourt(r); return; }
  if (r.phase === 'hof') {
    if (G.s.day < r.until) return;
    r.phase = 'heim'; r.ankunft = G.s.day + gsReiseTage(castleSite(), siteById(r.site));
    log(`${f.spouse.name} verabschiedet sich vom Hof und tritt die Heimreise an.`);
    return;
  }
  if (r.phase === 'heim' && G.s.day >= r.ankunft) { homecoming(r, null); return; }
  if (Math.random() < 0.08) gsUeberfall(r, r.wache, () => { r.ankunft = G.s.day + Math.max(1, G.s.day - r.since); });
}

// Wo ist sie gerade (für die Burgtafel)
export function gesandtStatus() {
  const r = reise(), f = family();
  if (!r || !f.spouse) return null;
  const s = siteById(r.site);
  const ziel = r.kind === 'herr' ? `${herrName(r.id)}${s ? ` in ${s.name}` : ''}` : `dem Hof der ${FACTIONS[r.id].short}${s ? ` in ${s.name}` : ''}`;
  return r.phase === 'hin' ? `unterwegs zu ${ziel}` : r.phase === 'hof' ? `zu Gast bei ${ziel} (bis Tag ${r.until})` : `auf der Heimreise`;
}

// Für die Burgtafel (ui.js), ohne dass ui.js dieses Modul einbinden muss
G.gesandt = { gesandtZiele, gesandtBlock, gesandtStatus, sendGesandtschaft, GESANDT_GESCHENK, GESANDT_WACHE };
G.dailyGesandte = dailyGesandte;
