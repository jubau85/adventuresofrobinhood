// Fehden der Herren (seit 0.8.42): Wie die Herren (herren.js) zueinander und zu dir stehen, ändert sich.
// - Turniere: Die Herren der Gegend reiten mit. Wer verliert, verliert Ehre und grollt dem Sieger; wer aus dem Sattel
//   gehoben wird, noch mehr. Schlägst du einen Herrn, merkt er sich das.
// - Groll verblasst mit der Zeit, in Fehden wächst er.
// - Sinkt das Verhältnis zweier Nachbarn tief genug, sagt der Gekränkte die Fehde an. Während eines Landfriedens
//   halten sich die meisten zurück; wer es trotzdem tut, bricht ihn und verfällt der Acht des Königs.
// - In der Fehde verheeren sie einander das Land; wer dabei Kirchengut plündert, wird vom Bischof gebannt. Treffen sich
//   ihre Gefolge, kämpfen sie (units.js groupsFeud).
// - Wer in Acht oder Bann steht, ist Freiwild: Jeder darf ihn angreifen, ohne dass es Ansehen kostet, und auf seinen
//   Kopf steht ein Preis. Nachbarn erschlagen ihn, oder er tut Buße.
// - Auch du: Wer den Landfrieden immer wieder bricht, verfällt der Acht; wer einen Bischof erschlägt oder bei der Kirche
//   ganz in Verruf gerät, dem Bann. Dann greifen dich die Herren und die Leute des Königs an, wo sie dich treffen.
//   Buße beim Bischof, Sühne beim Sheriff oder Grafen des Reichs.
// Stand: G.s.hRel { 'a|b': Wert } (Herren untereinander), G.s.hFehden [{ a, b, seit }] (Fehden unter Herren), je Herr
// o.ehre, o.acht { bis, reich }, o.bann { bis, von }: Das gehört zur Welt. Dein eigener Stand: G.s.hHeld { id: Wert }
// (Verhältnis zu dir), G.s.heldFehden [{ a, b: 'held', seit, vonHeld }] (seit 0.8.44; vorher mit in hFehden),
// G.s.acht { reich, bis }, G.s.bann { bis, von }.
// Mehrspieler (seit 0.8.44, mpherren.js): Der Gastgeber rechnet die Welt der Herren und schickt sie allen; jeder Mensch
// rechnet sein eigenes Verhältnis zu den Herren und seine eigenen Fehden. Was ein Gast an der Welt ändert (Kasse,
// Ehre, Acht), geht als Befehl an den Gastgeber (herrWelt); Nachrichten aus der Welt hört jeder nach seinem Ort.
import { G, log } from './state.js';
import { FACTIONS } from './data.js';
import { changeRep, addRenown } from './politics.js';
import { herren, herrState, herrDisplayName, herrById } from './herren.js';
import { KINGDOMS, kingdomOfRealm, kingOf, activeAt } from './landfrieden.js';
import { difficulty, herrKasse, halterOrte } from './lehen.js';
import { ownedShires, shireSites } from './shires.js';

const FH_FEHDE_AB = -45;     // so tief, dann droht die Fehde
const FH_TROTZ_AB = -75;     // so tief, dann auch im Landfrieden
const FH_ACHT_TAGE = 60, FH_BANN_TAGE = 90;
const FH_KOPFGELD = 150;
const FH_BUSSE = 250, FH_SUEHNE = 300;

const fhGast = () => !!(G.mp && G.mp.role === 'guest');
const fhKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const fhSite = (id) => G.world.sites.find((s) => s.id === id);
const fhCap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const fhName = (id) => { const l = herrById(id); return l ? herrDisplayName(l) : id; };
const fhWeltlich = (l) => l && (l.kind === 'graf' || l.kind === 'sheriff');
const fhTag = () => G.s.day;

// ---------------------------------------------------------------- Verhältnis
// Grundton aus den Parteien: dieselbe Partei verbindet, verfeindete Parteien trennen
function fhGrund(la, lb) {
  if (!la || !lb) return 0;
  if (la.faction && la.faction === lb.faction) return 10;
  const fa = FACTIONS[la.faction], fb = FACTIONS[lb.faction];
  if (fa && fb && ((fa.rivals || []).includes(lb.faction) || (fb.rivals || []).includes(la.faction))) return -15;
  return 0;
}
export function herrRel(a, b) {
  const R = G.s.hRel || {};
  return Math.max(-100, Math.min(100, fhGrund(herrById(a), herrById(b)) + (R[fhKey(a, b)] || 0)));
}
function fhAddRel(a, b, d) {
  if (!a || !b || a === b) return;
  const R = (G.s.hRel = G.s.hRel || {}), k = fhKey(a, b);
  R[k] = Math.max(-120, Math.min(120, (R[k] || 0) + d));
}
export function herrHeldRel(id) { return Math.max(-100, Math.min(100, (G.s.hHeld || {})[id] || 0)); }
function fhAddHeld(id, d) {
  const H = (G.s.hHeld = G.s.hHeld || {});
  H[id] = Math.max(-120, Math.min(120, (H[id] || 0) + d));
}
// Dein Verhältnis zu einem Herrn ändern (Geschenk, Fest, Überfall …); Groll wiegt je nach Schwierigkeit schwerer
export function changeHerrRel(id, n, why = '') {
  if (!id || !n) return;
  const vor = herrHeldRel(id);
  fhAddHeld(id, n < 0 ? Math.round(n * difficulty().groll) : n);
  const nach = herrHeldRel(id);
  if (why && nach !== vor) log(`${fhCap(fhName(id))}: ${why} (Verhältnis ${nach > vor ? '+' : ''}${nach - vor})`, nach > vor ? 'good' : 'bad');
  if (G.herrRelGeaendert) G.herrRelGeaendert(id);
}
function fhEhre(id, d) { const l = herrById(id); if (l) { const o = herrState(l); o.ehre = Math.max(-30, Math.min(30, (o.ehre || 0) + d)); } }

