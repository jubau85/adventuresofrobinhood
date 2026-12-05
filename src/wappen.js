// Zeitgenössische Wappen (seit 0.8.42): Die Herren der Karte 1194 tragen, wo es überliefert ist, ihr Wappen um 1194
// (wappen1194_daten.js: Siegel und frühe Wappenrollen, sonst das Familienwappen der nächsten Generation). Wer keines
// hat, bekommt eines aus seiner Gegend, nach den Regeln der Zeit: Metall auf Farbe oder Farbe auf Metall, ein
// Heroldsbild oder ein Wappenbild, selten beides. Nachfolger aus einem neuen Haus tragen ein neues Wappen.
// Die Könige und großen Häuser führen ihr Wappen auf der Politik-Tafel.
// Es zeigt sich an der Schabracke des Rosses, auf dem Schild des Herrn, in der Turnierliste, auf der großen Karte und
// in der Begegnung, dazu eine Beschreibung in Worten (Blasonierung).
import { G } from './state.js';
import { TINKTUREN, armsSVG, drawArms } from './heraldry.js';
import { WAPPEN_1194 } from './wappen1194_daten.js';

const WP_METALLE = ['gold', 'silber'];
const WP_FARBEN = ['rot', 'blau', 'gruen', 'schwarz'];
const WP_BILDER = ['loewe', 'adler', 'leopard', 'stern', 'fuenfblatt', 'kugel', 'rose', 'mond', 'turm', 'hirsch', 'eber', 'rabe', 'kreuz', 'garbe', 'wolfskopf'];
const WP_TEILE = ['balken', 'pfahl', 'schraeg', 'sparren', 'kreuz', 'schildhaupt', 'geteilt', 'gespalten', 'quadriert', 'geschacht', 'bord', 'balken_n', 'pfaehle', 'sparren3'];
// Partei -> Wappen des Königs oder Hauses
const WP_PARTEI = {
  normannen: 'k:john', sachsen: 'k:england', franken: 'k:frankreich', kaiser: 'k:reich', welfen: 'k:welfen', daenen: 'k:daenemark',
  schotten: 'k:schottland', kleinpolen: 'k:polen', grosspolen: 'k:polen', holland: 'k:holland', brabant: 'k:brabant', norweger: 'k:norwegen',
  babenberger: 'k:oesterreich', ungarn: 'k:ungarn', savoyen: 'k:savoyen', sizilien: 'k:sizilien', kastilien: 'k:kastilien', leon: 'k:leon',
  aragon: 'k:aragon', navarra: 'k:navarra', portugal: 'k:portugal',
};

const wpHash = (t) => [...String(t)].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 2166136261);
const wpHex = (t) => TINKTUREN[t] || t;
// Ein Wappen in der Form, die das Zeichnen braucht: Feld als Farbwert, Metall für Saum und gemalte Bilder
function wpNorm(raw, key) {
  const metal = raw.ink === 'gold' || raw.ink === 'silber' ? raw.ink : raw.teilInk === 'gold' || raw.teilInk === 'silber' ? raw.teilInk : raw.field === 'silber' ? 'silber' : 'gold';
  return {
    field: wpHex(raw.field), metal, charge: raw.charge || null, ink: raw.charge && raw.ink !== 'gold' && raw.ink !== 'silber' ? raw.ink : null,
    teil: raw.teil || null, teilInk: raw.teil ? wpHex(raw.teilInk) : null, n: raw.n || 1,
    key: `w:${key}`, roh: raw, wer: raw.wer || '', sicher: raw.sicher,
  };
}
// Ein Wappen aus der Gegend, nach den Regeln der Zeit
function wpErfinde(seed) {
  const h = wpHash(seed), r = (k, n) => Math.floor(((h >>> k) ^ (h >>> (k + 11))) % n);
  const metallFeld = r(1, 2) === 0;
  const feld = metallFeld ? WP_METALLE[r(3, 2)] : WP_FARBEN[r(3, 4)];
  const gegen = metallFeld ? WP_FARBEN[r(5, 4)] : WP_METALLE[r(5, 2)];
  const art = r(7, 10);
  const raw = { field: feld, sicher: 0, wer: '' };
  if (art < 5) { raw.charge = WP_BILDER[r(9, WP_BILDER.length)]; raw.ink = gegen; if (r(13, 6) === 0) raw.n = 3; }
  else if (art < 9) { raw.teil = WP_TEILE[r(9, WP_TEILE.length)]; raw.teilInk = gegen; }
  else { raw.teil = ['balken', 'sparren', 'schraeg', 'schildhaupt'][r(9, 4)]; raw.teilInk = gegen; raw.charge = ['stern', 'kugel', 'fuenfblatt', 'kreuz', 'lilie'][r(13, 5)]; raw.ink = gegen; raw.n = raw.teil === 'schildhaupt' ? 3 : 6; }
  return raw;
}

const wpCache = new Map();
// Wappen eines Herrn (herren.js); Bischöfe und Äbte führen keines
export function herrWappen(l, o = null) {
  if (!l || l.kind === 'bischof' || l.kind === 'abt') return null;
  const st = o || (G.s && G.s.herren && G.s.herren[l.id]) || {};
  const gen = st.gen || 0;
  const key = `${l.id}#${gen}${st.nach ? `#${st.nach}` : ''}`;
  let a = wpCache.get(key);
  if (a) return a;
  // Das Haus von 1194; ein Erbe aus demselben Haus behält es, ein neuer Name bringt ein neues Wappen
  const hist = WAPPEN_1194[l.id];
  a = wpNorm(hist && !st.nach ? hist : wpErfinde(key), key);
  if (!hist || st.nach) a.erfunden = true;
  wpCache.set(key, a);
  return a;
}
// Wappen des Königs oder Hauses einer Partei (Politik-Tafel)
export function parteiWappen(fac) {
  const k = WP_PARTEI[fac];
  const raw = k && WAPPEN_1194[k];
  if (!raw) return null;
  let a = wpCache.get(k);
  if (!a) { a = wpNorm(raw, k); wpCache.set(k, a); }
  return a;
}

