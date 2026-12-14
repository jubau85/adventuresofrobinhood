// Herrenpolitik (seit 0.8.43, Lehnswesen Stufe A): Was du mit einem Herrn tun kannst und was er dir antut. Bis 0.8.42
// hatten das nur die sechs erfundenen Barone; jetzt gilt es für alle Herren der Karte 1194 (herren.js).
// - Audienz an seinem Sitz (Burg, Halle, Stadt): Geschenk, Fest, Zweikampf, Bündnis, Fehde, Sühne, Heirat und Pfand
//   (familie.js), Kundschafter (wesen.js). Bischöfe und Äbte nehmen Geschenke und Feste an, mehr nicht.
// - Das Verhältnis zu dir und die Fehde mit dir stehen in fehden.js (G.s.hHeld, G.s.hFehden mit b = 'held').
// - In der Fehde zieht ein Herr mit seiner Hausmacht (lehen.js) gegen deine Burgen; bist du nah, wird daraus eine
//   Belagerung. Scheitert er, verliert er Männer, manchmal gerät er in Gefangenschaft (gefangen.js).
// - Nimmst du eine seiner Burgen, gehören dir Burg und Burgbezirk. Er zahlt Lösegeld und beugt das Knie: Er wird dein
//   Vasall, zahlt Tribut und schickt Männer, wenn du eine Burg belagerst. Verbündete tun das auch.
// - Wesen (wesen.js): Gelb freut sich über Geschenke und Feste, Rot achtet nur den, der ihn bezwingt, Grün sucht
//   Schutz und bietet früh Frieden an, Blau rechnet (Sühne, Bündnisse, Seitenwechsel).
// Stand: G.s.hPol { Herr: { gen, gift, fest, duel, honour, bund, vasall, tribut, offer, march, lastRaid, lastLoss } }
// (dein eigener Stand); gefangen ist ein Herr in der Welt (herren.js o.captive).
// Mehrspieler (seit 0.8.44): Jeder Mensch verhandelt selbst und rechnet seinen eigenen Stand, auch die Heerzüge, die ein
// Herr in der Fehde gegen seine Burgen führt. Was dabei die Welt ändert (Gold und Männer in der Kasse des Herrn), geht
// über herrWelt (fehden.js) an den Gastgeber. Wer wessen Vasall oder Verbündeter ist und wer mit wem in Fehde liegt,
// meldet jeder dem Gastgeber (herrPolBericht, mpherren.js); so rechnen die Häuser und die Gefolge der Herren damit.
import { G, log, homeName } from './state.js';
import { FACTIONS, GROUP_TYPES, MAP_K } from './data.js';
import { rand, pick } from './rng.js';
import { addRenown } from './politics.js';
import { herren, herrById, herrState, herrDisplayName } from './herren.js';
import { herrHeldRel, changeHerrRel, fehdeZwischen, fehdeHeldBeginn, fehdeHeldEnde, herrWelt } from './fehden.js';
import { herrKasse, herrEinkommen, herrWesen, herrPartei, herrFarbe, halterOrte, ortHalter, isHerrHalter, difficulty, lehnsherr, herrscherName, heerzugPlan, marschVerlust } from './lehen.js';
import { wesenWert, wesenAnteil, wesenHaupt } from './wesen.js';
import { castleSite, castleDefense, burnOuterPlots } from './castle.js';
import { isHeld, holdingOf, holdingDefense, loseHolding } from './holdings.js';
import { startSiege } from './siege.js';
import { SHIRES, shireName } from './shires.js';

const hpGast = () => !!(G.mp && G.mp.role === 'guest');
// Du als Halter: 'spieler', im Mehrspieler 'p:<Sitz>'
const hpIch = () => (G.mp && G.mp.seat ? `p:${G.mp.seat}` : 'spieler');
// Gold und Männer in der Kasse eines Herrn ändern (beim Gast über den Gastgeber)
const hpKasse = (id, gold, men = 0) => herrWelt({ k: 'kasse', id, gold: Math.round(gold), men: Math.round(men) });
const hpCap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const hpSite = (id) => G.world.sites.find((s) => s.id === id) || null;

