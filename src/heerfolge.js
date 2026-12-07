// Heerfolge (DESIGN.md „Lehnswesen, Heerfolge, Versorgung und Sold“, Stufe C): Der Herrscher ruft seine Vasallen.
// - Heerbann: Zieht ein Heerführer gegen eine Burg oder belagert der Feind das Land, ruft der Herrscher (heerfuehrer.js
//   HOSTS) seine Vasallen (lehen.js herrHost). Wer folgt, schickt einen Teil seiner Hausmacht für 40 Tage zu einem
//   seiner Heerführer; dann gehen die Überlebenden heim. Eine volle Kronkasse kauft noch 20 Tage dazu. Wer nicht folgt,
//   dem merkt man es an (k.trotz, Stufe D: Aufstand).
// - Der Held ist frei, bis er einen Treueid schwört (war.js swearTo). Danach lädt ihn sein Herrscher zum Heerbann: Er
//   tritt mit genug Männern bei dem Heerführer an, zahlt Schildgeld, oder er bleibt aus. Dreimal ausgeblieben, und der
//   Herrscher entzieht ihm seine Huld. Im Mehrspieler folgt jeder dem Herrscher, dem er selbst geschworen hat.
// - Der Held als Lehnsherr: Seine Vasallen (herrpolitik.js) schicken ihm auf seinen Ruf für 40 Tage Männer ins Banner,
//   ohne Sold. Danach kehren sie zu ihrem Herrn zurück. Im Mehrspieler ruft jeder Mensch seine eigenen Vasallen; die
//   Hausmacht der Herren rechnet der Gastgeber (fehden.js herrWelt).
// Stand: G.s.lehen.aufgebot = { Heer: { day, until, cmd, why, lords: { Herr: Mann }, men, nein, verl } } (gemeinsame
// Welt), G.s.ladung = { h, cmd, men, until, st, dienstBis } (je Spieler), G.s.lehnsVersaeumt (Zahl).

import { G, log } from './state.js';
import { MAP_K, dirText } from './data.js';
import { rand, randInt, pick } from './rng.js';
import { herren, herrById, herrState, herrDisplayName } from './herren.js';
import { lehen, herrKasse, herrHost, herrWesen, difficulty, kroneKasse, LH_SOLD, halterOrte } from './lehen.js';
import { HOSTS, commanders, cmdName, MEN_MAX } from './heerfuehrer.js';
import { ALLEGIANCE, THEATERS, allegiance, warLog, oathNom } from './war.js';
import { wesenAnteil } from './wesen.js';
import { herrInFehde, herrGefangen, herrVasallVonDir, herrPol, meineVasallen } from './herrpolitik.js';
import { herrHeldRel, changeHerrRel, herrWelt } from './fehden.js';
import { changeRep, addRenown } from './politics.js';
import { castleSite } from './castle.js';
import { supplyState } from './reliquien.js';
import { makeTroop, bannerList, bannerRoom, troopList, troopGone, siteTroopKinds } from './banner.js';
import { rebuildUnits, placeNear } from './units.js';
import { mpCommand } from './mp.js';

export const HF_TAGE = 40;          // so lange schuldet ein Vasall Heerfolge
const HF_VERL = 20;                 // so lange kauft eine volle Kronkasse sie noch
const HF_PAUSE = 30;                // frühestens so viele Tage nach dem letzten Heerbann ein neuer
const HF_ANTRETEN = 50;             // so nah musst du dem Heerführer sein (Felder, mal MAP_K)
const HF_DIENST = 6;                // Tage, die du nach dem Antreten im Feld stehst
const HF_SCHILDGELD = 8;            // Gold je geschuldetem Mann

const hfGast = () => !!(G.mp && G.mp.role === 'guest');
function hfStand() { const L = lehen(); return L.aufgebot || (L.aufgebot = {}); }
export function aufgebotVon(h) { const a = hfStand()[h]; return a && a.until >= G.s.day ? a : null; }
// Wem schwört man, wenn man diesem Heer folgt (ALLEGIANCE-Schlüssel)? In einem Kriegsschauplatz die Seite, sonst der
// Herrscher, dessen Heer es ist
export function hfHerrscher(h) {
  const H = HOSTS[h];
  if (!H) return null;
  if (H.th && THEATERS[H.th] && ALLEGIANCE[H.side]) return H.side;
  return Object.keys(ALLEGIANCE).find((k) => ALLEGIANCE[k].host === h) || null;
}
// Name des Herrschers im Nominativ, groß am Satzanfang („Der Herzog von Krakau“, „König Richard“)
const hfNom = (h) => { const k = hfHerrscher(h), n = k ? oathNom(k) : HOSTS[h].title; return n[0].toUpperCase() + n.slice(1); };
const hfPolVon = (id) => (G.s.hPol && G.s.hPol[id]) || {};
const hfAktiv = (c) => c && c.st !== 'gefangen' && c.men > 0;