// ---------------------------------------------------------------- Fehden, Acht und Bann
// Fehden unter Herren (Welt); ältere Spielstände hatten deine Fehden mit darin: Sie wandern in deinen eigenen Stand
function fhFehden() {
  const F = (G.s.hFehden = G.s.hFehden || []);
  if (!F.some((f) => f.b === 'held' || f.a === 'held')) return F;
  const H = fhHeldF();
  for (const f of F) if (f.b === 'held' && !H.some((h) => h.a === f.a)) H.push({ a: f.a, b: 'held', seit: f.seit, vonHeld: !!f.vonHeld });
  return (G.s.hFehden = F.filter((f) => f.b !== 'held' && f.a !== 'held'));
}
// Deine Fehden mit Herren (dein eigener Stand)
const fhHeldF = () => (G.s.heldFehden = G.s.heldFehden || []);
export function fehdeZwischen(a, b) {
  if (a === 'held' || b === 'held') { fhFehden(); const id = a === 'held' ? b : a; return fhHeldF().find((f) => f.a === id) || null; }
  return fhFehden().find((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a)) || null;
}
// Eine Nachricht aus der Welt der Herren: Du hörst sie, wenn sie dich angeht; im Mehrspieler hören die Mitspieler sie nach
// ihrem Ort (mpherren.js). ohne: der Platz, der sie schon selbst gemeldet hat
// Welches Dorf eine Fehde trifft: offenes Land (Dörfer, Märkte, Weiler), nicht gerade erst überfallen; es zahlt danach
// eine Weile weniger (lehen.js ortErtrag)
function fhOpferOrt(orte) {
  const day = G.s.day, raided = G.s.raided || (G.s.raided = {});
  const frei = orte.filter((s) => s && (s.type === 'dorf' || s.type === 'markt' || s.klein) && !((raided[s.id] ?? -99) > day - 10));
  return frei.length ? frei[Math.floor(Math.random() * frei.length)] : null;
}
function fhKunde(text, ids, kind = 'info', ohne = null) {
  if (ohne !== 'ich' && !(ohne && G.mp && ohne === G.mp.seat) && fhHoert(...ids)) log(text, kind);
  if (G.mpHerrKunde) G.mpHerrKunde(text, ids, kind, ohne);
}
const fhAktiv = (x) => !!(x && x.bis >= fhTag());
export function herrFreiwild(id) { const l = herrById(id); if (!l) return false; const o = herrState(l); return !o.dead && (fhAktiv(o.acht) || fhAktiv(o.bann)); }
export function heldFreiwild() { return !!G.s && (fhAktiv(G.s.acht) || fhAktiv(G.s.bann)); }
export function herrStand(id) {
  const l = herrById(id);
  if (!l) return '';
  const o = herrState(l), t = [];
  if (fhAktiv(o.acht)) t.push(`in der Acht des Königs (${KINGDOMS[o.acht.reich] ? KINGDOMS[o.acht.reich].name : 'Reich'}, bis Tag ${o.acht.bis})`);
  if (fhAktiv(o.bann)) t.push(`im Kirchenbann (bis Tag ${o.bann.bis})`);
  return t.join(' und ');
}

function fhReichVon(l) { const s = fhSite(l.seat); return s ? kingdomOfRealm(s.realm) : null; }
// Landfrieden im Land des Herrn?
function fhLandfrieden(l) { const k = fhReichVon(l); return k && activeAt(k) ? k : null; }
// Hört man davon? (nahe Sitze oder bekannte Herren)
function fhHoert(...ids) {
  const p = G.s.player, met = G.s.herrenMet || {};
  return ids.some((id) => {
    if (id === 'held') return true;
    const l = herrById(id); if (!l) return false;
    if (met[id]) return true;
    const s = fhSite(l.seat);
    return s && Math.hypot(s.x - p.x, s.y - p.y) < 420;
  });
}

