// Ratgeber „Erste Schritte“: eine kleine Liste oben links, die neuen Spielern die ersten Handgriffe zeigt und sich
// selbst abhakt (Burg verwalten, bauen, Gefolge ansehen, Siedlung besuchen, handeln, Auftrag annehmen, Ruhm).
// Einklappbar, schließbar, in den Optionen ganz abzuschalten. Stand im Spielstand: G.s.ratgeber = { d: {id: true}, zu, aus }.
import { G } from './state.js';
import { sym } from './symbole.js';
import { opts } from './optionen.js';

export const SCHRITTE = [
  { id: 'burg', s: 'burg', t: 'Deine Burg verwalten', x: 'Geh zum Bergfried deiner Burg und drücke E oder klicke ihn an. Dort baust du aus, wirbst Gefährten und verwaltest das Lager.' },
  { id: 'bau', s: 'hammer', t: 'Ein Gebäude bauen', x: 'In der Burgtafel unter „Ausbau“ einen freien Bauplatz wählen, etwa für einen Steinbruch. Gebaut wird über einige Tage.', ok: () => !!(G.s.castle && G.s.castle.construction) },
  { id: 'ausruest', s: 'gefolge', t: 'Dein Gefolge ansehen', x: 'Gefolge (I): Werte und Ausrüstung deiner Leute. Aus der Truhe legst du Waffen und Rüstungen an.' },
  { id: 'ort', s: 'ort', t: 'Eine Siedlung besuchen', x: 'Öffne die Karte (M), klicke auf ein Dorf oder eine Stadt und drücke dort E.' },
  { id: 'handel', s: 'markt', t: 'Auf dem Markt handeln', x: 'Im Reiter „Markt“ einer Siedlung: kaufen, wo eine Ware „von hier“ ist, verkaufen, wo sie „gefragt“ ist.' },
  { id: 'auftrag', s: 'auftrag', t: 'Einen Auftrag annehmen', x: 'Im Reiter „Aufträge“ einer Siedlung. Deine angenommenen Aufträge stehen unter J.', ok: () => (G.s.quests && G.s.quests.length > 0) || !!(G.s.stats && G.s.stats.quests > 0) },
  { id: 'ruhm', s: 'ruhm', t: '10 Ruhm sammeln', x: 'Aufträge, Siege über Wegelagerer und Turniere bringen Ruhm. Ab 15 Ruhm kannst du Burgen belagern.', ok: () => G.s.renown >= 10 },
];

export function ratgeberState() {
  if (!G.s) return null;
  if (!G.s.ratgeber || typeof G.s.ratgeber !== 'object') {
    // Ein Spielstand, der schon länger läuft, braucht keine ersten Schritte mehr
    G.s.ratgeber = { d: {}, zu: typeof window !== 'undefined' && window.innerWidth <= 720, aus: (G.s.day || 1) > 5 };
  }
  if (!G.s.ratgeber.d) G.s.ratgeber.d = {};
  return G.s.ratgeber;
}
export function ratgeberReset() {
  if (G.s) G.s.ratgeber = { d: {}, zu: false, aus: false };
  rgSig = '';
}
// Ein Schritt ist getan (aus openPanel und den Tafelknöpfen)
export function ratgeberMark(id) {
  const st = ratgeberState();
  if (st && !st.d[id]) st.d[id] = true;
}
export function ratgeberDone(id) {
  const st = ratgeberState();
  if (!st) return false;
  if (st.d[id]) return true;
  const step = SCHRITTE.find((x) => x.id === id);
  if (step && step.ok) { try { if (step.ok()) { st.d[id] = true; return true; } } catch (e) { /* ohne Stand */ } }
  return false;
}

let rgSig = '';
// Der Kasten war von der kleinen Kampagne belegt (kampagne.js): beim nächsten Mal neu zeichnen
export function ratgeberNeu() { rgSig = ''; }
export function renderRatgeber() {
  const el = typeof document !== 'undefined' ? document.getElementById('ratgeber') : null;
  if (!el) return;
  const st = ratgeberState();
  const show = !!st && G.started && !st.aus && opts().ratgeber !== false && !G.bb && !G.s.testfeld && !G.s.captive && !G.s.abroad;
  const done = st ? SCHRITTE.map((x) => ratgeberDone(x.id)) : [];
  const n = done.filter(Boolean).length;
  const key = `${show}|${st && st.zu}|${done.join('')}`;
  if (key === rgSig) return;
  rgSig = key;
  el.hidden = !show;
  if (!show) return;
  const next = SCHRITTE.findIndex((x, i) => !done[i]);
  const all = next < 0;
  const head = `<button type="button" class="rg-head" data-rg="zu" aria-expanded="${!st.zu}">${sym('kompass')}<b>Erste Schritte</b><span class="rg-n">${n}/${SCHRITTE.length}</span>${sym(st.zu ? 'plus' : 'minus', 'rg-auf')}</button>`;
  if (st.zu) { el.innerHTML = head; el.classList.add('zu'); return; }
  el.classList.remove('zu');
  const rows = SCHRITTE.map((x, i) => `<li class="${done[i] ? 'ok' : i === next ? 'jetzt' : ''}">${sym(done[i] ? 'haken' : x.s)}<div><b>${x.t}</b>${i === next ? `<p>${x.x}</p>` : ''}</div></li>`).join('');
  el.innerHTML = `${head}<ol class="rg-list">${rows}</ol>${all ? '<p class="rg-fertig">Geschafft! Alles Weitere findest du unter Hilfe (H): Tipps und das Lexikon aller Begriffe.</p>' : ''}<div class="rg-fuss"><button type="button" class="rg-aus" data-rg="aus">${all ? 'Schließen' : 'Ausblenden'}</button><span>Hilfe <kbd>H</kbd></span></div>`;
}

export function initRatgeber() {
  const el = typeof document !== 'undefined' ? document.getElementById('ratgeber') : null;
  if (!el) return;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rg]');
    if (!b) return;
    const st = ratgeberState();
    if (!st) return;
    if (b.dataset.rg === 'zu') st.zu = !st.zu;
    if (b.dataset.rg === 'aus') st.aus = true;
    rgSig = '';
    renderRatgeber();
  });
}
