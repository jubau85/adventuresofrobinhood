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
  naeher: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5M8 10.5h5M10.5 8v5"/>',
  weiter: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5M8 10.5h5"/>',
  hier: '<path d="M8 21V4"/><path d="M8 4l10 3-10 3"/><path d="M4 21h9"/>',
  welt: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 12v9"/>',
  schliessen: '<path d="M6 6l12 12M18 6L6 18"/>',
  stern: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/>',
  pfeil: '<path d="M12 4l7 15-7-4.5L5 19z"/>',
  bereit: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
  heilung: '<path d="M8 7h8v2c2.6 1.2 3.6 3.3 3.6 5.4 0 3.6-3.4 5.8-7.6 5.8s-7.6-2.2-7.6-5.8C4.4 12.3 5.4 10.2 8 9z"/><path d="M8 7c0-1.3 1.8-2.2 4-2.2s4 .9 4 2.2"/><path d="M12 11.5v5M9.5 14h5"/>',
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

// ---------------------------------------------------------------- Farbige Fassung (Buchmalerei)
// Tintenrand und flach aufgetragene Pigmente wie in den Handschriften: nur ein leichter Schatten nach rechts unten,
// Lichter als feine Bleiweiß-Striche. Was hier fehlt (Haken, Kreuz, Plus …), bleibt eine einfarbige Strichzeichnung.
const SYM_TINTE = '#2b1a0e';
// Je Pigment: Licht, Grundton, Schatten (eng beieinander, damit die Fläche flach wirkt); 'v' = senkrecht (Flammen)
const SYM_VERLAEUFE = {
  syG: ['#eec962', '#d6a73e', '#b8872a'],    // Blattgold
  syGd: ['#d4a24a', '#b57f2c', '#93621c'],   // Gold im Schatten
  syR: ['#c8452f', '#b2311f', '#962617'],    // Mennige/Zinnober
  syB: ['#3d62a8', '#2d4f92', '#22407a'],    // Lapis/Azurit
  syV: ['#5a9466', '#437e54', '#336843'],    // Grünspan
  syS: ['#e6e9ec', '#c3c9cf', '#9aa3ab'],    // Silber/Stahl
  sySd: ['#a8b0b8', '#87919b', '#69737d'],   // dunkler Stahl
  syW: ['#bd8450', '#a56c3a', '#87552c'],    // Holz
  syL: ['#7c5438', '#654128', '#4f311d'],    // Leder
  syP: ['#faf1dc', '#efdfb6', '#ddc590'],    // Pergament
  syPd: ['#ecd8aa', '#dcc18a', '#c3a46c'],   // Pergament im Schatten
  syK: ['#f2d2b2', '#e5bb93', '#cfa077'],    // Haut
  sySack: ['#d9b984', '#c29960', '#a37c48'], // Sackleinen
  syGlas: ['#eaf4f8', '#d2e6ef', '#b3d2e0'], // Glas
  syWand: ['#f5e9cf', '#e6d2a6', '#cdb488'], // Lehmwand
  syStein: ['#e2dccf', '#cac1b0', '#aca290'],// Kalkstein
  syF: ['#c33e1f', '#e2802a', '#f1c656', 'v'], // Flamme: Spitze rot, unten hell
};
// Umrisse, an denen Füllungen enden (Wappenschild)
const SYM_KLIPS = {
  syKWappen: 'M4.5 3.5h15v7.5c0 5-3.5 8.3-7.5 9.9-4-1.6-7.5-4.9-7.5-9.9z',
  syKSchild: 'M12 2.8l7.8 2.7v6.2c0 4.6-3.3 8-7.8 9.6-4.5-1.6-7.8-5-7.8-9.6V5.5z',
};
function symFarbDefs() {
  return Object.entries(SYM_VERLAEUFE).map(([id, [a, b, c, v]]) =>
    `<linearGradient id="${id}" ${v ? 'x1="0" y1="0" x2="0" y2="1"' : 'x1="0.15" y1="0.05" x2="0.85" y2="0.95"'}><stop offset="0" stop-color="${a}"/><stop offset="0.55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('') +
    Object.entries(SYM_KLIPS).map(([id, d]) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`).join('');
}

