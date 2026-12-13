// Grafen, Herzöge, Sheriffs und Bischöfe um 1194 als Figuren in der Welt.
// Jede weltliche Herrschaft der Karte 1194 (herrschaften.js) hat ihren Herrn, jede englische Krongrafschaft ihren
// Sheriff, jede Bischofsstadt ihren Bischof. Sie sitzen auf ihrer Burg oder an ihrer Kathedrale und reiten von dort zu
// den Orten ihres Gebiets, bleiben eine Weile und kehren heim.
// - Fern von allen Helden wird nur gerechnet: Lage, Ziel, wie lange sie bleiben (G.s.herren).
// - Kommt ein Held näher, steht der Herr leibhaftig im Land: als Gruppe mit Gefolge (Ritter und Knechte beim Grafen,
//   Domherren und Wachen beim Bischof). Man kann ihn grüßen, um den Segen bitten oder überfallen.
// - Auf der großen Karte stehen sie in der nahen Stufe als kleine Zeichen: Krone für weltliche Herren, Mitra für Bischöfe.
// - Fällt ein Herr, trauert sein Land (Ansehen), nach einem Monat folgt ein Nachfolger.
// Im Mehrspieler rechnet der Gastgeber, wie bei den übrigen Gruppen.
import { G, log, addHook } from './state.js';
import { DAY_LEN, FACTIONS, LIVERY } from './data.js';
import { spawnGroup, removeGroup, humanDist, provokeGroup } from './units.js';
import { isWalkable, nearestWalkable } from './world.js';
import { HR_GEBIETE } from './herrschaften_daten.js';
import { herrschaftAt, gebietFarbe } from './herrschaften.js';
import { HOSTS } from './heerfuehrer.js';
import { changeRep, addRenown } from './politics.js';
import { castleSite } from './castle.js';
import { isHeld } from './holdings.js';
import { confirmDialog } from './ui.js';
import { HN_FIX, HN_GLEICH, hnRegional, hnSprache, hnErfinde } from './herren_namen.js';

const herrGast = () => !!(G.mp && G.mp.role === 'guest');
const herrRnd = (a, b) => a + Math.random() * (b - a);

// Namen der Bischöfe um 1194 an den Orten, die schon vor der Karte 1194 im Spiel standen (die neuen tragen ihn selbst)
const HERR_BISCHOEFE = {
  york: 'Gottfried Plantagenet', canterbury: 'Hubert Walter', london: 'Richard FitzNeal', winchester: 'Godfrey de Lucy',
  durham: 'Hugo von Le Puiset', ely: 'Wilhelm Longchamp', lincoln: 'Hugo von Avalon', sarum: 'Herbert Poore',
  worcester: 'Heinrich von Sully', hereford: 'Wilhelm de Vere', exeter: 'Heinrich Marshal', norwich: 'Johann von Oxford',
  stdavids: 'Peter de Leia', glasgow: 'Jocelin', standrews: 'Roger von Beaumont', dunkeld: 'Johann der Schotte',
  aberdeen: 'Matthäus Kinninmund', dublin: 'Johann Cumin', armagh: 'Tommaltach Ua Conchobair', cashel: 'Muirges Ua hÉnna',
  paris: 'Moritz von Sully', reims: 'Wilhelm mit den weißen Händen', rouen: 'Walter von Coutances', sens: 'Michael von Corbeil',
  bourges: 'Heinrich von Sully', bordeaux: 'Helias von Malemort', lyon: 'Rainald von Forez', koeln: 'Adolf von Altena',
  mainz: 'Konrad von Wittelsbach', trier: 'Johann', magdeburg: 'Ludolf von Kroppenstedt', bremen: 'Hartwig',
  salzburg: 'Adalbert', lund: 'Absalon', roskilde: 'Peder Sunesen', gnesen: 'Peter', krakau: 'Fulko', prag: 'Heinrich Břetislav',
  toledo: 'Martín López de Pisuerga', santiago: 'Pedro Suárez de Deza', mailand: 'Milo von Cardano', gran: 'Hiob',
};
// Erzbischöfe (zusätzlich zu den Orten mit erz: true)
const HERR_ERZ = new Set(['york', 'canterbury', 'dublin', 'armagh', 'cashel', 'rouen', 'reims', 'sens', 'tours', 'bourges', 'bordeaux',
  'lyon', 'vienne', 'besancon', 'narbonne', 'arles', 'koeln', 'mainz', 'trier', 'magdeburg', 'bremen', 'hamburg', 'salzburg',
  'lund', 'gnesen', 'toledo', 'santiago', 'braga', 'tarragona', 'mailand', 'ravenna', 'palermo', 'gran', 'kalocsa', 'uppsala',
  'aquileja']);
// Kathedralen, die keine Bischofskirchen sind (Abteien mit großer Kirche)
const HERR_KEIN_BISTUM = /^(Abtei|Priorei|Stift)/;