// ---------------------------------------------------------------- Stand je Herr
// Stirbt ein Herr, endet das Bündnis (es war sein Wort); die Vasallität bleibt beim Haus
export function herrPol(id) {
  const P = G.s.hPol || (G.s.hPol = {});
  const l = herrById(id), gen = l ? herrState(l).gen || 0 : 0;
  let p = P[id];
  if (!p) p = P[id] = { gen };
  if ((p.gen || 0) !== gen) P[id] = p = { gen, vasall: !!p.vasall };
  return p;
}
export const herrGeistlich = (l) => !!l && (l.kind === 'bischof' || l.kind === 'abt');
export function herrDa(id) { const l = herrById(id); return !!l && !herrState(l).dead; }
export function herrName(id) { const l = herrById(id); return l ? herrDisplayName(l) : 'ein Herr'; }
// Herrinnen (l.female): Sie statt Er in den Meldungen
const hpEr = (id, m, f) => (herrById(id)?.female ? f : m);
export const herrNameGross = (id) => hpCap(herrName(id));
// Rang nach seinem Land: 1 kleiner Herr, 2 Graf, 3 großer Fürst
export function herrStufe(l) { const inc = herrEinkommen(l); return inc >= 90 ? 3 : inc >= 35 ? 2 : 1; }
export function herrBund(id) { return !!herrPol(id).bund; }
export function herrVasallVonDir(id) { return !!herrPol(id).vasall; }
export function herrInFehde(id) { return !!fehdeZwischen(id, 'held'); }
export function herrGefangen(id) { return !!herrHaft(id); }
// Gefangenschaft eines Herrn: gehört zur Welt (herren.js, o.captive); ältere Spielstände hatten sie in hPol
export function herrHaft(id) {
  const l = herrById(id);
  if (!l) return null;
  const o = herrState(l), p = G.s.hPol && G.s.hPol[id];
  if (p && p.captive) { if (!o.captive && !o.dead) o.captive = p.captive; delete p.captive; }
  return o.captive || null;
}
export const meineVasallen = () => herren().filter((l) => herrDa(l.id) && herrVasallVonDir(l.id));
export const meineVerbuendeten = () => herren().filter((l) => herrDa(l.id) && herrBund(l.id) && !herrVasallVonDir(l.id));
const hpAnteil = (id, f) => wesenAnteil(herrWesen(herrById(id)), f);
const hpWert = (id, k) => wesenWert(herrWesen(herrById(id)), k);

export function herrRelName(v) {
  if (v >= 60) return 'herzlich';
  if (v >= 25) return 'freundlich';
  if (v > -10) return 'höflich';
  if (v > -40) return 'kühl';
  return 'feindselig';
}
export function herrStatus(id) {
  if (herrVasallVonDir(id)) return 'dein Vasall';
  if (herrInFehde(id)) return 'in Fehde mit dir';
  if (herrBund(id)) return 'dein Verbündeter';
  return herrRelName(herrHeldRel(id));
}
// Treue (wesen.js): Rot hält ein Bündnis bis fast zuletzt, Blau kündigt, sobald es sich nicht mehr lohnt
function hpBundBoden(id) { return Math.round(10 + (0.75 - hpWert(id, 'treue')) * 40); }
// Nach jeder Änderung im Verhältnis (fehden.js changeHerrRel ruft das)
G.herrRelGeaendert = (id) => {
  const p = G.s.hPol && G.s.hPol[id];
  if (p && p.bund && !p.vasall && herrHeldRel(id) < hpBundBoden(id)) { p.bund = false; log(`${herrNameGross(id)} kündigt das Bündnis mit dir auf.`, 'bad'); }
};
// Wer verbündet, verschwägert oder dein Vasall ist oder seinen Sohn bei dir erziehen lässt, sagt dir keine Fehde an (fehden.js)
G.herrFriedlich = (id) => herrBund(id) || herrVasallVonDir(id) || !!(G.familyKin && G.familyKin(id)) || !!(G.familyPflege && G.familyPflege(id));

// Wessen Vasall unter den Menschen ist er? Du ('spieler' oder 'p:<Sitz>') oder ein Mitspieler nach seiner Meldung
// (G.s.lehen.mensch, mpherren.js); sonst null
export function herrMenschVasall(id) {
  if (G.s.hPol && G.s.hPol[id] && G.s.hPol[id].vasall && herrPol(id).vasall) return hpIch();
  const M = (G.s.lehen && G.s.lehen.mensch) || {};
  for (const [seat, m] of Object.entries(M)) if (m && Array.isArray(m.vas) && m.vas.includes(id) && !(G.mp && seat === G.mp.seat)) return `p:${seat}`;
  return null;
}
// Liegt ein Mensch mit ihm in Fehde (du oder ein Mitspieler)?
export function herrMenschFehde(id) {
  if (herrInFehde(id)) return hpIch();
  const M = (G.s.lehen && G.s.lehen.mensch) || {};
  for (const [seat, m] of Object.entries(M)) if (m && Array.isArray(m.fehde) && m.fehde.includes(id) && !(G.mp && seat === G.mp.seat)) return `p:${seat}`;
  return null;
}
// Dein Stand für den Gastgeber (mpherren.js): Vasallen, Verbündete, Fehden, Acht und Bann
export function herrPolBericht() {
  const P = G.s.hPol || {}, vas = [], bund = [];
  for (const [id, p] of Object.entries(P)) {
    if (!p || !herrDa(id)) continue;
    const l = herrById(id);
    if ((p.gen || 0) !== (herrState(l).gen || 0)) continue;
    if (p.vasall) vas.push(id); else if (p.bund) bund.push(id);
  }
  const fehde = (G.s.heldFehden || []).map((f) => f.a).filter((id) => herrDa(id));
  // Für Erbe und Belehnung (haeuser.js): Ehe, verlobte Kinder, Treueid und Dienste
  const fam = G.s.family || {}, ehe = fam.spouse && herrById(fam.spouse.from) ? fam.spouse.from : null;
  const verlobt = (fam.children || []).filter((c) => c.state === 'verlobt' && c.at && herrById(c.at)).map((c) => c.at);
  return { vas, bund, fehde, acht: G.s.acht && G.s.acht.bis >= G.s.day ? G.s.acht.reich : null, bann: !!(G.s.bann && G.s.bann.bis >= G.s.day),
    ehe, verlobt, eid: G.s.oath || null, dienst: [G.s.lehnsDienste || 0, G.s.lehnsVersaeumt || 0, G.s.lehnsGnade ?? -999] };
}
G.herrPolBericht = herrPolBericht;