function fhAcht(id, reich, warum, ohne = null) {
  const l = herrById(id); if (!l || !KINGDOMS[reich]) return;
  const o = herrState(l);
  o.acht = { bis: fhTag() + FH_ACHT_TAGE, reich };
  const king = kingOf(reich);
  fhKunde(`${fhCap(king.name)} verhängt die Acht über ${fhName(id)}: ${warum}. Er ist vogelfrei; wer ihn erschlägt oder fängt, verdient sich ein Kopfgeld.`, [id], 'gold', ohne);
}
function fhBann(id, warum, ohne = null) {
  const l = herrById(id); if (!l) return;
  const o = herrState(l), s = fhSite(l.seat);
  const bischof = herren().filter((b) => b.kind === 'bischof' && !herrState(b).dead).map((b) => ({ b, d: Math.hypot(fhSite(b.seat).x - s.x, fhSite(b.seat).y - s.y) })).sort((x, y) => x.d - y.d)[0];
  const von = bischof ? herrDisplayName(bischof.b) : 'der Bischof';
  o.bann = { bis: fhTag() + FH_BANN_TAGE, von };
  fhKunde(`${fhCap(von)} spricht den Bann über ${fhName(id)} aus: ${warum}. Kein Priester darf ihm die Messe lesen, und wer ihn angreift, tut kein Unrecht.`, [id], 'gold', ohne);
}

function fhFehdeBeginn(a, b, grund) {
  const la = herrById(a), lb = b === 'held' ? null : herrById(b);
  if (!la || fehdeZwischen(a, b)) return;
  const lf = fhLandfrieden(la);
  if (b === 'held') {
    fhHeldF().push({ a, b, seit: fhTag() });
    log(`${fhCap(fhName(a))} sagt dir die Fehde an${grund ? ` (${grund})` : ''}! Seine Leute greifen dich an, wo sie dich treffen, und verheeren dein Land. Sühne kannst du ihm anbieten, wenn du ihm begegnest.`, 'bad');
    // Die Acht verhängt der König über ihn (Welt): beim Gast der Gastgeber
    if (lf) {
      log(`${fhCap(kingOf(lf).name)} verhängt die Acht über ${fhName(a)}: Er hat den Landfrieden gebrochen und dir die Fehde angesagt. Er ist vogelfrei; wer ihn erschlägt oder fängt, verdient sich ein Kopfgeld.`, 'gold');
      herrWelt({ k: 'acht', id: a, reich: lf, warum: 'Er hat den Landfrieden gebrochen und einem Ritter die Fehde angesagt' }, true);
    }
    void lb;
    return;
  }
  fhFehden().push({ a, b, seit: fhTag() });
  fhKunde(`${fhCap(fhName(a))} sagt ${fhName(b)} die Fehde an${grund ? ` (${grund})` : ''}. Ihre Leute werden einander das Land verheeren.`, [a, b]);
  if (lf) fhAcht(a, lf, `Er hat den Landfrieden gebrochen und ${fhName(b)} die Fehde angesagt`);
}
function fhFehdeEnde(f, text) {
  const F = f.b === 'held' ? fhHeldF() : fhFehden(), i = F.indexOf(f);
  if (i >= 0) F.splice(i, 1);
  if (f.b !== 'held') { fhAddRel(f.a, f.b, Math.max(0, -10 - herrRel(f.a, f.b))); if (text) fhKunde(text, [f.a, f.b]); return; }
  fhAddHeld(f.a, Math.max(0, -10 - herrHeldRel(f.a)));
  if (text) log(text, 'good');
}
// Fehde mit dir (herrpolitik.js): von dir angesagt (vonHeld) oder von ihm
export function fehdeHeldBeginn(id, vonHeld = false) {
  if (!herrById(id) || fehdeZwischen(id, 'held')) return;
  if (vonHeld) { fhHeldF().push({ a: id, b: 'held', seit: fhTag(), vonHeld: true }); fhAddHeld(id, -30); }
  else fhFehdeBeginn(id, 'held', null);
  if (G.herrFehdeMitHeld) G.herrFehdeMitHeld(id);
}
export function fehdeHeldEnde(id, text) {
  const f = fehdeZwischen(id, 'held');
  if (f) fhFehdeEnde(f, text);
  else if (text) log(text, 'good');
}
// Für die Häuser (haeuser.js): Verhältnis, Ehre, Fehden zwischen Herren, wer davon hört
export function herrenRelAendern(a, b, d) { fhAddRel(a, b, d); }
export function herrEhreAendern(id, d) { fhEhre(id, d); }
export function herrenFehdeAnsagen(a, b, grund) { fhFehdeBeginn(a, b, grund); }
export function herrenFehdeEnde(a, b, text) { const f = fehdeZwischen(a, b); if (f) fhFehdeEnde(f, text); }
export function hoertDavon(...ids) { return fhHoert(...ids); }
// Ein Herr ist tot: seine Fehden enden (die deinen auch; die Mitspieler beenden ihre im Tageslauf)
function fhTod(id) {
  for (const f of fhFehden().slice()) if (f.a === id || f.b === id) fhFehdeEnde(f, null);
  for (const f of fhHeldF().slice()) if (f.a === id) fhFehdeEnde(f, null);
}