const HERR_SKIP = new Set(['mine', 'einsiedelei', 'lager', 'spieler']);
const HERR_ORDER = { burg: 0, halle: 1, stadt: 2, markt: 3, dorf: 4, abtei: 5 };
const HERR_MAT_R = 90;        // so nah muss ein Held sein, damit der Herr leibhaftig erscheint
const HERR_GONE_R = 125;      // so weit weg verschwindet er wieder in die Rechnung
const HERR_MAT_MAX = 6;       // höchstens so viele zugleich
const HERR_SPEED = 0.45;      // Felder je Sekunde, wenn nur gerechnet wird (etwa wie die Gruppe zu Pferd)
// Fremde Länder, deren Herrscher hier als Herr auftritt (Kalif in Sevilla, Emir auf Mallorca)
const HERR_FREMD = new Set(['andalus', 'mallorca']);
// Länder mit Statthaltern in den großen Orten (Ortsarten, an denen einer sitzt)
const HERR_STATTHALTER = { andalus: ['stadt', 'burg'] };
// Fester Sitz eines Herrn (sonst die stärkste Burg seines Gebiets)
const HERR_SITZ = { andalus: 'sevilla' };
// Herren, die selbst Herrscher sind (ALLEGIANCE-Schlüssel in war.js): sie haben keinen Lehnsherrn über sich
const HERR_HERRSCHER = { 'g:andalus': 'kalif' };
let HERR_ORT = null;
let HERR_LIST = null, HERR_BY_ID = null, HERR_LIST_W = null, herrTickT = 0, herrCleaned = false;
// Die Figur eines leibhaftigen Herrn (Herr-ID → Einheit): nicht im Spielstand, sonst hinge die Gruppe daran (Zirkel)
const HERR_LEAD = new Map();

const herrBischof = (l) => l.kind === 'bischof';
// Titel, die im Namen der Karte vorn stehen (sonst heißt der Mann nur mit Namen, etwa „William Marshal“)
const HERR_TITEL_RE = /^(Graf|Gräfin|Herzog|Herzogin|Markgraf|Pfalzgraf|Landgraf|Vizegraf|Fürst|Fürstin|Herr|Ban|König|Prinz|Jarl|Dauphin|Richter|Erzbischof|Bischof|Abt|Äbtissin|Fürstabt|Fürstäbtissin|Prior|Meister|Kalif|Emir|Wali|Sayyid)$/;
const HN_TITEL_ZEIGEN = { test: (n) => HERR_TITEL_RE.test(String(n).split(' ')[0]) };
// Keine Bischofssitze, obwohl dort eine große Kirche steht; Abteien mit Abt statt Bischof
const HERR_KEIN_SITZ = new Set(['aachen']);
const HERR_ABTEI = new Set(['battle', 'vezelay']);

