// Regionale Trachten um 1190: welche Gegend ein Ort kleidet und in welchen Farben.
// Die Bilder (Bauer, Frau, Bürger je Gegend: FIG3D <figur>_<tracht>) rendert tools/tracht_rendern.py.
//   gael  Iren und Gälen (Highlands, Galloway): gelbes Leinenhemd (léine), Mantel (brat) in der Gewandfarbe
//   kymr  Waliser: Kittel und kurzer Mantel aus ungefärbter Wolle
//   nord  Skandinavien, Dänemark: Kittel, mit Waid gefärbter Wollmantel, Wollmütze
//   polen   Polen, Pommern und Preußen: knielanger gegürteter Wollrock, Filzkappe mit Pelzrand; Frauen mit kurzer
//           Schafpelzjacke über dem Kleid. Bauern meist in ungefärbter Wolle
//   ungarn  Ungarn: knielanger Wickelkaftan mit roter Borte (schräg über der Brust, an Saum und Ärmeln), hohe Filzmütze;
//           Frauen mit dunklem Filzumhang mit Borte. Viel heller Filz und ungefärbte Wolle
//   maur  al-Andalus und der Westen Siziliens: gestreiftes langes Gewand, Käppchen, Bürger mit Turban; Frauen im weißen Umhang
//   sued  Italien, christliches Iberien, Okzitanien, Korsika: gleiche Schnitte wie im Westen, aber kräftigere Farben
// Ohne Tracht (England, Frankreich, Flandern, das Reich, Lothian): die Grundfiguren.
import { G } from './state.js';

const TRACHT_REICH = {
  ir: 'gael', wa: 'kymr', dk: 'nord', se: 'nord', no: 'nord', hu: 'ungarn', pl: 'polen', pr: 'polen', an: 'maur',
  it: 'sued', ka: 'sued', le: 'sued', ar: 'sued', na: 'sued', pt: 'sued', ok: 'sued', ko: 'sued',
};
// Farben der Gewänder je Tracht (die Fläche, die das Spiel einfärbt: Kittel, beim Gälen der Mantel, im Osten der Rock)
export const TRACHT_FARBEN = {
  // brat: bunt gewebt, Rot, Grün, Blau, Purpur und Ocker
  gael: ['#8a3a2e', '#3e6a44', '#34507a', '#6a3e62', '#8a6e34', '#5a5a52'],
  kymr: ['#8a7a5a', '#7a6a50', '#6a6a5a', '#8a6e4b', '#5e6a4a', '#9a8a6a'],
  nord: ['#5a6a7a', '#7a4a3a', '#6a7a5a', '#8a7a5a', '#4a5a6e', '#9a6a3a'],
  // ungefärbte Wolle in Braun- und Grautönen, seltener mit Krapp oder Waid gefärbt
  polen: ['#6e5e48', '#5a5044', '#7e6e54', '#4e4840', '#8a7a5e', '#6e3a2e', '#3e4a5e'],
  // heller Filz und ungefärbte Wolle, dazu Blau und Grün (die Borte ist rot)
  ungarn: ['#c2b698', '#a89a7e', '#8a7c64', '#6a6256', '#3e5070', '#56603e'],
  maur: ['#d6d0bc', '#3e5a8a', '#b08a2e', '#8a3e2e', '#4a6e5a', '#c8b48a'],
  sued: ['#a8452e', '#3e5f8a', '#b08a2e', '#5e7a3a', '#8a3e52', '#c2a06a', '#6a8aa0'],
};

const trachtCache = new Map();
// Tracht eines Ortes. Schottland nach der Lage: nördlich von Forth und Clyde und in Galloway gälisch, Lothian und die
// Grenzmark englisch geprägt. Sizilien: im Westen der Insel lebten um 1190 noch viele Muslime, sonst wie Italien.
export function trachtOf(s) {
  if (!s) return null;
  const k = s.id || `${s.x},${s.y}`;
  if (trachtCache.has(k)) return trachtCache.get(k);
  const rl = s.realm;
  let t = TRACHT_REICH[rl] || null;
  if (rl === 'sc') t = (s.lat || 0) >= 56.1 || (s.lon || 0) < -4.0 ? 'gael' : null;
  else if (rl === 'si') t = (s.lat || 99) < 38.3 && (s.lon || 99) < 14.2 ? 'maur' : 'sued';
  trachtCache.set(k, t);
  return t;
}
// Tracht der Gegend um einen Punkt (nächster Ort bis 80 Felder)
export function trachtAt(x, y) {
  let best = null, bd = 80;
  for (const s of (G.world && G.world.sites) || []) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return trachtOf(best);
}
export function resetTrachten() { trachtCache.clear(); }