// ---------------------------------------------------------------- Änderungen an der Welt der Herren
// Was ein Mensch an der Welt der Herren ändert: Kasse (Gold, Männer), Ehre, Acht, Bann. Beim Gast geht es an den
// Gastgeber (mpherren.js), der es anwendet und mit dem nächsten Stand allen schickt; Kasse und Ehre ändert der Gast
// gleich auch bei sich, damit die Tafel stimmt. selbst: Die Nachricht hat der Mensch schon selbst bekommen.
export function herrWelt(op, selbst = false) {
  if (!op || !op.k) return;
  if (fhGast()) {
    if (G.mpHerrWelt) G.mpHerrWelt(op);
    if (op.k === 'kasse' || op.k === 'ehre') herrWeltAnwenden(op);
    return;
  }
  herrWeltAnwenden(op, selbst ? (G.mp && G.mp.seat ? G.mp.seat : 'ich') : null);
}
G.herrWeltOp = herrWelt;
// Anwenden (Einzelspiel, Gastgeber; ohne: der Platz, der die Nachricht schon hat)
export function herrWeltAnwenden(op, ohne = null) {
  const l = herrById(op.id);
  if (!l || herrState(l).dead) return false;
  const num = (v, a) => Math.max(-a, Math.min(a, Number.isFinite(+v) ? +v : 0));
  if (op.k === 'kasse') {
    const k = herrKasse(l);
    k.gold = Math.max(0, Math.round(k.gold + num(op.gold, 5000)));
    k.men = Math.max(0, Math.round(k.men + num(op.men, 200)));
    return true;
  }
  if (op.k === 'ehre') { fhEhre(l.id, num(op.d, 10)); return true; }
  // Ein Gast hat die Burg eines Rebellen genommen (haeuser.js): Aufstand beenden, Dank seines Herrschers
  if (op.k === 'aufstand') { if (G.aufstandBezwungen && ohne && ohne !== 'ich') G.aufstandBezwungen(l.id, `p:${ohne}`); return true; }
  const warum = typeof op.warum === 'string' ? op.warum.slice(0, 160) : '';
  if (op.k === 'acht') { if (!fhAktiv(herrState(l).acht)) fhAcht(l.id, op.reich, warum, ohne); return true; }
  if (op.k === 'bann') { if (!fhAktiv(herrState(l).bann)) fhBann(l.id, warum, ohne); return true; }
  return false;
}

// ---------------------------------------------------------------- Turniere (tournament.js)
// Die Herren der Gegend für ein Turnier: weltlich, nicht geächtet; sie werden eingeladen und reiten hin
G.herrenTurnierRitter = (site, day, n = 3, r = 380) => {
  if (!G.herrenNahe || fhGast() || !(n > 0)) return [];
  // Zum Turnier der Christen reiten keine Herren des Kalifen (und umgekehrt)
  const islam = site.faction === 'almohaden';
  // Wer ein Ross in den Schranken getötet hat, ist Jahr und Tag gesperrt (tournament.js) und wird nicht eingeladen
  const gesp = G.s.tjGesperrt || {};
  const lords = G.herrenNahe(site.x, site.y, r, true).filter((x) => !herrFreiwild(x.id) && !(gesp[x.name] > G.s.day) && ((herrById(x.id) || {}).faction === 'almohaden') === islam).slice(0, n);
  if (G.herrenEinladen) G.herrenEinladen(lords.map((x) => x.id), site.id, day);
  return lords.map((x) => {
    const l = herrById(x.id), o = herrState(l);
    const h = [...x.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 11);
    const skill = Math.max(0.35, Math.min(0.92, 0.55 + ((h % 100) / 100) * 0.3 + (o.ehre || 0) * 0.005));
    return { name: x.name, herr: x.id, skill: Math.round(skill * 100) / 100, col: l.color || null, arms: G.herrWappen ? G.herrWappen(l) : null };
  });
};
// Ausgang eines Gangs (win, lose: Einträge der Liste; unhorsed: aus dem Sattel gehoben)
G.herrenTurnierGang = (win, lose, unhorsed, foul = false) => {
  if (fhGast() || !win || !lose) return;
  const wh = win.herr, lh = lose.herr;
  const wMe = !!(win.me || win.player), lMe = !!(lose.me || lose.player);
  // Ins Pferd gestoßen und es getötet (tournament.js, W19): Schande für den Stoßenden, Groll beim Herrn des Pferdes
  if (foul) {
    if (lh) fhEhre(lh, -5);
    if (wh && lh) fhAddRel(wh, lh, -25);
    else if (wh && lMe) {
      fhAddHeld(wh, -20);
      log(`${fhCap(win.name)} vergisst dir das getötete Ross nicht so bald.`, 'info');
    }
    return;
  }
  if (lh) fhEhre(lh, unhorsed ? -3 : -2);
  if (wh) fhEhre(wh, 2);
  if (wh && lh) fhAddRel(lh, wh, unhorsed ? -18 : -10);
  else if (wMe && lh) {
    fhAddHeld(lh, unhorsed ? -15 : -8);
    if (herrHeldRel(lh) <= -30) log(`${fhCap(lose.name)} nimmt dir die Niederlage übel. Vor allen Leuten besiegt zu werden, vergisst ein Herr nicht so bald.`, 'info');
  } else if (lMe && wh) fhAddHeld(wh, 3);
};
G.herrenTurnierSieger = (k) => { if (!fhGast() && k && k.herr) fhEhre(k.herr, 3); };

