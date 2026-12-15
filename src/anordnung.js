// Felder der Oberfläche verschieben oder festsetzen (Spieltest: „die Menüfelder sollte man mit Drag and Drop verschieben
// oder locken können“). Ratgeber, Minikarte, Meldungen und die Tafeln zieht man an ihrer Kopfzeile (die Minikarte
// überall, die Meldungen am Knopf „Meldungen“), die Knöpfe der Befehlsleiste in eine andere Reihenfolge. Gezogen wird
// erst ab ein paar Bildpunkten, ein Klick bleibt ein Klick. Der Platz gilt für dieses Gerät: als Anteil der Fenstergröße
// gemerkt und so begrenzt, dass das Feld immer ganz zu sehen ist. „Festgesetzt“ (Optionen) lässt sich nichts mehr
// verschieben, auch die Schlachtleiste (ui.js) nicht.

const LS_ORTE = 'ritter-felder', LS_FEST = 'ritter-felder-fest', LS_LEISTE = 'ritter-leiste';
// id: [Name, Griff im Feld (leer: das ganze Feld), unten verankert (wächst nach oben)]
export const FELDER = {
  ratgeber: ['Ratgeber', '.rg-head', false],
  minimap: ['Minikarte', '', false],
  log: ['Meldungen', '.logmode', true],
  panel: ['Tafeln', '.panel-head', false],
};
let felderOrte = null, felderFest = null, leisteStart = null;
function anLesen(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function anSchreiben(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } }
function orteAlle() {
  if (!felderOrte) { try { felderOrte = JSON.parse(anLesen(LS_ORTE, '{}')) || {}; } catch (e) { felderOrte = {}; } }
  return felderOrte;
}
export function oberflaecheFest() {
  if (felderFest === null) felderFest = anLesen(LS_FEST, '0') === '1';
  return felderFest;
}
export function setOberflaecheFest(v) {
  felderFest = !!v;
  anSchreiben(LS_FEST, felderFest ? '1' : '0');
  document.body.classList.toggle('felder-fest', felderFest);
}
// Ist etwas verschoben (für den Knopf „zurücksetzen“)?
export function felderVerschoben() { return Object.keys(orteAlle()).length > 0 || !!anLesen(LS_LEISTE, ''); }

// Ein Feld an seinen gemerkten Platz, begrenzt auf das Fenster; ohne Platz bleibt es, wo das Stylesheet es hinstellt
export function feldPlatzieren(id) {
  const el = document.getElementById(id), o = orteAlle()[id];
  if (!el || !o || el.hidden) return;
  const host = el.offsetParent;
  if (!host) return;
  const W = host.clientWidth, H = host.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
  el.style.right = 'auto'; el.style.transform = 'none';
  el.style.left = `${Math.round(Math.max(4, Math.min(W - w - 4, o[0] * W)))}px`;
  if (FELDER[id][2]) { el.style.top = 'auto'; el.style.bottom = `${Math.round(Math.max(4, Math.min(H - h - 4, H - o[1] * H)))}px`; }
  else { el.style.bottom = 'auto'; el.style.top = `${Math.round(Math.max(4, Math.min(H - h - 4, o[1] * H)))}px`; }
}
function allePlatzieren() { for (const id of Object.keys(FELDER)) feldPlatzieren(id); }

// Nach dem Ziehen den Klick schlucken, der beim Loslassen noch kommt
function klickSchlucken(el) {
  const schluck = (ce) => { ce.stopPropagation(); ce.preventDefault(); };
  el.addEventListener('click', schluck, { capture: true, once: true });
  setTimeout(() => el.removeEventListener('click', schluck, { capture: true }), 0);
}

