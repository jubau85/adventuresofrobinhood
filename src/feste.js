// Feste auf der eigenen Burg (Burg, Reiter „Feste“): Ein Herr lädt seine Nachbarn ein.
// - Hausfest: die nächsten Herren der Gegend, Brot, Bier und Braten; Hoftag: Grafen und Bischöfe aus weiterem Umkreis,
//   mit Wein und Gewürzen. Was im Lager fehlt, kaufen deine Leute teurer dazu.
// - Die Geladenen (herren.js) brechen auf, reiten mit ihrem Gefolge zur Burg und bleiben bis zum Morgen nach dem Fest.
// - Am Morgen danach: Ruhm, Ansehen bei den Parteien der Gäste, manchmal ein Freundschaftsschwur oder ein Segen.
//   Wer selbst nicht da ist, lässt den Kastellan feiern: halber Ruhm.
// Im Mehrspieler lädt jeder für seine eigene Burg; die Herren rechnet der Gastgeber (festEinladen, mpturnier.js).
import { G, log, homeName, ortBelagert } from './state.js';
import { klangNach } from './klangbett.js';
import { GOODS, FACTIONS } from './data.js';
import { changeRep, addRenown } from './politics.js';
import { hourOf } from './sim.js';
import { mpCommand } from './mp.js';

export const FEST_ARTEN = {
  hausfest: { name: 'Hausfest', der: 'das', ein: 'ein', text: 'Ein Abend in der Halle: die nächsten Nachbarn, Brot, Bier und Braten, ein Spielmann.',
    gold: 30, waren: { brot: 8, bier: 5, fleisch: 3 }, gaeste: 3, r: 330, bischoefe: false, days: 3, renown: 3, rep: 2 },
  hoftag: { name: 'Hoftag', der: 'der', ein: 'einen', text: 'Ein großes Fest: Grafen und Bischöfe aus weitem Umkreis, Wein, Gewürze, Gaukler.',
    gold: 120, waren: { brot: 20, bier: 12, wein: 6, fleisch: 8, gewuerze: 1 }, gaeste: 8, r: 520, bischoefe: true, days: 5, renown: 8, rep: 4 },
};
const FEST_PAUSE = 8;      // Tage zwischen zwei Festen
const FEST_AUFPREIS = 1.25; // Zukauf fehlender Waren

const festHome = () => (G.homeSeat ? G.homeSeat() : null);
const festGast = () => !!(G.mp && G.mp.role === 'guest');

// Was fehlt, und was der Zukauf kostet
export function festKosten(size) {
  const cfg = FEST_ARTEN[size], c = G.s.castle;
  let extra = 0;
  const fehlt = {};
  for (const [g, n] of Object.entries(cfg.waren)) {
    const have = (c.storage[g] || 0) + (G.s.cargo[g] || 0);
    if (have < n) { fehlt[g] = n - have; extra += Math.ceil((n - have) * GOODS[g].base * FEST_AUFPREIS); }
  }
  return { gold: cfg.gold + extra, extra, fehlt };
}
// Wer käme (die nächsten Herren in Reichweite)
export function festGaeste(size) {
  const cfg = FEST_ARTEN[size], h = festHome();
  if (!h || !G.herrenNahe) return [];
  return G.herrenNahe(h.x, h.y, cfg.r, !cfg.bischoefe).slice(0, cfg.gaeste);
}
export function festSperre(size) {
  const cfg = FEST_ARTEN[size];
  if (!cfg) return 'Unbekanntes Fest.';
  if (!festHome()) return 'Ohne eigene Burg kannst du kein Fest geben.';
  if (ortBelagert(festHome())) return 'Der Feind liegt vor deiner Burg. Solange sie belagert wird, kommt kein Gast durch.';
  if (G.s.hochzeit) return `Erst kommt das Hochzeitsfest im ${G.s.hochzeit.jz} (Burg, Reiter „Feste“, oben).`;
  if (G.s.fest) { const a = FEST_ARTEN[G.s.fest.size]; return `${festGross(a.der)} ${a.name} am Tag ${G.s.fest.day} ist schon angesagt.`; }
  if (G.s.lastFest && G.s.day - G.s.lastFest < FEST_PAUSE) return `Das letzte Fest ist erst ${G.s.day - G.s.lastFest} Tage her. Ab Tag ${G.s.lastFest + FEST_PAUSE} wieder.`;
  const k = festKosten(size);
  if (G.s.gold < k.gold) return `Dafür fehlen dir ${k.gold - G.s.gold} Gold.`;
  return '';
}

export function planFest(size) {
  const why = festSperre(size);
  if (why) { log(why, 'bad'); return false; }
  const cfg = FEST_ARTEN[size], home = festHome(), k = festKosten(size), c = G.s.castle;
  // Waren aus dem Lager, dann aus der Ladung; der Rest wird gekauft
  for (const [g, n] of Object.entries(cfg.waren)) {
    let need = n;
    const a = Math.min(need, c.storage[g] || 0); c.storage[g] = (c.storage[g] || 0) - a; need -= a;
    const b = Math.min(need, G.s.cargo[g] || 0); G.s.cargo[g] = (G.s.cargo[g] || 0) - b;
  }
  G.s.gold -= k.gold;
  const gaeste = festGaeste(size);
  const day = G.s.day + cfg.days;
  G.s.fest = { size, day, site: home.id, gaeste: gaeste.map((x) => x.id), names: gaeste.map((x) => x.name), seen: false };
  const args = { ids: G.s.fest.gaeste, site: home.id, day };
  if (festGast()) mpCommand('festEinladen', args);
  else if (G.herrenEinladen) G.herrenEinladen(args.ids, args.site, args.day);
  const wer = gaeste.length ? `Geladen sind ${festListe(gaeste.map((x) => x.name))}.` : 'Aus der Nachbarschaft kann niemand rechtzeitig kommen; du feierst mit deinen eigenen Leuten.';
  log(`Boten reiten aus: In ${cfg.days} Tagen (Tag ${day}) gibst du auf ${homeName()} ${cfg.ein} ${cfg.name}. ${wer}${k.extra ? ` Fehlende Vorräte kaufen deine Leute für ${k.extra} Gold dazu.` : ''}`, 'gold');
  return true;
}

