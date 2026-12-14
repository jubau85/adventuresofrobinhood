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
import { sprache } from './sprache.js';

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
  if (sprache() === 'pl') return wpTextPl(r);
  if (sprache() === 'en') return wpTextEn(r);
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
// Polnische Blasonierung (W41): „W polu czerwonym lew złoty.“ – Wappenbild vor der Farbe, wie in der polnischen Heraldik
const WP_PL_POLE = { gold: 'złotym', silber: 'srebrnym', rot: 'czerwonym', blau: 'błękitnym', gruen: 'zielonym', schwarz: 'czarnym', purpur: 'purpurowym' };
const WP_PL_NOM = { gold: 'złoto', silber: 'srebro', rot: 'czerwień', blau: 'błękit', gruen: 'zieleń', schwarz: 'czerń', purpur: 'purpura' };
const WP_PL_ADJ = { gold: 'złot', silber: 'srebrn', rot: 'czerwon', blau: 'błękitn', gruen: 'zielon', schwarz: 'czarn', purpur: 'purpurow' };
// Geschlecht, Einzahl, Mehrzahl (2–4), Mehrzahl im Genitiv (ab 5)
const WP_PL_BILD = {
  loewe: ['m', 'lew', 'lwy', 'lwów'], leopard: ['m', 'lampart', 'lamparty', 'lampartów'], adler: ['m', 'orzeł', 'orły', 'orłów'],
  hirsch: ['m', 'jeleń', 'jelenie', 'jeleni'], eber: ['m', 'dzik', 'dziki', 'dzików'], rabe: ['m', 'kruk', 'kruki', 'kruków'],
  kreuz: ['m', 'krzyż', 'krzyże', 'krzyży'], lilie: ['f', 'lilia', 'lilie', 'lilii'], stern: ['f', 'gwiazda', 'gwiazdy', 'gwiazd'],
  turm: ['f', 'wieża', 'wieże', 'wież'], mond: ['m', 'półksiężyc', 'półksiężyce', 'półksiężyców'], rose: ['f', 'róża', 'róże', 'róż'],
  fuenfblatt: ['m', 'pięciolist', 'pięciolisty', 'pięciolistów'], garbe: ['m', 'snop', 'snopy', 'snopów'], kugel: ['f', 'kula', 'kule', 'kul'],
  wolfskopf: ['f', 'głowa wilka', 'głowy wilka', 'głów wilka'], schwerter: ['p', 'miecze', 'miecze', 'mieczy'],
};
const WP_PL_TEIL = {
  balken: ['m', 'pas'], pfahl: ['m', 'słup'], schraeg: ['m', 'skos'], schraeg_bord: ['m', 'skos', 'z dwiema listwami'],
  sparren: ['f', 'krokiew'], kreuz: ['m', 'krzyż'], schildhaupt: ['f', 'głowica'], bord: ['f', 'bordiura'],
  sparren3: ['p', 'trzy krokwie'], schraeg3: ['p', 'trzy skosy'], pfaehle: ['p', 'cztery słupy'], balken_n: ['p', 'cztery pasy'],
};
const WP_PL_ZAHL = { 2: 'dwa', 3: 'trzy', 4: 'cztery', 6: 'sześć' };
// Endung des Farbworts: m -y, f -a, n -e, Mehrzahl -e, Genitiv Mehrzahl -ych
function wpPlAdj(ink, g, n = 1) {
  const st = WP_PL_ADJ[ink] || '';
  if (!st) return '';
  if (n >= 5) return `${st}ych`;
  if (n > 1 || g === 'p') return `${st}e`;
  return st + (g === 'f' ? 'a' : g === 'n' ? 'e' : 'y');
}
function wpPlBild(charge, ink, n = 1) {
  const b = WP_PL_BILD[charge];
  if (!b) return '';
  const [g, e, m, gen] = b;
  if (n <= 1) return `${e} ${wpPlAdj(ink, g)}`;
  const zahl = n === 2 && g === 'f' ? 'dwie' : WP_PL_ZAHL[n] || String(n);
  return `${zahl} ${n >= 5 ? gen : m} ${wpPlAdj(ink, g, n)}`;
}
function wpTextPl(r) {
  let t;
  if (r.teil === 'geteilt' || r.teil === 'gespalten' || r.teil === 'quadriert' || r.teil === 'geschacht' || r.teil === 'rauten' || r.teil === 'feh') {
    const wie = { geteilt: 'Tarcza dzielona w pas', gespalten: 'Tarcza dzielona w słup', quadriert: 'Tarcza czwórdzielna', geschacht: 'Tarcza szachowana', rauten: 'Tarcza w ukośną kratę', feh: 'Futro popielicowe' }[r.teil];
    t = `${wie}: ${WP_PL_NOM[r.field] || r.field} i ${WP_PL_NOM[r.teilInk] || r.teilInk}`;
    if (r.charge) t += `, na tym ${wpPlBild(r.charge, r.ink, r.n || 1)}`;
  } else {
    t = `W polu ${WP_PL_POLE[r.field] || r.field}`;
    const teile = [];
    if (r.teil && WP_PL_TEIL[r.teil]) { const [g, nm, zus] = WP_PL_TEIL[r.teil]; teile.push(`${nm} ${wpPlAdj(r.teilInk, g)}${zus ? ` ${zus}` : ''}`); }
    if (r.charge) teile.push(wpPlBild(r.charge, r.ink, r.n || 1));
    if (teile.length) t += ` ${teile.join(r.teil === 'bord' || r.teil === 'schildhaupt' ? ' i ' : ', a do tego ')}`;
  }
  return `${t}.`;
}
// Englische Blasonierung (W43): „Gules, a lion Or.“ – Feld zuerst, die Farbe steht hinter dem Bild, Farben groß
const WP_EN_INK = { gold: 'Or', silber: 'Argent', rot: 'Gules', blau: 'Azure', gruen: 'Vert', schwarz: 'Sable', purpur: 'Purpure' };
// Einzahl, Mehrzahl
const WP_EN_BILD = {
  loewe: ['lion', 'lions'], leopard: ['lion passant guardant', 'lions passant guardant'], adler: ['eagle', 'eagles'], hirsch: ['stag', 'stags'],
  eber: ['boar', 'boars'], rabe: ['raven', 'ravens'], kreuz: ['cross', 'crosses'], lilie: ['fleur-de-lis', 'fleurs-de-lis'],
  stern: ['star', 'stars'], turm: ['tower', 'towers'], mond: ['crescent', 'crescents'], rose: ['rose', 'roses'],
  fuenfblatt: ['cinquefoil', 'cinquefoils'], garbe: ['garb', 'garbs'], kugel: ['roundel', 'roundels'],
  wolfskopf: ["wolf's head", "wolves' heads"], schwerter: ['two swords in saltire', 'swords'],
};
const WP_EN_TEIL = {
  balken: 'a fess', pfahl: 'a pale', schraeg: 'a bend', schraeg_bord: 'a bend cotised', sparren: 'a chevron', kreuz: 'a cross',
  schildhaupt: 'a chief', bord: 'a bordure', sparren3: 'three chevronels', schraeg3: 'three bendlets', pfaehle: 'four pallets', balken_n: 'four bars',
};
const WP_EN_ZAHL = { 2: 'two', 3: 'three', 4: 'four', 6: 'six' };
const wpEnInk = (ink) => WP_EN_INK[ink] || ink;
function wpEnBild(charge, ink, n = 1) {
  const b = WP_EN_BILD[charge];
  if (!b) return '';
  if (charge === 'schwerter' && n <= 1) return `${b[0]} ${wpEnInk(ink)}`;
  if (n > 1) return `${WP_EN_ZAHL[n] || n} ${b[1]} ${wpEnInk(ink)}`;
  return `${/^[aeiou]/.test(b[0]) ? 'an' : 'a'} ${b[0]} ${wpEnInk(ink)}`;
}
function wpTextEn(r) {
  let t;
  if (r.teil === 'geteilt' || r.teil === 'gespalten' || r.teil === 'quadriert' || r.teil === 'geschacht' || r.teil === 'rauten' || r.teil === 'feh') {
    const wie = { geteilt: 'Per fess', gespalten: 'Per pale', quadriert: 'Quarterly', geschacht: 'Chequy', rauten: 'Lozengy', feh: 'Vairy' }[r.teil];
    t = `${wie} ${wpEnInk(r.field)} and ${wpEnInk(r.teilInk)}`;
    if (r.charge) t += `, ${wpEnBild(r.charge, r.ink, r.n || 1)}`;
  } else {
    t = wpEnInk(r.field);
    const teil = r.teil && WP_EN_TEIL[r.teil] ? `${WP_EN_TEIL[r.teil]} ${wpEnInk(r.teilInk)}` : '';
    const bild = r.charge ? wpEnBild(r.charge, r.ink, r.n || 1) : '';
    if (teil && bild) t += r.teil === 'bord' ? `, ${bild} within ${teil}` : r.teil === 'schildhaupt' ? `, ${bild}, ${teil}` : `, ${teil} and ${bild}`;
    else if (teil || bild) t += `, ${teil || bild}`;
  }
  return `${t}.`;
}
// Kleiner Schild als SVG mit Beschreibung im Titel (Tafeln)
export function wappenMini(arms, size = 22) {
  if (!arms) return '';
  const was = wappenText(arms);
  const l = sprache();
  const quelle = arms.erfunden ? '' : arms.sicher ? { pl: ' (poświadczony)', en: ' (attested)' }[l] || ' (belegt)' : { pl: ' (przypisywany)', en: ' (attributed)' }[l] || ' (zugeschrieben)';
  return `<span class="arms-mini" title="${(was + quelle).replace(/"/g, '&quot;')}">${armsSVG(arms, size, was)}</span>`;
}

G.herrWappen = herrWappen;
G.drawArmsMap = drawArms;
G.parteiWappen = parteiWappen;
G.wappenText = wappenText;
G.wappenMini = wappenMini;
if (typeof window !== 'undefined') window.__wappen = { herrWappen, parteiWappen, wappenText, WAPPEN_1194 };