// ---------------------------------------------------------------- Kampf in der Welt (units.js, herren.js)
// Treffen sich die Gefolge zweier Herren in Fehde, kämpfen sie
G.herrenFehde = (a, b) => !!fehdeZwischen(a, b);
// Darf man ihn ohne Folgen angreifen? (Freiwild oder Fehde mit dir)
G.herrFreiErlaubt = (id) => herrFreiwild(id) || !!fehdeZwischen(id, 'held');
// Greift diese Gruppe dich an? In der Fehde der Gegner; bist du in der Acht, die Herren jenes Reichs und die Leute des
// Königs (nicht seine Heere); im Bann jeder weltliche Herr. Bischöfe und Äbte greifen nicht an: Bei ihnen tust du Buße.
function fhFeind(g, acht, bann, inFehde) {
  if (g.herrId) {
    if (inFehde(g.herrId)) return true;
    if (!acht && !bann) return false;
    const l = herrById(g.herrId);
    if (!fhWeltlich(l) || herrFreiwild(g.herrId)) return false;
    return bann || fhReichVon(l) === acht;
  }
  if (acht && KINGDOMS[acht] && g.faction && !g.questId && !g.escort && !g.army && !g.cmd && !g.siege && !g.defender && !g.bb) return g.faction === kingOf(acht).faction;
  return false;
}
G.herrFeindHeld = (g) => {
  if (!G.s) return false;
  return fhFeind(g, fhAktiv(G.s.acht) ? G.s.acht.reich : null, fhAktiv(G.s.bann), (id) => !!fehdeZwischen(id, 'held'));
};
// Dasselbe für einen Mitspieler (beim Gastgeber, mpwelt.js): nach seinem Bericht in den Lehen (mp.js, herrPolBericht)
G.herrFeindMensch = (g, seat) => {
  const m = G.s && G.s.lehen && G.s.lehen.mensch && G.s.lehen.mensch[seat];
  if (!m) return false;
  return fhFeind(g, m.acht || null, !!m.bann, (id) => Array.isArray(m.fehde) && m.fehde.includes(id));
};
// Ein Herr ist gefallen. byHeld: durch dich. Gibt true zurück, wenn es hier abgerechnet ist. nurWelt: beim Gastgeber,
// wenn ein Mitspieler ihn erschlagen hat (sein Sitz; der rechnet seine Folgen selbst und hört es von sich, mpherren.js)
G.herrFallFehde = (l, o, byHeld, nurWelt = null) => {
  const id = l.id, nm = herrDisplayName(l, o), Nm = fhCap(nm);
  const frei = fhAktiv(o.acht) || fhAktiv(o.bann), fehde = fehdeZwischen(id, 'held');
  if (nurWelt) {
    for (const f of fhFehden().slice()) if (f.a === id || f.b === id) fhFehdeEnde(f, null);
    fhKunde(`${Nm} ist gefallen. Ein Nachfolger wird sich finden.`, [id], 'info', typeof nurWelt === 'string' ? nurWelt : null);
    return true;
  }
  fhTod(id);
  if (!byHeld) {
    fhKunde(`${Nm} ist im Kampf gefallen. Ein Nachfolger wird sich finden.`, [id]);
    return true;
  }
  if (frei) {
    const reich = o.acht ? o.acht.reich : null, king = reich ? kingOf(reich) : null;
    G.s.gold += FH_KOPFGELD;
    addRenown(6);
    if (king && FACTIONS[king.faction]) changeRep(king.faction, 6);
    if (fhAktiv(o.bann) && FACTIONS.kirche) changeRep('kirche', 4);
    log(`${Nm} ist gefallen. Er war vogelfrei: Niemand trauert, und das Kopfgeld von ${FH_KOPFGELD} Gold gehört dir (Ruhm +6).`, 'good');
    return true;
  }
  if (fehde) {
    addRenown(4);
    log(`${Nm} ist gefallen. Die Fehde ist entschieden; in seinem Land trauert man, doch das Recht der Fehde war auf deiner Seite (Ruhm +4).`, 'good');
    return true;
  }
  return false;
};
// Dein Bischofsmord (herren.js): der Bann
G.heldBann = (warum) => {
  if (!G.s) return;
  const bis = fhTag() + FH_BANN_TAGE * 1.5;
  G.s.bann = { bis: Math.round(bis), von: 'die Kirche' };
  log(`Die Kirche spricht den Bann über dich aus: ${warum}. Du bist vogelfrei, bis du Buße tust. Herren und Ritter dürfen dich angreifen, wo sie dich treffen; kein Priester liest dir die Messe.`, 'bad');
};
// Deine Acht (landfrieden.js, nach wiederholtem Bruch)
G.heldAcht = (reich) => {
  if (!G.s) return;
  G.s.acht = { reich, bis: fhTag() + FH_ACHT_TAGE };
  log(`${fhCap(kingOf(reich).name)} verhängt die Acht über dich: Du bist vogelfrei ${KINGDOMS[reich].in}. Jeder darf dich angreifen, auf deinen Kopf steht ein Preis. Sühne zahlst du bei einem Sheriff oder Grafen ${KINGDOMS[reich].in} (${FH_SUEHNE} Gold), sonst gilt sie bis Tag ${G.s.acht.bis}.`, 'bad');
};

