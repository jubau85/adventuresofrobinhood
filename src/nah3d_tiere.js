// 3D-Nahansicht der Tiere (src/nah3d.js): erzeugt mit tools/tiere3d_packen.py aus tools/tiere.py --glb, nicht von Hand
// ändern. Je Tier: px_m (Bildpunkte je Meter senkrecht im gepackten Bogen; mal TIER_K aus render.js sind es die
// Spieleinheiten je Meter, so ist das 3D-Tier so groß wie sein Bogen), hoehe (Meter),
// gehen und rennen (Doppelschritte je Sekunde), bew (Dauer der Bewegungen in Sekunden), vorlauf (Meter je
// Doppelschritt beim Gehen und Rennen; wo es steht, setzt das Spiel den Takt nach der gelaufenen Strecke).
export const NAH3D_TIER = {
  auerochse: { px_m: 30.36, hoehe: 1.5, gehen: 0.8, rennen: 1.6, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  baer: { px_m: 46.2, hoehe: 0.88, gehen: 0.98, rennen: 1.96, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  elch: { px_m: 27.72, hoehe: 1.84, gehen: 0.8, rennen: 1.6, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  ente: { px_m: 250.8, hoehe: 0.32, gehen: 2.4, rennen: 4.0, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  esel: { px_m: 49.5, hoehe: 1.34, gehen: 0.85, rennen: 1.7, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417}, vorlauf: {"gehen":0.705,"rennen":2.805} },
  fuchs: { px_m: 132.0, hoehe: 0.55, gehen: 1.48, rennen: 2.97, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  gaemse: { px_m: 72.6, hoehe: 1.08, gehen: 0.98, rennen: 1.96, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  gans: { px_m: 145.2, hoehe: 0.72, gehen: 1.48, rennen: 2.97, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  hase: { px_m: 171.6, hoehe: 0.43, gehen: 1.82, rennen: 3.64, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  hirsch: { px_m: 39.6, hoehe: 1.64, gehen: 0.8, rennen: 1.61, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  huhn: { px_m: 198.0, hoehe: 0.45, gehen: 2.14, rennen: 4.0, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  hund: { px_m: 85.8, hoehe: 0.8, gehen: 1.19, rennen: 2.38, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  katze: { px_m: 171.6, hoehe: 0.41, gehen: 1.82, rennen: 3.64, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  kuh: { px_m: 39.6, hoehe: 1.4, gehen: 0.8, rennen: 1.6, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  luchs: { px_m: 99.0, hoehe: 0.77, gehen: 1.14, rennen: 2.27, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  reh: { px_m: 72.6, hoehe: 1.1, gehen: 0.98, rennen: 1.96, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417}, vorlauf: {"gehen":0.686,"rennen":2.546} },
  rentier: { px_m: 46.2, hoehe: 1.4, gehen: 0.83, rennen: 1.66, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  schaf: { px_m: 79.2, hoehe: 0.93, gehen: 1.07, rennen: 2.14, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  schwein: { px_m: 79.2, hoehe: 0.58, gehen: 1.22, rennen: 2.44, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  steinbock: { px_m: 52.8, hoehe: 1.26, gehen: 0.9, rennen: 1.79, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  wildpferd: { px_m: 39.6, hoehe: 1.62, gehen: 0.8, rennen: 1.6, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  wildschwein: { px_m: 72.6, hoehe: 0.64, gehen: 1.11, rennen: 2.23, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  wisent: { px_m: 33.0, hoehe: 1.12, gehen: 0.8, rennen: 1.6, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  wolf: { px_m: 79.2, hoehe: 0.85, gehen: 1.09, rennen: 2.18, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
  ziege: { px_m: 79.2, hoehe: 0.95, gehen: 1.07, rennen: 2.14, bew: {"stehen":2.0,"gehen":1.0,"rennen":0.6667,"grasen":2.0,"erlegt":0.0417} },
};
