// Kleine Kampagne (W23): Die Welt kennt nur England und Wales (world.js, opts.england). Du beginnst im Burgstall von
// Ashcombe, einer Ruine, wie es die Vorgeschichte erzählt. Die geführte Lehrzeit geht Schritt für Schritt: der Auftrag
// und das erste Holz; Robert Locksley, ein Wolfskopf aus dem Sherwood, kommt aus dem Wald, zeigt dir die Jagd und reitet
// eine Weile in deinem Gefolge mit; die Holzburg; der Steuereintreiber des Vogts (erst jetzt, verkehr.js
// G.kampagneSteuerSperre) und der Überfall auf seinen Zug mit Roberts Leuten; Land und Handel; die ersten Kämpfe gegen
// Räuber; Roberts Lager im Sherwood mit seinen Aufträgen, das Bündnis mit den Waldleuten und sein Rat, ein Turnier zu
// reiten (vorher rufen die Herolde keines aus, tournament.js G.kampagneTurnierSperre). Godric (dein Vogt), Oswin (dein
// Knappe) und Robert reden dabei miteinander (kgKunde, Zeilen mit „Name: …“). Erst dann kommt der Bote des Königs und
// als Abschluss der Lehrzeit die Belagerung von Nottingham mit dem Heer des Königs (siege.js opts.koenig). Bis dahin
// belagert kein Heer Ashcombe (castle.js, G.kampagneSchutz).
// Die Boten mit Angeboten (boten.js) bleiben bis dahin aus (G.kampagneBotenSperre), erst danach beginnt das offene Spiel.
// Eine Wahl der Seite gibt es nicht: Der Held hat mit Richard das Kreuz genommen und vor Akkon an seiner Seite
// gekämpft, sein Eid gilt dem König (war.js oathChoices). Danach geht es um ganz England: Pontefract, die Festkrönung in
// Winchester und jede Grafschaft, die noch zu Johann hält.
// Die Schritte haken sich selbst ab; das aktuelle Ziel steht als goldener Wimpel am Bildrand und auf den Karten
// (render.js, eventMarks über G.kampagneZiel). Die Liste steht im Kasten des Ratgebers (#ratgeber), solange die
// Kampagne läuft. Stand im Spielstand: G.s.kampagne = { v, i, d: {Schritt: Tag}, k: {Kapitel: true}, … }.
import { G, log } from './state.js';
import { sym } from './symbole.js';
import { ratgeberDone, ratgeberNeu } from './ratgeber.js';
import { castleSite, bBuilt, partyCap } from './castle.js';
import { troopList } from './banner.js';
import { allegiance, swearTo, sideOfSeat, takeSeat, theaterSeats, goalProgress, warEnded } from './war.js';
import { siteById } from './economy.js';
import { addRenown, changeRep, makeQuest } from './politics.js';
import { makeUnit, placeNear, rebuildUnits, removeGroup, engageGroup, partyMembers } from './units.js';
import { wildBei } from './animals.js';
import { turnierAusrufen } from './tournament.js';
import { isWalkable } from './world.js';
import { isHeld, erbeHolding } from './holdings.js';
import { startSiege, siegeAusrechnen } from './siege.js';
import { koenigLedger } from './belagerung.js';

// Spätestens an diesem Tag kommt der Bote des Königs, auch wenn die Lehrzeit noch nicht geschafft ist
const KG_SPAET = 90;
// Felder: so nah heißt „angekommen“ (1 Feld ≈ 200 m), so nah beginnt eine Belagerung mit dir
const KG_DA = 40, KG_LAGER = 70;
// So viel Gold soll nach dem Aufbau wieder in der Truhe liegen (Handel und Aufträge), so viel Ruhm vor dem Boten
const KG_TRUHE = 300, KG_RUHM = 15;
const KG_ROEM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
// Die Lehrzeit: Diese Kapitel lassen sich überspringen
const KG_LEHRE = ['heim', 'jagd', 'aufbau', 'steuer', 'land', 'recht', 'wald'];
// Robert Locksley, Wolfskopf aus dem Sherwood und dein erster Verbündeter
const KG_ROBERT = 'Robert Locksley';

// Die Kapitel der Reihe nach. kunde: die Nachricht beim Beginn, Zeilen getrennt (ui.js zeigt sie als Gespräch)
const KG_KAPITEL = {
  heim: { t: 'Heimkehr nach Ashcombe', kunde: ['Heimkehr nach Ashcombe', 'Von Ashcombe ist nur ein verfallener Burgstall geblieben. Während du im Heiligen Land warst, haben Prinz Johanns Vögte das Land ausgepresst.\nGodric, dein alter Vogt: „Herr! Dass ich das noch erleben darf. Viel ist nicht geblieben: etwas Gold, ein wenig Holz und der Junge hier.“\nOswin, dein Knappe: „Ich hab Euer Schwert geölt, Herr. Jeden Sonntag, wie Ihr gesagt habt.“\nGodric: „Fangt klein an. Erst Holz, dann ein Dach über dem Kopf, dann Mauern. Wenn König Richard heimkehrt, braucht er jeden Getreuen.“'] },
  jagd: { t: 'Ein Fremder mit Bogen', kunde: ['Ein Fremder mit Bogen', 'Oswin zupft dich am Ärmel: „Herr, da kommt einer aus dem Wald. Mit einem Bogen, so lang wie er selbst.“\nGodric kneift die Augen zusammen: „Ein Wolfskopf, wenn Ihr mich fragt. Einer von denen, die Johanns Vogt für vogelfrei erklärt hat.“'] },
  aufbau: { t: 'Aus Trümmern eine Burg', kunde: ['Aus Trümmern eine Burg', 'Godric: „Das Holz kommt, Herr. Jetzt einen Saal, in dem sich Leute melden können, und eine Palisade, hinter der sie nachts ruhig schlafen.“\nRobert: „Hör auf deinen Vogt. Und beeil dich: Im Dorf heißt es, der Steuereintreiber von Pontefract hat Ashcombe wieder auf seiner Liste.“\nOswin: „Aber wir haben doch gar nichts.“\nRobert: „Eben drum, Junge. Wer nichts hat, schuldet am meisten.“'] },
  steuer: { t: 'Der Steuereintreiber', kunde: ['Der Steuereintreiber', 'Kaum steht die Palisade, hält ein Reiter mit dem Wappen des Vogts von Pontefract vor dem Tor.\nDer Reiter: „Der Steuereintreiber ist auf dem Weg. Ashcombe hat Abgaben zu zahlen, für dieses Jahr und für die Jahre, in denen es brachlag.“\nGodric, bleich: „Für die Jahre, in denen hier niemand gewohnt hat?“\nRobert, als der Reiter fort ist: „Zahl ihm, was er will. Lächle dabei. Den Rest überlass mir.“'] },
  land: { t: 'Das Land um Ashcombe', kunde: ['Das Land um Ashcombe', 'Godric breitet eine fleckige Karte auf dem Tisch aus: „Eine Burg lebt von ihrem Land, Herr. Reitet zu den Dörfern, kauft und verkauft auf den Märkten, legt eigene Äcker an.“\nOswin: „Kaufen und verkaufen? Ich dachte, ein Ritter kämpft.“\nGodric: „Ein Ritter, der kämpfen will, braucht Pferde, Eisen und Männer. Und all das kostet Gold, Junge. Wer Handel treibt, füllt seine Truhe schneller als mit dem Schwert.“'] },
  recht: { t: 'Recht und Ordnung', kunde: ['Recht und Ordnung', 'Ein Bauer aus dem Nachbardorf steht vor dem Tor, den Hut in der Hand: „Herr, Räuber haben uns die Schafe genommen. Und meinen Bruder haben sie erschlagen.“\nGodric, leise: „Nicht jeder im Wald ist wie Euer Freund Robert, Herr. Manche schneiden Pilgern für ein paar Pfennige die Kehle durch.“\nOswin: „Dann jagen wir sie, Herr. So wie Robert das Wild.“\nWirb Männer an und stell die Räuber. Die Leute werden es dir danken, und dein Name wird bekannt.'] },
  wald: { t: 'Im Sherwood', kunde: ['Ein Bote aus dem Wald', 'Ein Junge in grünem Kittel wartet am Tor und kaut auf einem Grashalm.\nDer Junge: „Robert schickt mich. Er sagt, wer drei Räuberbanden ausräuchert, ist ihm ein Bier wert. Und vielleicht eine Arbeit.“\nGodric: „Herr, mit Wolfsköpfen verkehrt man nicht.“\nOswin: „Er hat uns die Truhe zurückgeholt, Godric.“\nDer Junge: „Unser Lager liegt im Sherwood, nördlich von Nottingham. Fragt nach dem Mann mit dem grauen Bart. Oder fragt lieber gar nicht, wir finden Euch schon.“'] },
  notts: { t: 'Vor Nottingham', kunde: (st) => ['Ein Bote des Königs', `Ein Reiter mit dem Löwenbanner hält vor deinem Tor: König Richard ist in England gelandet! Vor Akkon hast du an seiner Seite gekämpft, und der Eid, den du ihm im Heiligen Land geschworen hast, gilt noch. Jetzt ruft er seine Getreuen: Vor Nottingham sammelt sich sein Heer mit schweren Bliden, und jeder Ritter mit eigenen Männern ist willkommen. Johanns Besatzung will nicht glauben, dass der König wirklich zurück ist.${st && st.d.w_lauer != null ? '\nAm Abend bringt ein Junge in grünem Kittel eine Nachricht aus dem Wald. Robert: „Der König ist zurück! Zieh vor Nottingham, Burgherr. Und wenn Johanns Leute fliehen, laufen sie geradewegs in unsere Pfeile.“' : ''}`] },
  erbe: { t: 'Das Erbe von Pontefract', kunde: ['Das Erbe von Pontefract', 'Nach dem Fall von Nottingham hält der König Rat. Dein Land um Ashcombe gehört zur Burg Pontefract, und dort sitzt noch immer Johanns Vogt und treibt Abgaben ein. Hol dir zurück, was deiner Familie zusteht.'] },
  krone: { t: 'Die Krone in Winchester', kunde: ['Nach Winchester', 'Der König will sich in Winchester feierlich die Krone aufsetzen lassen, damit alle Welt sieht, wer in England herrscht. Seine Getreuen sind geladen, und dein Name steht auf der Liste.'] },
  england: { t: 'England für den König', kunde: ['England für den König', 'Die Krone sitzt, aber noch halten Johanns Barone viele Burgen. Der König gibt dir freie Hand: Nimm, was zu Johann hält, mit eigenen Belagerungen oder an der Seite seiner Heerführer. Jede Grafschaft zählt.'] },
};