// ---------------------------------------------------------------- Heerbann der Herrscher
// Braucht der Herrscher seine Vasallen? Ein eigener Zug oder eine feindliche Belagerung in seinem Land
function hfAnlass(h, list) {
  const H = HOSTS[h], own = list.filter((c) => c.host === h && hfAktiv(c));
  const zug = own.find((c) => c.st === 'zug' || c.st === 'belagerung');
  if (zug) return { cmd: zug, why: zug.st === 'belagerung' ? 'belagerung' : 'zug' };
  const feind = list.find((c) => c.host !== h && c.st === 'belagerung' && c.tgt && (() => { const s = G.world.sites.find((x) => x.id === c.tgt); return s && s.faction === H.faction && H.home.includes(s.realm); })());
  if (feind && own.length) {
    const s = G.world.sites.find((x) => x.id === feind.tgt);
    const near = own.slice().sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    return { cmd: near, why: 'not', feind };
  }
  return null;
}
// Folgt ein Herr dem Ruf? Rot zieht gern in den Krieg, Gelb aus Ehre, Grün aus Pflicht, Blau rechnet nach.
// Schwierigkeit: Auf höheren Stufen folgen die Vasallen ihrem Herrscher treuer.
function hfFolgt(l, k) {
  const w = herrWesen(l), D = difficulty();
  let p = 0.5 + 0.25 * wesenAnteil(w, 'rot') + 0.15 * wesenAnteil(w, 'gelb') + 0.1 * wesenAnteil(w, 'gruen') - 0.05 * wesenAnteil(w, 'blau');
  p -= Math.min(0.3, (k.trotz || 0) * 0.05);
  return Math.random() < Math.min(0.97, p * D.folge);
}
function hfRufen(h, an) {
  const A = hfStand(), c = an.cmd, D = difficulty();
  const rec = { day: G.s.day, until: G.s.day + HF_TAGE, cmd: c.id, why: an.why, rebel: an.rebel || null, lords: {}, men: 0, nein: 0, verl: false };
  for (const l of herren()) {
    if (l.kind === 'sheriff' || herrHost(l) !== h || herrState(l).dead) continue;
    // Wer selbst in Fehde mit dir liegt, gefangen ist, dir als Vasall dient oder schon im Dienst steht, bleibt daheim
    if (herrInFehde(l.id) || herrGefangen(l.id) || hfPolVon(l.id).vasall || hfPolVon(l.id).march) continue;
    const k = herrKasse(l);
    if (k.dienst && k.dienst.until >= G.s.day) continue;
    // Wer sich gegen den Herrscher erhoben hat oder mit eigenem Heer gegen einen Nachbarn zieht (haeuser.js), kommt nicht
    if (k.aufstand || k.zug || k.men < 4) continue;
    if (!hfFolgt(l, k)) { k.trotz = (k.trotz || 0) + 1; k.trotzTag = G.s.day; rec.nein++; continue; }
    const geist = l.kind === 'bischof' || l.kind === 'abt';
    const n = Math.max(2, Math.round(k.men * (0.4 + 0.2 * wesenAnteil(herrWesen(l), 'rot')) * (geist ? 0.5 : 1)));
    k.men -= n;
    k.dienst = { h, men: n, until: rec.until };
    rec.lords[l.id] = n;
    rec.men += n;
  }
  if (!rec.men && !rec.nein) return false;
  // Die Lehnsleute stoßen zu den Heerführern, zuerst zu dem, der sie braucht
  let rest = rec.men;
  const cs = [c, ...commanders().filter((o) => o.host === h && o !== c && hfAktiv(o))];
  for (const o of cs) {
    if (rest <= 0) break;
    const add = Math.min(rest, MEN_MAX - o.men);
    if (add <= 0) continue;
    o.men += add; o.lehn = (o.lehn || 0) + add; rest -= add;
  }
  rec.ueber = rest;                    // wer keinen Platz fand, bleibt im Lager (zählt für die Stärke nicht)
  rec.bei = Object.fromEntries(cs.map((o) => [o.id, o.men]));
  A[h] = rec;
  hfMelden(h, rec, an);
  hfLadung(h, rec, D);
  return true;
}
// Meldung nur, wenn es dich angeht: dein Herrscher oder dein Land
function hfGehtDichAn(h) {
  const home = castleSite(), H = HOSTS[h];
  return allegiance() === hfHerrscher(h) || (home && H.home.includes(home.realm));
}
function hfMelden(h, rec, an) {
  if (!hfGehtDichAn(h)) return;
  const n = Object.keys(rec.lords).length, c = commanders().find((o) => o.id === rec.cmd);
  const rl = an.rebel && herrById(an.rebel);
  const grund = an.why === 'not' ? ', weil der Feind sein Land belagert' : an.why === 'aufstand' && rl ? `, weil sich ${herrDisplayName(rl)} gegen ihn erhoben hat` : ' für seinen Feldzug';
  warLog(`${hfNom(h)} ruft den Heerbann${grund}: ${n} ${n === 1 ? 'Vasall schickt' : 'Vasallen schicken'} ${rec.men} Mann zu ${c ? cmdName(c, 'dat') : 'seinen Heerführern'}, für ${HF_TAGE} Tage.${rec.nein ? ` ${rec.nein} ${rec.nein === 1 ? 'bleibt' : 'bleiben'} daheim.` : ''}`, 'info');
}
// Die Lehnsleute gehen heim: Wer noch lebt, kehrt zu seinem Herrn zurück
function hfHeim(h, rec) {
  const anteil = (id) => { const c = commanders().find((o) => o.id === id); return c && rec.bei && rec.bei[id] ? Math.max(0.25, Math.min(1, c.men / rec.bei[id])) : 0.5; };
  let weg = 0;
  for (const [id, n] of Object.entries(rec.lords)) {
    const l = herrById(id);
    if (!l) continue;
    const k = herrKasse(l), back = Math.round(n * anteil(rec.cmd) * rand(0.85, 1));
    k.men += back; k.dienst = null; weg += n;
  }
  // Von den Heerführern ziehen so viele ab, wie gekommen sind (nach Verlusten)
  for (const c of commanders().filter((o) => o.host === h && o.lehn)) {
    const n = Math.round(c.lehn * anteil(c.id));
    c.men = Math.max(10, c.men - n);
    c.lehn = 0;
  }
  if (hfGehtDichAn(h) && weg) warLog(`Die Heerfolge ist um: ${weg} Lehnsleute, die ${hfNom(h).replace(/^Der /, 'dem ').replace(/^Die /, 'den ')} gefolgt waren, ziehen heim.`, 'info', false);
}
// Täglich (sim.js): Heerbann rufen, verlängern, beenden; Ladung des Helden, deine Vasallen
export function dailyHeerfolge() {
  if (!G.s || !G.world || G.s.testfeld) return;
  if (!hfGast()) {
    const A = hfStand(), list = commanders(), D = difficulty();
    for (const h of Object.keys(HOSTS)) {
      const rec = A[h];
      if (rec && rec.until < G.s.day && !rec.done) {
        // Läuft der Krieg noch und ist die Kasse voll, kauft der Herrscher sie noch eine Weile
        const K = kroneKasse(h), cost = Math.round(rec.men * LH_SOLD * HF_VERL);
        const weiter = hfAnlass(h, list) || (rec.why === 'aufstand' && rec.rebel && herrById(rec.rebel) && herrKasse(herrById(rec.rebel)).aufstand);
        if (!rec.verl && weiter && K.gold > cost * 2) { K.gold -= cost; rec.until += HF_VERL; rec.verl = true; for (const id of Object.keys(rec.lords)) { const k = herrKasse(herrById(id)); if (k.dienst) k.dienst.until = rec.until; } if (hfGehtDichAn(h)) warLog(`${hfNom(h)} zahlt den Lehnsleuten Sold, damit sie noch ${HF_VERL} Tage im Feld bleiben (${cost} Gold).`, 'info', false); continue; }
        hfHeim(h, rec);
        rec.done = true;
        continue;
      }
      if (rec && (rec.until >= G.s.day || G.s.day - rec.day < HF_TAGE + HF_PAUSE)) continue;
      const an = hfAnlass(h, list);
      if (!an) continue;
      if (Math.random() < 0.25 * (0.5 + 0.5 * D.smart) * (an.why === 'not' ? 1.6 : 1)) hfRufen(h, an);
    }
  }
  hfLadungTag();
  hfVasallenTag();
}

