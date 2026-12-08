// Nähe-Listen: Wer ist gerade in der Nähe eines Helden?
// Die Welt hat Zehntausende Bauern und Tiere. Fast alle ruhen, weil kein Held in der Nähe ist. Statt in jedem Rechenschritt
// alle durchzugehen, nur um die paar Nahen zu finden, prüft eine Nähe-Liste je Schritt ein Sechzehntel der ganzen Liste
// (dazu alle, die schon nah waren) und hält die Nahen bereit. Der Halbmesser hat 8 Felder Zugabe: Wer bei seiner letzten
// Prüfung weiter weg war, kann nicht näher als der Halbmesser sein, solange sich die Helden seit einem ganzen Durchgang
// zusammen weniger als 8 Felder bewegt haben. Sind sie weiter gekommen (schnell geritten bei niedriger Bildrate, gereist,
// geladen) oder kommt ein Held hinzu, wird die ganze Liste sofort neu geprüft. Fern von den Helden ruhen Bauern und Tiere;
// wer doch versetzt wird, ist nach höchstens 16 Schritten erkannt. Die Aufrufer prüfen den genauen Abstand selbst.
// Entfernt wird aus den Listen (G.peasants, G.animals) immer mit filter, also als neue Liste; neu kommt man mit push
// dazu. Eine neue oder kürzere Liste wird darum einmal ganz geprüft, Angehängtes sofort.
import { G } from './state.js';

const NAH_TEILE = 16, NAH_ZUGABE = 8;
const nahStand = new Map();

function nahAn(e, heroes, r) {
  for (let i = 0; i < heroes.length; i++) {
    const h = heroes[i];
    if (Math.abs(e.x - h.x) + Math.abs(e.y - h.y) < r) return true;
  }
  return false;
}

// Wie weit ist der weiteste Held seit dem letzten Schritt gekommen? Unendlich, wenn sich die Zahl der Helden geändert
// hat oder eine Lage ungültig ist
function nahHeldWeg(S, heroes) {
  let w = heroes.length === S.hn ? 0 : Infinity;
  for (let k = 0; k < heroes.length; k++) {
    const h = heroes[k];
    if (w !== Infinity) {
      const m = Math.abs(h.x - S.hx[2 * k]) + Math.abs(h.y - S.hx[2 * k + 1]);
      if (!(m < NAH_ZUGABE)) w = Infinity; else if (m > w) w = m;
    }
    S.hx[2 * k] = h.x; S.hx[2 * k + 1] = h.y;
  }
  S.hn = heroes.length;
  return w;
}

function nahNeu(S, list, rz, heroes) {
  const alt = S.drin;
  S.list = list; S.len = list.length; S.i = 0; S.weg = 0; S.wegAlt = 0;
  S.nah = []; S.drin = new Set();
  for (let k = 0; k < list.length; k++) { const e = list[k]; if (nahAn(e, heroes, rz)) { S.nah.push(e); S.drin.add(e); } }
  for (const e of alt) if (!S.drin.has(e)) S.raus.push(e);
  return S.nah;
}

// name: eigener Stand je Liste; list: die ganze Liste; r: Halbmesser (Summe der Abstände in x und y); heroes: Helden
export function nahListe(name, list, r, heroes) {
  let S = nahStand.get(name);
  if (!S) { S = { list: null, len: 0, i: 0, nah: [], drin: new Set(), raus: [], t: NaN, r: 0, hx: [], hn: -1, weg: 0, wegAlt: 0 }; nahStand.set(name, S); }
  // Im selben Rechenschritt schon bestimmt
  if (S.t === G.time && S.list === list && S.len === list.length && S.r === r) return S.nah;
  S.t = G.time; S.raus = [];
  const rz = r + NAH_ZUGABE;
  S.weg += nahHeldWeg(S, heroes);
  if (S.list !== list || list.length < S.len || S.r !== r || !(S.weg + S.wegAlt < NAH_ZUGABE)) { S.r = r; return nahNeu(S, list, rz, heroes); }
  // Die schon Nahen nachprüfen
  const nah = S.nah;
  let w = 0;
  for (let k = 0; k < nah.length; k++) { const e = nah[k]; if (nahAn(e, heroes, rz)) nah[w++] = e; else { S.drin.delete(e); S.raus.push(e); } }
  nah.length = w;
  // Neu Angehängte sofort, vom Rest ein Teil
  if (list.length > S.len) {
    for (let k = S.len; k < list.length; k++) { const e = list[k]; if (!S.drin.has(e) && nahAn(e, heroes, rz)) { nah.push(e); S.drin.add(e); } }
    S.len = list.length;
  }
  const n = Math.min(list.length, Math.ceil(list.length / NAH_TEILE) + 8);
  let i = S.i;
  for (let k = 0; k < n; k++) {
    if (i >= list.length) { i = 0; S.wegAlt = S.weg; S.weg = 0; }
    const e = list[i++];
    if (!S.drin.has(e) && nahAn(e, heroes, rz)) { nah.push(e); S.drin.add(e); }
  }
  S.i = i;
  return nah;
}

// Wer im letzten Schritt aus der Nähe gefallen ist
export function nahRaus(name) {
  const S = nahStand.get(name);
  return S ? S.raus : [];
}

// Gehört e zu den Nahen (mit Zugabe)?
export function nahHat(name, e) {
  const S = nahStand.get(name);
  return !!S && S.drin.has(e);
}
