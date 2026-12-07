// Symbole der Oberfläche: eigene Strichzeichnungen im 24er-Raster (Feder auf Pergament), einmal als SVG-Sprite ins
// Dokument gelegt und über <use> überall eingesetzt. sym('gold') liefert das Symbol als HTML, in der Schriftfarbe.

const SYM_PFADE = {
  // Kopfleiste
  gold: '<ellipse cx="12" cy="6.5" rx="7" ry="3"/><path d="M5 6.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/><path d="M5 11.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  ruhm: '<path d="M12 3.2l2.7 5.4 6 .9-4.35 4.2 1 5.9L12 16.8l-5.35 2.8 1-5.9L3.3 9.5l6-.9z"/>',
  leben: '<path d="M12 20.2s-7.8-4.7-7.8-10.3A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.8 2.7c0 5.6-7.8 10.3-7.8 10.3z"/>',
  gefolge: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.4 2.7-6 6-6s6 2.6 6 6"/><path d="M15.2 4.9a3.2 3.2 0 0 1 0 6.2"/><path d="M17.3 14.3c2.2.8 3.7 2.9 3.7 5.7"/>',
  ladung: '<path d="M9 3.5h6l-1.6 3.2h-2.8z"/><path d="M10.6 6.7C6.2 8.7 4.6 12.6 5.1 16.3c.4 3 2.9 4.2 6.9 4.2s6.5-1.2 6.9-4.2c.5-3.7-1.1-7.6-5.5-9.6"/><path d="M9.5 13.2h5"/>',
  sonne: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  mond: '<path d="M19 14.6A7.6 7.6 0 1 1 9.4 5a6.1 6.1 0 0 0 9.6 9.6z"/>',
  uhr: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.3V12l3.2 2.1"/>',
  wolke: '<path d="M7 18.5a4 4 0 0 1-.4-8 5.6 5.6 0 0 1 10.7-1.4 4.3 4.3 0 0 1-.4 9.4z"/>',
  // Befehlsleiste
  auftrag: '<path d="M8 3.5h10.5v13a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-1H13v1a3 3 0 0 0 3 3"/><path d="M8 3.5a2 2 0 0 0-2 2v10"/><path d="M10 8h5.5M10 11.5h5.5"/>',
  politik: '<circle cx="12" cy="9.5" r="5.6"/><path d="M9 14.4L7.6 21l4.4-2.4 4.4 2.4-1.4-6.6"/><path d="M12 7v5M9.5 9.5h5"/>',
  karte: '<path d="M3.5 6.5l5-2 7 2.5 5-2v13l-5 2-7-2.5-5 2z"/><path d="M8.5 4.5v13M15.5 7v13"/>',
  chronik: '<path d="M4 5.5C6.5 4 9.5 4 12 5.5v14C9.5 18 6.5 18 4 19.5z"/><path d="M20 5.5C17.5 4 14.5 4 12 5.5v14c2.5-1.5 5.5-1.5 8 0z"/>',
  pferd: '<path d="M8.2 21c0-3.6 1.3-5.8 2.9-7.3l-2.6-1.1c-1.5.8-3 .6-4-.4-.6-.7-.5-1.6.2-2.1l4.8-4.6c1-1 2.6-1.5 4.1-1.3l.8-1.7 1.1 2.1c3.2 1.4 4.7 4.5 4.7 8.6V21"/><path d="M15.3 5.3c1.1 3.2 1.5 6.4 1 9.7"/><circle cx="10.8" cy="8.2" r=".7" fill="currentColor" stroke="none"/>',
  folgen: '<ellipse cx="8" cy="8.2" rx="2.6" ry="4.2"/><path d="M5.8 16h4.4"/><ellipse cx="16" cy="11.8" rx="2.6" ry="4.2"/><path d="M13.8 19.6h4.4"/>',
  halten: '<path d="M12 3l7.5 2.6v6c0 4.5-3.2 7.8-7.5 9.4-4.3-1.6-7.5-4.9-7.5-9.4v-6z"/><path d="M12 3v18"/>',
  angriff: '<path d="M5 4l9.3 9.3M19 4l-9.3 9.3"/><path d="M5 4h2.6M5 4v2.6M19 4h-2.6M19 4v2.6"/><path d="M11.6 15.8l4.4-4.4M8 11.4l4.4 4.4"/><path d="M15.3 14.7l3.2 3.2M8.7 14.7l-3.2 3.2"/><circle cx="19.3" cy="18.9" r="1.2"/><circle cx="4.7" cy="18.9" r="1.2"/>',
  rueckzug: '<path d="M19.5 19v-4.5a5.5 5.5 0 0 0-5.5-5.5H5"/><path d="M9.2 4.8L5 9l4.2 4.2"/>',
  zeitraffer: '<path d="M6.5 3h11M6.5 21h11"/><path d="M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9"/><path d="M9.6 18.4h4.8"/>',
  musik: '<path d="M9 18V5.2l11-2.2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/><path d="M9 9l11-2.2"/>',
  ton: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9a4.5 4.5 0 0 1 0 6M18.8 6.5a8 8 0 0 1 0 11"/>',
  menue: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  hilfe: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.3a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.1 1-1.1 1.8v.6"/><circle cx="12" cy="17.1" r="1" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r="1" fill="currentColor" stroke="none"/>',
  warnung: '<path d="M12 3.5l9.2 16.3H2.8z"/><path d="M12 9.8v4.8"/><circle cx="12" cy="17.2" r="1" fill="currentColor" stroke="none"/>',
  haken: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  kreuz: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  pfeil: '<path d="M4 12h15M14 7l5 5-5 5"/>',
  lupe: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
  // Reiter der Tafeln
  auge: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  markt: '<path d="M12 4v15.5M8 20.5h8M4.5 7.2h15"/><path d="M12 4.2l-1 .8M12 4.2l1 .8"/><path d="M4.5 7.2L2.2 13a2.4 2.4 0 0 0 4.6 0z"/><path d="M19.5 7.2L17.2 13a2.4 2.4 0 0 0 4.6 0z"/>',
  amboss: '<path d="M3.5 7h12.5c0 2.4 1.9 3.5 4.5 3.5v1c-3.2 0-4.8 1.4-5.8 2.5H9.3C8.3 12.9 6.9 11.6 5.8 10H3.5z"/><path d="M9.5 14l-1.6 4.5h8.2L14.5 14M6.6 20.5h10.8"/>',
  truppen: '<path d="M6 21V9M12 21V6.5M18 21V9"/><path d="M4.7 9L6 4.5 7.3 9zM10.7 6.5L12 2 13.3 6.5zM16.7 9L18 4.5 19.3 9z"/><path d="M4 15h16"/>',
  banner: '<path d="M5.5 21V3.5"/><path d="M5.5 4.2h12.5l-2.6 4 2.6 4H5.5"/>',
  wagen: '<path d="M3.5 7.5h12l-1.5 7H5z"/><path d="M15.4 9.6l5.1-2.6"/><circle cx="8.5" cy="17.4" r="3.1"/><path d="M8.5 14.3v6.2M5.4 17.4h6.2"/>',
  burg: '<path d="M3.5 20.5h17"/><path d="M5 20.5V9h2.4v2H10V9h4v2h2.6V9H19v11.5"/><path d="M10 20.5v-4a2 2 0 0 1 4 0v4"/><path d="M8.2 9V3.5l3.2 1.3-3.2 1.3"/>',
  turm: '<path d="M7 20.5V8.2h10v12.3M5 20.5h14"/><path d="M7 8.2V4.5h2V6h2V4.5h2V6h2V4.5h2v3.7"/><path d="M11 20.5V17h2v3.5M11 11.3h2"/>',
  hammer: '<path d="M12.8 3.5l7.7 7.7-2.6 2.6-7.7-7.7z"/><path d="M14.1 9.9L4.6 19.4a1.4 1.4 0 0 0 2 2l9.5-9.5"/>',
  kelch: '<path d="M7 3.5h10c0 4.6-2 7.6-5 7.6S7 8.1 7 3.5z"/><path d="M12 11.1v6.4M8.5 20.5h7M9.6 17.5h4.8"/>',
  fass: '<path d="M7 3.5h10c1.3 2.5 2 5.3 2 8.5s-.7 6-2 8.5H7c-1.3-2.5-2-5.3-2-8.5s.7-6 2-8.5z"/><path d="M5.6 8.5h12.8M5.6 15.5h12.8"/>',
  familie: '<circle cx="9" cy="13.4" r="5.1"/><circle cx="15" cy="13.4" r="5.1"/><path d="M12.9 5l1.8-1.6L16.5 5l-1.8 2.3z"/>',
  krone: '<path d="M4 17.5L3 7.5l5 4 4-6.6 4 6.6 5-4-1 10z"/><path d="M4.5 20.5h15"/>',
  wappen: '<path d="M4.5 3.5h15v7.5c0 5-3.5 8.3-7.5 9.9-4-1.6-7.5-4.9-7.5-9.9z"/><path d="M4.8 13.5L12 8l7.2 5.5"/>',
  ort: '<path d="M12 21s-6.6-6-6.6-11a6.6 6.6 0 0 1 13.2 0c0 5-6.6 11-6.6 11z"/><circle cx="12" cy="10" r="2.4"/>',
  liste: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="5" cy="6.5" r="1.1"/><circle cx="5" cy="12" r="1.1"/><circle cx="5" cy="17.5" r="1.1"/>',
  lorbeer: '<path d="M8 20.2C4.5 17.7 3.8 12.9 5.5 8.2"/><path d="M16 20.2c3.5-2.5 4.2-7.3 2.5-12"/><path d="M5.2 10.6c1.8-.2 3 .6 3.4 2M4.8 14.3c1.9-.4 3.1.4 3.7 1.7M6.6 17.6c1.6-.6 3 0 3.6 1.2M18.8 10.6c-1.8-.2-3 .6-3.4 2M19.2 14.3c-1.9-.4-3.1.4-3.7 1.7M17.4 17.6c-1.6-.6-3 0-3.6 1.2"/><path d="M5.5 8.2c.4-1.5 1.4-2.5 2.7-2.8M18.5 8.2c-.4-1.5-1.4-2.5-2.7-2.8"/>',
  zahnrad: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.6"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/>',
  feder: '<path d="M20 3.5C12.5 4.5 7.2 10 5.6 18.4"/><path d="M20 3.5c-1 6-5.4 10.4-11.8 11.9"/><path d="M4 20.5l1.6-2.1"/>',
  kerker: '<rect x="4.5" y="4" width="15" height="16.5" rx="1"/><path d="M8.5 4v16.5M12 4v16.5M15.5 4v16.5M4.5 9.5h15"/>',
  schiff: '<path d="M3 15.5h18l-2.6 4.6H5.6z"/><path d="M12 15.5V3.5"/><path d="M12 4.6l6.2 8.6H12M12 6.2L7 13.2h5"/>',
  zelt: '<path d="M3 20.5L12 4l9 16.5z"/><path d="M12 4v16.5M9.4 20.5L12 15l2.6 5.5"/>',
  sprechen: '<path d="M4 5.5h16v10.2H10.2L5.6 19.6v-3.9H4z"/>',
  // Werte und Ausrüstung
  schwert: '<path d="M18.6 3.4h2v2L9.2 16.8l-2-2z"/><path d="M5.6 13.4l5 5M7.2 16.8l-3.5 3.5"/>',
  schild: '<path d="M12 3l7.5 2.6v6c0 4.5-3.2 7.8-7.5 9.4-4.3-1.6-7.5-4.9-7.5-9.4v-6z"/><path d="M12 3v18M4.5 10.5h15"/>',
  ruestung: '<path d="M8.6 3.5L4 6.5l1.5 5.1 2.6-1.1v10h7.8v-10l2.6 1.1L20 6.5l-4.6-3c-.8 1.5-2.1 2.3-3.4 2.3S9.4 5 8.6 3.5z"/><path d="M8.1 13.5h7.8M8.1 17h7.8"/>',
  stiefel: '<path d="M8 3.5h5v9l5.9 3.5c1 .6 1.6 1.5 1.6 2.5v1.5H5v-4l3-3z"/><path d="M5 18.4h15.5"/>',
  bogen: '<path d="M5 3.5c8.6 0 15.5 6.9 15.5 15.5"/><path d="M5 3.5l15.5 15.5"/><path d="M3.5 20.5l11.6-11.6M15.1 8.9h-3.2M15.1 8.9v3.2"/>',
  stufe: '<path d="M6 13l6-6 6 6M6 19l6-6 6 6"/>',
  erfahrung: '<path d="M12 3.5l2 5.2 5.5.4-4.2 3.6 1.3 5.4L12 15.2l-4.6 2.9 1.3-5.4-4.2-3.6 5.5-.4z"/><path d="M12 20.5v.1"/>',
  // Dinge und Orte
  brief: '<rect x="3.5" y="6" width="17" height="12.5" rx="1"/><path d="M3.5 7l8.5 6.6L20.5 7"/>',
  geschenk: '<rect x="4" y="9" width="16" height="11.5" rx="1"/><path d="M3 9h18M12 9v11.5"/><path d="M12 9C10 5 6.4 5 6.9 7.5 7.2 9 12 9 12 9zM12 9c2-4 5.6-4 5.1-1.5-.3 1.5-5.1 1.5-5.1 1.5z"/>',
  feuer: '<path d="M12 3.4c1 3 4.6 4.6 4.6 9.1a4.6 4.6 0 0 1-9.2 0c0-2.5 1.5-3.6 2-5.6 1 1 1.6 2 1.6 3 1-1.5 1.5-4 1-6.5z"/><path d="M5 21l14-3.2M19 21L5 17.8"/>',
  haus: '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5v11h13v-11"/><path d="M10 20.5v-5h4v5"/>',
  kirche: '<path d="M12 2.5v4M10.3 4h3.4"/><path d="M8 20.5V10l4-3.5 4 3.5v10.5"/><path d="M4 20.5v-6l4-2.5M20 20.5v-6l-4-2.5M3 20.5h18"/><path d="M11 20.5v-3a1 1 0 0 1 2 0v3"/>',
  tor: '<path d="M4 20.5V7l2-2 2 2v13.5M16 20.5V7l2-2 2 2v13.5"/><path d="M8 20.5v-7a4 4 0 0 1 8 0v7"/><path d="M10.6 20.5v-8.6M13.4 20.5v-8.6M8 16.5h8"/>',
  holz: '<ellipse cx="17" cy="12" rx="3.2" ry="4.5"/><path d="M17 7.5H6.5c-1.9 0-3 2-3 4.5s1.1 4.5 3 4.5H17"/><path d="M17 10.6c.6 0 1 .6 1 1.4s-.4 1.4-1 1.4"/>',
  stein: '<path d="M4 15l3-7 6-2.5 6 3 1.5 6.5-5 4.5H8z"/><path d="M7 8l4 4 8.5-2.5M11 12l1 7.5"/>',
  eisen: '<path d="M3.5 16.5L6.5 10h11l3 6.5z"/><path d="M6.5 10l2-3.5h7l2 3.5"/>',
  getreide: '<path d="M12 21V8"/><path d="M12 8c-2-1-2.5-3-2-5 2 1 2.5 3 2 5zM12 8c2-1 2.5-3 2-5-2 1-2.5 3-2 5zM12 12.5c-2.5-.5-3.8-2.3-3.8-4.3 2.5.5 3.8 2.3 3.8 4.3zM12 12.5c2.5-.5 3.8-2.3 3.8-4.3-2.5.5-3.8 2.3-3.8 4.3zM12 17c-2.5-.5-3.8-2.3-3.8-4.3 2.5.5 3.8 2.3 3.8 4.3zM12 17c2.5-.5 3.8-2.3 3.8-4.3-2.5.5-3.8 2.3-3.8 4.3z"/>',
  ziel: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
  schluessel: '<circle cx="7.5" cy="12" r="4"/><path d="M11.5 12h9M17.5 12v3.5M20.5 12v2.5"/>',
  laden: '<path d="M4 20.5V4.5h11l5 5v11z"/><path d="M15 4.5v5h5"/><path d="M8 13h8M8 16.5h8"/>',
  tafel: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M3.5 8.5h17M8 4.5v4"/>',
  maus: '<rect x="6.5" y="3.5" width="11" height="17" rx="5.5"/><path d="M12 3.5v6M6.5 9.5h11"/>',
  tasten: '<rect x="2.5" y="6" width="19" height="12" rx="1.5"/><path d="M6 9.5h.1M9.5 9.5h.1M13 9.5h.1M16.5 9.5h.1M6 13h.1M18 13h.1M8.5 15.5h7"/>',
  kompass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
};