// Die Herren mit Sitz an diesem Ort (Audienz in seiner Burg, Halle oder Stadt)
export function herrenAmSitz(site) { return site ? herren().filter((l) => l.seat === site.id && herrDa(l.id)) : []; }

// ---------------------------------------------------------------- Was du ihm tun kannst
export const HERR_GABE = 120, HERR_FEST = 200;
function hpGrund(id) {
  if (!herrDa(id)) return hpEr(id, 'Er lebt nicht mehr.', 'Sie lebt nicht mehr.');
  if (herrGefangen(id)) return hpEr(id, 'Er ist in Gefangenschaft.', 'Sie ist in Gefangenschaft.');
  return null;
}
export function gabeBlock(id) {
  const g = hpGrund(id); if (g) return g;
  if (herrPol(id).gift >= G.s.day) return hpEr(id, 'Heute hast du ihm schon etwas geschenkt.', 'Heute hast du ihr schon etwas geschenkt.');
  if (G.s.gold < HERR_GABE) return `Für ein würdiges Geschenk fehlt dir Gold (${HERR_GABE}).`;
  return null;
}
export function herrGeschenk(id) {
  if (gabeBlock(id)) return false;
  const p = herrPol(id);
  G.s.gold -= HERR_GABE; hpKasse(id, HERR_GABE); p.gift = G.s.day;
  // Wie viel ein Geschenk gilt, hängt vom Wesen ab (Gelb freut sich, Rot zuckt die Achseln); Großer Saal (bergfried.js)
  const w = hpWert(id, 'geschenk'), fehde = herrInFehde(id);
  if (fehde) p.honour = (p.honour || 0) + hpAnteil(id, 'gelb');
  changeHerrRel(id, fehde ? Math.round(4 * w) : Math.round(10 * w) + (G.keepGift ? G.keepGift() : 0), hpEr(id, 'Er', 'Sie') + ' nimmt dein Geschenk an');
  return true;
}
// Ein Fest zu seinen Ehren: Gelb liebt es, Rot und Blau finden es verschwendet
export function festBlock(id) {
  const g = hpGrund(id); if (g) return g;
  if (G.s.day - (herrPol(id).fest ?? -99) < 7) return 'Das letzte Fest ist keine Woche her.';
  if (G.s.gold < HERR_FEST) return `Für ein Fest fehlt dir Gold (${HERR_FEST}).`;
  return null;
}
export function herrFestGeben(id) {
  if (festBlock(id)) return false;
  const p = herrPol(id), w = hpWert(id, 'fest'), fehde = herrInFehde(id);
  G.s.gold -= HERR_FEST; p.fest = G.s.day;
  addRenown(1);
  if (fehde) p.honour = (p.honour || 0) + hpAnteil(id, 'gelb') * 2;
  changeHerrRel(id, Math.round((fehde ? 3 : 8) * w), w >= 1.4 ? `Spielleute, Braten und ein Lanzenstechen im Hof: ${hpEr(id, 'Er', 'Sie')} strahlt` : `${hpEr(id, 'Er', 'Sie')} ${w <= 0.7 ? 'sitzt das Fest höflich ab' : 'feiert mit'}`);
  return true;
}
// Zweikampf mit stumpfen Waffen vor seinem Hof: Rot achtet nur, wer ihn bezwingt; in einer Fehde ein Gottesurteil
export function duellBlock(id) {
  const g = hpGrund(id); if (g) return g;
  if (herrGeistlich(herrById(id))) return 'Ein Mann der Kirche greift nicht zum Schwert.';
  if (G.s.day - (herrPol(id).duel ?? -99) < 10) return 'Ihr habt euch erst vor Kurzem gemessen.';
  const pl = G.s.player;
  if (pl.hp < pl.st.maxHp * 0.6) return 'Du bist zu angeschlagen für einen Waffengang.';
  return null;
}
export function duellChance(id) {
  const l = herrById(id), pl = G.s.player;
  const foe = 3 + herrStufe(l) * 2 + hpAnteil(id, 'rot') * 4;
  return Math.max(0.15, Math.min(0.85, 0.5 + (pl.level - foe) * 0.05));
}
export function herrDuell(id) {
  if (duellBlock(id)) return null;
  const p = herrPol(id), pl = G.s.player, w = hpWert(id, 'zweikampf');
  p.duel = G.s.day;
  const won = Math.random() < duellChance(id);
  if (won) {
    addRenown(3);
    changeHerrRel(id, Math.round(12 * w), `${hpEr(id, 'Er', 'Sie')} ${w >= 1.4 ? 'lacht, reicht dir die Hand und lässt dein Lob ausrufen' : 'erträgt die Niederlage mit Anstand'}`);
    p.lastLoss = G.s.day;
    // Gottesurteil: Ein Mann, der nur die Klinge achtet, legt die Fehde bei
    if (herrInFehde(id) && hpAnteil(id, 'rot') >= 0.5) {
      hpFriedenStand(id);
      fehdeHeldEnde(id, `Gottesurteil: ${herrName(id)} legt die Fehde bei. Wer ${hpEr(id, 'ihn', 'ihren Kämpen')} im Zweikampf bezwingt, mit dem streitet ${hpEr(id, 'er', 'sie')} nicht mehr.`);
      if (G.familyFree) G.familyFree(id, 'Frieden mit seinem Haus');
    }
  } else {
    pl.hp = Math.max(1, Math.round(pl.hp * 0.45));
    const rot = hpAnteil(id, 'rot') >= 0.5;
    changeHerrRel(id, rot ? 5 : -3, rot ? 'Du unterliegst, aber er achtet deinen Mut' : 'Du unterliegst, und er lässt es dich spüren');
  }
  return won;
}
// Bündnis: Grün sucht Schutz und schlägt früher ein, Rot will erst sehen, was du taugst; verschwägert schon ab 25
export function bundNoetig(id) { return Math.round(40 - (hpWert(id, 'schutz') - 1) * 15); }
export function bundBlock(id) {
  const g = hpGrund(id); if (g) return g;
  if (herrGeistlich(herrById(id))) return 'Bischöfe und Äbte schließen keine Waffenbündnisse.';
  if (herrBund(id) || herrVasallVonDir(id)) return 'Ihr seid schon verbunden.';
  if (herrInFehde(id)) return 'Erst muss die Fehde beigelegt sein.';
  const need = Math.min(bundNoetig(id), G.familyKin && G.familyKin(id) ? 25 : 99), rel = herrHeldRel(id);
  if (rel < need) return `${hpEr(id, 'Er', 'Sie')} traut dir noch nicht genug (Verhältnis ${rel}, nötig ${need}).`;
  return null;
}
export function herrBundAnbieten(id) {
  if (bundBlock(id)) return false;
  if (G.sfx) G.sfx('BRG-026', 0.7);
  herrPol(id).bund = true;
  addRenown(3);
  log(`${herrNameGross(id)} schlägt ein: Ihr seid verbündet. ${hpEr(id, 'Er', 'Sie')} schickt dir Männer, wenn du eine Burg belagerst, und sagt dir keine Fehde an.`, 'gold');
  return true;
}
export function herrBundKuendigen(id) {
  const p = herrPol(id);
  if (!p.bund) return false;
  p.bund = false;
  changeHerrRel(id, -15, hpEr(id, 'Du kündigst ihm das Bündnis', 'Du kündigst ihr das Bündnis'));
  return true;
}
// Fehde ansagen: Du brichst einen Landfrieden, der dort gilt (landfrieden.js); ein Kind als Pfand an seinem Hof
// wird seine Geisel (familie.js)
export function fehdeBlock(id) {
  const g = hpGrund(id); if (g) return g;
  const l = herrById(id);
  if (herrGeistlich(l)) return 'Einem Mann der Kirche sagt kein Ritter die Fehde an.';
  if (herrInFehde(id)) return 'Ihr liegt schon in Fehde.';
  if (herrVasallVonDir(id)) return hpEr(id, 'Er ist dein Vasall.', 'Sie ist deine Vasallin.');
  return null;
}
export function herrFehdeAnsagen(id) {
  if (fehdeBlock(id)) return false;
  const p = herrPol(id), l = herrById(id);
  p.bund = false; p.offer = null; p.honour = 0; p.since = G.s.day;
  fehdeHeldBeginn(id, true);
  if (G.familyFeud) G.familyFeud(id);
  const s = hpSite(l.seat);
  if (G.onBreach && s) G.onBreach(s, 'fehde');
  log(`Du sagst ${herrName(id)} die Fehde an. Nun darfst du ${hpEr(id, 'seine', 'ihre')} Burgen belagern, und ${hpEr(id, 'er', 'sie')} wird mit ${hpEr(id, 'seinen', 'ihren')} Leuten gegen deine ziehen.`, 'bad');
  return true;
}
G.herrFehdeAnsagen = (id) => herrFehdeAnsagen(id);
// Sühne nach Wesen: Blau verlangt seinen Preis, Grün ist billig zu haben, Gelb lässt sich von Ehre (Fest, Geschenk) erweichen
export function herrSuehnePreis(id) {
  const l = herrById(id), p = herrPol(id), k = l ? herrKasse(l) : { men: 0 };
  const f = 1 + hpAnteil(id, 'blau') * 0.35 - hpAnteil(id, 'gruen') * 0.6 - hpAnteil(id, 'gelb') * Math.min(0.65, (p.honour || 0) * 0.25);
  const base = 80 + Math.max(0, -herrHeldRel(id)) * 2 + (l ? herrStufe(l) : 1) * 60 + Math.round((k.men || 0) * 1.5);
  return Math.round((base * Math.max(0.3, f)) / 10) * 10;
}
G.herrSuehnePreis = herrSuehnePreis;
// Rot nimmt keine Sühne, solange er nicht geschlagen ist
function hpRotWeigert(id) { return hpAnteil(id, 'rot') >= 0.5 && !(G.s.day - (herrPol(id).lastLoss ?? -99) <= 10); }
G.herrWillGenugtuung = (id) => hpRotWeigert(id);
export function friedenBlock(id) {
  if (!herrInFehde(id)) return 'Ihr liegt nicht in Fehde.';
  if (hpRotWeigert(id)) return hpEr(id, 'Er will kein Gold, sondern Genugtuung: Schlag seine Leute oder bezwinge ihn im Zweikampf.', 'Sie will kein Gold, sondern Genugtuung: Schlag ihre Leute oder bezwinge ihren Kämpen im Zweikampf.');
  if (G.s.gold < herrSuehnePreis(id)) return `${hpEr(id, 'Er', 'Sie')} verlangt ${herrSuehnePreis(id)} Gold Sühne.`;
  return null;
}
function hpFriedenStand(id) { const p = herrPol(id); p.march = null; p.offer = null; p.honour = 0; }
export function herrFriedenKaufen(id) {
  if (friedenBlock(id)) return false;
  if (G.sfx) G.sfx('BRG-026', 0.7);
  const cost = herrSuehnePreis(id);
  G.s.gold -= cost; hpKasse(id, cost);
  hpFriedenStand(id);
  fehdeHeldEnde(id, `Du zahlst ${herrName(id)} ${cost} Gold Sühne. Die Fehde ist beigelegt.`);
  if (G.familyFree) G.familyFree(id, 'Frieden mit seinem Haus');
  return true;
}
// Sein Friedensangebot (gold > 0: er zahlt dir, < 0: er will Gold)
export function angebotBlock(id) {
  const o = herrPol(id).offer;
  if (!herrInFehde(id) || !o || o.until < G.s.day) return hpEr(id, 'Er hat dir keinen Frieden angeboten.', 'Sie hat dir keinen Frieden angeboten.');
  if (o.gold < 0 && G.s.gold < -o.gold) return `Dafür fehlen dir ${-o.gold} Gold.`;
  return null;
}
export function herrAngebotAnnehmen(id) {
  if (angebotBlock(id)) return false;
  const p = herrPol(id), o = p.offer;
  G.s.gold += o.gold; hpKasse(id, -o.gold);
  hpFriedenStand(id);
  fehdeHeldEnde(id, `Du nimmst das Angebot von ${herrName(id)} an. Die Fehde ist beigelegt${o.gold > 0 ? `, er zahlt dir ${o.gold} Gold` : o.gold < 0 ? `; du zahlst ${-o.gold} Gold` : ''}.`);
  if (G.familyFree) G.familyFree(id, 'Frieden mit seinem Haus');
  return true;
}