// ---------------------------------------------------------------- Begegnung (herren.js fragt nach Text und Knöpfen)
G.herrenFehdeDialog = (l, o, g, u) => {
  const id = l.id, out = { text: '', buttons: [] };
  const stand = herrStand(id);
  if (stand) out.text += ` Er steht ${stand}: Er ist Freiwild.`;
  const F = fhFehden().filter((f) => f.a === id || f.b === id);
  const gegen = F.filter((f) => f.b !== 'held' && f.a !== 'held').map((f) => fhName(f.a === id ? f.b : f.a));
  if (gegen.length) out.text += ` Er liegt in Fehde mit ${gegen.join(' und ')}.`;
  const rel = herrHeldRel(id);
  if (fehdeZwischen(id, 'held')) out.text += ' Er liegt mit dir in Fehde!';
  else if (rel <= -30) out.text += ' Er sieht dich finster an: Er hat dir etwas nicht vergessen.';
  else if (rel >= 30) out.text += ' Er ist dir wohlgesonnen.';
  const geistlich = l.kind === 'bischof' || l.kind === 'abt';
  // Buße beim Bischof
  if (geistlich && fhAktiv(G.s.bann) && !o.bann) {
    out.buttons.push({ label: `Buße tun (${FH_BUSSE} Gold)`, fn: () => {
      if (G.s.gold < FH_BUSSE) { log(`Für die Buße fehlen dir ${FH_BUSSE - G.s.gold} Gold.`, 'bad'); return; }
      G.s.gold -= FH_BUSSE; G.s.bann = null;
      if (FACTIONS.kirche) changeRep('kirche', Math.max(0, -20 - (G.s.rep.kirche || 0)));
      log(`Barfuß und im Büßerhemd kniest du vor ${herrDisplayName(l, o)}. Er löst dich vom Bann.`, 'good');
    } });
  }
  if (geistlich) return out;
  // Sühne für die Acht beim Sheriff oder Grafen des Reichs
  const reich = fhReichVon(l);
  if (fhAktiv(G.s.acht) && G.s.acht.reich === reich && !herrFreiwild(id)) {
    out.buttons.push({ label: `Sühne zahlen (${FH_SUEHNE} Gold)`, fn: () => {
      if (G.s.gold < FH_SUEHNE) { log(`Für die Sühne fehlen dir ${FH_SUEHNE - G.s.gold} Gold.`, 'bad'); return; }
      G.s.gold -= FH_SUEHNE; G.s.acht = null;
      log(`${fhCap(herrDisplayName(l, o))} nimmt die Sühne im Namen des Königs an. Die Acht ist von dir genommen.`, 'good');
    } });
  }
  const f = fehdeZwischen(id, 'held');
  if (f) {
    const preis = fehdeSuehnePreis(id);
    if (G.herrWillGenugtuung && G.herrWillGenugtuung(id)) out.text += ' Er will kein Gold, sondern Genugtuung.';
    else out.buttons.push({ label: `Sühne anbieten (${preis} Gold)`, fn: () => {
      if (G.s.gold < preis) { log(`Dafür fehlen dir ${preis - G.s.gold} Gold.`, 'bad'); return; }
      G.s.gold -= preis;
      fhFehdeEnde(f, `${fhCap(herrDisplayName(l, o))} nimmt deine Sühne an. Die Fehde ist beigelegt.`);
    } });
  } else if (fhWeltlich(l) && !herrFreiwild(id)) {
    out.buttons.push({ label: 'Fehde ansagen', fn: () => { if (G.herrFehdeAnsagen) G.herrFehdeAnsagen(id); } });
  }
  return out;
};