function kgSite(id) { return G.world ? siteById(id) : null; }
function kgDist(s) { const p = G.s.player; return s ? Math.hypot(s.x - p.x, s.y - p.y) : Infinity; }
// Hält der König die Burg (oder du selbst)?
function kgKoenigs(id) { const s = kgSite(id); return !!s && (isHeld(s) || sideOfSeat('england', s) === 'richard'); }
function kgZiel(id, up) { const s = kgSite(id); return s ? { x: s.x, y: s.y, name: s.name, up } : null; }
// Gebaut oder im Bau (in der Burg wird immer nur eines nach dem anderen gebaut)
function kgBau(id) { const c = G.s.castle.construction; return bBuilt(id) > 0 || !!(c && c.id === id); }
function kgBurgBau() { const c = G.s.castle.construction; return G.s.castle.level >= 1 || !!(c && c.id === 'burg'); }
// Das Heer des Königs schlägt vor der Burg das Lager auf, wenn du in der Nähe bist (Seitenwahl wie bei jeder Belagerung).
// Für den König ist es die Königsbelagerung (schnell, ohne Abzug), sonst eine gewöhnliche.
function kgBelagern(st, id, koenig) {
  const s = kgSite(id);
  if (!s || G.battle || kgKoenigs(id) || kgDist(s) > KG_LAGER) return;
  const sg = G.siege;
  // Belagert ein Heer des Königs die Burg schon (Krieg der Heerführer), wird daraus die Königsbelagerung
  if (sg && sg.site === s && !sg.mirror && sg.army && sg.army.faction === 'sachsen') {
    if (koenig && !sg.koenig) { sg.koenig = true; if (sg.L) koenigLedger(sg.L); }
    return;
  }
  // Es gibt nur eine Belagerung zur Zeit: Eine ferne, die dich nichts angeht, wird gleich ausgewürfelt
  if (sg && sg.site !== s) siegeAusrechnen();
  if (G.siege) return;
  if (st.versuch && G.s.day < st.versuch + 2) return;
  st.versuch = G.s.day;
  if (koenig) startSiege(s, 'heer_richard', (G.fpsAvg || 60) >= 40 ? 1.4 : 1.1, { koenig: true });
  else startSiege(s, 'heer_richard', 0.75);
}
function kgOrt(st) {
  let s = st.ort ? kgSite(st.ort) : null;
  if (!s) {
    const h = castleSite() || G.s.player;
    // Auch Weiler: Um Ashcombe liegen fast nur sie, das nächste große Dorf ist viele Meilen weiter. Größere Orte zählen
    // aber, als lägen sie näher, wenn der Weg nicht viel länger ist.
    const c = G.world.sites.filter((q) => q.type === 'dorf' || q.type === 'markt' || q.type === 'stadt');
    const w = (q) => Math.hypot(q.x - h.x, q.y - h.y) * (q.klein ? 1.6 : 1);
    s = c.sort((a, b) => w(a) - w(b))[0] || null;
    st.ort = s ? s.id : null;
  }
  return s;
}
// Die nächste Räuberbande (für das Zeichen am Bildrand), einmal je Sekunde neu gesucht
let kgBandeT = 0, kgBandeG = null;
function kgBande() {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (now - kgBandeT < 1000 && (!kgBandeG || G.groups.includes(kgBandeG))) return kgBandeG;
  kgBandeT = now;
  const p = G.s.player;
  let best = null, bd = 260;
  for (const g of G.groups) {
    if (g.type !== 'banditen' && g.type !== 'raubritter') continue;
    const d = Math.hypot(g.x - p.x, g.y - p.y);
    if (d < bd) { bd = d; best = g; }
  }
  kgBandeG = best;
  return best;
}
// England für den König: wie viele Grafschaften zu Richard halten, und die nächste, die noch zu Johann hält
function kgEngland() { return goalProgress('england', 'richard'); }
function kgJohannsNaechste() {
  const p = G.s.player;
  let best = null, bd = Infinity;
  for (const s of theaterSeats('england')) {
    if (sideOfSeat('england', s) !== 'john' || isHeld(s)) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
const kgAshcombe = () => { const s = castleSite(); return s ? { x: s.x, y: s.y, name: 'Burgstall', up: 150 } : null; };

const kgJetzt = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
function kgGruppe(id) { return id ? G.groups.find((g) => g.id === id) || null : null; }

// ---------------------------------------------------------------- Robert Locksley
// In der Lehrzeit geht er eine Weile in deinem Gefolge mit (vom ersten Treffen bis zum Überfall), danach wartet er in
// seinem Lager im Sherwood (data.js 'sherwood'). Er heißt im Spielstand nur über seinen Namen.
let kgRobertT = 0;
function kgRobert() { return G.s.companions.find((c) => c.name === KG_ROBERT) || null; }
function kgRobertHolen(st) {
  const da = kgRobert();
  if (da) return da;
  const p = G.s.player;
  const u = makeUnit({ kind: 'companion', cls: 'waldlaeufer', name: KG_ROBERT, level: 5, eq: { waffe: 'langbogen', ruestung: 'lederwams' }, status: 'party', look: 'wald', tunic: '#3e5a2b' });
  u.lauf = { seit: G.s.day };
  // Er kommt ein Stück entfernt aus dem Wald und geht auf dich zu
  let pos = null;
  for (let k = 0; k < 80 && !pos; k++) {
    const w = Math.random() * Math.PI * 2, r = 11 + Math.random() * 6, x = p.x + Math.cos(w) * r, y = p.y + Math.sin(w) * r;
    if (isWalkable(G.world, x, y)) pos = { x, y };
  }
  placeNear(u, pos ? pos.x : p.x + 2, pos ? pos.y : p.y + 2, 0.5);
  G.s.companions.push(u);
  rebuildUnits();
  st.robertDa = G.s.day;
  kgRobertT = kgJetzt();
  return u;
}
// Er geht zurück in den Sherwood (nach dem Überfall oder wenn du die Lehrzeit überspringst)
function kgRobertGeht() {
  const u = kgRobert();
  if (!u) return;
  G.s.companions = G.s.companions.filter((c) => c !== u);
  for (const b of G.s.banners || []) if (b.lead === u.id) b.lead = null;
  rebuildUnits();
}
function kgRobertBei() {
  const u = kgRobert(), p = G.s.player;
  if (!u) return false;
  if (u.status !== 'party') return true;
  // Hängt er irgendwo fest, holt er dich nach einer Weile trotzdem ein
  if (kgJetzt() - kgRobertT > 45000 && Math.hypot(u.x - p.x, u.y - p.y) > 6) { placeNear(u, p.x + 1.5, p.y + 1.5, 1); rebuildUnits(); }
  return Math.hypot(u.x - p.x, u.y - p.y) < 5;
}

// ---------------------------------------------------------------- Jagdlehre
// Das nächste Reh oder der nächste Hirsch, einmal je Sekunde neu gesucht; ist keines in der Nähe, zieht ein Rudel in
// den nächsten Wald (animals.js wildBei)
let kgWildT = 0, kgWildA = null, kgWildNeuT = 0;
function kgWild() {
  const now = kgJetzt();
  if (now - kgWildT < 1000 && (!kgWildA || !kgWildA.dead)) return kgWildA;
  kgWildT = now;
  const p = G.s.player;
  let best = null, bd = 220;
  for (const a of G.animals || []) {
    if (a.dead || (a.kind !== 'reh' && a.kind !== 'hirsch')) continue;
    const d = Math.hypot(a.x - p.x, a.y - p.y);
    if (d < bd) { bd = d; best = a; }
  }
  kgWildA = best;
  if ((!best || bd > 60) && now - kgWildNeuT > 20000) {
    kgWildNeuT = now;
    if (wildBei('reh', p.x, p.y, 12, 40) || wildBei('reh', p.x, p.y, 40, 90)) kgWildT = 0;
  }
  return best;
}

// ---------------------------------------------------------------- Der Steuereintreiber und der Überfall
let kgSteuerT = 0, kgLauerT = 0, kgZugRef = null;
// Der erste Steuereintreiber kommt mit einer Forderung, die wehtut, aber nicht alles nimmt
function kgSteuer(st) {
  if (st.steuerDa != null) return;
  const g = kgGruppe(st.steuerG);
  if (g && g.kgSteuer) return;
  // Aus einem Spielstand geladen: ohne die Forderung der Kampagne, also neu losschicken
  if (g) removeGroup(g);
  const now = kgJetzt();
  if (now - kgSteuerT < 5000) return;
  kgSteuerT = now;
  if (!st.forderung) st.forderung = Math.min(450, Math.max(120, Math.round(G.s.taxOwed || 0), Math.round(G.s.gold * 0.05) * 10));
  const n = G.kgSteuerSenden ? G.kgSteuerSenden(st.forderung) : null;
  if (n) { st.steuerG = n.id; return; }
  // Geht es gar nicht (kein Vogt in Pontefract), überspringt die Geschichte den Besuch
  st.steuerVersuch = (st.steuerVersuch || 0) + 1;
  if (st.steuerVersuch >= 3) { st.steuerDa = 0; st.truhe = 200; }
}
// Roberts Leute liegen am Weg, der Zug kommt herauf, wenn du bei ihnen bist; dann schlagen sie los
function kgLauer(st) {
  if (st.lauerSieg) return;
  const L = st.lauer;
  if (!L) {
    const home = castleSite();
    if (!home || !G.kgLauer || kgJetzt() - kgLauerT < 4000) return;
    kgLauerT = kgJetzt();
    const r = G.kgLauer(home, Math.max(150, st.truhe || 0));
    if (r) { st.lauer = r; kgZugRef = kgGruppe(r.zug); }
    return;
  }
  const band = kgGruppe(L.band), zug = kgGruppe(L.zug), p = G.s.player;
  // Aus einem Spielstand: Die Gruppen kennen ihre Rolle nicht mehr, also neu aufstellen
  if ((zug && !zug.kgLauer) || (band && !band.kgLocksley)) { if (zug) removeGroup(zug); if (band) removeGroup(band); st.lauer = null; return; }
  if (!zug) {
    const z = kgZugRef && kgZugRef.id === L.zug ? kgZugRef : null;
    if (z && !z.members.length && z.fallen && z.fallen.length) {
      // Roberts Leute haben den letzten Wächter erledigt, während du gerade nicht im Kampf warst: Die Truhe ist trotzdem deine
      if (z.chest) { G.s.gold += z.chest; log(`In der Truhe des Steuerzugs liegen ${z.chest} Gold. Robert wirft sie dir zu: „Zähl nach, Burgherr.“`, 'good'); }
      st.lauerSieg = true;
      return;
    }
    if (band) removeGroup(band);
    st.lauer = null;
    log('Der Steuerzug ist entkommen. Robert flucht: „Dann eben beim nächsten Mal. Ich weiß, wo er langkommt.“', 'bad');
    return;
  }
  kgZugRef = zug;
  if (!L.los && Math.hypot(L.x - p.x, L.y - p.y) < 14) {
    L.los = true;
    if (G.kgLauerLos) G.kgLauerLos(zug, L.x, L.y);
    log('Robert legt den Finger an die Lippen: „Still. Da kommen sie.“ Auf der Straße knarrt ein Karren heran.', 'gold');
  }
  if (!L.los) return;
  if (band && band.members.length && !band.feud && Math.hypot(zug.x - band.x, zug.y - band.y) < 12) {
    band.feud = zug; zug.feud = band; band.path = null; zug.path = null; zug.forced = null;
    if (!L.angriff) { L.angriff = true; log('Robert pfeift. Pfeile schwirren aus dem Farn: Der Überfall beginnt!', 'gold'); }
  }
  if (L.angriff && !zug.engaged && Math.hypot(zug.x - p.x, zug.y - p.y) < 16) engageGroup(zug, 'ich');
  // Ohne die Bande und fern von dir zieht der Zug ab; Robert stellt sich neu auf
  if (!band && !zug.engaged && Math.hypot(zug.x - p.x, zug.y - p.y) > 45) { removeGroup(zug); st.lauer = null; }
}
// Aufräumen: Der erste Steuereintreiber verschwindet, wenn er außer Sicht ist (seine Truhe holst du im Hinterhalt, nicht
// ein zweites Mal), die Bande und der Zug nach dem Überfall ebenso
function kgAufraeumen(st) {
  if (st.steuerG && st.steuerDa != null) {
    const g = kgGruppe(st.steuerG);
    if (!g) st.steuerG = null;
    else if (!g.engaged && kgDist(g) > 30) { removeGroup(g); st.steuerG = null; }
  }
  if (st.lauer && (st.lauerSieg || st.i > kgIdx('w_lauer'))) {
    for (const id of [st.lauer.band, st.lauer.zug]) { const g = kgGruppe(id); if (g && !g.engaged && kgDist(g) > 40) removeGroup(g); }
    if (!kgGruppe(st.lauer.band) && !kgGruppe(st.lauer.zug)) st.lauer = null;
  }
}

// ---------------------------------------------------------------- Roberts Lager im Sherwood
// Ein Wildbret-Auftrag hängt im Lager aus, solange du dort keinen offenen oder angenommenen hast
let kgAngebotT = 0;
function kgWildbretAngebot() {
  const now = kgJetzt();
  if (now - kgAngebotT < 3000) return;
  kgAngebotT = now;
  const s = kgSite('sherwood'), town = s && G.s.towns ? G.s.towns[s.id] : null;
  if (!town || !town.quests) return;
  if (G.s.quests.some((q) => q.from === s.id) || town.quests.some((q) => q.wild)) return;
  const q = makeQuest(s, 'wildbret');
  if (q.qty > 5) { q.qty = 5; q.title = 'Wildbret für die Dörfer (5 Fleisch)'; q.desc = q.desc.replace(/Bring \d+ Fleisch/, 'Bring 5 Fleisch'); }
  town.quests.unshift(q);
}
// Das Bündnis: Die Waldleute sind deine Verbündeten, Hob und Wat gehen mit dir
function kgFreundImWald(st) {
  const rep = G.s.rep.waldleute || 0;
  if (rep < 50) changeRep('waldleute', 50 - rep);
  if (!st.freunde) {
    st.freunde = true;
    const p = G.s.player;
    for (const [name, level] of [['Hob Haselrute', 3], ['Wat Krähenfeder', 2]]) {
      const imFeld = partyMembers().length < partyCap();
      const u = makeUnit({ kind: 'companion', cls: 'waldlaeufer', name, level, eq: { waffe: 'langbogen', ruestung: 'lederwams' }, status: imFeld ? 'party' : 'garnison', look: 'wald', tunic: '#4a5e2e' });
      u.wage = 4; u.lauf = { seit: G.s.day };
      if (imFeld) placeNear(u, p.x, p.y, 1.5);
      G.s.companions.push(u);
    }
    rebuildUnits();
    const burg = G.s.companions.some((c) => /Haselrute|Krähenfeder/.test(c.name) && c.status === 'garnison');
    log(`Die Waldleute sind jetzt deine Verbündeten: Wegelagerer meiden dich. Hob Haselrute und Wat Krähenfeder (Langbogenschützen) stehen in deinen Diensten, für halben Sold.${burg ? ' Wer im Gefolge keinen Platz mehr hat, wartet in deiner Burg (Burgtafel, „Gefährten“).' : ''}`, 'good');
  }
  kgKunde('Ein Freund im Wald', 'Robert: „Gute Arbeit. Du bist einer von uns, Burgherr, auch wenn du es nicht laut sagen darfst.“\nRobert ruft zwei Männer heran: „Hob und Wat gehen mit dir. Hob trifft eine Taube auf hundert Schritt. Wat trifft meistens den Baum daneben, aber er ist treu wie ein Hund.“\nWat: „Nur bei Nebel, Herr. Wirklich.“\nRobert: „Und die Räuber im Land kennen meinen Namen. Wer zu dir gehört, den lassen sie in Ruhe.“');
  kgKunde('Ein Rat von Robert', 'Robert stochert im Feuer: „Noch was. Du willst mehr Gold? Dann reit ein Turnier. Die feinen Herren zahlen Preisgeld, und für einen, der vor Akkon gefochten hat, sind die doch nur Strohpuppen auf Pferden.“\nOswin, mit leuchtenden Augen: „Ein Turnier, Herr! Ich putze Euren Helm, bis er glänzt.“\nRobert: „Die Herolde rufen gerade eins aus. Reit hin und zeig ihnen, wer du bist.“');
  st.tjVor = kgTurniere();
  st.tjAusruf = G.s.day;
  turnierAusrufen();
}
function kgTurniere() { const l = G.s.player.lauf; return (l && l.turniere) || 0; }
function kgTurnierText() {
  const t = G.s.tourney, s = t && !t.done ? kgSite(t.site) : null;
  if (!s) return 'Die Herolde rufen bald das nächste Turnier aus. Warte ein, zwei Tage, die Nachricht kommt von selbst.';
  const tage = t.day - G.s.day;
  return `Turnier in ${s.name}, ${tage <= 0 ? 'heute' : tage === 1 ? 'morgen' : `in ${tage} Tagen`}. Startgeld ${t.fee} Gold. Reite mit deinem Pferd hin und melde dich an den Schranken (E). Wer gewinnt, bekommt Preisgeld und Ruhm; wer verliert, ist nur sein Startgeld los.`;
}

// Die Schritte der Reihe nach
const KG_SCHRITTE = [
  // I. Heimkehr: der Auftrag, die Ruine, dein Gefolge, das erste Holz
  { id: 'burg', kap: 'heim', s: 'burg', t: 'Die Ruine in Besitz nehmen', x: 'Geh zu den Mauerresten auf dem Hügel und drücke E oder klicke sie an. Die Burgtafel zeigt Lager, Ausbau und Gefährten.',
    ok: () => ratgeberDone('burg'), ziel: kgAshcombe },
  { id: 'gefolge', kap: 'heim', s: 'gefolge', t: 'Dein Gefolge mustern', x: 'Taste I oder unten „Gefolge“: Werte und Ausrüstung deiner Leute. Aus der Truhe legst du Waffen und Rüstung an.',
    ok: () => ratgeberDone('ausruest') },
  { id: 'holz', kap: 'heim', s: 'holz', t: 'Ein Holzfällerlager bauen', x: 'Godric hat recht: Ohne Holz geht nichts. In der Burgtafel unter „Ausbau“ einen freien Bauplatz anklicken und das Holzfällerlager wählen (80 Gold). Es liefert jeden Tag Holz ins Lager.',
    ok: () => kgBau('holzfaeller'), ziel: kgAshcombe },
  // II. Ein Fremder mit Bogen: Robert Locksley kommt aus dem Wald und zeigt dir die Jagd
  { id: 'l_kommt', kap: 'jagd', s: 'bogen', t: 'Den Fremden mit dem Bogen empfangen', x: 'Ein Mann kommt aus dem Wald auf dich zu. Warte auf ihn oder geh ihm entgegen; der Wimpel zeigt, wo er ist.',
    tick: (st) => { if (!kgRobert()) kgRobertHolen(st); }, ok: () => kgRobertBei(),
    ziel: () => { const u = kgRobert(); return u && u.status === 'party' ? { x: u.x, y: u.y, name: KG_ROBERT, up: 30 } : null; },
    ab: () => kgKunde('Robert Locksley', 'Ein grauer Mantel, ein Eibenbogen, ein Gesicht, das viel Wetter gesehen hat.\nDer Fremde: „Ihr seid also der Herr, der aus dem Heiligen Land heimgekehrt ist. Unten im Dorf reden sie von nichts anderem.“\nDu: „Und wer fragt?“\nDer Fremde: „Robert Locksley. Johanns Vogt nennt mich einen Wolfskopf, die Bauern nennen mich einen Freund. Such dir aus, was dir besser gefällt.“\nRobert mustert die Ruine: „Mit leerem Magen baut keiner eine Burg. Komm mit in den Wald, ich zeig dir, wo das Wild steht.“\nRobert geht eine Weile mit dir: Er steht jetzt in deinem Gefolge.') },
  { id: 'l_jagd', kap: 'jagd', s: 'bogen', t: 'Mit Robert jagen: ein Reh oder einen Hirsch erlegen',
    x: () => (G.s.player.st && G.s.player.st.ranged ? 'Schleich dich ans Wild (Z: gehen statt laufen) und klick es an. Bist du nah genug, legst du an und schießt. Der Wimpel zeigt das nächste Reh; das Fleisch kommt in deine Ladung.'
      : 'Robert hat dir einen Langbogen gegeben. Leg ihn an: Taste I oder unten „Gefolge“, dann in der Truhe den Langbogen als Waffe wählen.'),
    tick: (st) => {
      if (!st.bogen) { st.bogen = true; G.s.inventory.push('langbogen'); log('Robert drückt dir einen Langbogen in die Hand: „Eibe aus Wales. Halt ihn trocken, dann hält er dich am Leben.“', 'gold'); }
      kgWild();
    },
    ok: (st) => (st.jagd || 0) > 0, ziel: () => { const a = kgWild(); return a ? { x: a.x, y: a.y, name: a.kind === 'hirsch' ? 'Hirsch' : 'Reh', up: 25 } : null; },
    ab: () => kgKunde('Wildbret', 'Robert kniet neben dem Tier und bricht es mit ein paar schnellen Schnitten auf: „Sauberer Schuss. Na ja, fast.“\nOswin, leise: „Herr, das ist doch des Königs Wild. Ist das nicht verboten?“\nRobert: „Verboten ist vieles, Junge. Hungern auch, wenn es nach mir ginge. Der König sitzt im Kerker des Kaisers, und deine Leute haben Hunger.“\nRobert: „Das Fleisch nimmst du mit. Und jetzt bau deine Burg. Ein Herr ohne Mauern ist nur ein Mann mit einem Schwert. Ich bleib ein paar Tage, mal sehen, was aus dir wird.“') },
  // III. Aus Trümmern eine Burg: Rittersaal, Palisade
  { id: 'saal', kap: 'aufbau', s: 'hammer', t: 'Einen Rittersaal bauen', x: 'Im Rittersaal melden sich Leute, die dir dienen wollen (120 Gold, 15 Holz). Gebaut wird eines nach dem anderen: Ist eine Baustelle offen, warte, bis die Arbeiter fertig sind.',
    ok: () => kgBau('halle') },
  { id: 'palisade', kap: 'aufbau', s: 'burg', t: 'Die Holzburg errichten', x: 'In der Burgtafel den Bergfried ausbauen: Palisade und Holzturm (250 Gold, 40 Holz, zwei Tage). Fehlt Holz, warte auf das Holzfällerlager oder kauf es auf einem Markt; fehlt Gold, verkauf Fleisch und Felle aus der Jagd.',
    ok: () => kgBurgBau(), ziel: kgAshcombe,
    ab: () => kgKunde('Die ersten Pfähle', 'Godric: „Die Zimmerleute haben die ersten Pfähle gesetzt. In zwei Tagen steht die Palisade, Herr, und Ashcombe ist wieder eine Burg.“\nRobert klopft mit den Knöcheln gegen einen Pfahl: „Hält. Fürs Erste. Aber eine Burg lockt auch Leute an, die gern zählen, was drin ist.“') },
  // IV. Der Steuereintreiber: erst jetzt kommt er, danach der Überfall mit Roberts Leuten
  { id: 'w_steuer', kap: 'steuer', s: 'gold', t: 'Den Steuereintreiber empfangen', bereit: () => G.s.castle.level >= 1, wt: 'Warten, bis die Holzburg steht',
    warte: 'Die Zimmerleute bauen an der Palisade. Jage, handle oder sieh dich um, bis die Holzburg steht.',
    x: (st) => (st.steuerG ? 'Er kommt von Pontefract die Straße herauf; der Wimpel zeigt, wo er gerade ist. Erwarte ihn in deiner Burg. Bist du nicht da, zahlt dein Vogt für dich.' : 'Der Steuereintreiber bricht in Pontefract auf.'),
    tick: (st) => kgSteuer(st), ok: (st) => st.steuerDa != null,
    ziel: (st) => { const g = kgGruppe(st.steuerG); return g ? { x: g.x, y: g.y, name: 'Steuereintreiber', up: 40 } : kgAshcombe(); },
    ab: (st) => {
      st.truhe = Math.max(150, st.truhe || 0);
      if (st.steuerNein) kgKunde('Mit leeren Händen', 'Der Steuereintreiber zieht ohne dein Gold ab, aber nicht ohne die Ziegen deiner Bauern. „Das wird der Vogt erfahren“, ruft er noch über die Schulter.\nGodric: „Herr, das war mutig. Und sehr unklug.“\nRobert lacht: „Mutig, dumm und mir sympathisch. Seine Truhe ist trotzdem voll, er war vorher in drei Dörfern. Holen wir sie uns. Meine Jungs liegen schon im Farn.“');
      else kgKunde('Zähneknirschend', `${st.steuerDa > 0 ? `Die Truhe des Steuereintreibers schlägt zu, ${st.steuerDa} Gold aus deiner Kasse darin.` : 'Der Steuereintreiber zieht weiter, die Truhe voll mit den Abgaben der Dörfer.'} Draußen weint eine alte Bäuerin um ihre Ziege, die seine Wachen gleich mitgenommen haben.\nOswin: „Davon hätten wir den Saal zweimal bauen können.“\nRobert spuckt aus: „Dein Gold und das Brot deiner Bauern, auf dem Weg zu Johanns Leuten. Weißt du was? Wir holen es uns wieder.“\nRobert: „Der Kerl macht noch seine Runde durch die Dörfer. Danach kommt er mit dem vollen Zug die Straße herauf. Meine Jungs liegen schon im Farn. Kommst du mit?“`);
    } },
  { id: 'w_lauer', kap: 'steuer', s: 'schwert', t: 'Den Steuerzug überfallen',
    x: (st) => (st.lauer && st.lauer.angriff ? 'Kämpf mit, bis die Wachen am Boden liegen. Die Truhe gehört dann dir.'
      : 'Robert und seine Leute liegen am Weg im Farn. Geh zu ihnen; der Wimpel zeigt die Stelle. Kommt der Zug heran, schlagen sie los.'),
    tick: (st) => kgLauer(st), ok: (st) => !!st.lauerSieg,
    ziel: (st) => {
      const L = st.lauer;
      if (!L) return null;
      const z = L.angriff ? kgGruppe(L.zug) : null;
      return z ? { x: z.x, y: z.y, name: 'Steuerzug', up: 40 } : { x: L.x, y: L.y, name: 'Hinterhalt', up: 30 };
    },
    ab: () => {
      kgKunde('Die Truhe des Vogts', 'Die Wachen liegen im Staub, die Truhe ist schwer. Robert zieht sich die Kapuze vom Kopf und grinst.\nRobert: „Unter den Kapuzen hat dich keiner erkannt. Für den Vogt waren das nur Wolfsköpfe aus dem Wald.“\nOswin, atemlos: „Herr ... das sagt Ihr bitte nicht dem Pater.“\nRobert: „Ich muss zurück zu meinen Leuten. Unser Lager liegt im Sherwood, nördlich von Nottingham. Wenn du mal Arbeit suchst, die der Vogt nicht gern sieht, komm vorbei. Und lass dir nichts gefallen, Burgherr.“\nRobert Locksley verlässt dein Gefolge und verschwindet zwischen den Bäumen.');
      kgRobertGeht();
    } },
  // V. Das Land: Dorf, Markt, eigene Äcker, Gewinn
  { id: 'dorf', kap: 'land', s: 'ort', t: (st) => { const o = kgOrt(st); return o ? `${o.name} besuchen` : 'Eine Siedlung besuchen'; },
    x: 'Folge dem goldenen Wimpel am Bildrand oder öffne die Karte (M) und klicke den Ort an. Dort drückst du E.',
    ok: () => ratgeberDone('ort'), ziel: (st) => { const o = kgOrt(st); return o ? { x: o.x, y: o.y, name: o.name } : null; } },
  { id: 'markt', kap: 'land', s: 'markt', t: 'Auf dem Markt handeln', x: 'Im Reiter „Markt“ einer Siedlung: Kauf, wo eine Ware „von hier“ ist, verkauf, wo sie „gefragt“ ist. Fleisch und Felle aus der Jagd nehmen die Dörfer gern.',
    ok: () => ratgeberDone('handel') },
  { id: 'acker', kap: 'land', s: 'getreide', t: 'Felder oder eine Schafzucht anlegen', x: 'In der Burgtafel unter „Ausbau“: Felder bringen Getreide für Brot (Ernte im Herbst), eine Schafzucht Wolle für den Markt. Steht noch eine Baustelle, kommt dies danach.',
    ok: () => kgBau('felder') || kgBau('schafzucht') },
  { id: 'truhe', kap: 'land', s: 'gold', t: () => `Die Truhe füllen (${Math.min(KG_TRUHE, Math.floor(G.s.gold))}/${KG_TRUHE} Gold)`,
    x: 'Kauf billig, wo eine Ware „von hier“ ist, und verkauf sie teuer, wo sie „gefragt“ ist. Auch Aufträge und die Abgaben deines Landes bringen Gold.',
    ok: () => G.s.gold >= KG_TRUHE },
  // VI. Recht und Ordnung: die ersten Kämpfe
  { id: 'werben', kap: 'recht', s: 'truppen', t: () => `Vier Männer anwerben (${Math.min(4, troopList().filter((u) => !u.dead).length)}/4)`,
    x: 'Im Reiter „Truppen werben“ einer Siedlung oder unter „Truppen“ in deiner Burg. Geworbene Männer reiten in deinem Banner mit.',
    ok: () => troopList().filter((u) => !u.dead).length >= 4 },
  { id: 'auftrag', kap: 'recht', s: 'auftrag', t: 'Einen Auftrag annehmen', x: 'Im Reiter „Aufträge“ einer Siedlung. Angenommene Aufträge stehen unter J und sind auf der Karte gelb umkreist.',
    ok: () => ratgeberDone('auftrag') },
  { id: 'bande', kap: 'recht', s: 'schwert', t: 'Eine Räuberbande schlagen',
    x: () => (kgBande() ? 'Der Wimpel am Bildrand führt zur nächsten Bande. Zieh mit deinen Männern hin und stell die Räuber.' : 'Gerade ist keine Bande in der Nähe bekannt. Frag in den Siedlungen nach Aufträgen gegen Wegelagerer.'),
    ok: (st) => (st.sieg || 0) > 0, ziel: () => { const g = kgBande(); return g ? { x: g.x, y: g.y, name: 'Räuberbande', up: 60 } : null; } },
  { id: 'streife', kap: 'recht', s: 'schild', t: (st) => `Die Wege sichern (${Math.min(3, st.sieg || 0)}/3 Siege)`,
    x: () => (kgBande() ? 'Noch mehr Räuber treiben sich herum, manche mit einem Raubritter an der Spitze. Der Wimpel führt zur nächsten Bande.' : 'Gerade ist keine Bande in der Nähe bekannt. Aufträge gegen Wegelagerer gibt es in den Siedlungen.'),
    ok: (st) => (st.sieg || 0) >= 3, ziel: () => { const g = kgBande(); return g ? { x: g.x, y: g.y, name: 'Räuberbande', up: 60 } : null; } },
  { id: 'ruhm', kap: 'recht', s: 'ruhm', t: () => `${KG_RUHM} Ruhm sammeln (${Math.min(KG_RUHM, G.s.renown)}/${KG_RUHM})`, x: 'Aufträge und Siege bringen Ruhm. Wer Ruhm hat, auf den hört man, auch am Hof des Königs.',
    ok: () => G.s.renown >= KG_RUHM },
  // VII. Im Sherwood: Roberts Lager, seine Aufträge, das Bündnis, das erste Turnier
  { id: 'w_lager', kap: 'wald', s: 'zelt', t: 'Robert Locksley im Sherwood besuchen',
    x: 'Sein Lager liegt im Forst von Sherwood, südlich von Ashcombe und nördlich von Nottingham. Folge dem Wimpel; im Lager drückst du E.',
    ok: () => kgDist(kgSite('sherwood')) < 12, ziel: () => kgZiel('sherwood', 60),
    ab: () => { kgWildbretAngebot(); kgKunde('Im Lager unter den Eichen', 'Unter alten Eichen brennen Feuer, über den Kesseln dampft es, Männer befiedern Pfeile. Einer pfeift, und Robert kommt aus seinem Zelt.\nRobert: „Da ist ja unser Burgherr! Setz dich. Hast du Hunger? Natürlich hast du Hunger.“\nRobert: „Arbeit gibt es hier immer: Steuerzüge, die zu schwer beladen sind, Dörfer, die hungern, Briefe, die der Vogt nicht lesen soll. Nichts davon steht in deinen Gesetzbüchern.“\nRobert: „Schau unter ‚Aufträge‘, was wir gerade brauchen. Fang mit dem Wildbret an. Jagen kannst du ja jetzt.“'); } },
  { id: 'w_auftrag', kap: 'wald', s: 'auftrag', t: 'Einen Auftrag für Robert erfüllen',
    x: 'Im Lager im Reiter „Aufträge“: Wildbret für die hungernden Dörfer, Botschaften oder ein Steuerzug. Wildbret jagst du selbst oder kaufst es; wer Steuerzüge überfällt, verärgert die Normannen.',
    tick: () => kgWildbretAngebot(), ok: (st) => (st.robert || 0) > 0, ziel: () => kgZiel('sherwood', 60),
    ab: (st) => kgFreundImWald(st) },
  { id: 'w_turnier', kap: 'wald', s: 'lorbeer', t: 'Ein Turnier reiten', x: () => kgTurnierText(),
    tick: (st) => { if (!G.s.tourney && st.tjAusruf !== G.s.day) { st.tjAusruf = G.s.day; turnierAusrufen(); } },
    ok: (st) => kgTurniere() > (st.tjVor || 0),
    ziel: () => { const t = G.s.tourney, s = t && !t.done ? kgSite(t.site) : null; return s ? { x: s.x, y: s.y, name: `Turnier in ${s.name}`, up: 60 } : null; },
    ab: (st) => { st.introAus = G.s.day; kgKunde('Nach dem Turnier', 'Oswin: „Herr, die Leute haben Euren Namen gerufen! Sogar die Mägde.“\nGodric: „Mögen die Heiligen uns noch ein paar solche Tage schenken.“\nAuf dem Heimweg heißt es in jeder Schenke, aus dem Süden sei ein Bote unterwegs. Mit dem Löwenbanner.'); } },
  // VIII. Der Bote des Königs: Nottingham, der Abschluss der Lehrzeit
  { id: 'r_zug', kap: 'notts', s: 'banner', t: 'Nach Nottingham ziehen', bereit: (st) => G.s.day > (st.introAus ?? Infinity) || G.s.day >= KG_SPAET,
    warte: 'Ruh dich aus, handle oder jage. Es heißt, ein Bote sei aus dem Süden unterwegs.',
    x: 'Das Heer des Königs sammelt sich vor Nottingham. Nimm deine Männer mit; der Wimpel führt dich hin.',
    tick: () => kgEid(), ok: () => allegiance() === 'richard' && (kgDist(kgSite('nottingham')) < KG_DA || kgKoenigs('nottingham')), ziel: () => kgZiel('nottingham', 150) },
  { id: 'r_nott', kap: 'notts', s: 'turm', t: 'Nottingham für den König nehmen',
    x: 'Stell dich im Feldlager auf die Seite des Königs. Die Bliden brechen die Mauer in zwei, drei Tagen; klafft die Bresche, stürmt das Heer, oder du gibst auf der Belagerungstafel selbst das Zeichen. Ziehst du weg, wartet das Heer auf dich.',
    tick: (st) => kgBelagern(st, 'nottingham', true), ok: () => kgKoenigs('nottingham'), ziel: () => kgZiel('nottingham', 150),
    ab: () => { addRenown(10); kgKunde('Nottingham ist gefallen', 'Als die Mauer bricht und die Besatzung das Löwenbanner über dem Lager sieht, gibt sie auf. Der König hält Rat in der großen Halle, und er hat bemerkt, wer an seiner Seite stand. Damit ist deine Lehrzeit vorbei: Von hier an geht es um ganz England. Und weil man deinen Namen jetzt kennt, werden bald auch Boten mit Angeboten an dein Tor kommen.'); } },
  // IX.–XI. Das Erbe, die Krone, England für den König
  { id: 'r_pont', kap: 'erbe', s: 'burg', t: 'Pontefract zurückholen',
    x: () => (G.s.renown >= 15 ? 'Reite nach Pontefract, drück an der Burg E und wähle „Belagern“: Söldner und Gerät kosten Gold. Oder warte, bis das Heer des Königs kommt.' : 'Für eine eigene Belagerung brauchst du 15 Ruhm. Oder du wartest, bis das Heer des Königs nach Pontefract zieht.'),
    tick: (st) => {
      // Nach zehn Tagen zieht das Heer des Königs selbst gegen Pontefract
      if (G.s.day < (st.seit || 0) + 10 || kgKoenigs('pontefract')) return;
      const s = kgSite('pontefract');
      if (kgDist(s) < KG_LAGER) kgBelagern(st, 'pontefract', true);
      else if (s && !(G.siege && G.siege.site === s)) takeSeat(s, 'sachsen', 'Das Heer des Königs hat Pontefract genommen');
    },
    ok: () => kgKoenigs('pontefract'), ziel: () => kgZiel('pontefract', 150) },
  { id: 'r_krone', kap: 'krone', s: 'krone', t: 'Zur Festkrönung nach Winchester', bereit: (st) => G.s.day >= (st.d.r_pont || 0) + 2,
    warte: 'Der König ordnet seine Burgen. In ein, zwei Tagen ruft er seine Getreuen zusammen.',
    x: 'Reite nach Winchester, weit im Süden. Die Feier wartet nicht ewig, aber ohne dich fängt sie auch nicht an.',
    ok: () => kgDist(kgSite('winchester')) < KG_DA, ziel: () => kgZiel('winchester', 98), ab: () => kgEndeRichard() },
  { id: 'r_england', kap: 'england', s: 'karte', t: () => { const g = kgEngland(); return `England für den König (${g.have}/${g.of} Grafschaften)`; },
    x: () => { const s = kgJohannsNaechste(); return `${s ? `Am nächsten hält ${s.name} zu Johann; der Wimpel führt hin. ` : ''}Belagere selbst (an der Burg E, „Belagern“) oder schließ dich einem Heer des Königs an. Auf der Karte (M) zeigt der Reiter „Krieg“, wer welche Grafschaft hält.`; },
    ok: () => { const g = kgEngland(); return warEnded('england') === 'richard' || (g.of > 0 && g.have >= g.of); },
    ziel: () => { const s = kgJohannsNaechste(); return s ? { x: s.x, y: s.y, name: s.name, up: 150 } : null; },
    ab: () => { addRenown(20); kgKunde('England ist geeint', 'Keine Burg hält mehr zu Prinz Johann. Der König reitet durch ein befriedetes Land, und wo er Hof hält, nennt man deinen Namen unter seinen Getreuen.'); } },
];

// Nachrichten nacheinander: die nächste erst, wenn die vorige weggeklickt oder abgelaufen ist
const kgPost = [];
function kgKunde(t, x) {
  log(`${t}: ${x.replace(/\n/g, ' ')}`, 'gold');
  kgPost.push([t, x]);
  kgZeige();
}
function kgZeige() {
  const k = typeof document !== 'undefined' ? document.getElementById('kunde') : null;
  if (!kgPost.length || !G.onKunde || (k && !k.hidden)) return;
  const [t, x] = kgPost.shift();
  G.onKunde(t, x);
}
function kgEndeRichard() {
  addRenown(30);
  changeRep('sachsen', 10);
  const s = kgSite('pontefract');
  let lohn;
  if (s && !isHeld(s) && erbeHolding(s, null)) lohn = 'Vor allen Baronen belehnt er dich mit Pontefract: Die Burg und die Grafschaft gehören jetzt dir.';
  else { G.s.gold += 400; lohn = 'Weil Pontefract schon dir gehört, füllt er dir die Truhe mit 400 Gold.'; }
  kgKunde('Die Krone in Winchester', `In der Kathedrale von Winchester trägt König Richard die Krone, und du stehst unter seinen Getreuen. ${lohn} England ist noch lange nicht befriedet, aber dein Name hat Gewicht.`);
}
function kgFrei(st) {
  st.frei = G.s.day;
  kgKunde('Die kleine Kampagne ist geschafft', 'Von hier an schreibst du deine Geschichte selbst: Baue Ashcombe zur Steinburg aus, gewinne Land, reite Turniere. Der König ist zurück, und die Barone suchen seine Gunst.');
}
// Der Eid aus dem Heiligen Land: Kommt der Bote, stehst du an der Seite des Königs (eine andere Wahl gibt es hier nicht)
function kgEid() {
  if (allegiance() === 'richard') return;
  if (swearTo('richard')) log('Du erneuerst den Eid, den du König Richard vor Akkon geschworen hast. Seine Feinde sind die deinen.', 'gold');
}

export function kampagneState() {
  if (!G.s || !G.s.england || G.s.testfeld || !G.world) return null;
  const st = G.s.kampagne || (G.s.kampagne = { v: 3, i: 0, d: {}, k: {}, zu: false, beg: G.s.day, sieg: 0 });
  if (!st.d) st.d = {};
  if (!st.k) st.k = {};
  // Stand vor 0.8.61: Dort stand der Treueid als eigener Schritt (14) vor Nottingham, Johanns Weg am Ende (20, 21)
  if (!st.v || st.v < 2) { st.v = 2; if (st.i >= 20) st.i = 14; else if (st.i >= 15) st.i -= 1; if (st.k.bote) st.k.notts = true; }
  // Stand aus 0.8.61: Die Lehrzeit hatte noch keinen Robert Locksley, keinen Steuereintreiber und kein Lager im Sherwood.
  // Wer mitten im Aufbau war, trifft Robert jetzt (was er schon gebaut hat, hakt die Liste gleich ab); wer schon weiter
  // war, macht dort weiter, wo er war
  if (st.v < 3) {
    st.v = 3;
    const alt = KG_V2[st.i] || 'burg';
    if (KG_V2.indexOf(alt) >= KG_V2.indexOf('saal') && KG_V2.indexOf(alt) <= KG_V2.indexOf('ruhm')) st.i = kgIdx('l_kommt');
    else st.i = Math.max(0, kgIdx(alt));
    if (st.i > kgIdx('w_turnier')) st.k.jagd = st.k.steuer = st.k.wald = true;
  }
  if (st.i >= KG_SCHRITTE.length) st.i = KG_SCHRITTE.length - 1;
  st.zweig = 'r';
  return st;
}
const KG_V2 = ['burg', 'gefolge', 'holz', 'saal', 'palisade', 'dorf', 'markt', 'acker', 'truhe', 'werben', 'auftrag', 'bande', 'streife', 'ruhm', 'r_zug', 'r_nott', 'r_pont', 'r_krone', 'r_england'];
function kgNext(st, from) { return from + 1 < KG_SCHRITTE.length ? from + 1 : -1; }
function kgIdx(id) { return KG_SCHRITTE.findIndex((x) => x.id === id); }
function kgBeginne(st, i) { st.i = i; st.seit = G.s.day; st.versuch = 0; }
// Die Lehrzeit überspringen: weiter mit dem Boten des Königs (am nächsten Tag) und dem Zug nach Nottingham. Steht Ashcombe noch als Ruine da, bringt
// der Vogt, was er vor Johanns Leuten versteckt hat, damit es für die Holzburg reicht.
export function kampagneSkip() {
  const st = kampagneState();
  if (!st || st.frei || !KG_LEHRE.includes(KG_SCHRITTE[st.i].kap)) return;
  st.introAus = G.s.day;
  for (const k of KG_LEHRE) st.k[k] = true;
  // Robert geht zurück in den Sherwood, der Steuereintreiber und der Steuerzug der Lehrzeit ziehen ab
  kgRobertGeht();
  for (const id of [st.steuerG, st.lauer && st.lauer.band, st.lauer && st.lauer.zug]) { const g = kgGruppe(id); if (g && !g.engaged) removeGroup(g); }
  st.steuerG = null; st.lauer = null;
  if (G.s.castle.level < 1 && !kgBurgBau() && !st.vogtGold) {
    st.vogtGold = true;
    G.s.gold += 450;
    G.s.castle.storage.holz = (G.s.castle.storage.holz || 0) + 60;
    log('Dein Vogt bringt dir, was er vor Johanns Leuten versteckt hat: 450 Gold und 60 Holz. Damit kannst du Ashcombe zur Holzburg ausbauen.', 'gold');
  }
  kgBeginne(st, kgIdx('r_zug'));
  kgSig = '';
}
// Fortschritt: aus der Oberfläche einige Male je Sekunde (renderKampagne)
let kgTickT = 0;
export function kampagneTick(force = false) {
  const st = kampagneState();
  if (!st || !G.started) return;
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (!force && now - kgTickT < 400) return;
  kgTickT = now;
  // Wartende Nachrichten auch nach dem Ende zeigen (Krönung, Abschluss)
  kgZeige();
  kgAufraeumen(st);
  if (st.frei) return;
  let x = KG_SCHRITTE[st.i];
  if (!x) { kgFrei(st); return; }
  // Wer die Einleitung liegen lässt, den holt der Bote trotzdem ein
  if (KG_LEHRE.includes(x.kap) && G.s.day >= KG_SPAET) { kampagneSkip(); x = KG_SCHRITTE[st.i]; }
  for (let n = 0; n < 6 && x; n++) {
    if (x.bereit && !x.bereit(st)) return;
    if (!st.k[x.kap]) {
      st.k[x.kap] = true;
      const k = KG_KAPITEL[x.kap], ku = typeof k.kunde === 'function' ? k.kunde(st) : k.kunde;
      if (ku) kgKunde(ku[0], ku[1]);
    }
    if (x.tick && !x.ok(st)) x.tick(st);
    if (!x.ok(st)) return;
    st.d[x.id] = G.s.day;
    if (x.ab) x.ab(st);
    const j = kgNext(st, st.i);
    if (j < 0) { kgFrei(st); kgSig = ''; return; }
    kgBeginne(st, j);
    x = KG_SCHRITTE[j];
    kgSig = '';
  }
}

// Ziel für die Zeichen am Bildrand und auf den Karten (render.js eventMarks)
G.kampagneZiel = () => {
  const st = kampagneState();
  if (!st || st.frei) return null;
  const x = KG_SCHRITTE[st.i];
  if (!x || !x.ziel || (x.bereit && !x.bereit(st))) return null;
  const z = x.ziel(st);
  return z ? { ...z, label: `Ziel: ${z.name}`, short: z.name } : null;
};
// Siege über Räuber zählen (units.js victorySpoils)
G.kampagneSieg = (type) => {
  const st = kampagneState();
  if (st && (type === 'banditen' || type === 'raubritter')) st.sieg = (st.sieg || 0) + 1;
};
// Die Boten mit Angeboten (boten.js) kommen erst im offenen Spiel, wenn Nottingham gefallen ist: In der Lehrzeit
// würden ihre Dienste, Hilferufe und heimlichen Geschäfte neben den Schritten nur verwirren
G.kampagneBotenSperre = () => {
  const st = kampagneState();
  return !!st && !st.frei && !st.d.r_nott && st.i <= kgIdx('r_nott');
};

// Die Lehrzeit: Der Steuereintreiber kommt erst, wenn die Holzburg steht, und dann mit der Forderung der Kampagne
// (verkehr.js dailyTaxes, G.kgSteuerSenden)
G.kampagneSteuerSperre = () => {
  const st = kampagneState();
  return !!st && !st.frei && st.d.w_steuer == null && st.i <= kgIdx('w_steuer');
};
// Turniere erst, wenn Robert dazu geraten hat (tournament.js dailyTourney)
G.kampagneTurnierSperre = () => {
  const st = kampagneState();
  return !!st && !st.frei && st.i < kgIdx('w_turnier');
};
// Bis zum Zug nach Nottingham belagert kein Heer deine Burg (castle.js checkRaid)
G.kampagneSchutz = () => {
  const st = kampagneState();
  return !!st && !st.frei && st.i < kgIdx('r_zug');
};
// Der Steuereintreiber hat kassiert oder ist abgewiesen worden (verkehr.js collectFromPlayer)
G.kampagneSteuerDa = (paid, refused, chest) => {
  const st = kampagneState();
  if (!st || st.steuerDa != null) return;
  st.steuerDa = paid || 0; st.steuerNein = !!refused; st.truhe = Math.max(150, Math.round(chest || 0));
};
G.kampagneSteuerWort = () => {
  const u = kgRobert(), p = G.s.player;
  if (!u || u.status !== 'party' || Math.hypot(u.x - p.x, u.y - p.y) > 20) return '';
  return 'Robert Locksley steht neben dir, die Kapuze tief im Gesicht, und raunt: „Zahl ihm, was er will. Lächle dabei. Den Rest überlass mir.“';
};
// Der Steuerzug im Hinterhalt ist geschlagen (verkehr.js onGroupDestroyed)
G.kampagneLauerSieg = (g) => {
  const st = kampagneState();
  if (st && st.lauer && g.id === st.lauer.zug) st.lauerSieg = true;
};
// Ein Auftrag aus Roberts Lager ist erfüllt (politics.js rewardQuest)
G.kampagneAuftrag = (q) => {
  const st = kampagneState();
  if (st && q && q.from === 'sherwood') st.robert = (st.robert || 0) + 1;
};
// Wild erlegt, solange Robert dir das Jagen zeigt (animals.js hitAnimal)
G.kampagneJagd = (kind) => {
  const st = kampagneState(), x = st && !st.frei ? KG_SCHRITTE[st.i] : null;
  if (x && x.id === 'l_jagd' && (kind === 'reh' || kind === 'hirsch')) st.jagd = (st.jagd || 0) + 1;
};

const kgVal = (v, st) => (typeof v === 'function' ? v(st) : v);
let kgSig = '', kgFrage = false;
// Den Kasten des Ratgebers füllen; false: keine kleine Kampagne, dann zeigt der Ratgeber seine ersten Schritte
export function renderKampagne() {
  const el = typeof document !== 'undefined' ? document.getElementById('ratgeber') : null;
  const st = kampagneState();
  if (!el || !st) { if (kgSig) { kgSig = ''; ratgeberNeu(); } return false; }
  kampagneTick();
  const show = G.started && !st.frei && !G.bb && !G.s.captive && !G.s.abroad;
  const x = KG_SCHRITTE[st.i];
  const wartet = !!(x && x.bereit && !x.bereit(st));
  const liste = x ? KG_SCHRITTE.filter((y) => y.kap === x.kap) : [];
  const zeilen = liste.map((y) => {
    const done = st.d[y.id] != null, jetzt = y === x;
    const t = jetzt && wartet ? kgVal(y.wt, st) || 'Auf Nachricht warten' : kgVal(y.t, st);
    return `<li class="${done ? 'ok' : jetzt ? 'jetzt' : ''}">${sym(done ? 'haken' : y.s)}<div><b>${t}</b>${jetzt ? `<p>${wartet ? y.warte || '' : kgVal(y.x, st)}</p>` : ''}</div></li>`;
  }).join('');
  const key = `${show}|${st.zu}|${st.i}|${wartet}|${kgFrage}|${zeilen}`;
  if (key === kgSig) return true;
  kgSig = key;
  el.hidden = !show;
  if (!show) return true;
  const kapNr = x ? Object.keys(KG_KAPITEL).indexOf(x.kap) : 0;
  const kap = x ? KG_KAPITEL[x.kap] : null;
  const nr = KG_ROEM[kapNr] || '';
  const head = `<button type="button" class="rg-head" data-kg="zu" aria-expanded="${!st.zu}">${sym('krone')}<b>${kap ? kap.t : 'Kleine Kampagne'}</b><span class="rg-n">${nr}</span>${sym(st.zu ? 'plus' : 'minus', 'rg-auf')}</button>`;
  if (st.zu) { el.innerHTML = head; el.classList.add('zu'); return true; }
  el.classList.remove('zu');
  const intro = x && KG_LEHRE.includes(x.kap);
  const fuss = intro
    ? (kgFrage ? '<span>Lehrzeit überspringen?</span><span><button type="button" class="rg-aus" data-kg="ja">Ja</button> · <button type="button" class="rg-aus" data-kg="nein">Nein</button></span>'
      : '<button type="button" class="rg-aus" data-kg="skip">Lehrzeit überspringen</button><span>Kleine Kampagne</span>')
    : '<span>Kleine Kampagne · 1194</span><span>Hilfe <kbd>H</kbd></span>';
  el.innerHTML = `${head}<ol class="rg-list">${zeilen}</ol><div class="rg-fuss">${fuss}</div>`;
  return true;
}

export function initKampagne() {
  const el = typeof document !== 'undefined' ? document.getElementById('ratgeber') : null;
  if (!el) return;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-kg]');
    if (!b) return;
    const st = kampagneState();
    if (!st) return;
    const a = b.dataset.kg;
    if (a === 'zu') st.zu = !st.zu;
    if (a === 'skip') kgFrage = true;
    if (a === 'nein') kgFrage = false;
    if (a === 'ja') { kgFrage = false; kampagneSkip(); }
    kgSig = '';
    renderKampagne();
  });
}