// Kurzer Name aus dem Herrn der Karte: „Graf Robert von Beaumont“, „Herzog Simon II.“, „Ó Ruairc“
function herrAusGebiet(g) {
  let n = (g.herr || '').split(/[,(;]/)[0].trim();
  if (/^ein Sheriff/.test(n)) return { name: `Sheriff von ${g.name}`, title: 'Sheriff', kind: 'sheriff' };
  if (/^die /.test(n)) n = n.slice(4);
  if (!n || /^[a-zäöüß]/.test(n)) return null;
  const first = n.split(' ')[0];
  const title = HN_TITEL_ZEIGEN.test(first) ? first : 'Herr';
  return { name: n, title, kind: 'graf' };
}

// Partei eines weltlichen Herrn: die seiner Burg; sitzt er in einer Stadt (Gilde) oder Abtei, die der nächsten Burg der Gegend
const HERR_NOT_LORD = new Set(['gilde', 'kirche', 'waldleute']);
function herrLordFaction(seat, W) {
  if (!HERR_NOT_LORD.has(seat.faction)) return seat.faction;
  let best = null, bd = Infinity;
  for (const s of W.sites) {
    if ((s.type !== 'burg' && s.type !== 'halle') || HERR_NOT_LORD.has(s.faction) || s.realm !== seat.realm) continue;
    const d = Math.hypot(s.x - seat.x, s.y - seat.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best ? best.faction : seat.faction;
}

function herrSeatScore(s, geistlich) {
  const kat = (s.landmarks || []).some((l) => l.kind === 'kathedrale');
  if (geistlich) return (kat ? 0 : 3) + (s.type === 'abtei' ? 0 : s.type === 'markt' || s.type === 'stadt' ? 1 : 2);
  return HERR_ORDER[s.type] ?? 9;
}

// Alle Herren und Bischöfe der Welt (einmal je Welt)
function herrBuildList() {
  const W = G.world;
  const home = castleSite();
  const usable = (s) => !HERR_SKIP.has(s.type) && s !== home && !isHeld(s);
  const leaders = Object.values(HOSTS).flatMap((h) => h.leaders.map((l) => l.name));
  const taken = (n) => leaders.some((ln) => { const p = ln.split(' '); return n.includes(p[0]) && n.includes(p[p.length - 1]); });
  const byGebiet = new Map();
  for (const s of W.sites) {
    if (HERR_SKIP.has(s.type)) continue;
    const g = herrschaftAt(s.x, s.y);
    if (!g) continue;
    s.hrGebiet = g.id;
    if (!byGebiet.has(g.id)) byGebiet.set(g.id, []);
    byGebiet.get(g.id).push(s);
  }
  const out = [];
  const siteOf = new Map(W.sites.map((s) => [s.id, s]));
  // Bischöfe an ihren Kathedralen (Battle und Vézelay sind Abteien: dort der Abt)
  for (const s of W.sites) {
    if (!usable(s) || HERR_KEIN_SITZ.has(s.id)) continue;
    const kat = (s.landmarks || []).find((l) => l.kind === 'kathedrale');
    if (!s.bischof && !s.erz && !(kat && !HERR_KEIN_BISTUM.test(kat.name))) continue;
    const abtei = HERR_ABTEI.has(s.id);
    const erz = !abtei && (!!s.erz || HERR_ERZ.has(s.id));
    const id = `b:${s.id}`, fix = HN_FIX[id];
    let title = abtei ? 'Abt' : erz ? 'Erzbischof' : 'Bischof', name;
    if (fix) { title = fix.t || title; name = fix.n; }
    else {
      const nm = s.bischof || HERR_BISCHOEFE[s.id];
      name = nm ? hnRegional(`${title} ${nm}`, hnSprache(s)).name : hnErfinde(s, id);
    }
    out.push({ id, kind: abtei ? 'abt' : 'bischof', title, name: `${title} ${name}`, seat: s.id, gebiet: s.hrGebiet || null,
      faction: 'kirche', partei: herrLordFaction(s, W), lehen: [], color: '#e8dcb0', range: 420 });
  }
  const bishopSeats = new Map(out.map((l) => [l.seat, l]));
  const byId = new Map(out.map((l) => [l.id, l]));
  const byName = new Map(out.map((l) => [l.name, l]));
  // Ein Herr mit einem weiteren Sitz: reist auch dorthin
  const addSeat = (l, seat) => { if (seat && seat.id !== l.seat && !(l.extra || []).includes(seat.id) && seat.land === siteOf.get(l.seat).land) (l.extra = l.extra || []).push(seat.id); };
  // Weltliche Herren und Sheriffs der Gebiete; Gebiete, die einer schon hält, kommen zuletzt
  const gebiete = HR_GEBIETE.filter((g) => !HN_GLEICH[g.id]).concat(HR_GEBIETE.filter((g) => HN_GLEICH[g.id]));
  for (const g of gebiete) {
    const geistlich = g.art === 'geistlich';
    if (!(g.art === 'weltlich' || geistlich || (g.art === 'krone' && /^ein Sheriff/.test(g.herr || '')) || (g.art === 'fremd' && HERR_FREMD.has(g.id)))) continue;
    const h = herrAusGebiet(g);
    if (!h || taken(h.name)) continue;
    const cand = (byGebiet.get(g.id) || []).filter((s) => usable(s) && !s.klein).sort((a, b) => herrSeatScore(a, geistlich) - herrSeatScore(b, geistlich));
    if (!cand.length) continue;
    const seat = (HERR_SITZ[g.id] && cand.find((s) => s.id === HERR_SITZ[g.id])) || cand[0];
    // Lehen (lehen.js): weltliche und geistliche Gebiete hält ihr Herr, Krongebiete (Sheriffs) die Krone
    const same = HN_GLEICH[g.id] && byId.get(HN_GLEICH[g.id]);
    if (same) { addSeat(same, seat); if (g.art !== 'krone') same.lehen.push(g.id); continue; }
    // Ein Bischof, der schon an seiner Kathedrale steht, ist zugleich Herr seines Hochstifts
    if (geistlich && bishopSeats.has(seat.id)) { bishopSeats.get(seat.id).lehen.push(g.id); continue; }
    // Amtsinhaber: zum Gebiet, bei geistlichen Gebieten sonst zum Sitz (Abtei Fulda, Hochstift Worms …)
    const id = `g:${g.id}`, fix = HN_FIX[id] || (geistlich ? HN_FIX[`b:${seat.id}`] : null);
    let title = h.title, name, female = /in$/.test(h.title), erfunden = false;
    if (fix) { title = fix.t || title; name = fix.n; female = !!fix.f; }
    else if (h.kind === 'sheriff' || /^\S+ von /.test(h.name)) { name = hnErfinde(seat, id, female); erfunden = true; }
    else if (/^(Grafen|Herzöge|Söhne|Haus|Herren|Fürsten) /.test(h.name)) {
      title = h.name.startsWith('Herzöge') ? 'Herzog' : h.name.startsWith('Herren') || h.name.startsWith('Söhne') || h.name.startsWith('Haus') ? 'Herr' : 'Graf';
      name = hnErfinde(seat, id, false, true); erfunden = true;
    } else {
      const r = hnRegional(h.name, hnSprache(seat));
      name = r.name; if (r.title) title = r.title;
    }
    const full = HN_TITEL_ZEIGEN.test(h.name) || fix || erfunden || title !== h.title ? `${title} ${name}` : name;
    // Derselbe Sheriff für zwei Grafschaften (Hugh Bardolf, Simon de Beauchamp); zwei Grafen können gleich heißen
    const twin = !erfunden && title === 'Sheriff' && byName.get(full);
    if (twin) { addSeat(twin, seat); if (g.art !== 'krone') twin.lehen.push(g.id); continue; }
    const kind = geistlich ? (title === 'Abt' || title === 'Äbtissin' || title === 'Prior' || title === 'Fürstabt' || title === 'Fürstäbtissin' ? 'abt' : 'bischof') : h.kind;
    const c = gebietFarbe(g);
    const l = { id, kind, title, name: full, female, seat: seat.id, gebiet: g.id, gebietName: g.name,
      lehen: g.art === 'krone' ? [] : [g.id], partei: herrLordFaction(seat, W),
      faction: geistlich ? 'kirche' : herrLordFaction(seat, W), color: kind === 'graf' || kind === 'sheriff' ? `rgb(${c[0]},${c[1]},${c[2]})` : '#e8dcb0', range: 600 };
    if (HERR_HERRSCHER[id]) l.herrscher = HERR_HERRSCHER[id];
    out.push(l); byId.set(id, l); byName.set(full, l);
  }
  // Al-Andalus: Der Kalif hält das Land, in den übrigen großen Städten und Festungen sitzen seine Statthalter (Walis).
  // Jeder Ort dort gehört dem nächsten Statthalter oder dem Kalifen selbst (startHalter in lehen.js über herrOrtHerr).
  HERR_ORT = new Map();
  for (const [gid, typen] of Object.entries(HERR_STATTHALTER)) {
    const ober = byId.get(`g:${gid}`);
    if (!ober) continue;
    const oSeat = siteOf.get(ober.seat), sitze = [ober];
    for (const s of (byGebiet.get(gid) || []).filter((x) => usable(x) && typen.includes(x.type) && x !== oSeat && !bishopSeats.has(x.id))) {
      const id = `g:wali_${s.id}`, fix = HN_FIX[id];
      const title = (fix && fix.t) || 'Wali', name = fix ? fix.n : hnErfinde(s, id, false, true);
      const l = { id, kind: 'graf', title, name: `${title} ${name}`, female: false, seat: s.id, gebiet: gid, gebietName: ober.gebietName,
        lehen: [], partei: ober.partei, faction: ober.faction, color: ober.color, range: 600, statthalter: ober.id };
      out.push(l); byId.set(id, l); byName.set(l.name, l); sitze.push(l);
    }
    if (sitze.length < 2) continue;
    for (const s of byGebiet.get(gid) || []) {
      let best = null, bd = Infinity;
      for (const l of sitze) { const q = siteOf.get(l.seat); const d = Math.hypot(q.x - s.x, q.y - s.y); if (d < bd) { bd = d; best = l; } }
      if (best) HERR_ORT.set(s.id, best.id);
    }
  }
  // Ziele: die nächsten Orte auf derselben Landmasse, beim weltlichen Herrn im eigenen Gebiet; reicht das nicht, die
  // nächsten ringsum (ein Feld sind 200 m, die Orte liegen oft 20 bis 60 km auseinander)
  for (const l of out) {
    const seat = siteOf.get(l.seat);
    const cand = W.sites.filter((s) => s !== seat && !s.klein && !HERR_SKIP.has(s.type) && s.land === seat.land)
      .map((s) => [Math.hypot(s.x - seat.x, s.y - seat.y), s]).filter(([d]) => d < l.range).sort((a, b) => a[0] - b[0]);
    const eigen = herrBischof(l) || l.kind === 'abt' ? cand : cand.filter(([, s]) => s.hrGebiet === l.gebiet);
    const pick = eigen.length >= 3 ? eigen : cand.slice(0, 4);
    l.stops = (l.extra || []).concat(pick.slice(0, 10).map(([, s]) => s.id).filter((id) => !(l.extra || []).includes(id)));
  }
  HERR_LIST = out;
  HERR_BY_ID = new Map(out.map((l) => [l.id, l]));
}
// Je Welt einmal (eine neue Partie und jedes Laden bauen die Welt neu)
export function herren() {
  if (G.world && HERR_LIST_W !== G.world) { HERR_LIST_W = G.world; herrCleaned = false; herrBuildList(); }
  return HERR_LIST || [];
}

// Der Statthalter (oder Oberherr), dem ein Ort in einem Land mit Statthaltern gehört; sonst null
export function herrOrtHerr(siteId) { herren(); return (HERR_ORT && HERR_ORT.get(siteId)) || null; }
export function herrById(id) { herren(); return (HERR_BY_ID && HERR_BY_ID.get(id)) || null; }

function herrNow() { return (G.s.day || 1) * DAY_LEN + (G.s.time || 0); }
function herrSite(id) { return G.world.sites.find((s) => s.id === id); }

// Vor dem Tor statt mitten in der Burg; an Märkten und Abteien auf dem Platz
function herrStandAt(s) {
  const W = G.world, off = s.type === 'burg' || s.type === 'halle' ? 7 : s.type === 'stadt' ? (s.cityR || 10) * 0.6 : 2;
  const p = nearestWalkable(W, Math.floor(s.x), Math.floor(s.y + off), 10);
  return p ? { x: p.x + 0.5, y: p.y + 0.5 } : { x: s.x, y: s.y };
}

export function herrState(l) {
  const st = (G.s.herren = G.s.herren || {});
  let o = st[l.id];
  if (!o) {
    const s = herrSite(l.seat), p = herrStandAt(s);
    o = st[l.id] = { x: p.x, y: p.y, at: l.seat, to: null, until: herrNow() + herrRnd(0, 2) * DAY_LEN, gen: 0 };
  }
  return o;
}

// Nächstes Ziel: meist heim, sonst einer der Orte des Gebiets
function herrNextStop(l, o) {
  const gz = herrGastZiel(o);
  if (gz) return gz.site;
  if (o.at !== l.seat || !l.stops.length) return l.seat;
  return l.stops[Math.floor(Math.random() * l.stops.length)];
}

function herrStayFor(l, siteId, o = null) {
  // Als Gast beim Fest eines Helden: bis zum Morgen nach dem Festtag
  const gz = o && herrGastZiel(o);
  if (gz && siteId === gz.site) return Math.max(0.2 * DAY_LEN, (gz.day + 1.3) * DAY_LEN - herrNow());
  const atHome = siteId === l.seat;
  return (atHome ? herrRnd(1, herrBischof(l) ? 4 : 3) : herrRnd(0.3, 0.9)) * DAY_LEN;
}

// Einladung zu einem Fest (feste.js): gilt bis zum Festtag; danach geht es wie gewohnt weiter
function herrGastZiel(o) {
  if (o.gast && G.s.day > o.gast.day + 1) o.gast = null;
  return o.gast && G.s.day <= o.gast.day ? o.gast : null;
}

// Fern von den Helden: geradeaus weiter
function herrStep(l, o, dt) {
  if (o.dead) {
    // Haus erloschen (haeuser.js): Land und Sitz sind an andere gefallen, niemand folgt nach
    if (o.aus) return;
    if (G.s.day >= Math.max(o.dead + 30, o.vakant || 0)) {
      const s = herrSite(l.seat), p = herrStandAt(s);
      o.dead = 0; o.gen = (o.gen || 0) + 1; o.x = p.x; o.y = p.y; o.at = l.seat; o.to = null; o.until = herrNow() + DAY_LEN;
      // Der Nachfolger trägt einen Namen aus der Gegend
      o.nach = hnErfinde(s, `${l.id}#${o.gen}`, !!l.female, !herrBischof(l) && l.kind !== 'abt' && l.kind !== 'sheriff');
      o.vakant = 0; o.captive = null; o.acht = null; o.bann = null;
      // Wer erbt oder belehnt wird, bekommt sein Land (haeuser.js)
      if (G.herrNachfolge) G.herrNachfolge(l, o);
      const t = `In ${s.name} hat ${herrDisplayName(l, o)} das Erbe angetreten.`;
      if (Math.hypot(s.x - G.s.player.x, s.y - G.s.player.y) < 400) log(t);
      if (G.mpHerrKunde) G.mpHerrKunde(t, [l.id]);   // die Mitspieler hören es nach ihrem Ort (mpherren.js)
    }
    return;
  }
  if (o.to) {
    const s = herrSite(o.to), p = s ? herrStandAt(s) : null;
    if (!p) { o.to = null; return; }
    const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), step = HERR_SPEED * dt;
    if (d <= step) { o.x = p.x; o.y = p.y; o.at = o.to; o.to = null; o.until = herrNow() + herrStayFor(l, o.at, o); }
    else { o.x += (dx / d) * step; o.y += (dy / d) * step; }
  } else if (herrNow() >= o.until) {
    o.to = herrNextStop(l, o);
  }
}

export function herrDisplayName(l, o = herrState(l)) {
  if (!o.gen) return l.name;
  // Nachfolger eines Königs, der das Land als Graf hielt (Karte 1194), erben nur die Grafschaft, nicht die Krone
  const titel = /^(König|Königin|Kaiser)$/.test(l.title) ? (l.female ? 'Gräfin' : 'Graf') : l.title;
  if (o.nach) return `${titel} ${o.nach}`;
  const s = herrSite(l.seat);
  return l.kind === 'sheriff' ? `der neue Sheriff von ${l.gebietName}` : `${l.female ? 'die neue' : 'der neue'} ${titel} von ${l.gebietName || (s && s.name)}`;
}

// ---------------------------------------------------------------- leibhaftig in der Welt
function herrMaterialize(l, o) {
  const W = G.world, seat = herrSite(l.seat);
  const p = nearestWalkable(W, Math.floor(o.x), Math.floor(o.y), 12);
  if (!p || W.landId[p.y * W.N + p.x] !== seat.land) return null;
  // In al-Andalus reitet ein Statthalter des Kalifen mit Panzerreitern, kein Graf mit Rittern
  const type = herrBischof(l) || l.kind === 'abt' ? 'bischof' : l.faction === 'almohaden' ? 'herr_andalus' : 'herr';
  const g = spawnGroup(type, { pos: { x: p.x + 0.5, y: p.y + 0.5 } });
  if (!g) return null;
  g.herrId = l.id;
  // F17: Wer die Seite gewechselt hat (Aufstand, Überlaufen zum rechtmäßigen König; lehen.js herrPartei), reitet für seine
  // neue Partei: Ihre Heere greifen ihn nicht mehr an, die der alten schon
  const pt = type !== 'bischof' && G.s && G.s.lehen && G.s.lehen.h && G.s.lehen.h[l.id] && G.s.lehen.h[l.id].partei;
  g.faction = pt && FACTIONS[pt] ? pt : l.faction;
  const lead = g.members[0];
  lead.name = herrDisplayName(l, o);
  lead.herrLead = true;
  // Waffenrock in der Farbe des Gebiets, das Gefolge in der Livree der Partei
  if (type !== 'bischof') { lead.tunic = l.color; lead.livery = l.color; }
  // Sein Wappen (wappen.js) auf Schild und Schabracke; die Almohaden führen keine Wappen
  if (type === 'herr' && G.herrWappen) lead.arms = G.herrWappen(l, o);
  const liv = LIVERY[g.faction];
  if (liv) for (const m of g.members) if (m !== lead && (m.cls === 'soldat' || m.cls === 'ritter')) { m.tunic = liv; m.livery = liv; }
  g.wait = 0.5;
  o.g = g.id;
  if (!o.to && herrNow() < o.until) g.wait = 4;
  return g;
}

function herrGroupOf(o) { return o.g ? G.groups.find((g) => g.id === o.g) : null; }

function herrLiveTick(l, o, g, dt) {
  o.x = g.x; o.y = g.y;
  // Mit wem er zuletzt kämpft: mit dir (oder einem Mitspieler) oder mit dem Gefolge eines anderen (fehden.js)
  if (g.engaged || g.provoked) o.kampf = 'held'; else if (g.feud) o.kampf = 'npc';
  if (g.engaged || g.feud || g.provoked) return;
  o.kampf = null;
  if (o.to) {
    const s = herrSite(o.to), p = herrStandAt(s);
    if (Math.hypot(p.x - g.x, p.y - g.y) < 3.5) { o.at = o.to; o.to = null; o.until = herrNow() + herrStayFor(l, o.at, o); g.forced = null; g.path = null; g.wait = 6; return; }
    if (!g.path && !g.forced) { g.forced = p; g.wait = Math.min(g.wait || 0, 1); }
    return;
  }
  // Am Ort: ein paar Schritte auf und ab, bis die Zeit um ist
  if (herrNow() >= o.until) { o.to = herrNextStop(l, o); const p = herrStandAt(herrSite(o.to)); g.forced = p; g.path = null; g.wait = 0.5; return; }
  if (!g.path && (g.wait || 0) <= 0.2) {
    const s = herrSite(o.at), p = herrStandAt(s);
    for (let k = 0; k < 8; k++) {
      const x = p.x + herrRnd(-4, 4), y = p.y + herrRnd(-3, 3);
      if (isWalkable(G.world, x, y)) { g.forced = { x, y }; break; }
    }
    g.wait = herrRnd(8, 20);
  }
}

function herrenTick(dt) {
  if (!G.started || !G.world || herrGast() || G.s.testfeld) return;
  herrTickT -= dt;
  if (herrTickT > 0) return;
  const step = 1 - herrTickT; herrTickT = 1;
  const L = herren();
  if (!herrCleaned) {
    // Aus dem Spielstand: Gruppen ohne Herrn (die Verbindung geht beim Speichern verloren) räumen; sie erscheinen neu
    herrCleaned = true;
    for (const g of [...G.groups]) if ((g.type === 'herr' || g.type === 'herr_andalus' || g.type === 'bischof') && !g.herrId) removeGroup(g);
    for (const o of Object.values(G.s.herren || {})) { o.g = null; delete o.lead; }
    HERR_LEAD.clear();
  }
  const live = [];
  for (const l of L) {
    const o = herrState(l);
    let g = o.g ? herrGroupOf(o) : null;
    if (o.g && !g) {
      // Die Gruppe ist fort: gefallen oder von anderer Hand entfernt
      o.g = null;
      const ld = HERR_LEAD.get(l.id);
      if (ld && ld.hp <= 0 && !o.despawned && !o.dead) herrFallen(l, o, o.kampf !== 'npc', ld.killer);
      HERR_LEAD.delete(l.id); o.despawned = false;
    }
    const lead = g && HERR_LEAD.get(l.id);
    if (lead && lead.hp <= 0 && !o.dead) {
      // Der Herr ist gefallen, sein Gefolge zerstreut sich (verkehr.js räumt es weg, wenn niemand mehr hinsieht)
      herrFallen(l, o, !!(g.engaged || g.provoked) || !g.feud, lead.killer);
      g.herrId = null; g.local = true; o.g = null; HERR_LEAD.delete(l.id);
      continue;
    }
    if (g) {
      if (humanDist(g.x, g.y) > HERR_GONE_R && !g.engaged && !g.feud) { o.x = g.x; o.y = g.y; o.despawned = true; removeGroup(g); o.g = null; HERR_LEAD.delete(l.id); continue; }
      herrLiveTick(l, o, g, step);
      live.push(l);
      continue;
    }
    herrStep(l, o, step);
  }
  // Neue in der Nähe erscheinen lassen (die nächsten zuerst)
  if (live.length < HERR_MAT_MAX && !G.bb) {
    const near = [];
    for (const l of L) {
      const o = herrState(l);
      if (o.g || o.dead) continue;
      const d = humanDist(o.x, o.y);
      if (d < HERR_MAT_R) near.push([d, l, o]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, l, o] of near.slice(0, HERR_MAT_MAX - live.length)) {
      const g = herrMaterialize(l, o);
      if (g) HERR_LEAD.set(l.id, g.members[0]);
    }
  }
}
G.herrenTick = herrenTick;

// Zeit raffen (Schlafen, Warten, passHours): Die Herren reisen in der Rechnung weiter. Wer leibhaftig unterwegs ist
// und gerade nicht kämpft, geht dafür zurück in die Rechnung; herrenTick lässt ihn danach am neuen Ort erscheinen.
G.herrenRaffen = (sec) => {
  if (!G.started || !G.world || herrGast() || G.s.testfeld || !(sec > 0)) return;
  const L = herren();
  const todo = [];
  for (const l of L) {
    const o = herrState(l);
    const g = o.g ? herrGroupOf(o) : null;
    if (g) {
      if (g.engaged || g.feud || g.provoked) continue;
      o.x = g.x; o.y = g.y; o.despawned = true; removeGroup(g); o.g = null; HERR_LEAD.delete(l.id);
    } else if (o.g) o.g = null;
    todo.push([l, o]);
  }
  // Die Uhr läuft in der Rechnung mit (passHours setzt sie danach selbst)
  const chunk = Math.max(10, sec / 300), t0 = G.s.time;
  for (let t = 0; t < sec; t += chunk) {
    const dt = Math.min(chunk, sec - t);
    G.s.time = t0 + t + dt;
    for (const [l, o] of todo) herrStep(l, o, dt);
  }
  G.s.time = t0;
};

// byHeld: durch dich (oder einen Mitspieler); sonst im Kampf gegen das Gefolge eines anderen Herrn. killer: wer den
// letzten Schlag geführt hat; war es ein Mitspieler, trägt er die Folgen (mpherren.js), hier nur die Welt
function herrFallen(l, o, byHeld = true, killer = null) {
  const frei = { acht: o.acht || null, bann: o.bann || null };
  o.dead = G.s.day; o.kampf = null;
  const seat = byHeld && killer && killer.team === 'remote' && G.mpSeatOfUnit ? G.mpSeatOfUnit(killer) : null;
  if (seat && G.mpHerrGefallen) {
    if (G.herrFallFehde) G.herrFallFehde(l, o, false, seat);
    G.mpHerrGefallen(l.id, seat, frei);
    return;
  }
  herrFallenHeld(l, o, byHeld);
}
// Die Folgen für dich (beim Gast vom Gastgeber gerufen, mpherren.js)
export function herrFallenHeld(l, o, byHeld = true) {
  const s = herrSite(l.seat);
  const nm = herrDisplayName(l, o);
  // Fehde, Acht und Bann (fehden.js): Freiwild und Fehdegegner kosten kein Ansehen
  if (G.herrFallFehde && G.herrFallFehde(l, o, byHeld)) return;
  if (herrBischof(l) || l.kind === 'abt') {
    changeRep('kirche', -20);
    log(`${nm[0].toUpperCase()}${nm.slice(1)} ist erschlagen. Die Glocken von ${s.name} läuten, und die Kirche verflucht den Täter (Ansehen bei der Kirche −20).`, 'bad');
    if (G.heldBann) G.heldBann(`Du hast ${l.kind === 'abt' ? 'einen Abt' : 'einen Bischof'} erschlagen`);
  } else {
    if (FACTIONS[l.faction]) changeRep(l.faction, -12);
    addRenown(4);
    log(`${nm[0].toUpperCase()}${nm.slice(1)} ist gefallen. In ${s.name} trauert man um den Herrn${FACTIONS[l.faction] ? ` (Ansehen bei ${FACTIONS[l.faction].short} −12)` : ''}. Ein Nachfolger wird sich finden.`, 'bad');
  }
}

// ---------------------------------------------------------------- Einladungen (feste.js, tournament.js)
// Herren in der Nähe (wo sie gerade sind), die nächsten zuerst; nur weltliche, wenn weltlich gesetzt
G.herrenNahe = (x, y, r, weltlich = false) => herren().map((l) => {
  const o = herrState(l);
  return { l, o, d: Math.hypot(o.x - x, o.y - y) };
}).filter(({ l, o, d }) => !o.dead && d < r && (!weltlich || l.kind === 'graf' || l.kind === 'sheriff'))
  .sort((a, b) => a.d - b.d).map(({ l, o, d }) => ({ id: l.id, name: herrDisplayName(l, o), kind: l.kind, faction: l.faction, d }));
// Zum Fest laden: Der Herr bricht auf und bleibt bis zum Morgen nach dem Festtag
G.herrenEinladen = (ids, siteId, day) => {
  if (herrGast()) return;
  herren();
  const site = herrSite(siteId);
  if (!site || !HERR_BY_ID) return;
  for (const id of ids || []) {
    const l = HERR_BY_ID.get(id);
    if (!l) continue;
    const o = herrState(l);
    if (o.dead) continue;
    o.gast = { site: siteId, day };
    if (o.at === siteId && !o.to) { o.until = herrNow() + herrStayFor(l, siteId, o); continue; }
    o.to = siteId;
    const g = herrGroupOf(o);
    if (g) { g.forced = herrStandAt(site); g.path = null; g.wait = 0.5; }
  }
};
// Wer von ihnen gerade dort ist
G.herrenAmOrt = (ids, siteId) => {
  const site = herrSite(siteId);
  if (!site || !HERR_BY_ID) return [];
  return (ids || []).map((id) => HERR_BY_ID.get(id)).filter((l) => {
    if (!l) return false;
    const o = herrState(l);
    return !o.dead && ((o.at === siteId && !o.to) || Math.hypot(o.x - site.x, o.y - site.y) < 25);
  }).map((l) => ({ id: l.id, name: herrDisplayName(l), kind: l.kind, faction: l.faction }));
};

// ---------------------------------------------------------------- Begegnung
addHook('onTravelerClick', (g, u) => {
  if (!g.herrId || g.engaged) return false;
  const l = herrById(g.herrId);
  if (!l) return false;
  const o = herrState(l), seat = herrSite(l.seat), to = o.to && herrSite(o.to), at = !o.to && herrSite(o.at);
  const nm = herrDisplayName(l, o), Nm = nm[0].toUpperCase() + nm.slice(1);
  const wo = to ? `auf dem Weg nach ${to.name}` : at && at !== seat ? `zu Gast in ${at.name}` : `daheim in ${seat.name}`;
  // Fehden, Acht und Bann (fehden.js): ein Satz mehr und weitere Knöpfe (Buße, Sühne, Fehde ansagen)
  const fx = G.herrenFehdeDialog ? G.herrenFehdeDialog(l, o, g, u) : { text: '', buttons: [] };
  const frei = G.herrFreiErlaubt && G.herrFreiErlaubt(l.id);
  const rob = { label: frei ? 'Angreifen (Freiwild)' : 'Überfallen', fn: () => { provokeGroup(g); const p = G.s.player; p.attackTarget = u; p.path = null; } };
  const alts = [...fx.buttons, rob];
  const met = (G.s.herrenMet = G.s.herrenMet || {});
  if (herrBischof(l) || l.kind === 'abt') {
    const amt = l.kind === 'abt' ? `Herr von ${l.gebietName}` : l.title === 'Erzbischof' ? `Erzbischof in ${seat.name}` : `Bischof von ${seat.name}`;
    confirmDialog(`${Nm}, ${amt}, ${wo}. Domherren tragen das Kreuz voran, zwei Wachen gehen nebenher.${frei ? '' : ' Wer ihn überfällt, hat die ganze Kirche gegen sich.'}${fx.text}`,
      'Um den Segen bitten (10 Gold)', () => {
        if (G.s.gold < 10) { log('Du hast keine zehn Münzen für die Kollekte.', 'bad'); return; }
        G.s.gold -= 10;
        if (!met[l.id]) { met[l.id] = G.s.day; changeRep('kirche', 2); log(`${Nm} segnet dich und dein Gefolge (Ansehen bei der Kirche +2).`, 'good'); }
        else log(`${Nm} segnet dich noch einmal.`);
      }, null, alts);
    return true;
  }
  const wap = G.herrWappen ? G.herrWappen(l, o) : null;
  if (wap && G.wappenText) fx.text += ` Sein Wappen: ${G.wappenText(wap)}`;
  const herr = l.kind === 'sheriff' ? `der Mann des Königs in ${l.gebietName}` : `Herr von ${l.gebietName}`;
  confirmDialog(`${Nm}, ${herr}, ${wo}, mit Rittern und Knechten. Sein Sitz ist ${seat.name}.${FACTIONS[l.faction] ? ` Er steht zu ${FACTIONS[l.faction].short === FACTIONS[l.faction].name ? FACTIONS[l.faction].name : `den ${FACTIONS[l.faction].short}`}.` : ''}${fx.text}`,
    'Grüßen', () => {
      if (!met[l.id]) {
        met[l.id] = G.s.day;
        if (FACTIONS[l.faction]) changeRep(l.faction, 1);
        log(`${Nm} erwidert deinen Gruß und merkt sich deinen Namen${FACTIONS[l.faction] ? ` (Ansehen bei ${FACTIONS[l.faction].short} +1)` : ''}.`, 'good');
      } else log(`${Nm} nickt dir zu und reitet weiter.`);
    }, null, alts, wap);
  return true;
});

// ---------------------------------------------------------------- große Karte
function herrCrown(c, x, y, s, col) {
  c.beginPath();
  c.moveTo(x - 6 * s, y + 3 * s); c.lineTo(x - 6 * s, y - 2 * s); c.lineTo(x - 3 * s, y + 0.5 * s); c.lineTo(x, y - 4 * s);
  c.lineTo(x + 3 * s, y + 0.5 * s); c.lineTo(x + 6 * s, y - 2 * s); c.lineTo(x + 6 * s, y + 3 * s); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#1d140c'; c.stroke();
}
function herrMitre(c, x, y, s) {
  c.beginPath();
  c.moveTo(x - 4.5 * s, y + 4 * s); c.lineTo(x - 4.5 * s, y - 1 * s); c.quadraticCurveTo(x - 3 * s, y - 5 * s, x, y - 7 * s);
  c.quadraticCurveTo(x + 3 * s, y - 5 * s, x + 4.5 * s, y - 1 * s); c.lineTo(x + 4.5 * s, y + 4 * s); c.closePath();
  c.fillStyle = '#f3ead2'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#1d140c'; c.stroke();
  c.strokeStyle = '#b8902a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y - 6 * s); c.lineTo(x, y + 4 * s); c.moveTo(x - 4.5 * s, y + 1 * s); c.lineTo(x + 4.5 * s, y + 1 * s); c.stroke();
}
// Zeichen der Herren auf der großen Karte (render.js drawMap, nahe Stufe); Name ab starker Vergrößerung
G.drawHerrenMap = (c, v, w, h, miniPos) => {
  if (!G.world) return;
  const big = v.s > 1.1;
  c.save();
  c.textAlign = 'left';
  c.font = 'italic 600 11px "Alegreya Sans", sans-serif';
  // Stehen zwei an einem Ort (Bischof und Sheriff in derselben Stadt), rücken Zeichen und Namen auseinander
  const icons = [], labels = [];
  for (const l of herren()) {
    const o = herrState(l);
    if (o.dead) continue;
    const q = miniPos(o.x, o.y, v);
    if (q.x < -20 || q.y < -20 || q.x > w + 20 || q.y > h + 20) continue;
    const s = big ? 1.1 : 0.8;
    let x = q.x;
    while (icons.some((p) => Math.abs(p.x - x) < 11 * s && Math.abs(p.y - q.y) < 9 * s)) x += 12 * s;
    icons.push({ x, y: q.y });
    // Vogelfreie (fehden.js) tragen einen roten Ring
    if (G.herrFreiwildMap && G.herrFreiwildMap(l.id)) { c.beginPath(); c.arc(x, q.y, 8.5 * s, 0, Math.PI * 2); c.lineWidth = 2.2; c.strokeStyle = '#c0281e'; c.stroke(); }
    // Nah heran: der Wappenschild statt der Krone
    const wap = big && !herrBischof(l) && l.kind !== 'abt' && G.herrWappen ? G.herrWappen(l, o) : null;
    if (wap && G.drawArmsMap) G.drawArmsMap(c, wap, x, q.y - 7 * s, 11 * s);
    else if (herrBischof(l) || l.kind === 'abt') herrMitre(c, x, q.y, s);
    else herrCrown(c, x, q.y, s, l.kind === 'sheriff' ? '#c9c2b0' : l.color);
    if (!big) continue;
    const label = herrDisplayName(l, o), lw = c.measureText(label).width;
    let ly = q.y + 3, ok = false;
    for (let k = 0; k < 4 && !ok; k++, ly += 13) ok = !labels.some((r) => x + 9 < r.x1 && x + 9 + lw > r.x0 && ly - 10 < r.y1 && ly + 2 > r.y0);
    if (!ok) continue;
    ly -= 13;
    labels.push({ x0: x + 9, x1: x + 9 + lw, y0: ly - 10, y1: ly + 2 });
    c.lineWidth = 3; c.strokeStyle = 'rgba(20,12,6,0.85)'; c.strokeText(label, x + 9, ly);
    c.fillStyle = '#f3ead2'; c.fillText(label, x + 9, ly);
  }
  c.restore();
  c.textAlign = 'center';
};

// Für Tests
if (typeof window !== 'undefined') window.__herren = { herren, herrState, HERR_BY_ID: () => HERR_BY_ID };