// ---------------------------------------------------------------- Belagerung und Eroberung (holdings.js, siege.js)
// Der Herr, der eine Burg hält (oder null)
export function burgHerr(s) { const h = s && ortHalter(s); return isHerrHalter(h) && herrDa(h) ? h : null; }
// Darfst du die Burg eines Herrn belagern? Nicht die deiner Verbündeten und Vasallen
export function herrBelagerBlock(s) {
  const id = burgHerr(s);
  if (!id) return null;
  if (herrVasallVonDir(id)) return `${herrNameGross(id)} ist dein Vasall.`;
  if (herrBund(id)) return `${herrNameGross(id)} ist dein Verbündeter. Kündige erst das Bündnis (Audienz an ${hpEr(id, 'seinem', 'ihrem')} Sitz).`;
  return null;
}
// Du ziehst vor seine Burg: Ohne Fehde ist es ein Überfall, und er sagt dir die Fehde an
export function herrBelagerungBeginnt(s) {
  const id = burgHerr(s);
  if (!id || herrInFehde(id)) return;
  const p = herrPol(id);
  p.since = G.s.day;
  fehdeHeldBeginn(id, true);
  changeHerrRel(id, -40);
  if (G.familyFeud) G.familyFeud(id);
  log(`Du ziehst ohne Fehdebrief gegen ${s.name}: ${herrNameGross(id)} sieht darin einen Überfall. Zwischen euch herrscht nun Fehde.`, 'bad');
}
// Du hast seine Burg genommen: Burg und Bezirk sind dein (holdings.js conquer), er zahlt Lösegeld und beugt das Knie
export function herrErobert(id, s) {
  const l = herrById(id);
  if (!l) return;
  const p = herrPol(id), k = herrKasse(l);
  // Ein Rebell gegen deinen Herrscher: Der König dankt es dir (haeuser.js; beim Gast über den Gastgeber)
  if (G.aufstandBezwungen) G.aufstandBezwungen(id);
  const ransom = Math.max(0, Math.min(Math.floor(k.gold), 150 + herrStufe(l) * 150));
  G.s.gold += ransom;
  hpKasse(id, -ransom, Math.max(2, Math.floor(k.men * 0.4)) - k.men);
  hpFriedenStand(id);
  if (herrInFehde(id)) fehdeHeldEnde(id, null);
  if (G.familyFree) G.familyFree(id, 'seine Burg ist gefallen');
  addRenown(10 + herrStufe(l) * 5);
  const rest = halterOrte(id).filter((o) => o.type === 'burg' || o.type === 'stadt' || o.type === 'halle');
  if (rest.length || halterOrte(id).length) {
    p.vasall = true; p.bund = true; p.tribut = 0;
    changeHerrRel(id, Math.max(0, 20 - herrHeldRel(id)));
    log(`${s.name} ist gefallen! ${herrNameGross(id)} beugt das Knie: ${hpEr(id, 'Er', 'Sie')} zahlt ${ransom} Gold Lösegeld und hält ${hpEr(id, 'sein', 'ihr')} übriges Land fortan als ${hpEr(id, 'dein Vasall', 'deine Vasallin')}, zahlt dir Tribut und folgt deinem Ruf.`, 'gold');
  } else {
    log(`${s.name} ist gefallen! ${herrNameGross(id)} zahlt ${ransom} Gold Lösegeld und zieht ohne Land davon.`, 'gold');
  }
}
// Verbündete Herren und Vasallen schicken Männer zu deiner Belagerung (holdings.js levyUnits)
export function herrHelfer(target) {
  const out = [];
  for (const l of herren()) {
    const id = l.id;
    if (!herrDa(id) || herrGeistlich(l) || herrGefangen(id) || !(herrBund(id) || herrVasallVonDir(id)) || herrInFehde(id)) continue;
    if (burgHerr(target) === id) continue;
    const s = hpSite(l.seat), k = herrKasse(l);
    if (!s || s.land !== target.land || Math.hypot(s.x - target.x, s.y - target.y) > 260 * MAP_K) continue;
    const n = Math.min(9, Math.max(2, Math.round(Math.floor(k.men / 6) * (0.6 + hpWert(id, 'treue') * 0.6) * (herrVasallVonDir(id) ? 1.2 : 1))));
    if (k.men > n + 4) out.push({ id, n, color: herrFarbe(l) });
  }
  return out.slice(0, 4);
}