function feldZiehen(el, id, e) {
  const host = el.offsetParent;
  if (!host) return;
  const hr = host.getBoundingClientRect(), r = el.getBoundingClientRect();
  const ox = e.clientX - r.left, oy = e.clientY - r.top, sx = e.clientX, sy = e.clientY, pid = e.pointerId, unten = FELDER[id][2];
  let moved = false;
  const merke = (left, top, height) => { orteAlle()[id] = [(left - hr.left) / hr.width, (top + (unten ? height : 0) - hr.top) / hr.height]; };
  const move = (ev) => {
    if (ev.pointerId !== pid) return;
    if (!moved) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      moved = true; el.classList.add('feld-zieht');
    }
    ev.preventDefault();
    merke(ev.clientX - ox, ev.clientY - oy, el.offsetHeight);
    feldPlatzieren(id);
  };
  const up = (ev) => {
    if (ev.pointerId !== pid) return;
    window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true);
    el.classList.remove('feld-zieht');
    if (!moved) return;
    // Das Loslassen gehört dem Ziehen: Über der Spielwelt hieße es sonst „dorthin gehen“
    ev.stopPropagation();
    // gemerkt wird, wo es nach dem Begrenzen wirklich steht
    const rr = el.getBoundingClientRect();
    merke(rr.left, rr.top, rr.height);
    anSchreiben(LS_ORTE, JSON.stringify(orteAlle(), (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
    klickSchlucken(el);
  };
  window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
}

// Befehlsleiste: einen Knopf seitwärts an einen anderen Platz ziehen
function leisteOrdnung(bar) { return [...bar.children].map((b) => b.dataset.tool).filter(Boolean); }
function leisteOrdnen(order) {
  const bar = document.getElementById('toolbar');
  if (!bar) return;
  const list = order || leisteStart || [];
  const btn = (t) => bar.querySelector(`:scope > [data-tool="${t}"]`);
  for (const t of list) { const b = btn(t); if (b) bar.appendChild(b); }
  // Knöpfe, die eine neuere Fassung dazubringt, behalten ihren Platz relativ zum Anfang der Grundordnung
  for (const t of leisteStart || []) if (!list.includes(t)) { const b = btn(t); if (b) bar.appendChild(b); }
}
function leisteZiehen(btn, e) {
  const bar = btn.parentElement, sx = e.clientX, pid = e.pointerId;
  let moved = false;
  const move = (ev) => {
    if (ev.pointerId !== pid) return;
    if (!moved) {
      if (Math.abs(ev.clientX - sx) < 8) return;
      moved = true; btn.classList.add('feld-zieht');
    }
    ev.preventDefault();
    // vor den ersten sichtbaren Knopf, dessen Mitte rechts vom Zeiger liegt
    const others = [...bar.children].filter((b) => b !== btn && b.offsetParent);
    const next = others.find((b) => { const r = b.getBoundingClientRect(); return ev.clientX < r.left + r.width / 2; });
    if (next) { if (btn.nextElementSibling !== next) bar.insertBefore(btn, next); } else if (bar.lastElementChild !== btn) bar.appendChild(btn);
  };
  const up = (ev) => {
    if (ev.pointerId !== pid) return;
    window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true);
    btn.classList.remove('feld-zieht');
    if (!moved) return;
    ev.stopPropagation();
    anSchreiben(LS_LEISTE, JSON.stringify(leisteOrdnung(bar)));
    klickSchlucken(btn);
  };
  window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
}

// Alles an seinen ursprünglichen Platz
export function anordnungZuruecksetzen() {
  felderOrte = {};
  anSchreiben(LS_ORTE, null); anSchreiben(LS_LEISTE, null);
  for (const id of Object.keys(FELDER)) {
    const el = document.getElementById(id);
    if (el) for (const p of ['left', 'top', 'right', 'bottom', 'transform']) el.style[p] = '';
  }
  leisteOrdnen(null);
}

export function initAnordnung() {
  document.body.classList.toggle('felder-fest', oberflaecheFest());
  const bar = document.getElementById('toolbar');
  if (bar) {
    leisteStart = leisteOrdnung(bar);
    let gemerkt = null;
    try { gemerkt = JSON.parse(anLesen(LS_LEISTE, 'null')); } catch (e) { gemerkt = null; }
    if (Array.isArray(gemerkt)) leisteOrdnen(gemerkt);
    bar.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || oberflaecheFest()) return;
      const b = e.target.closest('#toolbar > [data-tool]');
      if (b) leisteZiehen(b, e);
    });
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((es) => { for (const en of es) feldPlatzieren(en.target.id); }) : null;
  for (const [id, [, griff]] of Object.entries(FELDER)) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || oberflaecheFest()) return;
      const g = griff ? e.target.closest(griff) : el;
      if (!g || !el.contains(g)) return;
      // Knöpfe im Griff (Hilfe, Schließen) bleiben Knöpfe; der Griff selbst darf einer sein
      const knopf = e.target.closest('button, a, input, select, textarea, label');
      if (knopf && knopf !== g && g.contains(knopf)) return;
      feldZiehen(el, id, e);
    });
    if (ro) ro.observe(el);
  }
  window.addEventListener('resize', allePlatzieren);
  allePlatzieren();
  // Befehlsleiste in einer Zeile halten: erst Tastenkürzel weglassen, dann die Beschriftungen (je nach Breite und Sprache)
  if (bar) {
    window.addEventListener('resize', () => leisteEinpassen(bar));
    // erst im nächsten Bild prüfen, sonst meldet der Browser eine Schleife im ResizeObserver
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => requestAnimationFrame(() => leisteEinpassen(bar))).observe(bar);
    leisteEinpassen(bar);
  }
}
function leisteBricht(bar) {
  const ks = [...bar.children].filter((b) => b.offsetParent);
  if (ks.length < 2) return false;
  const t0 = ks[0].offsetTop;
  return ks.some((b) => Math.abs(b.offsetTop - t0) > 4);
}
export function leisteEinpassen(bar = document.getElementById('toolbar')) {
  if (!bar) return;
  bar.classList.remove('leiste-eng', 'leiste-knapp');
  if (leisteBricht(bar)) bar.classList.add('leiste-eng');
  if (leisteBricht(bar)) bar.classList.add('leiste-knapp');
}