// ---------------------------------------------------------------- Tageslauf
// Die Welt der Herren rechnet der Gastgeber (oder das Einzelspiel); dein eigenes Verhältnis zu ihnen jeder für sich
export function dailyFehden() {
  if (!G.s || !G.world || !G.herrenNahe) return;
  if (!fhGast()) fhWeltTag();
  fhHeldTag();
}
function fhWeltTag() {
  const day = fhTag(), L = herren();
  // Groll unter den Herren verblasst
  const R = G.s.hRel || {};
  for (const k of Object.keys(R)) {
    if (R[k] < 0) R[k] = Math.min(0, R[k] + 1); else if (R[k] > 0) R[k] = Math.max(0, R[k] - 1);
    if (!R[k]) delete R[k];
  }
  // Neue Fehden unter Nachbarn
  for (const k of Object.keys(G.s.hRel || {})) {
    const [a, b] = k.split('|');
    const la = herrById(a), lb = herrById(b);
    if (!fhWeltlich(la) || !lb || fehdeZwischen(a, b)) continue;
    const oa = herrState(la), ob = herrState(lb);
    if (oa.dead || ob.dead) continue;
    const r = herrRel(a, b);
    if (r > FH_FEHDE_AB || Math.random() > 0.12) continue;
    const sa = fhSite(la.seat), sb = fhSite(lb.seat);
    if (!sa || !sb || Math.hypot(sa.x - sb.x, sa.y - sb.y) > 700) continue;
    // Wer weniger Ehre hat, ist der Gekränkte
    const [x, y] = (oa.ehre || 0) <= (ob.ehre || 0) ? [a, b] : [b, a];
    const lx = herrById(x);
    if (!fhWeltlich(lx)) continue;
    if (fhLandfrieden(lx) && r > FH_TROTZ_AB) continue;   // im Landfrieden hält er still, solange er kann
    fhFehdeBeginn(x, y, 'alter Groll vom Turnier und aus dem Land');
  }
  // Der Lauf der Fehden unter Herren
  for (const f of fhFehden().slice()) {
    const la = herrById(f.a), lb = herrById(f.b);
    if (!la || herrState(la).dead || !lb || herrState(lb).dead) { fhFehdeEnde(f, null); continue; }
    const dauer = day - f.seit;
    // Verheerung
    if (Math.random() < 0.3) {
      const [x, y] = Math.random() < 0.5 ? [f.a, f.b] : [f.b, f.a];
      fhEhre(y, -1); fhAddRel(x, y, -3);
      if (Math.random() < 0.04 && !herrState(herrById(x)).bann) fhBann(x, `Seine Leute haben in der Fehde gegen ${fhName(y)} Kirchengut geplündert`);
      else {
        const ort = fhOpferOrt(halterOrte(y));
        if (ort) G.s.raided[ort.id] = day;
        if (Math.random() < 0.35) fhKunde(`In der Fehde zwischen ${fhName(f.a)} und ${fhName(f.b)} brennen Dörfer${ort ? ` um ${ort.name}` : ''}: ${fhCap(fhName(x))} verheert das Land von ${fhName(y)}.`, [x, y]);
      }
    }
    // Ein Treffen in der Ferne kann einen das Leben kosten (nicht, wenn er gerade leibhaftig in der Nähe eines Menschen reitet)
    if (Math.random() < 0.02) {
      const [tot, sieger] = Math.random() < 0.5 ? [la, lb] : [lb, la];
      const ot = herrState(tot);
      if (!ot.g) {
        ot.dead = day;
        fhKunde(`${fhCap(herrDisplayName(tot, ot))} ist in der Fehde gegen ${herrDisplayName(sieger)} gefallen.`, [tot.id, sieger.id]);
        fhTod(tot.id);
        continue;
      }
    }
    // Zwischen zwei Grafen schließt der Rat der Herren (herrsinn.js) den Frieden mit Sühne oder Abtretung; Vermittler
    // greifen dort nur noch selten ein. Bei Kirchenmännern und Sheriffs bleibt es beim schnellen Vergleich
    const beideGrafen = la.kind === 'graf' && lb.kind === 'graf' && G.herrSinnTag;
    if (beideGrafen ? dauer > 20 && Math.random() < 0.02 : dauer > 8 && Math.random() < 0.07) fhFehdeEnde(f, `${fhCap(fhName(f.a))} und ${fhName(f.b)} legen ihre Fehde bei; Vermittler haben eine Sühne ausgehandelt.`);
  }
  // Freiwild: Nachbarn jagen ihn, oder er tut Buße
  for (const l of L) {
    const o = herrState(l);
    if (o.dead) continue;
    if (o.acht && o.acht.bis < day) o.acht = null;
    if (o.bann && o.bann.bis < day) o.bann = null;
    if (!o.acht && !o.bann) continue;
    if (o.bann && Math.random() < 0.04) { o.bann = null; fhKunde(`${fhCap(herrDisplayName(l, o))} tut Buße und wird vom Bann gelöst.`, [l.id]); continue; }
    if (!o.g && Math.random() < 0.04) {
      o.dead = day;
      fhKunde(`${fhCap(herrDisplayName(l, o))}, der vogelfrei war, ist von Nachbarn erschlagen worden. Das Kopfgeld haben sie sich geteilt.`, [l.id]);
      fhTod(l.id);
    }
  }
}
// Dein Stand: Groll gegen dich verblasst, wer dir lange grollt, sagt dir die Fehde an, deine Fehden laufen, deine Acht
// und dein Bann laufen ab
function fhHeldTag() {
  const day = fhTag(), H = G.s.hHeld || {};
  for (const k of Object.keys(H)) {
    if (H[k] < 0) H[k] = Math.min(0, H[k] + 1); else if (H[k] > 0) H[k] = Math.max(0, H[k] - 1);
    if (!H[k]) delete H[k];
  }
  for (const [id, v] of Object.entries(H)) {
    if (v > difficulty().fehde || fehdeZwischen(id, 'held') || Math.random() > 0.1) continue;
    const l = herrById(id);
    if (!fhWeltlich(l) || herrState(l).dead || herrFreiwild(id)) continue;
    if (G.herrFriedlich && G.herrFriedlich(id)) continue;
    if (fhLandfrieden(l) && v > FH_TROTZ_AB) continue;
    fhFehdeBeginn(id, 'held', 'er hat dir die Schmach nicht vergessen');
    if (G.herrFehdeMitHeld) G.herrFehdeMitHeld(id);
  }
  for (const f of fhHeldF().slice()) {
    const la = herrById(f.a);
    if (!la || herrState(la).dead) { fhFehdeEnde(f, null); continue; }
    // Er verheert dein Land (wenn du eine Burg hast) und bietet nach einer Weile selbst Frieden an
    if (G.s.castle && Math.random() < 0.12 && !f.vonHeld) {
      const verlust = Math.min(G.s.gold, 15 + Math.floor(Math.random() * 30));
      G.s.gold -= verlust;
      const ort = fhOpferOrt(ownedShires().flatMap((id) => shireSites(id)));
      if (ort) G.s.raided[ort.id] = day;
      log(`Leute von ${fhName(f.a)} haben ${ort ? `${ort.name} überfallen` : 'deine Bauern überfallen'} und Vieh weggetrieben (−${verlust} Gold).${ort ? ` ${ort.name} zahlt eine Weile weniger Abgaben.` : ''}`, 'bad');
    }
    if (day - f.seit > 20 && Math.random() < 0.05) fhFehdeEnde(f, `${fhCap(fhName(f.a))} ist der Fehde müde und lässt dir Frieden anbieten. Die Fehde ist beendet.`);
  }
  if (G.s.acht && G.s.acht.bis < day) { G.s.acht = null; log('Die Acht über dich ist abgelaufen. Du bist nicht mehr vogelfrei.', 'good'); }
  if (G.s.bann && G.s.bann.bis < day) { G.s.bann = null; log('Der Bann über dich ist aufgehoben.', 'good'); }
  if (!fhAktiv(G.s.bann) && ((G.s.rep || {}).kirche || 0) <= -75) G.heldBann('Du hast dich zu oft an der Kirche und ihren Leuten vergangen');
}