// ---------------------------------------------------------------- Heerzug in der Fehde
// Das Heer eines Herrn (eine Gruppe für alle; Name, Farbe und Herr werden vor dem Aufstellen gesetzt)
GROUP_TYPES.heer_herr = {
  name: 'Das Heer eines Herrn', nom: 'Das Heer eines Herrn', acc: 'das Heer eines Herrn', pl: false, faction: null, army: true,
  members: [['ritter_n', 3, 3], ['soldat', 12, 12], ['armbrust', 6, 6], ['soeldner', 7, 7]],
  gold: [160, 320], itemChance: 1, renown: 8, count: 0, spawn: 'army', speed: 1.05,
};
function hpHeerTyp(id) {
  const l = herrById(id), nm = herrName(id);
  Object.assign(GROUP_TYPES.heer_herr, { name: `Das Heer von ${nm}`, nom: `Das Heer von ${nm}`, acc: `das Heer von ${nm}`, livery: l ? herrFarbe(l) : null, herrHeer: id });
}
G.herrHeerTyp = hpHeerTyp;
function hpNahe(s, r) { const pl = G.s.player; return !!s && Math.hypot(s.x - pl.x, s.y - pl.y) < r * MAP_K; }
function hpZiele(l) {
  const s = hpSite(l.seat), home = castleSite();
  if (!s) return [];
  const held = G.world.sites.filter((o) => o !== home && isHeld(o) && o.land === s.land && Math.hypot(o.x - s.x, o.y - s.y) < 300 * MAP_K);
  // Kleine Kampagne (F21): Ashcombe ist kein Ziel der Herren (kampagne.js)
  const heim = home && !(G.kampagneHeimFrieden && G.kampagneHeimFrieden());
  return [...(heim && home.land === s.land && Math.hypot(home.x - s.x, home.y - s.y) < 360 * MAP_K ? [home] : []), ...held];
}
function hpZugPlanen(l, p, k) {
  const ziele = hpZiele(l);
  if (!ziele.length) return;
  const s = hpSite(l.seat), t = pick(ziele);
  const days = Math.max(1, Math.min(5, Math.round(Math.hypot(t.x - s.x, t.y - s.y) / (45 * MAP_K))));
  // Versorgung und Sold (lehen.js): Verpflegung muss bezahlt sein, ein Schatz kauft Söldner dazu
  const plan = heerzugPlan(l, Math.floor(k.men * 0.75), days);
  p.lastRaid = G.s.day;
  if (plan.men + plan.merc < 10) return;
  hpKasse(l.id, -Math.min(k.gold, plan.cost));
  p.march = { target: t.id, men: plan.men, merc: plan.merc, days, arrive: G.s.day + days };
  log(`Kundschafter melden: ${herrName(l.id)} zieht mit ${plan.men + plan.merc} Mann${plan.merc ? `, darunter ${plan.merc} Söldner,` : ''} gegen ${t === castleSite() ? homeName() : t.name}. Ankunft in etwa ${days} ${days === 1 ? 'Tag' : 'Tagen'}.`, 'bad');
}
function hpZugAnkunft(l, p, k) {
  const m = p.march;
  p.march = null;
  const t = hpSite(m.target);
  if (!t || !herrInFehde(l.id)) return;
  const id = l.id, home = t === castleSite();
  // Ein Zug aus einem älteren Spielstand gegen Ashcombe verläuft sich (F21, kampagne.js)
  if (home && G.kampagneHeimFrieden && G.kampagneHeimFrieden()) return;
  // Unterwegs bleiben Leute zurück (Hunger, Krankheit, im Winter mehr); Söldner gehen nach dem Zug wieder
  const days = m.days || 1, wegH = marschVerlust(m.men, days), merc = Math.max(0, (m.merc || 0) - marschVerlust(m.merc || 0, days));
  hpKasse(id, 0, -Math.min(k.men, wegH));
  const men = Math.max(1, m.men - wegH + merc), anteilH = (m.men - wegH) / men;
  const A = (men + herrStufe(l) * 4) * rand(0.8, 1.2) * difficulty().raid;
  // Bist du nah, wird es eine echte Belagerung; beim Gast stellt der Gastgeber sie vor der Heimburg auf (mpwelt.js), und
  // geht das nicht (eine andere Belagerung läuft schon), entscheidet es sich in der Rechnung
  if (hpGast() && home && hpNahe(t, 100) && G.mpHerrHeimBelagerung) {
    G.mpHerrHeimBelagerung(t, id, Math.min(0.8, 0.3 + men / 80), (ok) => {
      if (ok) G.s.lastHomeSiege = G.s.day;
      else hpZugKampf(l, p, t, home, men, anteilH, A);
    });
    return;
  }
  if (!hpGast() && hpNahe(t, 100) && !G.siege && !G.battle) {
    hpHeerTyp(id);
    if (startSiege(t, 'heer_herr', Math.min(1.2, 0.5 + men / 60))) {
      if (G.siege && G.siege.army) G.siege.army.herrHeer = id;
      if (home) G.s.lastHomeSiege = G.s.day;
      return;
    }
  }
  hpZugKampf(l, p, t, home, men, anteilH, A);
}
// Der Heerzug in der Rechnung: Verteidigung (Burg, Helfer) gegen Angriff
function hpZugKampf(l, p, t, home, men, anteilH, A) {
  const id = l.id;
  const hilfe = [...meineVasallen(), ...meineVerbuendeten()].filter((o) => o.id !== id).reduce((a, o) => a + herrKasse(o).men * 0.25, 0);
  const D = (home ? castleDefense() : isHeld(t) ? holdingDefense(holdingOf(t)) : 40) + hilfe;
  if (D * rand(0.85, 1.15) >= A) {
    const lost = Math.round(men * rand(0.25, 0.45));
    hpKasse(id, 0, -Math.round(lost * anteilH));
    p.lastLoss = G.s.day;
    addRenown(3);
    // Manchmal gerät er selbst in Gefangenschaft (gefangen.js)
    if (G.herrMaybeCaptured && G.herrMaybeCaptured(id, t)) log(`${herrNameGross(id)} ist vor ${home ? homeName() : t.name} gescheitert und in deine Gefangenschaft geraten!`, 'gold');
    else log(`${herrNameGross(id)} ist vor ${home ? homeName() : t.name} gescheitert (Verteidigung ${Math.round(D)} gegen ${Math.round(A)}). ${hpEr(id, 'Er', 'Sie')} verliert ${lost} Mann.`, 'good');
    return;
  }
  const raub = home ? Math.floor(G.s.gold * 0.15) : 0;
  hpKasse(id, raub, -Math.round(men * anteilH * rand(0.1, 0.2)));
  if (home) {
    G.s.gold -= raub;
    for (const g of Object.keys(G.s.castle.storage)) G.s.castle.storage[g] = Math.floor(G.s.castle.storage[g] * 0.75);
    burnOuterPlots(0.25, herrName(id));
    log(`${herrNameGross(id)} hat ${homeName()} überfallen (Verteidigung ${Math.round(D)} gegen ${Math.round(A)})! ${hpEr(id, 'Er', 'Sie')} raubt ${raub} Gold und Vorräte und legt Feuer vor der Mauer.`, 'bad');
  } else if (isHeld(t)) {
    const f = herrPartei(l);
    loseHolding(t, `${herrNameGross(id)} hat deine Burg ${t.name} gestürmt!${SHIRES[t.id] ? ` Die Grafschaft ${shireName(t.id)} gehört jetzt ${hpEr(id, 'ihm', 'ihr')}.` : ''}`, f && FACTIONS[f] ? f : null, id);
  }
}
// Er bietet von sich aus Frieden an
function hpAngebot(l, p, k) {
  const id = l.id;
  if (p.offer && p.offer.until >= G.s.day) return;
  p.offer = null;
  const tage = G.s.day - (p.since || G.s.day), main = wesenHaupt(herrWesen(l));
  let gold = null, why = '';
  if (main === 'gruen' && tage >= 5 && Math.random() < 0.1) { gold = Math.round((30 + herrStufe(l) * 30) / 10) * 10; why = `bietet dir Frieden an und will ${gold} Gold zahlen, damit Ruhe einkehrt`; }
  else if (main === 'blau' && tage >= 4 && k.men < castleDefense() * 0.8 && Math.random() < 0.08) { gold = -Math.round((herrSuehnePreis(id) * 0.5) / 10) * 10; why = `rechnet nach und bietet Frieden an, für ${-gold} Gold`; }
  else if (main === 'rot' && G.s.day - (p.lastLoss ?? -99) <= 2 && Math.random() < 0.3) { gold = 0; why = `erkennt an, dass du ${hpEr(id, 'ihn', 'ihre Leute')} geschlagen hast, und bietet Frieden an`; }
  else if (main === 'gelb' && (p.honour || 0) >= 1.5 && Math.random() < 0.2) { gold = 0; why = 'ist gerührt von deiner Großmut und bietet Frieden an'; }
  if (gold === null) return;
  if (gold > 0 && k.gold < gold) return;
  p.offer = { gold, until: G.s.day + 6 };
  log(`${herrNameGross(id)} ${why}. Das Angebot gilt sechs Tage (Audienz an ${hpEr(id, 'seinem', 'ihrem')} Sitz, oder wenn du ${hpEr(id, 'ihm', 'ihr')} begegnest).`, 'good');
}

