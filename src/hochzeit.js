// Hochzeitsfest (Burg, Reiter „Feste“): Wer heiratet, schuldet seinem Stand ein Fest, in der nächsten Jahreszeit auf
// der eigenen Burg.
// - Bei der Trauung kommt die Kunde mit einem Bild des Paares (heraldry.js drawWeddingPlate).
// - Du wählst den Festtag in der nächsten Jahreszeit, die Pracht (schlicht, standesgemäß, prächtig) und die
//   Würdenträger: Grafen, Bischöfe, Äbte und Sheriffs, die bis zum Festtag die Burg erreichen können. Die Familie der
//   Braut (oder des Bräutigams) ist immer geladen, wenn sie einen Herrn hat.
// - Das Gold für Spielleute, Gaukler und Gastgeschenke zahlst du, wenn die Boten ausreiten. Brot, Bier, Wein, Fleisch
//   und was die Pracht sonst verlangt, müssen am Festabend im Burglager oder in deiner Ladung liegen: Kauf es auf
//   den Märkten und bring es heim. Was dann fehlt, kauft der Kämmerer teuer dazu, wenn du es erlaubst; sonst bleibt
//   die Tafel karg.
// - Am Morgen danach: Ruhm, Ansehen bei den Parteien der Gäste, ein besseres Verhältnis zu jedem Herrn, der kam.
//   Eine karge Tafel oder ein Hausherr, der bei der eigenen Hochzeit fehlt, kostet Ruhm und kränkt die Familie.
// - Wer die Boten bis zwei Tage vor dem Ende der Jahreszeit nicht ausgesandt hat, für den lädt der Kastellan
//   schlicht ein, auf den letzten Tag der Jahreszeit.
// Im Mehrspieler gehört das Fest dem eigenen Helden; die Herren rechnet der Gastgeber (festEinladen, mpturnier.js).
import { G, log, homeName } from './state.js';
import { klangNach } from './klangbett.js';
import { GOODS, FACTIONS, DAYS_PER_SEASON, SEASONS } from './data.js';
import { changeRep } from './politics.js';
import { hourOf, seasonIndex } from './sim.js';
import { mpCommand } from './mp.js';
import { changeHerrRel, herrHeldRel } from './fehden.js';
import { herrInFehde, herrName } from './herrpolitik.js';
import { herrById } from './herren.js';
import { herrWappen } from './wappen.js';
import { drawWeddingPlate } from './heraldry.js';

export const HZ_STUFEN = {
  schlicht: { name: 'Schlicht', text: 'Brot, Bier und Braten für Hof und Dorf, ein Spielmann in der Halle.',
    gold: 40, waren: { brot: 12, bier: 8, fleisch: 4 }, gast: { brot: 2, bier: 2, fleisch: 1 }, goldGast: 6, ruhm: 0.7, max: 3 },
  standes: { name: 'Standesgemäß', text: 'Wein und Wild, Honigkuchen, Spielleute und Gaukler, Gaben für die Gäste.',
    gold: 100, waren: { brot: 18, bier: 12, wein: 6, fleisch: 8, honig: 2 }, gast: { brot: 2, bier: 1, wein: 1, fleisch: 1 }, goldGast: 12, ruhm: 1, max: 6 },
  praechtig: { name: 'Prächtig', text: 'Drei Tage Gelage: Wein, Gewürze, Zuckerwerk und Kerzen, Tuch als Gastgeschenk, Spielleute von weit her.',
    gold: 220, waren: { brot: 24, bier: 16, wein: 14, fleisch: 14, gewuerze: 2, zucker: 2, kerzen: 4 }, gast: { brot: 3, wein: 2, fleisch: 2, tuch: 0.5 }, goldGast: 20, ruhm: 1.4, max: 10 },
};
export const HZ_STUFEN_IDS = Object.keys(HZ_STUFEN);
const HZ_AUFPREIS = 1.5;   // Zukauf durch den Kämmerer
const HZ_REISE = 100;      // so weit (Felder) reist ein Herr am Tag