// Alle Symbole als ein unsichtbares SVG am Anfang von <body>; mehrfaches Einhängen schadet nicht
export function symSprite() {
  return `<svg id="sym-sprite" xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>${
    Object.entries(SYM_PFADE).map(([n, p]) => `<symbol id="s-${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</symbol>`).join('')
  }</defs></svg>`;
}
export function symInstall() {
  if (typeof document === 'undefined' || document.getElementById('sym-sprite')) return;
  const box = document.createElement('div');
  box.innerHTML = symSprite();
  document.body.prepend(box.firstChild);
}

export function symKnown(name) { return !!SYM_PFADE[name]; }
// Symbol als HTML; cls für Größe oder Farbe (sym-gross, sym-gold …)
export function sym(name, cls = '') {
  if (!SYM_PFADE[name]) return '';
  return `<svg class="sym${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#s-${name}"/></svg>`;
}
export const SYM_NAMEN = Object.keys(SYM_PFADE);

// Platzhalter <i data-sym="name"> im festen Gerüst (index.html) mit ihrem Symbol füllen
export function symFill(root) {
  if (typeof document === 'undefined') return;
  for (const el of (root || document).querySelectorAll('[data-sym]')) {
    if (el.dataset.symAt === el.dataset.sym) continue;
    el.innerHTML = sym(el.dataset.sym);
    el.dataset.symAt = el.dataset.sym;
  }
}