// ---------------------------------------------------------------- Politik-Tafel (ui.js)
export function fehdeSuehnePreis(id) { return G.herrSuehnePreis ? G.herrSuehnePreis(id) : 80 + Math.max(0, -herrHeldRel(id)) * 2; }
const FH_BOTE = 20;                       // ein Bote bringt das Sühnegeld
export const ACHT_SUEHNE_BOTEN = FH_SUEHNE + 150;
// Sühne für eine Fehde mit dir, durch einen Boten
export function fehdeSuehne(id) {
  const f = fehdeZwischen(id, 'held');
  if (!f) return false;
  const preis = fehdeSuehnePreis(id) + FH_BOTE;
  if (G.s.gold < preis) { log(`Dafür fehlen dir ${preis - G.s.gold} Gold.`, 'bad'); return false; }
  G.s.gold -= preis;
  fhFehdeEnde(f, `Dein Bote bringt ${fhName(id)} ${preis - FH_BOTE} Gold als Sühne. Er nimmt sie an, die Fehde ist beigelegt.`);
  return true;
}
// Sühne an den König für deine Acht, durch Boten (bei einem Sheriff oder Grafen jenes Reichs ist es billiger)
export function achtSuehne() {
  if (!fhAktiv(G.s.acht)) return false;
  if (G.s.gold < ACHT_SUEHNE_BOTEN) { log(`Dafür fehlen dir ${ACHT_SUEHNE_BOTEN - G.s.gold} Gold.`, 'bad'); return false; }
  G.s.gold -= ACHT_SUEHNE_BOTEN;
  const king = kingOf(G.s.acht.reich);
  G.s.acht = null;
  log(`Deine Boten bringen ${king.name} ${ACHT_SUEHNE_BOTEN} Gold als Sühne. Die Acht ist von dir genommen.`, 'good');
  return true;
}
// Fehden in deiner Gegend, deine eigenen, wer vogelfrei ist, und dein Stand
export function fehdenListe() {
  if (!G.s) return { fehden: [], meine: [], frei: [], acht: null, bann: null };
  const F = fhFehden();
  const fehden = F.filter((f) => f.b !== 'held' && fhHoert(f.a, f.b)).map((f) => ({ a: fhName(f.a), b: fhName(f.b), seit: f.seit }));
  const meine = fhHeldF().map((f) => ({ id: f.a, name: fhName(f.a), seit: f.seit, vonHeld: !!f.vonHeld, preis: fehdeSuehnePreis(f.a) + FH_BOTE }));
  const frei = herren().filter((l) => herrFreiwild(l.id) && fhHoert(l.id)).map((l) => ({ name: herrDisplayName(l), stand: herrStand(l.id) }));
  const acht = fhAktiv(G.s.acht) ? { in: KINGDOMS[G.s.acht.reich].in, king: kingOf(G.s.acht.reich).name, bis: G.s.acht.bis, preis: ACHT_SUEHNE_BOTEN, vorOrt: FH_SUEHNE } : null;
  const bann = fhAktiv(G.s.bann) ? { bis: G.s.bann.bis, preis: FH_BUSSE } : null;
  return { fehden, meine, frei, acht, bann };
}
G.dailyFehden = dailyFehden;
G.fehdenListe = fehdenListe;
G.fehdeSuehne = fehdeSuehne;
G.achtSuehne = achtSuehne;
if (typeof window !== 'undefined') window.__fehden = { herrRel, herrHeldRel, fehdeZwischen, herrFreiwild, heldFreiwild, dailyFehden, fehdenListe, fhAddRel, fhAddHeld, fhFehdeBeginn, fhAcht, fhBann, fehdeSuehne, achtSuehne };
// Große Karte (herren.js drawHerrenMap): Vogelfreie bekommen einen roten Ring
G.herrFreiwildMap = (id) => herrFreiwild(id);