const hzHome = () => (G.homeSeat ? G.homeSeat() : null);
const hzGastSpiel = () => !!(G.mp && G.mp.role === 'guest');
const hzGross = (s) => s[0].toUpperCase() + s.slice(1);
function hzListe(names) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`;
}

export function hochzeit() { return (G.s && G.s.hochzeit) || null; }

// Wappen des anderen Hauses (des Herrn, dessen Kind du heiratest, oder der Partei des Hauses)
export function hzSpouseArms(sp) {
  if (!sp) return null;
  if (sp.from) { const l = herrById(sp.from); const a = l && herrWappen(l); if (a) return a; }
  // Ein Haus der Partei (nicht der König): eigenes Wappen, fest je Partei
  return sp.faction ? herrWappen({ id: `haus:${sp.faction}`, kind: 'graf' }) : null;
}
// Das Bild des Paares auf eine Leinwand
export function hochzeitBild(cv, sp = (G.s.family || {}).spouse) {
  if (!cv || !sp) return;
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  const held = G.s.player, a = G.s.arms || { field: G.s.color || '#2c4f86', metal: 'gold' };
  const mann = held.female ? sp.name : held.name, frau = held.female ? held.name : sp.name;
  drawWeddingPlate(c, cv.width, cv.height, a, { female: !!held.female, spouseArms: hzSpouseArms(sp), title: `${mann} und ${frau}` });
}

// Erste und letzte Tag der nächsten Jahreszeit
function hzFenster(day = G.s.day) {
  const von = Math.floor((day - 1) / DAYS_PER_SEASON) * DAYS_PER_SEASON + DAYS_PER_SEASON + 1;
  return { von, bis: von + DAYS_PER_SEASON - 1, jz: SEASONS[(seasonIndex(day) + 1) % 4] };
}

// Bei der Trauung (familie.js): das Fest ansagen und die Kunde mit dem Bild
G.onHochzeit = (sp) => {
  const home = hzHome();
  const wer = `${sp.name}${sp.house ? (sp.from ? `, ${sp.house}` : ` ${sp.house}`) : ''}`;
  if (!home) {
    if (G.onKunde) G.onKunde('Hochzeit!', `Du heiratest ${wer}. Ohne eigene Burg gibt es kein Hochzeitsfest; ihr feiert still im kleinen Kreis.`, { bild: 'hochzeit' });
    return;
  }
  const f = hzFenster();
  const tag = Math.min(f.bis, Math.max(f.von + 2, G.s.day + 3));
  G.s.hochzeit = { name: sp.name, female: !!sp.female, from: sp.from || null, faction: sp.faction || null, von: f.von, bis: f.bis, jz: f.jz,
    day: tag, stufe: 'standes', gaeste: sp.from ? [sp.from] : [], geladen: false, zukauf: true, site: home.id, seen: false, gold: 0, q: null };
  const text = `Du heiratest ${wer}. Nach Sitte und Stand schuldest du ${sp.female ? 'deiner Braut und ihrer' : 'deinem Bräutigam und seiner'} Familie nun ein Hochzeitsfest: im ${f.jz} (Tag ${f.von} bis ${f.bis}) auf ${homeName()}. Lade Würdenträger ein und schaff Brot, Bier, Wein und Fleisch heran: Burg, Reiter „Feste“.`;
  log(`Das Hochzeitsfest ist im ${f.jz} fällig (Tag ${f.von} bis ${f.bis}). Unter Burg, Reiter „Feste“, wählst du Tag, Pracht und Gäste.`, 'gold');
  if (G.onKunde) G.onKunde('Hochzeit!', text, { bild: 'hochzeit' });
};

// ---------------------------------------------------------------- Bedarf und Gäste
export function hzBedarf(h = hochzeit()) {
  const cfg = HZ_STUFEN[h.stufe], n = h.gaeste.length, waren = {};
  for (const [g, v] of Object.entries(cfg.waren)) waren[g] = v;
  for (const [g, v] of Object.entries(cfg.gast)) waren[g] = (waren[g] || 0) + Math.ceil(v * n);
  for (const g of Object.keys(waren)) if (!waren[g]) delete waren[g];
  return { gold: cfg.gold + cfg.goldGast * n, waren };
}
// Was im Lager und in der Ladung liegt, was fehlt und was der Zukauf kostet
export function hzVorrat(h = hochzeit()) {
  const c = G.s.castle, b = hzBedarf(h), zeilen = [];
  let fehltWert = 0, wert = 0;
  for (const [g, n] of Object.entries(b.waren)) {
    const da = Math.floor((c.storage[g] || 0) + (G.s.cargo[g] || 0)), fehlt = Math.max(0, n - da), base = GOODS[g] ? GOODS[g].base : 10;
    zeilen.push({ g, name: GOODS[g] ? GOODS[g].name : g, n, da, fehlt });
    wert += n * base; fehltWert += fehlt * base;
  }
  return { zeilen, zukauf: Math.ceil(fehltWert * HZ_AUFPREIS), anteil: wert ? 1 - fehltWert / wert : 1 };
}
// Würdenträger, die bis zum Festtag die Burg erreichen können (die Familie des Partners zuerst)
export function hzKandidaten(h = hochzeit()) {
  const home = hzHome();
  if (!home || !G.herrenNahe) return [];
  const r = HZ_REISE * Math.max(1, h.day - G.s.day);
  const liste = G.herrenNahe(home.x, home.y, r, false).filter((x) => !herrInFehde(x.id)).slice(0, 16);
  if (h.from && !liste.some((x) => x.id === h.from)) {
    const l = herrById(h.from);
    if (l) liste.unshift({ id: h.from, name: herrName(h.from), kind: l.kind, faction: l.faction, d: null });
  }
  return liste;
}
export function hzTagWahl(day) {
  const h = hochzeit();
  if (!h || h.geladen) return false;
  day = Math.round(day);
  if (day < Math.max(h.von, G.s.day + 1) || day > h.bis || (G.s.fest && G.s.fest.day === day)) return false;
  h.day = day;
  return true;
}
export function hzStufeWahl(st) {
  const h = hochzeit();
  if (!h || h.geladen || !HZ_STUFEN[st]) return false;
  h.stufe = st;
  const max = HZ_STUFEN[st].max;
  if (h.gaeste.length > max) h.gaeste = h.gaeste.filter((id) => id === h.from).concat(h.gaeste.filter((id) => id !== h.from)).slice(0, max);
  return true;
}
export function hzGastWahl(id) {
  const h = hochzeit();
  if (!h || h.geladen || id === h.from) return false;
  const i = h.gaeste.indexOf(id);
  if (i >= 0) { h.gaeste.splice(i, 1); return true; }
  if (h.gaeste.length >= HZ_STUFEN[h.stufe].max) { log(`Zu einem ${HZ_STUFEN[h.stufe].name.toLowerCase()}en Fest passen höchstens ${HZ_STUFEN[h.stufe].max} Gäste von Stand.`, 'bad'); return false; }
  if (!hzKandidaten(h).some((x) => x.id === id)) return false;
  h.gaeste.push(id);
  return true;
}
export function hzZukaufWahl() { const h = hochzeit(); if (h) h.zukauf = !h.zukauf; }
export function hzLadenSperre(h = hochzeit()) {
  if (!h) return 'Es steht keine Hochzeit an.';
  if (h.geladen) return 'Die Boten sind schon unterwegs.';
  if (!hzHome()) return 'Ohne eigene Burg kannst du kein Fest geben.';
  if (h.day <= G.s.day) return 'Der Festtag muss in der Zukunft liegen.';
  if (G.s.fest && G.s.fest.day === h.day) return `Am Tag ${h.day} ist schon ein anderes Fest angesagt.`;
  const b = hzBedarf(h);
  if (G.s.gold < b.gold) return `Für Spielleute und Gastgeschenke fehlen dir ${b.gold - G.s.gold} Gold.`;
  return '';
}
// Die Boten reiten aus: Gold zahlen, Herren laden
export function hzEinladen(auto = false) {
  const h = hochzeit();
  if (!h || h.geladen) return false;
  if (!auto) { const why = hzLadenSperre(h); if (why) { log(why, 'bad'); return false; } }
  const home = hzHome();
  if (!home) return false;
  const b = hzBedarf(h);
  h.gold = Math.min(b.gold, Math.max(0, G.s.gold));
  G.s.gold -= h.gold;
  h.geladen = true; h.site = home.id;
  const namen = h.gaeste.map((id) => herrName(id));
  h.names = namen;
  const args = { ids: h.gaeste.slice(), site: home.id, day: h.day };
  if (hzGastSpiel()) mpCommand('festEinladen', args);
  else if (G.herrenEinladen) G.herrenEinladen(args.ids, args.site, args.day);
  const wer = namen.length ? `Geladen sind ${hzListe(namen)}.` : 'Von Stand ist niemand geladen; ihr feiert mit euren Leuten.';
  log(`${auto ? 'Dein Kastellan sendet in deinem Namen Boten aus' : 'Boten reiten aus'}: Am Tag ${h.day} feiert ihr auf ${homeName()} Hochzeit (${HZ_STUFEN[h.stufe].name.toLowerCase()}). ${wer} Für Spielleute und Gastgeschenke gingen ${h.gold} Gold hin.`, 'gold');
  return true;
}

// ---------------------------------------------------------------- Festabend und Abrechnung
// Die Waren werden am Festabend aufgetragen: erst aus dem Lager, dann aus der Ladung, der Rest wird (wenn erlaubt)
// gekauft. Ergebnis: wie voll die Tafel war (0 bis 1)
function hzAuftragen(h) {
  if (h.q != null) return h.q;
  const c = G.s.castle, b = hzBedarf(h);
  let wert = 0, gedeckt = 0;
  for (const [g, n] of Object.entries(b.waren)) {
    const base = GOODS[g] ? GOODS[g].base : 10;
    let need = n;
    const a = Math.min(need, Math.floor(c.storage[g] || 0)); c.storage[g] = (c.storage[g] || 0) - a; need -= a;
    const bb = Math.min(need, Math.floor(G.s.cargo[g] || 0)); G.s.cargo[g] = (G.s.cargo[g] || 0) - bb; need -= bb;
    if (need > 0 && h.zukauf) {
      const preis = Math.ceil(base * HZ_AUFPREIS), k = Math.min(need, Math.floor(Math.max(0, G.s.gold) / preis));
      G.s.gold -= k * preis; need -= k; h.zugekauft = (h.zugekauft || 0) + k * preis;
    }
    wert += n * base; gedeckt += (n - need) * base;
  }
  // Fehlte Gold für die Spielleute (der Kastellan lud ohne volle Kasse), ist das Fest stiller
  const spiel = b.gold ? Math.min(1, (h.gold || 0) / b.gold) : 1;
  h.q = Math.max(0, Math.min(1, (wert ? gedeckt / wert : 1) * (0.6 + 0.4 * spiel)));
  return h.q;
}

let hzT = 0;
export function hochzeitTick(dt) {
  const h = G.s && G.s.hochzeit;
  if (!h || !G.started || !h.geladen) return;
  hzT -= dt;
  if (hzT > 0) return;
  hzT = 1;
  if (G.s.day !== h.day || hourOf() < 17) return;
  const home = hzHome(), p = G.s.player;
  if (!home) return;
  if (h.q == null) hzAuftragen(h);
  if (!h.seen && Math.hypot(p.x - home.x, p.y - home.y) < 40) {
    h.seen = true;
    const karg = h.q < 0.5;
    log(karg ? `In der Halle von ${homeName()} wird Hochzeit gefeiert, doch die Tafel ist karg. Die Gäste tuscheln.` : `In der Halle von ${homeName()} brennen die Fackeln: Das Hochzeitsfest beginnt. Spielleute spielen auf, die Tafel biegt sich, und ${h.name} sitzt an deiner Seite.`, karg ? 'bad' : 'gold');
    G.celebrate = { label: `Hochzeit auf ${homeName()}`, t0: G.time, x: p.x, y: p.y };
    // Glocken, der Priester segnet das Paar, die Gäste antworten „Amen“
    if (G.sfx) { G.sfx('KIR-002', 0.9); G.sfx('KIR-022', 0.7); klangNach('KIR-020', 4, 0.7); }
  }
}

// Wird gerade gefeiert, und bist du dabei? Am Festtag ab dem Abend in oder bei der Burg (main.js: Musik zum Fest)
export function hzFeierJetzt() {
  const h = G.s && G.s.hochzeit;
  if (!h || !h.geladen || G.s.day !== h.day || hourOf() < 17) return false;
  const home = hzHome(), p = G.s.player;
  return !!home && !!p && Math.hypot(p.x - home.x, p.y - home.y) < 40;
}

export function dailyHochzeit() {
  const h = G.s.hochzeit;
  if (!h) return;
  const home = hzHome();
  if (!home) {
    G.s.hochzeit = null;
    log('Ohne eigene Burg fällt das Hochzeitsfest aus. Die Familie deines Ehepartners nimmt es dir übel.', 'bad');
    if (h.from) changeHerrRel(h.from, -6, 'kein Hochzeitsfest');
    return;
  }
  // Der Kastellan lädt ein, wenn die Zeit knapp wird
  if (!h.geladen && G.s.day >= h.bis - 2) {
    h.stufe = h.stufe || 'schlicht';
    if (h.day <= G.s.day || h.day < h.von) h.day = h.bis;
    hzEinladen(true);
  }
  if (h.geladen && G.s.day === h.day - 1) {
    const v = hzVorrat(h), fehlt = v.zeilen.filter((z) => z.fehlt > 0);
    log(`Morgen ist Hochzeit auf ${homeName()}.${fehlt.length ? ` Im Lager fehlen noch: ${fehlt.map((z) => `${z.fehlt} ${z.name}`).join(', ')}.${h.zukauf ? ` Der Kämmerer kauft es sonst für etwa ${v.zukauf} Gold dazu.` : ' Ohne Zukauf bleibt die Tafel karg.'}` : ' Die Vorräte sind beisammen.'}`, fehlt.length ? 'bad' : 'gold');
  }
  if (h.geladen && G.s.day === h.day) log(`Heute ist Hochzeit auf ${homeName()}. Am Abend wird gefeiert; sei in der Burg.`, 'gold');
  if (G.s.day <= h.day || !h.geladen) return;
  hzAbrechnen(h, home);
}

function hzAbrechnen(h, home) {
  const q = hzAuftragen(h), cfg = HZ_STUFEN[h.stufe], p = G.s.player;
  if (!h.seen && Math.hypot(p.x - home.x, p.y - home.y) < 40) h.seen = true;
  const da = hzGastSpiel() || !G.herrenAmOrt
    ? h.gaeste.map((id, i) => ({ id, name: (h.names && h.names[i]) || id, faction: (herrById(id) || {}).faction || null, kind: (herrById(id) || {}).kind || 'graf' }))
    : G.herrenAmOrt(h.gaeste, h.site);
  const teile = [];
  if (q >= 0.5) {
    const ruhm = Math.max(1, Math.round((8 + 2 * da.length) * cfg.ruhm * q * (h.seen ? 1 : 0.5)));
    G.s.renown += ruhm; teile.push(`Ruhm +${ruhm}`);
    const rep = {};
    for (const g of da) {
      const fac = g.faction || (g.kind === 'bischof' || g.kind === 'abt' ? 'kirche' : null);
      if (fac && FACTIONS[fac]) rep[fac] = Math.min(8, (rep[fac] || 0) + 3);
    }
    if (h.faction && FACTIONS[h.faction]) rep[h.faction] = Math.min(10, (rep[h.faction] || 0) + 4);
    const repText = [];
    for (const [fac, v] of Object.entries(rep)) { const n = Math.max(1, Math.round(v * q * (h.seen ? 1 : 0.5))); changeRep(fac, n); repText.push(`${FACTIONS[fac].short} +${n}`); }
    if (repText.length) teile.push(`Ansehen: ${repText.join(', ')}`);
    for (const g of da) changeHerrRel(g.id, Math.max(1, Math.round((g.id === h.from ? 8 : 4) * cfg.ruhm * q)), 'Gast beim Hochzeitsfest');
  } else {
    G.s.renown = Math.max(0, G.s.renown - 3); teile.push('Ruhm −3');
    if (h.from) changeHerrRel(h.from, -8, 'karge Hochzeitstafel');
    if (h.faction && FACTIONS[h.faction]) { changeRep(h.faction, -3); teile.push(`Ansehen: ${FACTIONS[h.faction].short} −3`); }
  }
  if (!h.seen && h.from) changeHerrRel(h.from, -6, 'bei der eigenen Hochzeit gefehlt');
  const met = (G.s.herrenMet = G.s.herrenMet || {});
  for (const g of da) if (!met[g.id]) met[g.id] = G.s.day;
  const wer = da.length ? `Zu Gast waren ${hzListe(da.map((g) => g.name))}.` : h.gaeste.length ? 'Von den geladenen Würdenträgern kam keiner.' : 'Ihr habt mit euren Leuten gefeiert.';
  const tafel = q >= 0.95 ? 'Die Tafel war reich gedeckt' : q >= 0.75 ? 'Die Tafel war gut gedeckt' : q >= 0.5 ? 'Die Tafel war eher schmal' : 'Die Tafel war karg, man wird darüber reden';
  const fehl = h.seen ? '' : ` ${h.female ? 'Die Braut' : 'Der Bräutigam'} feierte ohne dich, das kränkt ${h.female ? 'ihre' : 'seine'} Familie.`;
  const zk = h.zugekauft ? ` Der Kämmerer kaufte für ${h.zugekauft} Gold dazu.` : '';
  log(`Das Hochzeitsfest auf ${homeName()} ist vorüber. ${tafel} (${Math.round(q * 100)} %).${zk} ${wer}${fehl} ${teile.join(', ')}.`, q >= 0.5 ? 'good' : 'bad');
  // Manchmal mehr als ein schöner Abend
  if (q >= 0.9 && h.seen && da.length && Math.random() < 0.5) {
    const g = da[Math.floor(Math.random() * da.length)], Nm = hzGross(g.name);
    if ((g.kind === 'bischof' || g.kind === 'abt') && FACTIONS.kirche) { changeRep('kirche', 2); log(`${Nm} segnet zum Abschied euren Bund (Ansehen bei der Kirche +2).`, 'good'); }
    else { changeHerrRel(g.id, 5, 'Freundschaft beim Hochzeitsfest'); log(`${Nm} trinkt mit dir auf ewige Freundschaft.`, 'good'); }
  }
  G.s.lastFest = h.day;
  G.s.hochzeit = null;
}

// ---------------------------------------------------------------- Tafel (Burg, Reiter „Feste“)
const HZ_ART = { graf: 'Graf', sheriff: 'Sheriff', bischof: 'Bischof', abt: 'Abt', herr: 'Herr' };
function hzEsc(s) { return String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]); }
export function hochzeitView() {
  const h = hochzeit();
  if (!h) return '';
  const cfg = HZ_STUFEN[h.stufe], b = hzBedarf(h), v = hzVorrat(h);
  const kopf = `<div class="hz-kopf"><canvas class="hz-bild" data-bild="hochzeit" width="240" height="340" role="img" aria-label="Hochzeitsbild"></canvas>
    <div><p><b>Hochzeit mit ${hzEsc(h.name)}.</b> Das Fest ist im ${hzEsc(h.jz)} fällig (Tag ${h.von} bis ${h.bis}) und wird auf ${hzEsc(homeName())} gefeiert.</p>
    ${h.geladen ? `<p>Die Boten sind ausgeritten: Fest am <b>Tag ${h.day}</b>${h.day === G.s.day ? ' (heute Abend)' : ''}, ${hzEsc(cfg.name.toLowerCase())}. ${h.names && h.names.length ? `Geladen: ${hzEsc(h.names.join(', '))}.` : 'Ihr feiert mit euren Leuten.'} Sei am Abend in der Burg.</p>`
      : `<p class="muted">Wähle Tag, Pracht und Gäste. Gold für Spielleute und Gastgeschenke zahlst du, wenn die Boten ausreiten; die Waren müssen am Festabend im Lager oder in deiner Ladung sein.${G.s.day >= h.bis - 3 ? ' <b>Die Zeit drängt:</b> zwei Tage vor dem Ende der Jahreszeit lädt sonst der Kastellan schlicht ein.' : ''}</p>`}</div></div>`;
  const tage = [];
  for (let d = h.von; d <= h.bis; d++) {
    const frei = d >= Math.max(h.von, G.s.day + 1) && !(G.s.fest && G.s.fest.day === d);
    tage.push(`<button class="btn small${d === h.day ? ' primary' : ''}" data-act="hztag" data-day="${d}" ${h.geladen || !frei ? 'disabled' : ''}>Tag ${d}</button>`);
  }
  const stufen = HZ_STUFEN_IDS.map((id) => { const s = HZ_STUFEN[id]; return `<button class="btn small${id === h.stufe ? ' primary' : ''}" data-act="hzstufe" data-stufe="${id}" ${h.geladen ? 'disabled' : ''} title="${hzEsc(s.text)}">${hzEsc(s.name)}</button>`; }).join('');
  const kand = h.geladen ? [] : hzKandidaten(h);
  const gastZeile = (x) => {
    const an = h.gaeste.includes(x.id), fest = x.id === h.from;
    const tage = x.d == null ? 'weit weg' : `${Math.max(1, Math.ceil(x.d / HZ_REISE))} ${Math.ceil(x.d / HZ_REISE) > 1 ? 'Tage' : 'Tag'} Weg`;
    const fac = x.faction && FACTIONS[x.faction] ? FACTIONS[x.faction].short : (x.kind === 'bischof' || x.kind === 'abt') ? 'Kirche' : '';
    return `<div class="action"><div><b>${hzEsc(hzGross(x.name))}</b><p class="muted small">${HZ_ART[x.kind] || 'Herr'}${fac ? ` · ${hzEsc(fac)}` : ''} · ${tage} · Verhältnis ${herrHeldRel(x.id)}${fest ? ' · Familie deines Ehepartners, immer geladen' : ''}</p></div>
      <button class="btn small${an ? ' primary' : ''}" data-act="hzgast" data-id="${hzEsc(x.id)}" ${fest ? 'disabled' : ''}>${an ? 'Eingeladen' : 'Einladen'}</button></div>`;
  };
  const gaesteHtml = h.geladen ? '' : `<h4>Würdenträger laden <span class="muted small">(${h.gaeste.length} von höchstens ${cfg.max})</span></h4>
    ${kand.length ? kand.map(gastZeile).join('') : '<p class="muted">Bis zum Festtag kann kein Herr deine Burg erreichen.</p>'}`;
  const waren = `<table class="hz-waren"><tr><th>Ware</th><th>nötig</th><th>da</th><th>fehlt</th></tr>${v.zeilen.map((z) => `<tr class="${z.fehlt ? 'bad' : 'good'}"><td>${hzEsc(z.name)}</td><td>${z.n}</td><td>${z.da}</td><td>${z.fehlt || '–'}</td></tr>`).join('')}</table>`;
  const why = hzLadenSperre(h);
  return `<h3>Hochzeitsfest</h3>${kopf}
    ${h.geladen ? '' : `<h4>Festtag im ${hzEsc(h.jz)}</h4><div class="chips">${tage.join('')}</div>
    <h4>Pracht</h4><div class="chips">${stufen}</div><p class="muted small">${hzEsc(cfg.text)}</p>`}
    ${gaesteHtml}
    <h4>Was auf die Tafel muss</h4>${waren}
    <p class="muted small">Kauf, was fehlt, auf den Märkten und bring es heim: Ladung und Burglager zählen. ${v.zeilen.some((z) => z.fehlt) ? `Fehlt am Festabend noch etwas, kauft der Kämmerer es für etwa ${v.zukauf} Gold dazu (anderthalbfacher Preis).` : ''}</p>
    <label class="check"><input type="checkbox" data-act="hzzukauf" ${h.zukauf ? 'checked' : ''}> Der Kämmerer darf Fehlendes zukaufen</label>
    ${h.geladen ? '' : `<div class="chips"><span class="chip gold">${b.gold} Gold für Spielleute und Gaben</span></div>
    ${why ? `<p class="muted small">${hzEsc(why)}</p>` : ''}
    <button class="btn${why ? '' : ' primary'}" data-act="hzladen" ${why ? 'disabled' : ''}>Boten aussenden</button>`}`;
}

if (typeof window !== 'undefined') window.__ritterHochzeit = { hochzeit, hzBedarf, hzVorrat, hzKandidaten, hzTagWahl, hzStufeWahl, hzGastWahl, hzZukaufWahl, hzEinladen, dailyHochzeit, hochzeitTick, hochzeitBild };
