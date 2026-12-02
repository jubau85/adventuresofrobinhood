// Regionale Trachten um 1190: welche Gegend ein Ort kleidet und in welchen Farben.
// Die Bilder (Bauer, Frau, Bürger je Gegend: FIG3D <figur>_<tracht>) rendert tools/tracht_rendern.py.
//   gael  Iren und Gälen (Highlands, Galloway): gelbes Leinenhemd (léine), Mantel (brat) in der Gewandfarbe
//   kymr  Waliser: Kittel und kurzer Mantel aus ungefärbter Wolle
//   nord  Skandinavien, Dänemark: Kittel, mit Waid gefärbter Wollmantel, Wollmütze
//   ost   Ungarn, Polen, Pommern und Preußen: langer gegürteter Mantelrock mit Pelzsaum, Pelzmütze; Frauen im Schafpelz
//   maur  al-Andalus und der Westen Siziliens: gestreiftes langes Gewand, Käppchen, Bürger mit Turban; Frauen im weißen Umhang
//   sued  Italien, christliches Iberien, Okzitanien, Korsika: gleiche Schnitte wie im Westen, aber kräftigere Farben
// Ohne Tracht (England, Frankreich, Flandern, das Reich, Lothian): die Grundfiguren.
import { G } from './state.js';

const TRACHT_REICH = {
  ir: 'gael', wa: 'kymr', dk: 'nord', se: 'nord', no: 'nord', hu: 'ost', pl: 'ost', pr: 'ost', an: 'maur',
  it: 'sued', ka: 'sued', le: 'sued', ar: 'sued', na: 'sued', pt: 'sued', ok: 'sued', ko: 'sued',
};
// Farben der Gewänder je Tracht (die Fläche, die das Spiel einfärbt: Kittel, beim Gälen der Mantel, im Osten der Mantelrock)
export const TRACHT_FARBEN = {
  // brat: bunt gewebt, Rot, Grün, Blau, Purpur und Ocker
  gael: ['#8a3a2e', '#3e6a44', '#34507a', '#6a3e62', '#8a6e34', '#5a5a52'],
  kymr: ['#8a7a5a', '#7a6a50', '#6a6a5a', '#8a6e4b', '#5e6a4a', '#9a8a6a'],
  nord: ['#5a6a7a', '#7a4a3a', '#6a7a5a', '#8a7a5a', '#4a5a6e', '#9a6a3a'],
  ost: ['#7a3a2e', '#3e4e6a', '#5a6a3a', '#6a4a2e', '#4a3a5a', '#8a6a3a'],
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