// Ein Herr erhebt sich (haeuser.js): Der Herrscher ruft den Heerbann gegen ihn, wenn er nicht schon einen hat
export function heerbannAufstand(h, rebelId) {
  if (hfGast() || aufgebotVon(h)) return false;
  const l = herrById(rebelId), s = l && G.world.sites.find((x) => x.id === l.seat);
  const own = commanders().filter((c) => c.host === h && hfAktiv(c));
  if (!s || !own.length) return false;
  const cmd = own.slice().sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
  return hfRufen(h, { cmd, why: 'aufstand', rebel: rebelId });
}

// ---------------------------------------------------------------- Ladung des Helden
// Ich als Halter: 'spieler' oder im Mehrspieler 'p:<Sitz>'
const hfIch = () => (G.mp && G.mp.seat ? `p:${G.mp.seat}` : 'spieler');
// Wie viele Männer du schuldest: nach deinem Land (Burgen und Grafschaften) und dem Ausbau deiner Burg
export function hfSchuld() {
  const orte = halterOrte(hfIch()), burgen = orte.filter((s) => s.type === 'burg' || s.type === 'spieler').length;
  const lv = (G.s.castle && G.s.castle.level) || 0;
  return Math.min(40, 6 + 4 * Math.max(0, burgen - 1) + 2 * lv + Math.floor(orte.length / 3));
}
// Welches Heer lädt dich? Das deines Herrscher in deinem Land, sonst irgendeines von ihm
function hfMeinHeer() {
  const k = allegiance(), home = castleSite();
  if (!k) return null;
  const hs = Object.keys(HOSTS).filter((h) => hfHerrscher(h) === k);
  return hs.find((h) => home && HOSTS[h].home.includes(home.realm)) || hs[0] || null;
}
function hfLadung(h, rec) {
  if (hfGast()) return;      // Gäste laden sich selbst (hfLadungTag)
  hfLadungFuer(h, rec);
}
function hfLadungFuer(h, rec) {
  if (hfMeinHeer() !== h) return;
  const L = G.s.ladung;
  if (L && (L.st === 'offen' || L.st === 'dabei')) return;
  const c = commanders().find((o) => o.id === rec.cmd);
  if (!c) return;
  const p = G.s.player, dist = Math.hypot(c.x - p.x, c.y - p.y);
  const tage = Math.max(5, Math.min(14, 5 + Math.round(dist / (60 * MAP_K))));
  const men = hfSchuld();
  G.s.ladung = { h, cmd: c.id, men, day: G.s.day, until: G.s.day + tage, st: 'offen', rec: rec.day };
  log(`Ein Bote bringt dir die Ladung deines Herrn: ${hfNom(h)} ruft den Heerbann. Stoße binnen ${tage} Tagen mit mindestens ${men} Mann zu ${cmdName(c, 'dat')} (${dirText(p, c)}), oder zahle ${men * HF_SCHILDGELD} Gold Schildgeld. Wer ausbleibt, verliert die Huld seines Herrn (Karte, Reiter „Herren und Lehen“).`, 'gold');
}
export function ladung() { const L = G.s && G.s.ladung; return L && (L.st === 'offen' || L.st === 'dabei') ? L : null; }
export function ladungCmd() { const L = ladung(); return L ? commanders().find((c) => c.id === L.cmd) || null : null; }
// Männer, die du mitbringst: deine Truppen im Feld (nicht die Garnison)
export function hfMeineLeute() { return supplyState().field; }
export function ladungNah() {
  const c = ladungCmd(), p = G.s.player;
  return !!c && Math.hypot(c.x - p.x, c.y - p.y) < HF_ANTRETEN * MAP_K;
}
export function antretenBlock() {
  const L = ladung();
  if (!L || L.st !== 'offen') return 'Keine Ladung offen.';
  if (!ladungCmd()) return 'Der Heerführer ist nicht mehr im Feld.';
  if (!ladungNah()) return `Reise erst zu ${cmdName(ladungCmd(), 'dat')}.`;
  if (hfMeineLeute() < L.men) return `Du bringst ${hfMeineLeute()} Mann mit, geschuldet sind ${L.men}.`;
  return null;
}
export function ladungAntreten() {
  const L = ladung(), why = antretenBlock();
  if (why) { log(why, 'bad'); return false; }
  const c = ladungCmd();
  L.st = 'dabei'; L.dienstBis = G.s.day + HF_DIENST;
  // Deine Männer stehen bei seinem Heer (für die Stärke im Krieg, war.js supportActive)
  const add = Math.min(25, Math.round(5 + L.men * 0.6));
  G.s.support = { side: allegiance(), until: L.dienstBis, add, heerfolge: true };
  if (hfGast()) mpCommand('heerfolge', { host: L.h, men: Math.min(40, L.men) });
  else { c.men = Math.min(MEN_MAX, c.men + L.men); c.lehn = (c.lehn || 0) + L.men; }
  log(`Du trittst mit ${hfMeineLeute()} Mann bei ${cmdName(c, 'dat')} an. ${HF_DIENST} Tage stehst du im Feld deines Herrn; danach bist du frei, bis er wieder ruft.`, 'gold');
  return true;
}
export function schildgeld() { const L = ladung(); return L ? L.men * HF_SCHILDGELD : 0; }
export function schildgeldBlock() {
  const L = ladung();
  if (!L || L.st !== 'offen') return 'Keine Ladung offen.';
  if (G.s.gold < schildgeld()) return `Das Schildgeld beträgt ${schildgeld()} Gold.`;
  return null;
}
export function ladungZahlen() {
  const L = ladung(), why = schildgeldBlock();
  if (why) { log(why, 'bad'); return false; }
  const g = schildgeld();
  G.s.gold -= g;
  if (hfGast()) mpCommand('heerfolge', { host: L.h, men: Math.min(40, Math.round(L.men / 2)) });
  else kroneKasse(L.h).gold += g;
  L.st = 'erledigt';
  const k = allegiance();
  if (k) for (const [f, v] of Object.entries(ALLEGIANCE[k].rep)) if (v > 0) changeRep(f, 1);
  log(`Du zahlst ${g} Gold Schildgeld. Dein Herr wirbt davon Söldner; dein Eid ist erfüllt.`, 'good');
  return true;
}
function hfLadungTag() {
  // Gäste: Der Heerbann kommt mit der gemeinsamen Welt; wer neu ruft, lädt auch dich
  if (hfGast()) {
    const h = hfMeinHeer(), rec = h && aufgebotVon(h), L = G.s.ladung;
    if (rec && !(L && L.rec === rec.day && L.h === h)) hfLadungFuer(h, rec);
  }
  const L = G.s.ladung;
  if (!L) return;
  const k = allegiance();
  // Eid gebrochen oder gewechselt: Die Ladung erlischt
  if (!k || hfHerrscher(L.h) !== k) { G.s.ladung = null; return; }
  if (L.st === 'dabei' && G.s.day >= L.dienstBis) {
    L.st = 'erledigt';
    const K = !hfGast() ? kroneKasse(L.h) : null, sold = K ? Math.min(Math.floor(K.gold * 0.2), L.men * HF_DIENST * 2) : 0;
    if (K && sold > 0) { K.gold -= sold; G.s.gold += sold; }
    addRenown(6);
    for (const [f, v] of Object.entries(ALLEGIANCE[k].rep)) if (v > 0) changeRep(f, 4);
    G.s.lehnsVersaeumt = Math.max(0, (G.s.lehnsVersaeumt || 0) - 1);
    G.s.lehnsDienste = (G.s.lehnsDienste || 0) + 1;   // treue Dienste: der Herrscher belehnt dich eher (haeuser.js)
    log(`Deine Heerfolge ist geleistet. Dein Herr dankt dir${sold ? ` und zahlt dir ${sold} Gold Sold` : ''}. Ruhm +6.`, 'gold');
    return;
  }
  if (L.st === 'offen' && G.s.day > L.until) {
    L.st = 'versaeumt';
    const n = G.s.lehnsVersaeumt = (G.s.lehnsVersaeumt || 0) + 1;
    addRenown(-3);
    for (const [f, v] of Object.entries(ALLEGIANCE[k].rep)) if (v > 0) changeRep(f, -8);
    if (n >= 3) {
      for (const [f, v] of Object.entries(ALLEGIANCE[k].rep)) if (v > 0) changeRep(f, -20);
      log(`Zum dritten Mal bist du dem Heerbann ferngeblieben. Dein Herr entzieht dir seine Huld: Dein Treueid gilt nicht mehr, und seine Leute sehen dich scheel an.`, 'bad');
      G.s.oath = null; G.s.lehnsVersaeumt = 0; G.s.ladung = null; G.shireTint = null;
      if (G.onOath) G.onOath(null);
      return;
    }
    log(`Du bist dem Heerbann ferngeblieben. Dein Herr merkt es sich (${n} von 3 Malen, dann entzieht er dir seine Huld). Ansehen bei seinen Leuten −8.`, 'bad');
  }
}