// ---------------------------------------------------------------- Blasonierung
const WP_NOM = { gold: 'Gold', silber: 'Silber', rot: 'Rot', blau: 'Blau', gruen: 'Grün', schwarz: 'Schwarz', purpur: 'Purpur' };
const WP_ADJ = { gold: 'golden', silber: 'silbern', rot: 'rot', blau: 'blau', gruen: 'grün', schwarz: 'schwarz', purpur: 'purpurn' };
// Geschlecht, Einzahl, Mehrzahl
const WP_BILD = {
  loewe: ['m', 'Löwe', 'Löwen'], leopard: ['m', 'Leopard', 'Leoparden'], adler: ['m', 'Adler', 'Adler'], hirsch: ['m', 'Hirsch', 'Hirsche'],
  eber: ['m', 'Eber', 'Eber'], rabe: ['m', 'Rabe', 'Raben'], kreuz: ['n', 'Kreuz', 'Kreuze'], lilie: ['f', 'Lilie', 'Lilien'],
  stern: ['m', 'Stern', 'Sterne'], turm: ['m', 'Turm', 'Türme'], mond: ['m', 'Halbmond', 'Halbmonde'], rose: ['f', 'Rose', 'Rosen'],
  fuenfblatt: ['n', 'Fünfblatt', 'Fünfblätter'], garbe: ['f', 'Garbe', 'Garben'], kugel: ['f', 'Kugel', 'Kugeln'],
  wolfskopf: ['m', 'Wolfskopf', 'Wolfsköpfe'], schwerter: ['p', 'Schwerter', 'Schwerter'],
};
const WP_TEIL = {
  balken: ['m', 'Balken'], pfahl: ['m', 'Pfahl'], schraeg: ['m', 'Schrägbalken'], schraeg_bord: ['m', 'Schrägbalken mit zwei Begleitleisten'],
  sparren: ['m', 'Sparren'], kreuz: ['n', 'Kreuz'], schildhaupt: ['n', 'Schildhaupt'], bord: ['m', 'Bord'],
  sparren3: ['p', 'drei Sparren'], schraeg3: ['p', 'drei Schrägleisten'], pfaehle: ['p', 'vier Pfähle'], balken_n: ['p', 'vier Balken'],
};
const WP_ZAHL = { 2: 'zwei', 3: 'drei', 6: 'sechs' };
// „ein roter Löwe“, „drei goldene Fünfblätter“
function wpEin(g, adj, nomen, n = 1) {
  if (n > 1 || g === 'p') return `${n > 1 ? `${WP_ZAHL[n] || n} ` : ''}${adj}e ${nomen}`;
  return g === 'f' ? `eine ${adj}e ${nomen}` : g === 'n' ? `ein ${adj}es ${nomen}` : `ein ${adj}er ${nomen}`;
}
export function wappenText(arms) {
  const r = arms && (arms.roh || null);
  if (!r) return '';
  const feld = WP_NOM[r.field] || r.field;
  let t;
  if (r.teil === 'geteilt' || r.teil === 'gespalten' || r.teil === 'quadriert' || r.teil === 'geschacht' || r.teil === 'rauten' || r.teil === 'feh') {
    const wie = { geteilt: 'geteilt', gespalten: 'gespalten', quadriert: 'geviert', geschacht: 'geschacht', rauten: 'schräg gerautet' }[r.teil];
    t = r.teil === 'feh' ? `Feh von ${feld} und ${WP_NOM[r.teilInk]}` : `Von ${feld} und ${WP_NOM[r.teilInk]} ${wie}`;
    if (r.charge) { const [g, e, m] = WP_BILD[r.charge]; t += `, darauf ${wpEin(g, WP_ADJ[r.ink], r.n > 1 ? m : e, r.n || 1)}`; }
  } else {
    t = `In ${feld} `;
    const teile = [];
    if (r.teil) { const [g, nm] = WP_TEIL[r.teil]; teile.push(g === 'p' ? `${nm.replace(/^(\S+) /, `$1 ${WP_ADJ[r.teilInk]}e `)}` : wpEin(g, WP_ADJ[r.teilInk], nm)); }
    if (r.charge) { const [g, e, m] = WP_BILD[r.charge]; teile.push(wpEin(g, WP_ADJ[r.ink], (r.n || 1) > 1 ? m : e, r.n || 1)); }
    t += teile.join(r.teil === 'bord' || r.teil === 'schildhaupt' ? ' und ' : ', dazu ');
  }
  return `${t}.`;
}
// Kleiner Schild als SVG mit Beschreibung im Titel (Tafeln)
export function wappenMini(arms, size = 22) {
  if (!arms) return '';
  const was = wappenText(arms);
  const quelle = arms.erfunden ? '' : arms.sicher ? ' (belegt)' : ' (zugeschrieben)';
  return `<span class="arms-mini" title="${(was + quelle).replace(/"/g, '&quot;')}">${armsSVG(arms, size, was)}</span>`;
}

G.herrWappen = herrWappen;
G.drawArmsMap = drawArms;
G.parteiWappen = parteiWappen;
G.wappenText = wappenText;
G.wappenMini = wappenMini;
if (typeof window !== 'undefined') window.__wappen = { herrWappen, parteiWappen, wappenText, WAPPEN_1194 };