// ---------------------------------------------------------------- Tageslauf (sim.js)
export function dailyHerrpolitik() {
  if (!G.s || !G.world || G.s.testfeld || !G.s.hPol) return;
  for (const id of Object.keys(G.s.hPol)) {
    const l = herrById(id);
    if (!l) { delete G.s.hPol[id]; continue; }
    const p = herrPol(id), o = herrState(l);
    if (o.dead || herrGefangen(id)) continue;
    const k = herrKasse(l);
    // Vasallen zahlen Tribut: ein Viertel ihres Einkommens
    if (p.vasall) { const t = Math.max(2, Math.round(herrEinkommen(l) * 0.25)); const n = Math.min(t, Math.max(0, Math.floor(k.gold))); if (n) hpKasse(id, -n); G.s.gold += n; p.tribut = (p.tribut || 0) + n; }
    if (!herrInFehde(id)) { p.march = null; p.offer = null; continue; }
    if (p.march && G.s.day >= p.march.arrive) hpZugAnkunft(l, p, k);
    hpAngebot(l, p, k);
    // Im Landfrieden halten sich die meisten zurück (landfrieden.js); Rot zieht eher los
    const lf = G.lfAt && G.lfAt(hpSite(l.seat));
    const krieg = hpWert(id, 'krieg');
    if (!p.march && k.men >= 14 && G.s.day - (p.lastRaid ?? -99) >= 5 && !(p.offer && p.offer.until >= G.s.day)
      && Math.random() < 0.25 * krieg * (lf ? 0.15 : 1) * difficulty().smart / 0.6) hpZugPlanen(l, p, k);
  }
  // Wöchentlich: Tribut der Vasallen melden
  if (G.s.day % 7 === 0) {
    const vs = meineVasallen().filter((l) => (herrPol(l.id).tribut || 0) > 0);
    if (vs.length) {
      const sum = vs.reduce((a, l) => a + herrPol(l.id).tribut, 0);
      log(`Tribut deiner Vasallen in dieser Woche: ${sum} Gold (${vs.map((l) => herrDisplayName(l)).join(', ')}).`, 'gold');
      for (const l of vs) herrPol(l.id).tribut = 0;
    }
  }
}
// Fehde mit dir beginnt (fehden.js): Stand anlegen, damit der Tageslauf ihn sieht
G.herrFehdeMitHeld = (id) => { const p = herrPol(id); p.since = G.s.day; p.bund = false; };
// Für die Mehrspieler-Belagerungen (mpwelt.js): Wer hält die Burg, du hast sie genommen, du ziehst ohne Fehde davor
G.burgHerr = burgHerr;
G.herrErobert = herrErobert;
G.herrBelagerungBeginnt = herrBelagerungBeginnt;
G.herrHelferFuer = herrHelfer;
// Beim Gast: Der Gastgeber meldet, dass das Heer eines Herrn vor deiner Heimburg gescheitert ist
G.herrHeimAbgewehrt = (id, s) => {
  if (!herrById(id)) return;
  const p = herrPol(id);
  p.lastLoss = G.s.day;
  addRenown(3);
  log(`${herrNameGross(id)} ist vor ${s ? s.name : homeName()} gescheitert und zieht mit ${hpEr(id, 'seinen', 'ihren')} Leuten ab (Ruhm +3).`, 'good');
};

// Lehnsherr und Status in einem Satz (Audienz, Tafel)
export function herrLehnsText(l) {
  if (herrVasallVonDir(l.id)) return 'dein Vasall';
  const k = lehnsherr(l);
  return k ? `Vasall von ${herrscherName(k)}` : 'niemandem untertan';
}
export function herrBezirke(l) { return halterOrte(l.id).filter((s) => SHIRES[s.id]).map((s) => shireName(s.id)); }
export function herrBurgen(l) { return halterOrte(l.id).filter((s) => s.type === 'burg'); }

if (typeof window !== 'undefined') window.__herrpolitik = { herrPol, herrGeschenk, herrFestGeben, herrDuell, herrBundAnbieten, herrFehdeAnsagen, herrFriedenKaufen, herrErobert, herrHelfer, dailyHerrpolitik, herrStatus, herrenAmSitz, burgHerr };