// ---------------------------------------------------------------- Deine Vasallen rufen
const HF_VAS_PAUSE = 60, HF_VAS_MAX = 12;
export function vasallenRufBlock(l) {
  const p = herrPol(l.id), k = herrKasse(l);
  if (p.ruf && G.s.day - p.ruf < HF_VAS_PAUSE) return `Seine Leute waren erst bei dir (wieder ab Tag ${p.ruf + HF_VAS_PAUSE}).`;
  if (k.men < 4) return 'Er hat kaum noch Leute.';
  if (!bannerList().some((b) => !b.garnison && !b.probe && bannerRoom(b.id) > 0)) return 'Deine Banner sind voll.';
  return null;
}
// Ruft alle Vasallen, die können: Ihre Männer stehen 40 Tage ohne Sold in deinen Bannern
export function vasallenRufen() {
  const vs = meineVasallen();
  if (!vs.length) { log('Du hast keine Vasallen.', 'bad'); return 0; }
  let total = 0;
  const nein = [];
  for (const l of vs) {
    if (vasallenRufBlock(l)) continue;
    const k = herrKasse(l), p = herrPol(l.id), rel = herrHeldRel(l.id);
    p.ruf = G.s.day;
    // Wer dir grollt oder wenig von dir hält, findet Ausreden
    const w = herrWesen(l), lust = 0.75 + rel / 200 + 0.1 * wesenAnteil(w, 'rot') - 0.1 * wesenAnteil(w, 'blau');
    if (Math.random() > lust * difficulty().folge) { nein.push(herrDisplayName(l)); changeHerrRel(l.id, -3, `${l.female ? 'Sie' : 'Er'} schuldet dir Heerfolge und weiß es`); continue; }
    const n = Math.min(HF_VAS_MAX, Math.max(2, Math.round(k.men * 0.5)));
    const seat = G.world.sites.find((s) => s.id === l.seat);
    const kinds = (seat && siteTroopKinds(seat)) || [];
    const pickKind = () => (kinds.includes('speerknecht') && Math.random() < 0.5 ? 'speerknecht' : kinds.length ? pick(kinds.filter((x) => x !== 'priester' && x !== 'ritter')) || 'aufgebot' : 'aufgebot');
    let got = 0;
    for (let i = 0; i < n; i++) {
      const b = bannerList().filter((x) => !x.garnison && !x.probe && bannerRoom(x.id) > 0).sort((a, c) => bannerRoom(c.id) - bannerRoom(a.id))[0];
      if (!b) break;
      const u = makeTroop(pickKind(), { banner: b.id, site: seat });
      u.wage = 0; u.lehn = l.id; u.lehnBis = G.s.day + HF_TAGE;
      placeNear(u, G.s.player.x, G.s.player.y, 2.5);
      troopList().push(u);
      got++;
    }
    // Die Männer fehlen ihm daheim (beim Gast über den Gastgeber, fehden.js herrWelt)
    if (got) herrWelt({ k: 'kasse', id: l.id, men: -got });
    total += got;
  }
  if (total) rebuildUnits();
  log(total ? `Deine Vasallen folgen deinem Ruf: ${total} Mann stehen ${HF_TAGE} Tage ohne Sold in deinen Bannern.${nein.length ? ` Ausreden schicken ${nein.join(', ')}.` : ''}` : nein.length ? `Niemand folgt deinem Ruf. Ausreden schicken ${nein.join(', ')}.` : 'Gerade kann keiner deiner Vasallen Leute schicken.', total ? 'gold' : 'bad');
  return total;
}
function hfVasallenTag() {
  const gone = troopList().filter((u) => u.lehn && u.lehnBis && u.lehnBis <= G.s.day);
  if (!gone.length) return;
  const by = {};
  for (const u of gone) { by[u.lehn] = (by[u.lehn] || 0) + 1; troopGone(u); }
  for (const [id, n] of Object.entries(by)) if (herrById(id)) herrWelt({ k: 'kasse', id, men: n });
  rebuildUnits();
  log(`Die ${HF_TAGE} Tage sind um: ${gone.length} Lehnsleute deiner Vasallen ziehen heim.`, 'info');
}
// Wie viele Lehnsleute gerade in deinen Bannern stehen
export function lehnsleuteBeiDir() { return troopList().filter((u) => u.lehn && !u.dead).length; }