const festGross = (w) => w[0].toUpperCase() + w.slice(1);
function festListe(names) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`;
}

// Jede Sekunde: Am Festabend ist der Hausherr da (oder nicht); die Gäste sieht man in der Burg
let festT = 0;
export function festTick(dt) {
  const f = G.s && G.s.fest;
  if (!f || !G.started) return;
  festT -= dt;
  if (festT > 0) return;
  festT = 1;
  if (G.s.day !== f.day) return;
  const home = festHome(), p = G.s.player;
  if (!home) return;
  if (!f.seen && hourOf() >= 17 && Math.hypot(p.x - home.x, p.y - home.y) < 40) {
    f.seen = true;
    const cfg = FEST_ARTEN[f.size];
    log(`In der Halle von ${homeName()} brennen die Fackeln: ${festGross(cfg.der)} ${cfg.name} beginnt. Spielleute spielen auf, die Tafel biegt sich.`, 'gold');
    G.celebrate = { label: `${cfg.name} auf ${homeName()}`, t0: G.time, x: p.x, y: p.y };
    // Die Busine ruft zur Tafel, dann das Tischgebet
    if (G.sfx) { G.sfx('SIG-003', 0.8); klangNach('KIR-030', 5, 0.7); }
  }
}

// Am Morgen nach dem Fest: wer da war, was es gebracht hat
export function dailyFest() {
  const f = G.s.fest;
  if (!f) return;
  // F5: Belagert am Festtag? Die Gäste kehren um, die Vorräte isst die Besatzung
  if (G.s.day >= f.day && ortBelagert(f.site)) {
    const a = FEST_ARTEN[f.size];
    log(`${festGross(a.der)} ${a.name} auf ${homeName()} fällt aus: Der Feind liegt vor der Burg, die Geladenen kehren um. Die Vorräte isst die Besatzung.`, 'bad');
    G.s.fest = null;
    return;
  }
  if (G.s.day === f.day) { const a = FEST_ARTEN[f.size]; log(`Heute ist ${a.der} ${a.name} auf ${homeName()}. Am Abend wird gefeiert.`); return; }
  if (G.s.day <= f.day) return;
  const cfg = FEST_ARTEN[f.size];
  // Wer die Nacht über daheim geschlafen hat, war auch beim Fest
  const home = festHome(), p = G.s.player;
  if (!f.seen && home && Math.hypot(p.x - home.x, p.y - home.y) < 40) f.seen = true;
  // Die Herren rechnet im Mehrspieler der Gastgeber: beim Gast zählen alle Geladenen
  const da = festGast() || !G.herrenAmOrt ? f.gaeste.map((id, i) => ({ id, name: f.names[i] || id, faction: null, kind: id.startsWith('b:') ? 'bischof' : 'graf' })) : G.herrenAmOrt(f.gaeste, f.site);
  const halb = !f.seen;
  const ruhm = Math.max(1, Math.round((cfg.renown + da.length) * (halb ? 0.5 : 1)));
  addRenown(ruhm);
  // Die eigenen Leute feiern mit (stimmung.js)
  if (G.leuteFest) G.leuteFest(f.size === 'hoftag');
  const rep = {};
  for (const g of da) {
    const fac = g.faction || (g.kind === 'bischof' || g.kind === 'abt' ? 'kirche' : null);
    if (fac && FACTIONS[fac]) rep[fac] = Math.min(cfg.rep * 2, (rep[fac] || 0) + cfg.rep);
  }
  for (const [fac, v] of Object.entries(rep)) changeRep(fac, halb ? Math.ceil(v / 2) : v);
  const met = (G.s.herrenMet = G.s.herrenMet || {});
  for (const g of da) if (!met[g.id]) met[g.id] = G.s.day;
  const repText = Object.entries(rep).map(([fac, v]) => `${FACTIONS[fac].short} +${halb ? Math.ceil(v / 2) : v}`).join(', ');
  const wer = da.length ? `Zu Gast waren ${festListe(da.map((g) => g.name))}.` : 'Von den Geladenen kam niemand.';
  log(`${festGross(cfg.der)} ${cfg.name} auf ${homeName()} ist vorüber. ${wer}${halb ? ' Ohne den Hausherrn feierte der Kastellan.' : ''} Ruhm +${ruhm}${repText ? `, Ansehen: ${repText}` : ''}.`, 'good');
  // Manchmal mehr als ein schöner Abend
  if (da.length && !halb && Math.random() < 0.5) {
    const g = da[Math.floor(Math.random() * da.length)];
    const Nm = g.name[0].toUpperCase() + g.name.slice(1);
    if ((g.kind === 'bischof' || g.kind === 'abt') && FACTIONS.kirche) { changeRep('kirche', 2); log(`${Nm} segnet zum Abschied deine Burg und ihre Leute (Ansehen bei der Kirche +2).`, 'good'); }
    else if (g.faction && FACTIONS[g.faction]) { changeRep(g.faction, 3); log(`${Nm} trinkt mit dir auf ewige Freundschaft (Ansehen bei ${FACTIONS[g.faction].short} +3).`, 'good'); }
  }
  G.s.lastFest = f.day;
  G.s.fest = null;
}