// Licht: feiner Bleiweiß-Strich statt Glanz (schmaler und matter als ein Glanzlicht)
const symGlanz = (d, w = 1.1, o = 0.7) => `<path d="${d}" fill="none" stroke="#fffaf0" stroke-opacity="${(o * 0.5).toFixed(2)}" stroke-width="${(w * 0.6).toFixed(2)}"/>`;
// Dicker Strich mit Tintenrand (Bogen, Ringe, Stäbe): erst Tinte, darüber die Farbe
const symZug = (d, farbe, w = 2) => `<path d="${d}" fill="none" stroke="${SYM_TINTE}" stroke-width="${(w + 1.3).toFixed(2)}"/><path d="${d}" fill="none" stroke="${farbe}" stroke-width="${w}"/>`;
function symStrahlen(cx, cy, r0, r1, n, breite) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const p = (r, w) => [cx + Math.cos(a + w) * r, cy + Math.sin(a + w) * r].map(v => v.toFixed(2)).join(' ');
    s += `M${p(r0, -breite)}L${p(r1, 0)}L${p(r0, breite)}z`;
  }
  return s;
}
// Zahnrad als ein Umriss: n Zähne zwischen Innen- und Außenradius
function symZahnrad(cx, cy, r0, r1, n) {
  const pt = (r, a) => `${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, s = Math.PI / n;
    d += `${i ? 'L' : 'M'}${pt(r0, a - s * 0.62)}L${pt(r1, a - s * 0.36)}L${pt(r1, a + s * 0.36)}L${pt(r0, a + s * 0.62)}`;
  }
  return `${d}z`;
}
function symMuenze(y) {
  return `<path d="M5 ${y}v2.6a7 2.5 0 0 0 14 0v-2.6z" fill="url(#syGd)"/><ellipse cx="12" cy="${y}" rx="7" ry="2.5" fill="url(#syG)"/>`;
}
// Lorbeerblatt, mittig um (0,0), nach oben zeigend
const symBlatt = (x, y, a, s = 1) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0-2.3C1.2-1.2 1.2 1.2 0 2.3-1.2 1.2-1.2-1.2 0-2.3z" fill="url(#syV)"/>`;
// Ein gekreuztes Schwert (Spitze oben links); das zweite ist gespiegelt
const symKlinge = '<path d="M3.4 3.4l2.2.8 9.8 9.8-1.4 1.4-9.8-9.8z" fill="url(#syS)"/><path d="M5.2 5.2l8.6 8.6" stroke="#8a96a3" stroke-width=".6"/>' +
  '<path d="M15.4 15.4l3.3 3.3" stroke="#5f3518" stroke-width="2"/><rect x="-3.1" y="-.8" width="6.2" height="1.6" rx=".6" transform="translate(14.7 14.7) rotate(-45)" fill="url(#syG)"/>' +
  '<circle cx="19.4" cy="19.4" r="1.25" fill="url(#syG)"/>';

const SYM_FARBIG = {
  // ---- Kopfleiste
  gold: symMuenze(15.4) + symMuenze(10.8) + symMuenze(6.2) +
    '<ellipse cx="12" cy="6.2" rx="4.3" ry="1.3" fill="none" stroke="#a5651a" stroke-width=".8"/>' + symGlanz('M7.2 6.5c1.2-1 3-1.4 4.9-1.4', 0.9, 0.85),
  ruhm: '<path d="M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.85l-5.5 2.9 1.05-6.12L3.1 9.3l6.15-.9z" fill="url(#syG)"/>' +
    '<path d="M12 12.1L12 2.8 14.75 8.4zM12 12.1L20.9 9.3 16.45 13.63zM12 12.1L17.5 19.75 12 16.85zM12 12.1L6.5 19.75 7.55 13.63zM12 12.1L3.1 9.3 9.25 8.4z" fill="#7a4a10" fill-opacity=".3" stroke="none"/>' +
    symGlanz('M10.6 7.4l1.3-2.6', 1, 0.8),
  leben: '<path d="M12 20.4s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7.1a4.5 4.5 0 0 1 8 2.8c0 5.7-8 10.5-8 10.5z" fill="url(#syR)"/>' +
    '<ellipse cx="8" cy="10.2" rx="1.8" ry="1.1" transform="rotate(-35 8 10.2)" fill="#fff" fill-opacity=".6" stroke="none"/>',
  gefolge: '<circle cx="15.6" cy="7.4" r="2.7" fill="url(#syK)"/><path d="M10.6 19.6c0-3.6 2.2-6.3 5-6.3s5 2.7 5 6.3z" fill="url(#syB)"/>' +
    '<circle cx="9" cy="8.8" r="3.1" fill="url(#syK)"/><path d="M3.4 21c0-4 2.5-7.1 5.6-7.1s5.6 3.1 5.6 7.1z" fill="url(#syR)"/>' +
    symGlanz('M5.4 18c.2-1.3.8-2.4 1.6-3.1', 0.9, 0.55),
  ladung: '<path d="M10.3 6.8C6 8.7 4.4 12.6 4.9 16.3c.4 3.1 3 4.3 7.1 4.3s6.7-1.2 7.1-4.3c.5-3.7-1.1-7.6-5.4-9.5z" fill="url(#sySack)"/>' +
    '<path d="M8.6 3.4h6.8l-1.7 3.4h-3.4z" fill="url(#sySack)"/><path d="M9.4 6.9h5.2" stroke="#9a2a1d" stroke-width="1.7"/>' +
    '<path d="M9.8 13.5h4.4M12 11.3v4.4" stroke="#7d5630" stroke-width=".9"/>' + symGlanz('M7.9 11c-1 1.3-1.5 2.9-1.4 4.6', 1, 0.5),
  sonne: `<path d="${symStrahlen(12, 12, 6, 10.4, 8, 0.32)}" fill="url(#syG)"/><circle cx="12" cy="12" r="5" fill="url(#syG)"/>` + symGlanz('M9.4 10.4a3 3 0 0 1 2-1.8', 1, 0.8),
  mond: '<path d="M19 14.6A7.6 7.6 0 1 1 9.4 5a6.1 6.1 0 0 0 9.6 9.6z" fill="url(#syP)"/>' +
    '<circle cx="8.2" cy="14.4" r="1.1" fill="#c9a463" fill-opacity=".55" stroke="none"/><circle cx="11.6" cy="17.4" r=".8" fill="#c9a463" fill-opacity=".55" stroke="none"/>' +
    symGlanz('M6.4 9.6a6 6 0 0 1 2-3', 1, 0.8),
  uhr: '<circle cx="12" cy="12" r="9" fill="url(#syG)"/><circle cx="12" cy="12" r="7" fill="url(#syP)"/>' +
    `<path d="M12 5.8v1.3M12 16.9v1.3M5.8 12h1.3M16.9 12h1.3" stroke="#7a5530" stroke-width="1"/><path d="M12 8.2V12l2.8 1.9" stroke="${SYM_TINTE}" stroke-width="1.5"/>`,
  wolke: '<path d="M7 18.6a4.1 4.1 0 0 1-.4-8.1 5.7 5.7 0 0 1 10.9-1.4 4.4 4.4 0 0 1-.4 9.5z" fill="url(#syGlas)"/>' +
    '<path d="M8.2 18.6c4.4 0 7.6 0 9.2-.1" stroke="#94bfd6" stroke-width=".8"/>' + symGlanz('M8.4 10.4a4.4 4.4 0 0 1 3.6-3', 1.1, 0.9),
  // ---- Befehlsleiste
  auftrag: '<rect x="6" y="4.4" width="12" height="14" fill="url(#syP)"/>' +
    '<rect x="4.6" y="2.8" width="14.8" height="3.2" rx="1.6" fill="url(#syPd)"/><rect x="4.6" y="17" width="14.8" height="3.2" rx="1.6" fill="url(#syPd)"/>' +
    '<path d="M8.4 8.8h7.2M8.4 11.3h7.2M8.4 13.8h3.6" stroke="#8a6a44" stroke-width="1"/>' +
    '<path d="M14.2 18.3l-.9 3.4 2.1-1.1 2.1 1.1-.9-3.4" fill="url(#syB)"/><circle cx="15.4" cy="16.4" r="2.7" fill="url(#syR)"/>' + symGlanz('M14.3 15.3a1.6 1.6 0 0 1 1.2-.7', 0.9, 0.7),
  politik: '<path d="M8.4 13.2L6.6 21.3l3.2-1.5 2.2 1.9 2.2-1.9 3.2 1.5-1.8-8.1z" fill="url(#syB)"/>' +
    '<circle cx="12" cy="9.4" r="6.4" fill="url(#syG)"/><circle cx="12" cy="9.4" r="4" fill="url(#syR)"/>' +
    '<path d="M12 6.6v5.6M9.2 9.4h5.6" stroke="#fde89a" stroke-width="1.4"/>' + symGlanz('M7.9 7.4a4.6 4.6 0 0 1 2.4-2.5', 1, 0.8),
  karte: '<path d="M3.4 6.6l5.1-2.1v13l-5.1 2.1z" fill="url(#syP)"/><path d="M8.5 4.5l7 2.5v13l-7-2.5z" fill="url(#syPd)"/><path d="M15.5 7l5.1-2.1v13l-5.1 2.1z" fill="url(#syP)"/>' +
    '<path d="M10 9.2c1.4-.6 3-.1 3.6 1.1-.7 1.3-2.5 1.6-3.6.7z" fill="#5a9a4a" stroke="none"/>' +
    '<path d="M4.2 12.6c1.6-.4 2.6.6 4.3.2M15.5 14.6c1.6-.5 3.2.4 4.9-.4" stroke="#3d6fbf" stroke-width="1.1" fill="none"/>' +
    '<path d="M5.6 17.2c3.2-1.4 6.6-4.1 12.6-6.6" stroke="#b8321f" stroke-width="1.2" stroke-dasharray="1.6 1.3" fill="none"/><path d="M17.3 9.2l1.8 1.8M19.1 9.2l-1.8 1.8" stroke="#b8321f" stroke-width="1.1"/>',
  chronik: '<path d="M2.6 6.8v13.3c3.2-1.3 6.3-1.1 9.4.7 3.1-1.8 6.2-2 9.4-.7V6.8z" fill="url(#syL)"/>' +
    '<path d="M3.9 5.4c2.7-1.4 5.5-1.3 8.1.3v13.8c-2.6-1.4-5.4-1.5-8.1-.3z" fill="url(#syP)"/><path d="M20.1 5.4c-2.7-1.4-5.5-1.3-8.1.3v13.8c2.6-1.4 5.4-1.5 8.1-.3z" fill="url(#syPd)"/>' +
    '<path d="M5.9 8.6c1.5-.5 3-.4 4.3.2M5.9 11.1c1.5-.5 3-.4 4.3.2M5.9 13.6c1.5-.5 3-.4 4.3.2M13.8 11.1c1.3-.6 2.8-.7 4.3-.2M13.8 13.6c1.3-.6 2.8-.7 4.3-.2" stroke="#8a6a44" stroke-width=".9" fill="none"/>' +
    '<path d="M15.2 5v5.8l1.1-1 1.1 1V5.1" fill="url(#syR)" stroke-width=".9"/>',
  pferd: '<path d="M8.2 21c0-3.6 1.3-5.8 2.9-7.3l-2.6-1.1c-1.5.8-3 .6-4-.4-.6-.7-.5-1.6.2-2.1l4.8-4.6c1-1 2.6-1.5 4.1-1.3l.8-1.7 1.1 2.1c3.2 1.4 4.7 4.5 4.7 8.6V21z" fill="url(#syW)"/>' +
    '<path d="M14.9 4.6c3 1.3 4.9 4.3 4.9 8.7v3.4l-2.6-1.6c.7-3.7.1-7.2-2.3-10.5z" fill="url(#syL)"/>' +
    '<path d="M5.6 10.6l5.2 2.6M10.4 7.4l.4 5.8" stroke="#b8321f" stroke-width="1.2" fill="none"/>' +
    `<circle cx="10.9" cy="8.3" r=".9" fill="${SYM_TINTE}" stroke="none"/>` + symGlanz('M9.8 6.1c1-.9 2.3-1.3 3.6-1.2', 1, 0.6),
  folgen: '<ellipse cx="8" cy="8.2" rx="2.7" ry="4.3" fill="url(#syW)"/><path d="M5.7 14.6h4.6v2.2a2.3 2.3 0 0 1-4.6 0z" fill="url(#syW)"/>' +
    '<ellipse cx="16" cy="10.4" rx="2.7" ry="4.3" fill="url(#syL)"/><path d="M13.7 16.8h4.6V19a2.3 2.3 0 0 1-4.6 0z" fill="url(#syL)"/>' + symGlanz('M6.7 6.4c.3-1 .8-1.6 1.4-1.8', 0.9, 0.6),
  halten: '<path d="M12 3L4.5 5.6v6c0 4.5 3.2 7.8 7.5 9.4z" fill="url(#syB)"/><path d="M12 3l7.5 2.6v6c0 4.5-3.2 7.8-7.5 9.4z" fill="url(#syP)"/>' +
    '<circle cx="12" cy="11.4" r="2.2" fill="url(#syG)"/>' + symGlanz('M6.2 7.2v4', 1, 0.55),
  angriff: `<g transform="matrix(-1 0 0 1 24 0)">${symKlinge}</g>${symKlinge}` + symGlanz('M6.2 5.6l3.6 3.6', 0.7, 0.9),
  rueckzug: symZug('M19.4 19.6v-5a5.4 5.4 0 0 0-5.4-5.4H6.8', 'url(#syB)', 2.4) + `<path d="M9.8 4.6L4.4 9.2l5.4 4.6z" fill="url(#syB)"/>`,
  zeitraffer: '<path d="M7.4 4.4c0 5 4.4 6 4.4 7.6s-4.4 2.6-4.4 7.6h9.2c0-5-4.4-6-4.4-7.6s4.4-2.6 4.4-7.6z" fill="url(#syGlas)"/>' +
    '<path d="M9 7.6h6c-.7 1.6-2.2 2.5-3 3.2-.8-.7-2.3-1.6-3-3.2z" fill="url(#syG)" stroke="none"/><path d="M8.4 19.4c.6-2 2.2-3.3 3.6-3.7 1.4.4 3 1.7 3.6 3.7z" fill="url(#syG)" stroke="none"/>' +
    '<path d="M12 11.2v4.4" stroke="#d99a2b" stroke-width=".8"/>' +
    '<rect x="5.4" y="2.4" width="13.2" height="2.2" rx=".9" fill="url(#syW)"/><rect x="5.4" y="19.4" width="13.2" height="2.2" rx=".9" fill="url(#syW)"/>' +
    '<path d="M6.6 4.6v14.8M17.4 4.6v14.8" stroke="#5f3518" stroke-width="1.2"/>' + symGlanz('M9.2 5.6c.2 1.4.9 2.4 1.7 3.1', 0.9, 0.9),
  musik: '<path d="M13.4 8.9l5.8-5.9 1.7 1.7-5.9 5.8z" fill="url(#syW)"/><path d="M18.4 2.3l3.2 3.2-1.2 1.2-3.2-3.2z" fill="url(#syL)"/>' +
    '<path d="M13 9.1c-4.7-1.6-9.1 1.6-9.4 6.2-.2 3.3 2.2 5.7 5.5 5.6 4.7-.2 7.7-4.7 6.2-9.4z" fill="url(#syW)"/>' +
    `<circle cx="10" cy="14.2" r="1.8" fill="${SYM_TINTE}" stroke="none"/><path d="M7.6 17.6l12-12.6" stroke="#f6e7c1" stroke-width=".55"/>` +
    `<path d="M6.4 16.5l1.8 1.8" stroke="${SYM_TINTE}" stroke-width="1.3"/>` + symGlanz('M6 12c.8-1.2 2-2 3.4-2.2', 1, 0.6),
  ton: '<path d="M3.4 9h4.4v6H3.4z" fill="url(#syL)"/><path d="M7.8 9l5.6-4.4v14.8L7.8 15z" fill="url(#syG)"/>' +
    '<path d="M16.4 9a4.4 4.4 0 0 1 0 6M18.8 6.4a8 8 0 0 1 0 11.2" stroke="#3d6fbf" stroke-width="1.7" fill="none"/>' + symGlanz('M9 9.4l3-2.4', 0.9, 0.7),
  menue: '<rect x="3.6" y="5" width="16.8" height="3" rx="1.5" fill="url(#syG)"/><rect x="3.6" y="10.5" width="16.8" height="3" rx="1.5" fill="url(#syG)"/><rect x="3.6" y="16" width="16.8" height="3" rx="1.5" fill="url(#syG)"/>',
  hilfe: '<circle cx="12" cy="12" r="9" fill="url(#syB)"/><path d="M9.4 9.4a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.1 1-1.1 1.8v.5" stroke="#fff" stroke-width="2" fill="none"/>' +
    '<circle cx="12" cy="17" r="1.2" fill="#fff" stroke="none"/>' + symGlanz('M6.2 9.4a6.4 6.4 0 0 1 3-3.6', 1.1, 0.55),
  info: '<circle cx="12" cy="12" r="9" fill="url(#syB)"/><path d="M12 11v5.8" stroke="#fff" stroke-width="2.2"/><circle cx="12" cy="7.6" r="1.3" fill="#fff" stroke="none"/>' + symGlanz('M6.2 9.4a6.4 6.4 0 0 1 3-3.6', 1.1, 0.55),
  warnung: `<path d="M12 3l9.6 17H2.4z" fill="url(#syG)"/><path d="M12 9.2v5.2" stroke="${SYM_TINTE}" stroke-width="2.1"/><circle cx="12" cy="17.1" r="1.2" fill="${SYM_TINTE}" stroke="none"/>`,
  lupe: '<circle cx="10.4" cy="10.4" r="6" fill="url(#syGlas)"/>' + symZug('M10.4 4.4a6 6 0 1 1 0 12 6 6 0 1 1 0-12z', 'url(#syG)', 1.8) +
    '<rect x="-1.3" y=".6" width="2.6" height="7.4" rx="1.1" transform="translate(14.6 14.6) rotate(-45)" fill="url(#syW)"/>' + symGlanz('M7 9.2a3.8 3.8 0 0 1 2.4-2.6', 1.2, 0.9),
  // ---- Reiter der Tafeln
  auge: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="url(#syP)"/>' +
    `<circle cx="12" cy="12" r="3.6" fill="url(#syB)"/><circle cx="12" cy="12" r="1.6" fill="${SYM_TINTE}" stroke="none"/><circle cx="10.8" cy="10.8" r=".8" fill="#fff" stroke="none"/>`,
  markt: '<path d="M7.4 21c0-1.6 2-2.5 4.6-2.5s4.6.9 4.6 2.5z" fill="url(#syW)"/><rect x="11.2" y="5" width="1.6" height="14" fill="url(#syW)"/>' +
    '<path d="M5 6.7L2.7 12.7M5 6.7l2.3 6M19 6.7l-2.3 6M19 6.7l2.3 6" stroke="#7a5530" stroke-width=".7" fill="none"/>' +
    '<rect x="3.4" y="5.1" width="17.2" height="1.6" rx=".8" fill="url(#syG)"/><circle cx="12" cy="4.1" r="1.4" fill="url(#syG)"/>' +
    '<path d="M2 12.7h6a3 2.4 0 0 1-6 0zM16 12.7h6a3 2.4 0 0 1-6 0z" fill="url(#syG)"/>',
  amboss: '<path d="M3.4 7h12.6c0 2.4 1.9 3.5 4.6 3.5v1.1c-3.2 0-4.9 1.4-5.9 2.5H9.3C8.3 13 6.9 11.7 5.8 10.1H3.4z" fill="url(#sySd)"/>' +
    '<path d="M9.4 14.1l-1.6 4.5h8.4l-1.6-4.5z" fill="url(#sySd)"/><rect x="6.4" y="18.6" width="11.2" height="2.2" rx=".6" fill="url(#syW)"/>' +
    symGlanz('M4.4 8.1h10.4', 0.9, 0.65) + '<circle cx="18.6" cy="5" r="1" fill="#f3a63a" stroke="none"/><circle cx="20.6" cy="7.2" r=".7" fill="#f6c25a" stroke="none"/>',
  truppen: '<rect x="5.1" y="9" width="1.9" height="12.4" rx=".5" fill="url(#syW)" stroke-width=".9"/><rect x="11.05" y="6.4" width="1.9" height="15" rx=".5" fill="url(#syW)" stroke-width=".9"/><rect x="17" y="9" width="1.9" height="12.4" rx=".5" fill="url(#syW)" stroke-width=".9"/>' +
    '<path d="M4.3 9.4L6.05 3.4 7.8 9.4zM10.25 6.8L12 .8l1.75 6zM16.2 9.4l1.75-6 1.75 6z" fill="url(#syS)"/>' +
    '<path d="M12.95 7.6l5.6 1.9-5.6 1.9z" fill="url(#syR)" stroke-width=".9"/><path d="M4 15.2h16" stroke="#5f3518" stroke-width="1.2"/>',
  banner: '<rect x="4.7" y="3" width="1.6" height="18.4" rx=".6" fill="url(#syW)"/><circle cx="5.5" cy="2.6" r="1.2" fill="url(#syG)"/>' +
    '<path d="M6.3 4.2h12.2l-2.7 4.1 2.7 4.1H6.3z" fill="url(#syR)"/><path d="M6.8 8.3h8.6" stroke="#f1c24e" stroke-width="1.5"/>' + symGlanz('M7.4 5.6h6', 0.9, 0.55),
  wagen: '<path d="M3.2 7.4h12.6l-1.5 7.2H4.7z" fill="url(#syW)"/><path d="M15.4 9.5l5.3-2.7" stroke="#5f3518" stroke-width="1.6"/>' +
    '<path d="M5.4 9.8h8.8M5.9 12.2h8" stroke="#5f3518" stroke-width=".8"/>' +
    '<circle cx="8.6" cy="17.4" r="3.4" fill="url(#syW)"/><circle cx="8.6" cy="17.4" r="2.1" fill="#f0d29c"/><path d="M8.6 14.1v6.6M5.3 17.4h6.6" stroke="#2e1a0e" stroke-width=".9"/><circle cx="8.6" cy="17.4" r=".8" fill="url(#sySd)"/>',
  burg: '<path d="M4.6 20.6V9h2.6v2h2.4V9h4.8v2h2.4V9h2.6v11.6z" fill="url(#syStein)"/><path d="M4.6 14.4h14.8M8 14.4v3M16 14.4v3M12 11v3.4" stroke="#8c8270" stroke-width=".7"/>' +
    `<path d="M10 20.6v-4a2 2 0 0 1 4 0v4z" fill="url(#syL)"/><path d="M8 9V3.3" stroke="${SYM_TINTE}" stroke-width="1.1"/><path d="M8 3.4l4.4 1.6L8 6.6z" fill="url(#syR)"/>` +
    `<path d="M3 20.6h18" stroke="${SYM_TINTE}" stroke-width="1.3"/>` + symGlanz('M5.6 12.2v6.4', 0.9, 0.45),
  turm: '<path d="M7 20.5V4.5h2V6h2V4.5h2V6h2V4.5h2v16z" fill="url(#syStein)"/><path d="M7 8.2h10M7 13.6h10M10 8.2v5.4M14 13.6v3.6" stroke="#8c8270" stroke-width=".7"/>' +
    `<path d="M11 20.5V17.2a1 1 0 0 1 2 0v3.3z" fill="url(#syL)"/><path d="M12 10.2v1.8" stroke="${SYM_TINTE}" stroke-width="1.4"/>` +
    `<path d="M5 20.5h14" stroke="${SYM_TINTE}" stroke-width="1.3"/>` + symGlanz('M8 9.4v9', 0.9, 0.45),
  hammer: '<path d="M14.1 9.9L4.6 19.4a1.4 1.4 0 0 0 2 2l9.5-9.5z" fill="url(#syW)"/><path d="M12.8 3.5l7.7 7.7-2.6 2.6-7.7-7.7z" fill="url(#sySd)"/>' + symGlanz('M12.9 5.2l5.2 5.2', 0.9, 0.6),
  kelch: '<path d="M8.4 20.6c0-1.8 1.6-3.2 3.6-3.2s3.6 1.4 3.6 3.2z" fill="url(#syG)"/><path d="M11.2 11h1.6v6.6h-1.6z" fill="url(#syGd)"/>' +
    '<ellipse cx="12" cy="14.2" rx="1.7" ry="1" fill="url(#syG)"/><path d="M6.8 3.4h10.4c0 4.8-2.1 7.8-5.2 7.8S6.8 8.2 6.8 3.4z" fill="url(#syG)"/>' +
    '<circle cx="12" cy="6.8" r="1.3" fill="url(#syR)"/>' + symGlanz('M8.6 4.6c.2 1.8.8 3.2 1.8 4.2', 1, 0.8),
  fass: '<path d="M7 3.5h10c1.3 2.5 2 5.3 2 8.5s-.7 6-2 8.5H7c-1.3-2.5-2-5.3-2-8.5s.7-6 2-8.5z" fill="url(#syW)"/>' +
    '<path d="M10 3.6c-.6 2.6-.9 5.4-.9 8.4s.3 5.8.9 8.4M14 3.6c.6 2.6.9 5.4.9 8.4s-.3 5.8-.9 8.4" stroke="#5f3518" stroke-width=".7" fill="none"/>' +
    symZug('M5.7 8.4h12.6', '#9aa5b0', 1.3) + symZug('M5.7 15.6h12.6', '#9aa5b0', 1.3) + symGlanz('M7.2 10.4v3.6', 1, 0.5),
  familie: symZug('M9 8.8a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 1 1 0-9.2z', 'url(#syG)', 1.9) + symZug('M15 8.8a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 1 1 0-9.2z', 'url(#syG)', 1.9) +
    symZug('M10.57 9.08A4.6 4.6 0 0 1 12.98 11.1', '#e2a93a', 1.9) + '<path d="M13.3 7.5l1.7-1.8 1.7 1.8-1.7 2z" fill="url(#syB)"/>',
  krone: '<path d="M4 17.6L3 7.4l5 4.2 4-6.8 4 6.8 5-4.2-1 10.2z" fill="url(#syG)"/><rect x="4" y="17.6" width="16" height="2.8" rx=".6" fill="url(#syGd)"/>' +
    '<circle cx="12" cy="13.4" r="1.3" fill="url(#syR)"/><circle cx="7.6" cy="14.6" r="1" fill="url(#syB)"/><circle cx="16.4" cy="14.6" r="1" fill="url(#syV)"/>',
  wappen: '<path d="M4.5 3.5h15v7.5c0 5-3.5 8.3-7.5 9.9-4-1.6-7.5-4.9-7.5-9.9z" fill="url(#syR)"/>' +
    `<g clip-path="url(#syKWappen)"><path d="M3.6 14.4L12 8l8.4 6.4" stroke="${SYM_TINTE}" stroke-width="4.4" fill="none" stroke-linecap="butt"/><path d="M3.6 14.4L12 8l8.4 6.4" stroke="#f1c24e" stroke-width="2.6" fill="none" stroke-linecap="butt"/></g>` +
    '<path d="M4.5 3.5h15v7.5c0 5-3.5 8.3-7.5 9.9-4-1.6-7.5-4.9-7.5-9.9z" fill="none"/>' + symGlanz('M6.4 5.4v4.4', 1, 0.5),
  ort: '<path d="M12 21.6s-6.8-6.2-6.8-11.4a6.8 6.8 0 0 1 13.6 0c0 5.2-6.8 11.4-6.8 11.4z" fill="url(#syR)"/><circle cx="12" cy="10.2" r="2.6" fill="url(#syP)"/>' + symGlanz('M7.6 8.6a4.8 4.8 0 0 1 2.4-3', 1.1, 0.6),
  lorbeer: '<g stroke-width=".8">' +
    '<path d="M8 20.2C4.5 17.7 3.8 12.9 5.5 8.2" stroke="#4f7a2f" stroke-width="1.1" fill="none"/>' +
    symBlatt(5.4, 18.4, -70) + symBlatt(4, 15.6, -45) + symBlatt(3.5, 12.6, -25) + symBlatt(3.9, 9.6, -10) + symBlatt(5.8, 6.6, 15, 0.9) +
    symBlatt(7.4, 15.4, 30, 0.8) + symBlatt(6.6, 11.2, 35, 0.75) +
    '<g transform="matrix(-1 0 0 1 24 0)"><path d="M8 20.2C4.5 17.7 3.8 12.9 5.5 8.2" stroke="#4f7a2f" stroke-width="1.1" fill="none"/>' +
    symBlatt(5.4, 18.4, -70) + symBlatt(4, 15.6, -45) + symBlatt(3.5, 12.6, -25) + symBlatt(3.9, 9.6, -10) + symBlatt(5.8, 6.6, 15, 0.9) +
    symBlatt(7.4, 15.4, 30, 0.8) + symBlatt(6.6, 11.2, 35, 0.75) + '</g></g>' +
    '<path d="M9.4 19.2l2.6 1.6 2.6-1.6v2.8L12 20.8 9.4 22z" fill="url(#syR)"/>',
  zahnrad: `<path d="${symZahnrad(12, 12, 6.9, 9.4, 8)}" fill="url(#syS)"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#66737f" stroke-width=".8"/>` +
    '<circle cx="12" cy="12" r="2.3" fill="#3a2414"/>' + symGlanz('M6.6 9.4a6 6 0 0 1 2.6-3', 1, 0.8),
  feder: '<path d="M20.4 3.2C13.8 3.6 8.4 8.8 6.1 16.9c5.6-1 11.4-5.8 14.3-13.7z" fill="url(#syP)"/>' +
    '<path d="M20.2 3.4C14.6 7.8 9.8 12.6 5.6 18.4" stroke="#8a6a44" stroke-width=".9" fill="none"/>' +
    '<path d="M16.6 5.6l-1.4-1M13.6 8.6l-1.8-.8M10.8 11.8l-1.9-.5M17.8 8.4l1.2.2M15 11.6l1.6.1" stroke="#c9a463" stroke-width=".7" fill="none"/>' +
    `<path d="M5.9 18l-2.3 3" stroke="${SYM_TINTE}" stroke-width="1.6"/><circle cx="3.4" cy="21.3" r=".9" fill="#1d3a78" stroke="none"/>`,
  kerker: '<rect x="4.2" y="3.6" width="15.6" height="17.2" rx="1" fill="url(#syStein)"/><rect x="6.4" y="5.8" width="11.2" height="12.8" fill="#2e1a0e"/>' +
    symZug('M9.2 5.8v12.8M12 5.8v12.8M14.8 5.8v12.8', '#a3adb7', 1.2) + symZug('M6.4 10.6h11.2', '#a3adb7', 1.2) +
    '<path d="M4.2 3.6h15.6v17.2H4.2zM6.4 5.8h11.2v12.8H6.4z" fill="none"/>',
  schiff: '<rect x="11.4" y="2.4" width="1.2" height="13.4" fill="url(#syW)"/><path d="M12 2.5l3.2 1.1L12 4.7z" fill="url(#syR)"/>' +
    '<path d="M6.4 5.4h11.2c.5 2.8.5 5.6 0 8.2H6.4c-.5-2.6-.5-5.4 0-8.2z" fill="url(#syP)"/>' +
    '<path d="M9.4 5.5c.4 2.7.4 5.4 0 8M14.6 5.5c.4 2.7.4 5.4 0 8" stroke="#c9392b" stroke-width="1.8" fill="none"/><path d="M5.8 5.4h12.4" stroke="#5f3518" stroke-width="1.3"/>' +
    '<path d="M2.8 15.4h18.4l-2.6 4.6H5.4z" fill="url(#syW)"/><path d="M4.2 17.4h15.6" stroke="#5f3518" stroke-width=".7"/>' +
    '<path d="M2.6 21.8c1.4-.8 2.6-.8 4 0s2.6.8 4 0 2.6-.8 4 0 2.6.8 4 0 1.6-.6 2.8-.2" stroke="#3d6fbf" stroke-width="1.1" fill="none"/>',
  zelt: `<path d="M12 4.2V1.4" stroke="${SYM_TINTE}" stroke-width="1.1"/><path d="M12 1.5l3.2 1.1L12 3.7z" fill="url(#syB)"/>` +
    '<path d="M3 20.5L12 4l9 16.5z" fill="url(#syP)"/><path d="M12 4L5.8 20.5h3.1zM12 4l6.2 16.5h-3.1z" fill="url(#syR)" stroke-width=".8"/>' +
    `<path d="M9.6 20.5L12 14.8l2.4 5.7z" fill="#2e1a0e"/><path d="M1.8 20.6h20.4" stroke="#5f3518" stroke-width="1.3"/>`,
  sprechen: '<path d="M5.6 4.4h12.8a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2h-8l-4.8 4v-4a2 2 0 0 1-2-2V6.4a2 2 0 0 1 2-2z" fill="url(#syP)"/>' +
    '<circle cx="8.4" cy="10.2" r="1.2" fill="url(#syB)"/><circle cx="12" cy="10.2" r="1.2" fill="url(#syB)"/><circle cx="15.6" cy="10.2" r="1.2" fill="url(#syB)"/>' + symGlanz('M5.4 7.4c.2-.8.6-1.2 1.4-1.3', 0.9, 0.9),
  // ---- Werte und Ausrüstung
  schwert: '<path d="M18.6 3.2h2.2v2.2L9.4 16.8l-2.2-2.2z" fill="url(#syS)"/><path d="M5.2 13.2l5.6 5.6-1.3 1.3-5.6-5.6z" fill="url(#syG)"/>' +
    '<path d="M7.3 17.1l-3.6 3.6" stroke="#5f3518" stroke-width="2.2"/><circle cx="3.4" cy="21" r="1.2" fill="url(#syG)"/>' + symGlanz('M17.6 5.2l-7.4 7.4', 0.8, 0.9),
  schild: '<path d="M12 2.8l7.8 2.7v6.2c0 4.6-3.3 8-7.8 9.6-4.5-1.6-7.8-5-7.8-9.6V5.5z" fill="url(#syB)"/>' +
    '<g clip-path="url(#syKSchild)"><path d="M12 1v22M2 10.4h20" stroke="#f1c24e" stroke-width="2.4" fill="none" stroke-linecap="butt"/></g>' +
    '<path d="M12 2.8l7.8 2.7v6.2c0 4.6-3.3 8-7.8 9.6-4.5-1.6-7.8-5-7.8-9.6V5.5z" fill="none"/>',
  ruestung: '<path d="M8.6 3.5L4 6.5l1.5 5.1 2.6-1.1v10h7.8v-10l2.6 1.1L20 6.5l-4.6-3c-.8 1.5-2.1 2.3-3.4 2.3S9.4 5 8.6 3.5z" fill="url(#syS)"/>' +
    '<path d="M8.1 10.6h7.8M8.1 13h7.8M8.1 17.6h7.8M5.2 8.6l2.4-.9M18.8 8.6l-2.4-.9" stroke="#8a96a3" stroke-width=".6" stroke-dasharray=".9 .7" fill="none"/>' +
    symZug('M8.1 15.3h7.8', '#e6ad3a', 1.3) + '<path d="M8.6 3.5c.8 1.5 2.1 2.3 3.4 2.3s2.6-.8 3.4-2.3" stroke="#b87a22" stroke-width="1.2" fill="none"/>',
  stiefel: '<path d="M8 3.6h5v9l5.9 3.5c1 .6 1.6 1.5 1.6 2.5v.9H5v-3.4l3-3z" fill="url(#syW)"/><path d="M5 19.5h15.5v1.4H5z" fill="url(#syL)"/>' +
    '<path d="M7.6 3.2h5.8v2.4H7.6z" fill="url(#syL)"/><path d="M5 16.8H3.4" stroke="#b87a22" stroke-width="1.1"/><circle cx="2.8" cy="16.8" r="1" fill="url(#syG)"/>' + symGlanz('M9.4 6.8v5.4', 1, 0.5),
  bogen: symZug('M5 3.5c8.6 0 15.5 6.9 15.5 15.5', 'url(#syW)', 1.9) + '<path d="M5 3.5l15.5 15.5" stroke="#f6ead0" stroke-width=".8"/>' +
    symZug('M4 20l10.6-10.6', '#d9a066', 1.1) + '<path d="M16.4 7.6l-4.9 1.5 3.4 3.4z" fill="url(#syS)"/>' +
    '<path d="M5.6 18.4L2.4 17.8l1.4 1.4zM5.6 18.4l.6 3.2-1.4-1.4z" fill="url(#syR)" stroke-width=".8"/>',
  erfahrung: '<path d="M12 2.8l2.2 5.4 5.8.4-4.4 3.8 1.4 5.7L12 15l-5 3.1 1.4-5.7L4 8.6l5.8-.4z" fill="url(#syB)"/>' +
    '<path d="M12 10.8L12 2.8l2.2 5.4zM12 10.8l8-2.2-4.4 3.8zM12 10.8l5 7.3L12 15zM12 10.8L7 18.1l1.4-5.7zM12 10.8L4 8.6l5.8-.4z" fill="#1d3a78" fill-opacity=".3" stroke="none"/>' +
    '<rect x="8.6" y="19.4" width="6.8" height="1.9" rx=".95" fill="url(#syG)"/>' + symGlanz('M10.6 7.2l1.2-2.6', 1, 0.8),
  // ---- Dinge und Orte
  brief: '<rect x="3.4" y="6" width="17.2" height="12.6" rx="1" fill="url(#syP)"/><path d="M3.8 6.4l8.2 6.8 8.2-6.8z" fill="url(#syPd)"/>' +
    '<path d="M4 18.2l6.2-5.2M20 18.2l-6.2-5.2" stroke="#b89a68" stroke-width=".8" fill="none"/><circle cx="12" cy="13.2" r="2.3" fill="url(#syR)"/>' + symGlanz('M10.9 12.1a1.4 1.4 0 0 1 1-.6', 0.9, 0.7),
  geschenk: '<rect x="4" y="9.6" width="16" height="11" rx="1" fill="url(#syR)"/><rect x="3" y="7.4" width="18" height="3.4" rx=".8" fill="url(#syR)"/>' +
    '<rect x="10.8" y="7.4" width="2.4" height="13.2" fill="url(#syG)"/>' +
    '<path d="M12 7.4C10 3.4 6.4 3.4 6.9 5.9 7.2 7.4 12 7.4 12 7.4zM12 7.4c2-4 5.6-4 5.1-1.5-.3 1.5-5.1 1.5-5.1 1.5z" fill="url(#syG)"/>' + symGlanz('M5.4 12.4v5', 1, 0.45),
  feuer: symZug('M5 21l14-3.2', '#ad6d37', 1.8) + symZug('M19 21L5 17.8', '#c08040', 1.8) +
    '<path d="M12 2.4c1.2 3.2 5.4 4.9 5.4 9.9a5.4 5.4 0 0 1-10.8 0c0-2.8 1.7-4 2.3-6.2 1.1 1.1 1.8 2.2 1.8 3.4 1.2-1.7 1.8-4.4 1.3-7.1z" fill="url(#syF)"/>' +
    '<path d="M12 9.8c.8 1.8 2.6 2.8 2.6 5a2.6 2.6 0 0 1-5.2 0c0-1.4.8-2.2 1.3-3.2.5.6.8 1.1.8 1.8.6-1 .8-2.2.5-3.6z" fill="#fff1a8" stroke="none"/>',
  haus: '<path d="M5.4 10.4h13.2v10.2H5.4z" fill="url(#syWand)"/>' +
    '<path d="M5.4 14.2h13.2M9.2 10.4v10.2M14.8 10.4v10.2M5.6 10.6l3.6 3.6M18.4 10.6l-3.6 3.6" stroke="#5f3518" stroke-width="1.1"/>' +
    '<path d="M2.8 11.6L12 3.4l9.2 8.2-1.6 1.2L12 6 4.4 12.8z" fill="url(#syR)"/><path d="M10.6 20.6v-3.9h2.8v3.9z" fill="url(#syL)"/>',
  kirche: '<path d="M3.6 20.5v-6l4.4-2.8v8.8zM20.4 20.5v-6L16 11.7v8.8z" fill="url(#syWand)"/><path d="M8 20.5V10.4l4-3.6 4 3.6v10.1z" fill="url(#syWand)"/>' +
    '<path d="M6.8 11l5.2-4.8 5.2 4.8-1 .9L12 8l-4.2 3.9z" fill="url(#syB)"/><path d="M2.8 15l5.2-3.4v1.4l-4.4 2.9zM21.2 15L16 11.6v1.4l4.4 2.9z" fill="url(#syB)"/>' +
    symZug('M12 1.8v4.4M10.2 3.4h3.6', '#e6ad3a', 1.1) + '<circle cx="12" cy="12.8" r="1.3" fill="url(#syB)"/>' +
    `<path d="M11 20.5v-3a1 1 0 0 1 2 0v3z" fill="url(#syL)"/><path d="M2.6 20.6h18.8" stroke="${SYM_TINTE}" stroke-width="1.3"/>`,
  tor: '<path d="M8 20.5V9.6h8v10.9z" fill="url(#syStein)"/><path d="M4 20.5V7.4h4v13.1zM16 20.5V7.4h4v13.1z" fill="url(#syStein)"/>' +
    '<path d="M3.4 7.6L6 3.2l2.6 4.4zM15.4 7.6L18 3.2l2.6 4.4z" fill="url(#syR)"/>' +
    '<path d="M9.4 20.5v-6a2.6 2.6 0 0 1 5.2 0v6z" fill="#2e1a0e"/><path d="M10.6 20.5v-7.4M13.4 20.5v-7.4M9.4 16.6h5.2" stroke="#a3adb7" stroke-width=".9"/>' +
    `<path d="M5.4 11.4v1.6M18.6 11.4v1.6" stroke="${SYM_TINTE}" stroke-width="1.2"/><path d="M2.8 20.6h18.4" stroke="${SYM_TINTE}" stroke-width="1.3"/>`,
  holz: '<path d="M17 7.4H6.6c-2 0-3.2 2-3.2 4.6s1.2 4.6 3.2 4.6H17z" fill="url(#syW)"/><ellipse cx="17" cy="12" rx="3.3" ry="4.6" fill="#e9c48c"/>' +
    '<ellipse cx="17" cy="12" rx="1.7" ry="2.5" fill="none" stroke="#a9733f" stroke-width=".8"/><path d="M5.4 10.2h8.4M6 13.4h6.4" stroke="#5f3518" stroke-width=".8"/>',
  stein: '<path d="M4 15l3-7 6-2.5 6 3 1.5 6.5-5 4.5H8z" fill="url(#syStein)"/><path d="M11 12l8.5-2.5 1 5.5-5 4.5H12z" fill="#000" fill-opacity=".12" stroke="none"/>' +
    '<path d="M7 8l4 4 8.5-2.5M11 12l1 7.5" stroke="#8c8270" stroke-width=".8" fill="none"/>' + symGlanz('M6.2 11.6l1.6-3.4', 1, 0.7),
  eisen: '<path d="M3.4 16.6L6.4 10h11.2l3 6.6z" fill="url(#sySd)"/><path d="M6.4 10l2-3.6h7.2l2 3.6z" fill="url(#syS)"/>' + symGlanz('M8.8 7.4h5.6', 0.9, 0.9),
  getreide: '<path d="M12 21V8" stroke="#a5651a" stroke-width="1.3"/>' +
    '<path d="M12 8c-2-1-2.5-3-2-5 2 1 2.5 3 2 5zM12 8c2-1 2.5-3 2-5-2 1-2.5 3-2 5zM12 12.5c-2.5-.5-3.8-2.3-3.8-4.3 2.5.5 3.8 2.3 3.8 4.3zM12 12.5c2.5-.5 3.8-2.3 3.8-4.3-2.5.5-3.8 2.3-3.8 4.3zM12 17c-2.5-.5-3.8-2.3-3.8-4.3 2.5.5 3.8 2.3 3.8 4.3zM12 17c2.5-.5 3.8-2.3 3.8-4.3-2.5.5-3.8 2.3-3.8 4.3z" fill="url(#syG)" stroke-width=".9"/>',
  ziel: '<circle cx="12" cy="12" r="8.8" fill="url(#syR)"/><circle cx="12" cy="12" r="6.4" fill="url(#syP)"/><circle cx="12" cy="12" r="4" fill="url(#syR)"/><circle cx="12" cy="12" r="1.6" fill="url(#syG)"/>' +
    symGlanz('M5.6 9.6a7 7 0 0 1 3.4-3.8', 1.1, 0.6),
  schluessel: '<path d="M7.5 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9zm0 2.6a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 1 1 0-3.8z" fill="url(#syG)" fill-rule="evenodd"/>' +
    '<path d="M11.8 11h9v2h-9z" fill="url(#syG)"/><path d="M16.8 13h1.8v3.2h-1.8zM19.4 13h1.6v2.4h-1.6z" fill="url(#syGd)"/>' + symGlanz('M4.6 10.4a3 3 0 0 1 1.6-1.6', 1, 0.8),
  laden: '<path d="M4 20.5V3.5h11l5 5v12z" fill="url(#syP)"/><path d="M15 3.5v5h5z" fill="url(#syPd)"/>' +
    '<path d="M7.2 11.6h9.2M7.2 14.4h5.6" stroke="#8a6a44" stroke-width="1"/><circle cx="16.2" cy="17" r="2" fill="url(#syR)"/>',
  tafel: '<rect x="3.2" y="4.2" width="17.6" height="15.6" rx="1.6" fill="url(#syW)"/><rect x="5" y="8.8" width="14" height="9.2" rx=".6" fill="url(#syP)"/>' +
    '<circle cx="5.6" cy="6.5" r=".8" fill="url(#syG)"/><circle cx="18.4" cy="6.5" r=".8" fill="url(#syG)"/><path d="M7.2 12h9.6M7.2 14.8h6" stroke="#8a6a44" stroke-width=".9"/>',
  maus: '<rect x="6.5" y="3.5" width="11" height="17" rx="5.5" fill="url(#syStein)"/><path d="M12 3.5a5.5 5.5 0 0 0-5.5 5.5v.5H12z" fill="url(#syG)"/>' +
    `<path d="M12 3.5v6M6.5 9.5h11" stroke="${SYM_TINTE}" stroke-width="1"/>`,
  tasten: '<rect x="2.4" y="6" width="19.2" height="12" rx="1.6" fill="url(#syW)"/>' +
    '<g fill="url(#syP)" stroke-width=".8"><rect x="4.2" y="7.8" width="2.4" height="2.4" rx=".4"/><rect x="7.6" y="7.8" width="2.4" height="2.4" rx=".4"/><rect x="11" y="7.8" width="2.4" height="2.4" rx=".4"/><rect x="14.4" y="7.8" width="2.4" height="2.4" rx=".4"/><rect x="17.8" y="7.8" width="2" height="2.4" rx=".4"/>' +
    '<rect x="4.2" y="11.2" width="2.4" height="2.4" rx=".4"/><rect x="7.6" y="11.2" width="2.4" height="2.4" rx=".4"/><rect x="14.4" y="11.2" width="2.4" height="2.4" rx=".4"/><rect x="17.8" y="11.2" width="2" height="2.4" rx=".4"/>' +
    '<rect x="7.4" y="14.6" width="9.2" height="1.9" rx=".4"/></g><rect x="11" y="11.2" width="2.4" height="2.4" rx=".4" fill="url(#syG)" stroke-width=".8"/>',
  kompass: '<circle cx="12" cy="12" r="9" fill="url(#syG)"/><circle cx="12" cy="12" r="7.1" fill="url(#syP)"/>' +
    '<path d="M12 5.6v1.3M12 17.1v1.3M5.6 12h1.3M17.1 12h1.3" stroke="#7a5530" stroke-width="1"/>' +
    '<path d="M16 8l-2.4 5.4-3-3z" fill="url(#syR)" stroke-width=".9"/><path d="M8 16l2.4-5.4 3 3z" fill="url(#syB)" stroke-width=".9"/><circle cx="12" cy="12" r=".9" fill="url(#syG)" stroke-width=".7"/>',
};

// Gemalte Fassungen der farbigen Symbole (Buchmalerei, 128 px). Jeder Pfad steht ausgeschrieben da, damit
// tools/build.mjs die Bilder findet: in der Einzelseite eingebettet, in der Desktop-Fassung als Datei daneben.
// Ohne Bild gilt die gezeichnete Fassung aus SYM_FARBIG
const SYM_BILD = {
  gold: 'assets/symbole/gold.webp', ruhm: 'assets/symbole/ruhm.webp', leben: 'assets/symbole/leben.webp',
  gefolge: 'assets/symbole/gefolge.webp', ladung: 'assets/symbole/ladung.webp', sonne: 'assets/symbole/sonne.webp',
  mond: 'assets/symbole/mond.webp', uhr: 'assets/symbole/uhr.webp', wolke: 'assets/symbole/wolke.webp',
  auftrag: 'assets/symbole/auftrag.webp', politik: 'assets/symbole/politik.webp', karte: 'assets/symbole/karte.webp',
  chronik: 'assets/symbole/chronik.webp', pferd: 'assets/symbole/pferd.webp', folgen: 'assets/symbole/folgen.webp',
  halten: 'assets/symbole/halten.webp', angriff: 'assets/symbole/angriff.webp',
  rueckzug: 'assets/symbole/rueckzug.webp', zeitraffer: 'assets/symbole/zeitraffer.webp',
  musik: 'assets/symbole/musik.webp', ton: 'assets/symbole/ton.webp', menue: 'assets/symbole/menue.webp',
  hilfe: 'assets/symbole/hilfe.webp', info: 'assets/symbole/info.webp', warnung: 'assets/symbole/warnung.webp',
  lupe: 'assets/symbole/lupe.webp', auge: 'assets/symbole/auge.webp', markt: 'assets/symbole/markt.webp',
  amboss: 'assets/symbole/amboss.webp', truppen: 'assets/symbole/truppen.webp', banner: 'assets/symbole/banner.webp',
  wagen: 'assets/symbole/wagen.webp', burg: 'assets/symbole/burg.webp', turm: 'assets/symbole/turm.webp',
  hammer: 'assets/symbole/hammer.webp', kelch: 'assets/symbole/kelch.webp', fass: 'assets/symbole/fass.webp',
  familie: 'assets/symbole/familie.webp', krone: 'assets/symbole/krone.webp', wappen: 'assets/symbole/wappen.webp',
  ort: 'assets/symbole/ort.webp', lorbeer: 'assets/symbole/lorbeer.webp', zahnrad: 'assets/symbole/zahnrad.webp',
  feder: 'assets/symbole/feder.webp', kerker: 'assets/symbole/kerker.webp', schiff: 'assets/symbole/schiff.webp',
  zelt: 'assets/symbole/zelt.webp', sprechen: 'assets/symbole/sprechen.webp', schwert: 'assets/symbole/schwert.webp',
  schild: 'assets/symbole/schild.webp', ruestung: 'assets/symbole/ruestung.webp',
  stiefel: 'assets/symbole/stiefel.webp', bogen: 'assets/symbole/bogen.webp',
  erfahrung: 'assets/symbole/erfahrung.webp', brief: 'assets/symbole/brief.webp',
  geschenk: 'assets/symbole/geschenk.webp', feuer: 'assets/symbole/feuer.webp', haus: 'assets/symbole/haus.webp',
  kirche: 'assets/symbole/kirche.webp', schaf: 'assets/symbole/schaf.webp', tor: 'assets/symbole/tor.webp', holz: 'assets/symbole/holz.webp',
  stein: 'assets/symbole/stein.webp', eisen: 'assets/symbole/eisen.webp', getreide: 'assets/symbole/getreide.webp',
  ziel: 'assets/symbole/ziel.webp', schluessel: 'assets/symbole/schluessel.webp', laden: 'assets/symbole/laden.webp',
  tafel: 'assets/symbole/tafel.webp', maus: 'assets/symbole/maus.webp', tasten: 'assets/symbole/tasten.webp',
  kompass: 'assets/symbole/kompass.webp', heilung: 'assets/symbole/heilung.webp', schliessen: 'assets/symbole/schliessen.webp', stern: 'assets/symbole/stern.webp', pfeil: 'assets/symbole/pfeil.webp', bereit: 'assets/symbole/bereit.webp',
  naeher: 'assets/symbole/naeher.webp', weiter: 'assets/symbole/weiter.webp', hier: 'assets/symbole/hier.webp', welt: 'assets/symbole/welt.webp',
};
// Pfad des gemalten Bildes (für Zeichen auf der Spielfläche, render.js)
export function symBildPfad(name) { return SYM_BILD[name] || null; }

// Alle Symbole als ein unsichtbares SVG am Anfang von <body>; mehrfaches Einhängen schadet nicht
export function symSprite() {
  return `<svg id="sym-sprite" xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>${symFarbDefs()}${
    Object.entries(SYM_PFADE).map(([n, p]) => SYM_BILD[n]
      ? `<symbol id="s-${n}" viewBox="0 0 24 24"><image href="${SYM_BILD[n]}" width="24" height="24" preserveAspectRatio="xMidYMid meet"/></symbol>`
      : SYM_FARBIG[n]
      ? `<symbol id="s-${n}" viewBox="0 0 24 24" fill="none" stroke="${SYM_TINTE}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${SYM_FARBIG[n]}</symbol>`
      : `<symbol id="s-${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</symbol>`).join('')
  }</defs></svg>`;
}
export function symInstall() {
  if (typeof document === 'undefined' || document.getElementById('sym-sprite')) return;
  const box = document.createElement('div');
  box.innerHTML = symSprite();
  document.body.prepend(box.firstChild);
}

export function symKnown(name) { return !!SYM_PFADE[name]; }
// Farbig gezeichnet (sonst einfarbige Strichzeichnung in der Schriftfarbe)
export function symFarbig(name) { return !!SYM_FARBIG[name]; }
// Symbol als HTML; cls für Größe oder Farbe (sym-gross, sym-gold …)
export function sym(name, cls = '') {
  if (!SYM_PFADE[name]) return '';
  return `<svg class="sym${SYM_FARBIG[name] ? ' fb' : ''}${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#s-${name}"/></svg>`;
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
