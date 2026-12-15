// Der Bergfried im Schnitt (Reiter „Bergfried“ ab der Steinburg): ein SVG in Metern, Geschosse von unten nach oben
// wie im Donjon von Rochester. Jeder Raum ist eine Zelle mit seinem Bild von innen (tools/bergfried_innen.py, eine
// Puppenstubenansicht, deren Vorderkante das Bild genau füllt); ein Klick öffnet den Raum groß, mit allen Stufen zum
// Ansehen und dem Knopf zum Ausbauen.
// Aufbau (x quer, z hoch, Meter): zwei Schiffe von je 8 m zu beiden Seiten der Kreuzmauer, Außenmauern 1,8 m,
// Geschosse 4 m, Balkenlagen 0,7 m; der Saal reicht links über zwei Geschosse, rechts liegen Schreibstube und Kapelle
// übereinander. Links außen der Vorbau mit der Treppe, rechts in der Mauer die Wendeltreppe, in der Kreuzmauer der
// Brunnenschacht.
import { G, playerColor } from './state.js';
import { GOODS } from './data.js';
import { sym } from './symbole.js';
import { ROOMS, ROOM_IDS, ROOM_MAX, ROOM_LOOK, STUFE_NAME, KEEP_FLOORS, roomLv, roomCon, roomBlock, roomCost, roomDays, roomNeed, roomEffText, keepName } from './bergfried.js';
import { KEEP_BILD } from './bergfried_bilder.js';

const BF_Z0 = 38;
const bfY = (z) => +(BF_Z0 - z).toFixed(3);
const BF_BURG = ['', 'Holzburg', 'Steinburg', 'Festung'];
function bfEsc(v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function bfCost(c) { return Object.entries(c).map(([k, n]) => `${n} ${k === 'gold' ? 'Gold' : GOODS[k] ? GOODS[k].name : k}`).join(', '); }
// Zellen der Räume: x0, x1, z0, z1
const BF_ZELLE = {
  vorratskeller: [-8.6, -0.6, 0, 4], brunnen: [0.6, 8.6, 0, 4],
  wachstube: [-8.6, -0.6, 4.7, 8.7], waffenkammer: [0.6, 8.6, 4.7, 8.7], vorbau: [-18.0, -11.6, 4.7, 8.7],
  saal: [-8.6, -0.6, 9.4, 18.1], schreibstube: [0.6, 8.6, 9.4, 13.4], kapelle: [0.6, 8.6, 14.1, 18.1],
  kemenate: [-8.6, -0.6, 18.8, 22.8], kinderstube: [0.6, 8.6, 18.8, 22.8],
  gaeste: [-8.6, -0.6, 23.5, 27.5], schatz: [0.6, 8.6, 23.5, 27.5],
};
// Reihenfolge zum Blättern in der Raumansicht: von unten nach oben
export const BF_REIHE = ['vorratskeller', 'brunnen', 'wachstube', 'waffenkammer', 'vorbau', 'saal', 'schreibstube', 'kapelle', 'kemenate', 'kinderstube', 'gaeste', 'schatz', 'wehrgang'];

export function keepBild(id, n) { const b = KEEP_BILD[id]; return b ? b[Math.max(0, Math.min(ROOM_MAX, n))] : null; }
function bfRect(x0, x1, z0, z1, extra = '') { return `<rect x="${x0}" y="${bfY(z1)}" width="${+(x1 - x0).toFixed(3)}" height="${+(z1 - z0).toFixed(3)}" ${extra}/>`; }
function bfPoly(pts, extra = '') { return `<polygon points="${pts.map(([x, z]) => `${x},${bfY(z)}`).join(' ')}" ${extra}/>`; }

function bfDefs() {
  return `<defs>
    <linearGradient id="bfHimmel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb0cc"/><stop offset="0.8" stop-color="#d8e2e4"/><stop offset="1" stop-color="#e8e4d6"/></linearGradient>
    <pattern id="bfStein" patternUnits="userSpaceOnUse" width="2.4" height="1.2">
      <rect width="2.4" height="1.2" fill="#8c816e"/>
      <rect x="0.05" y="0.05" width="1.1" height="0.5" fill="#968a76"/><rect x="1.25" y="0.05" width="1.1" height="0.5" fill="#867b68"/>
      <rect x="-0.55" y="0.65" width="1.1" height="0.5" fill="#91856f"/><rect x="0.65" y="0.65" width="1.1" height="0.5" fill="#998d79"/><rect x="1.85" y="0.65" width="1.1" height="0.5" fill="#8a7f6b"/>
    </pattern>
    <pattern id="bfErde" patternUnits="userSpaceOnUse" width="3" height="2">
      <rect width="3" height="2" fill="#5b4632"/><circle cx="0.7" cy="0.5" r="0.12" fill="#6b5640"/><circle cx="2.1" cy="1.3" r="0.18" fill="#4e3c2b"/><circle cx="1.5" cy="0.2" r="0.08" fill="#76614a"/>
    </pattern>
    <pattern id="bfWendel" patternUnits="userSpaceOnUse" width="1.2" height="0.9">
      <rect width="1.2" height="0.9" fill="#2a2520"/><path d="M0 0.05 L1.2 0.4 M0 0.5 L1.2 0.85" stroke="#6d6253" stroke-width="0.09"/>
    </pattern>
    <pattern id="bfBau" patternUnits="userSpaceOnUse" width="1.2" height="1.2" patternTransform="rotate(35)">
      <rect width="1.2" height="1.2" fill="rgba(0,0,0,0)"/><rect width="0.32" height="1.2" fill="rgba(222,170,60,0.32)"/>
    </pattern>
  </defs>`;
}

// Gerüst aus Stangen über einer Zelle (Bauarbeiten)
function bfGeruest(x0, x1, z0, z1) {
  let s = '';
  const n = Math.max(2, Math.round((x1 - x0) / 2.2));
  for (let i = 0; i <= n; i++) { const x = +(x0 + 0.35 + (x1 - x0 - 0.7) * i / n).toFixed(2); s += `<line x1="${x}" y1="${bfY(z0)}" x2="${x}" y2="${bfY(z1 - 0.1)}"/>`; }
  for (let z = z0 + 1.3; z < z1 - 0.3; z += 1.3) s += `<line x1="${x0 + 0.2}" y1="${bfY(z)}" x2="${x1 - 0.2}" y2="${bfY(z)}"/>`;
  return `<g stroke="#7a5532" stroke-width="0.14" stroke-linecap="round">${s}</g>`;
}

// Schild über der Zelle: Name, Stufenpunkte, Zustand
function bfSchild(id, x0, z1, w) {
  const r = ROOMS[id], lv = roomLv(id), con = roomCon(), busy = con && con.id === id, locked = G.s.castle.level < r.lv;
  const zeile2 = busy ? `im Bau bis Tag ${con.done}` : locked ? `ab ${BF_BURG[r.lv]}` : lv ? STUFE_NAME[lv] : 'noch leer';
  const bw = Math.min(w - 0.3, Math.max(3.4, r.name.length * 0.27 + 0.6));
  let pips = '';
  for (let i = 1; i <= ROOM_MAX; i++) pips += `<circle cx="${+(x0 + 0.42 + (i - 1) * 0.42).toFixed(2)}" cy="${bfY(z1 - 1.12)}" r="0.13" fill="${i <= lv ? '#e8c46a' : i === (busy && con.lv) ? '#c58a3a' : 'none'}" stroke="#e8c46a" stroke-width="0.05"/>`;
  return `<g class="kz-schild"><rect x="${x0 + 0.15}" y="${bfY(z1 - 0.15)}" width="${+bw.toFixed(2)}" height="1.25" rx="0.18" fill="rgba(22,17,12,0.78)"/>
    <text x="${x0 + 0.32}" y="${bfY(z1 - 0.62)}" font-size="0.46" fill="#f1e6cf" font-weight="600">${bfEsc(r.name)}</text>
    ${pips}<text x="${x0 + 1.62}" y="${bfY(z1 - 1.27)}" font-size="0.36" fill="${busy ? '#e8c46a' : locked ? '#b9ab93' : '#d9cdb5'}">${bfEsc(zeile2)}</text></g>`;
}

function bfZelle(id) {
  const [x0, x1, z0, z1] = BF_ZELLE[id], w = +(x1 - x0).toFixed(3), h = +(z1 - z0).toFixed(3);
  const r = ROOMS[id], lv = roomLv(id), con = roomCon(), busy = con && con.id === id, locked = G.s.castle.level < r.lv;
  const bild = keepBild(id, lv);
  const dunkel = locked ? 0.62 : lv ? 0 : 0.3;
  const titel = `${r.name}: ${lv ? `Stufe ${lv}, ${STUFE_NAME[lv]}` : locked ? `ab ${BF_BURG[r.lv]}` : 'noch nicht eingerichtet'}. Klicken zum Ansehen.`;
  return `<g class="kz${locked ? ' kz-zu' : ''}" data-act="kraum" data-r="${id}"><title>${bfEsc(titel)}</title>
    ${bfRect(x0, x1, z0, z1, 'fill="#3a3129"')}
    ${bild ? `<image href="${bild}" x="${x0}" y="${bfY(z1)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>` : ''}
    ${dunkel ? bfRect(x0, x1, z0, z1, `fill="rgba(14,11,9,${dunkel})"`) : ''}
    ${busy ? bfRect(x0, x1, z0, z1, 'fill="url(#bfBau)"') + bfGeruest(x0, x1, z0, z1) : ''}
    ${locked ? `<g transform="translate(${(x0 + x1) / 2} ${bfY((z0 + z1) / 2) - 0.2})" fill="none" stroke="#d6c7a8" stroke-width="0.16"><rect x="-0.55" y="0" width="1.1" height="0.85" rx="0.1" fill="rgba(30,24,18,0.8)"/><path d="M-0.32 0 V-0.35 A0.32 0.32 0 0 1 0.32 -0.35 V0"/></g>` : ''}
    ${bfRect(x0, x1, z0, z1, 'class="kz-rand"')}
    ${bfSchild(id, x0, z1, w)}</g>`;
}

// Fensterlaibung in der geschnittenen Außenmauer (links oder rechts)
function bfLaibung(xa, xi, zm) {
  const s = Math.sign(xi - xa);
  return bfPoly([[xa, zm - 0.3], [xa, zm + 0.35], [xi, zm + 0.62], [xi, zm - 0.45]], 'fill="#26211c"') + bfRect(Math.min(xa, xa + s * 0.12), Math.max(xa, xa + s * 0.12), zm - 0.28, zm + 0.33, 'fill="#a9c0d2"');
}

// Zinnen auf einer Mauerkrone von x0 bis x1 in Höhe z
function bfZinnen(x0, x1, z, h = 0.85, b = 0.8) {
  let s = '';
  const n = Math.max(1, Math.round((x1 - x0) / (2 * b)));
  const st = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const xa = x0 + i * st; s += bfRect(+xa.toFixed(2), +(xa + st * 0.55).toFixed(2), z, z + h, 'fill="url(#bfStein)"'); }
  return s;
}

function bfDach() {
  const lv = roomLv('wehrgang'), con = roomCon(), busy = con && con.id === 'wehrgang', locked = G.s.castle.level < ROOMS.wehrgang.lv;
  const col = playerColor();
  let s = '';
  // Bleidächer über den beiden Schiffen, hinter der Brüstung
  s += bfPoly([[-8.6, 28.2], [-4.6, 30.3], [-0.6, 28.2]], 'fill="#6e7781" stroke="#4d545c" stroke-width="0.08"');
  s += bfPoly([[0.6, 28.2], [4.6, 30.3], [8.6, 28.2]], 'fill="#6e7781" stroke="#4d545c" stroke-width="0.08"');
  s += bfRect(-0.6, 0.6, 28.2, 29.2, 'fill="url(#bfStein)"');
  if (!lv) {
    // Nur Mauerstümpfe, ein Gerüst und eine Leiter
    s += bfRect(-10.4, -8.6, 28.2, 29.3, 'fill="url(#bfStein)"') + bfRect(8.6, 10.4, 28.2, 29.0, 'fill="url(#bfStein)"');
    s += bfGeruest(-10.6, -6.4, 28.2, 31.6) + bfGeruest(6.4, 10.6, 28.2, 31.2);
  } else {
    // Brüstung mit Zinnen und vier Ecktürme (im Schnitt zwei)
    s += bfRect(-10.4, -8.6, 28.2, 29.6, 'fill="url(#bfStein)"') + bfRect(8.6, 10.4, 28.2, 29.6, 'fill="url(#bfStein)"');
    for (const [a, b] of [[-10.4, -7.2], [7.2, 10.4]]) {
      s += bfRect(a, b, 28.2, 32.4, 'fill="url(#bfStein)" stroke="#5e5547" stroke-width="0.06"') + bfZinnen(a, b, 32.4, 0.8, 0.55);
      const m = (a + b) / 2;
      s += bfRect(m - 0.18, m + 0.18, 30.3, 31.3, 'fill="#26211c"');
    }
    if (lv >= 2) {
      // Hurden aus Holz an den Türmen, Pechkessel und Steinhaufen
      for (const [a, b] of [[-10.9, -6.7], [6.7, 10.9]]) s += bfRect(a, b, 31.4, 32.3, 'fill="#6b4a2c" stroke="#3f2b19" stroke-width="0.06"');
      s += `<circle cx="-3.2" cy="${bfY(28.7)}" r="0.45" fill="#2b2a2a"/><circle cx="-3.2" cy="${bfY(28.95)}" r="0.2" fill="#e08a2c" opacity="0.8"/>`;
      s += `<circle cx="3.6" cy="${bfY(28.45)}" r="0.25" fill="#7d7466"/><circle cx="4.05" cy="${bfY(28.42)}" r="0.22" fill="#8b8273"/><circle cx="3.82" cy="${bfY(28.75)}" r="0.22" fill="#766d60"/>`;
    }
    if (lv >= 3) {
      // Fahne in der Farbe des Hauses auf dem linken Turm
      s += `<line x1="-8.8" y1="${bfY(33.2)}" x2="-8.8" y2="${bfY(37.2)}" stroke="#4a3725" stroke-width="0.14"/>`;
      s += `<path d="M-8.73 ${bfY(37.1)} q1.4 0.35 2.8 0 q-0.35 0.8 0 1.6 q-1.4 0.35 -2.8 0 z" fill="${col}" stroke="#1e1a16" stroke-width="0.05"/>`;
      s += `<line x1="8.8" y1="${bfY(33.2)}" x2="8.8" y2="${bfY(35.6)}" stroke="#4a3725" stroke-width="0.1"/><path d="M8.85 ${bfY(35.5)} l1.6 0.3 l-1.6 0.3 z" fill="${col}"/>`;
    }
    // Wachfeuer im Kohlenbecken
    s += `<rect x="-0.25" y="${bfY(29.65)}" width="0.5" height="0.45" fill="#3a3530"/><circle cx="0" cy="${bfY(29.75)}" r="0.22" fill="#f0a43a" opacity="0.85"/>`;
  }
  const titel = `${ROOMS.wehrgang.name}: ${lv ? `Stufe ${lv}, ${STUFE_NAME[lv]}` : locked ? `ab ${BF_BURG[ROOMS.wehrgang.lv]}` : 'noch nicht gebaut'}. Klicken zum Ansehen.`;
  s += `<g class="kz kz-luft${locked ? ' kz-zu' : ''}" data-act="kraum" data-r="wehrgang"><title>${bfEsc(titel)}</title>${bfRect(-7.0, 7.0, 28.2, 32.0, 'fill="rgba(255,255,255,0.001)"')}${busy ? bfRect(-7.0, 7.0, 28.2, 32.0, 'fill="url(#bfBau)"') : ''}${bfRect(-7.0, 7.0, 28.2, 32.0, 'class="kz-rand"')}${bfSchild('wehrgang', -6.85, 32.0, 6)}</g>`;
  return s;
}

function bfVorbau() {
  const lv = roomLv('vorbau');
  let s = '';
  if (lv) {
    // Gemauerter Vorbau mit Zinnen, Treppe aus Stein von links herauf
    s += bfRect(-19.2, -10.4, -1, 11.0, 'fill="url(#bfStein)" stroke="#5e5547" stroke-width="0.06"') + bfZinnen(-19.2, -10.4, 11.0, 0.8, 0.6);
    const st = [];
    for (let i = 0; i <= 8; i++) { const x = -24 + i * 0.6, z = 1.2 + i * (3.5 / 8); st.push([x, z], [x + 0.6, z]); }
    s += bfPoly([[-24, 1.2], ...st, [-19.2, 4.7], [-19.2, 1.2]], 'fill="#9a8e79" stroke="#6b6152" stroke-width="0.06"');
    // Tür vom Absatz in den Vorbau
    s += bfRect(-19.2, -18.0, 4.7, 6.8, 'fill="#26211c"');
    s += bfRect(-19.2, -18.9, 4.7, 7.1, `fill="${lv >= 3 ? '#4f4a44' : '#5a3e24'}"`);
  } else {
    // Noch kein Vorbau: eine hölzerne Treppe führt zur Tür im ersten Geschoss
    s += `<g opacity="0.4" stroke-dasharray="0.4 0.3">${bfRect(-19.2, -10.4, -1, 11.0, 'fill="url(#bfStein)" stroke="#e8c46a" stroke-width="0.08"')}</g>`;
    const st = [];
    for (let i = 0; i <= 7; i++) { const x = -16.0 + i * 0.7, z = 1.2 + i * 0.5; st.push([x, z], [x + 0.7, z]); }
    s += bfPoly([[-16.0, 1.2], ...st, [-10.4, 4.7], [-10.4, 4.45], [-15.6, 1.2]], 'fill="#7a5532" stroke="#4b331d" stroke-width="0.06"');
    for (const x of [-14.6, -12.4]) s += `<line x1="${x}" y1="${bfY(1.2)}" x2="${x}" y2="${bfY(1.2 + (x + 16) * 0.72)}" stroke="#5a3e24" stroke-width="0.16"/>`;
  }
  return s;
}

// Der ganze Schnitt
export function keepSchnitt() {
  const C = G.s.castle, br = roomLv('brunnen');
  let s = bfDefs();
  // Himmel und Boden
  s += bfRect(-25, 14.5, 1.2, 38, 'fill="url(#bfHimmel)"');
  s += bfRect(-25, 14.5, -4, 1.2, 'fill="url(#bfErde)"') + bfRect(-25, 14.5, 1.05, 1.3, 'fill="#5f7a3a"');
  s += bfVorbau();
  // Mauerkörper des Turms mit Sockel und Lisenen an den Ecken
  s += bfPoly([[-11.1, -1.2], [-10.4, 1.6], [10.4, 1.6], [11.1, -1.2]], 'fill="#7d725f"');
  s += bfRect(-10.4, 10.4, -1.2, 28.2, 'fill="url(#bfStein)" stroke="#5e5547" stroke-width="0.08"');
  s += bfRect(-10.95, -10.4, 1.2, 28.2, 'fill="#9c917c"') + bfRect(10.4, 10.95, 1.2, 28.2, 'fill="#9c917c"');
  // Balkenköpfe in den Balkenlagen
  for (const [z, links, rechts] of [[4.35, 1, 1], [9.05, 1, 1], [13.75, 0, 1], [18.45, 1, 1], [23.15, 1, 1], [27.85, 1, 1]]) {
    for (const [a, b, an] of [[-8.6, -0.6, links], [0.6, 8.6, rechts]]) {
      if (!an) continue;
      for (let x = a + 0.4; x < b - 0.2; x += 1.0) s += bfRect(+x.toFixed(2), +(x + 0.3).toFixed(2), z - 0.15, z + 0.17, 'fill="#4a3421"');
    }
    s += bfRect(-8.6, -0.6, z + 0.17, z + 0.35, 'fill="#5d4129"') + bfRect(0.6, 8.6, z + 0.17, z + 0.35, 'fill="#5d4129"');
  }
  // Fensterlaibungen in den Außenmauern
  for (const zm of [2.4, 15.2, 20.9, 25.6]) s += bfLaibung(-10.4, -8.6, zm);
  for (const zm of [6.8, 11.6, 16.2, 25.6]) s += bfLaibung(10.4, 8.6, zm);
  // Tür vom Vorbau in den Turm
  s += bfRect(-11.6, -8.6, 4.7, 6.9, 'fill="#26211c"') + `<path d="M-11.6 ${bfY(6.9)} A1.5 0.7 0 0 1 -8.6 ${bfY(6.9)}" fill="#26211c"/>`;
  // Wendeltreppe in der rechten Mauer, vom Keller bis aufs Dach
  s += `<g><title>Wendeltreppe in der Mauer: vom Keller bis auf den Wehrgang</title>${bfRect(8.9, 10.1, 0, 28.9, 'fill="url(#bfWendel)" stroke="#3a332b" stroke-width="0.06"')}</g>`;
  // Brunnenschacht in der Kreuzmauer
  if (br) {
    s += `<g><title>Brunnenschacht in der Kreuzmauer${br >= 3 ? ', mit Bleirohr bis in die Geschosse' : ''}</title>`;
    s += bfRect(-0.6, 0.6, -4, -1.2, 'fill="url(#bfStein)"') + bfRect(-0.35, 0.35, -3.7, 18.1, 'fill="#17171a"');
    s += bfRect(-0.35, 0.35, -3.7, -3.0, 'fill="#2f5370"') + `<line x1="0" y1="${bfY(17.9)}" x2="0" y2="${bfY(-2.9)}" stroke="#8b7a5c" stroke-width="0.05"/>`;
    if (br >= 3) s += `<line x1="0.26" y1="${bfY(-3.2)}" x2="0.26" y2="${bfY(27.2)}" stroke="#7c848c" stroke-width="0.09"/>`;
    s += '</g>';
  }
  // Die Räume
  for (const id of Object.keys(BF_ZELLE)) s += bfZelle(id);
  s += bfDach();
  // Geschossnamen rechts
  for (const [z, t] of [[2.0, 'Keller'], [6.7, 'Eingang'], [13.7, 'Saal'], [20.8, 'Gemächer'], [25.5, 'Gemächer'], [30.0, 'Dach']]) s += `<text x="11.4" y="${bfY(z)}" font-size="0.5" fill="#3b3226" font-style="italic">${t}</text>`;
  s += `<text x="-24.6" y="${bfY(36.6)}" font-size="0.75" fill="#2d261d" font-weight="700">${bfEsc(keepName(C.level))}</text>`;
  s += `<text x="-24.6" y="${bfY(35.6)}" font-size="0.42" fill="#3b3226">Schnitt durch die Geschosse · 1 Kästchen = 1 Raum</text>`;
  const n = ROOM_IDS.filter((id) => roomLv(id) > 0).length, sum = ROOM_IDS.reduce((a, id) => a + roomLv(id), 0);
  const con = roomCon();
  const kopf = `<div class="kschnitt-kopf"><span><b>${bfEsc(keepName(C.level))}</b> · ${n} von ${ROOM_IDS.length} Räumen eingerichtet · Ausbau ${sum} von ${ROOM_IDS.length * ROOM_MAX} Stufen</span>${con ? `<span class="gold">Im Bau: ${bfEsc(ROOMS[con.id].name)}${con.lv > 1 ? ` (Stufe ${con.lv})` : ''}, fertig an Tag ${con.done}</span>` : '<span class="muted">Klicke auf einen Raum, um ihn von innen zu sehen und auszubauen.</span>'}</div>`;
  return `${kopf}<div class="kschnitt"><svg viewBox="-25 0 39.5 42" xmlns="http://www.w3.org/2000/svg" font-family="inherit">${s}</svg></div>`;
}

// Ein Raum groß: Bild der Stufe, Vorschau aller Stufen, Wirkung und Ausbau
export function keepRaumView(id, zeige = null) {
  const r = ROOMS[id];
  if (!r) return '';
  const C = G.s.castle, lv = roomLv(id), con = roomCon(), busy = con && con.id === id, locked = C.level < r.lv;
  const n = zeige == null ? lv : Math.max(0, Math.min(ROOM_MAX, zeige));
  const i = BF_REIHE.indexOf(id), prev = BF_REIHE[(i + BF_REIHE.length - 1) % BF_REIHE.length], next = BF_REIHE[(i + 1) % BF_REIHE.length];
  const floor = KEEP_FLOORS.find((f) => f.id === r.floor);
  const bild = keepBild(id, n);
  const sterne = Array.from({ length: ROOM_MAX }, (_, k) => `<span class="kstern${k < lv ? ' an' : ''}">◆</span>`).join('');
  const vorschau = Array.from({ length: ROOM_MAX + 1 }, (_, k) => {
    const b = keepBild(id, k);
    return `<button class="kvor${k === n ? ' aktiv' : ''}${k > lv ? ' spaeter' : ''}" data-act="kstufe" data-n="${k}" title="${bfEsc(`Stufe ${k}: ${STUFE_NAME[k]}`)}">${b ? `<img src="${b}" alt="">` : ''}<span>${k ? `Stufe ${k}` : 'Rohbau'}${k === lv ? ' · jetzt' : ''}</span></button>`;
  }).join('');
  const nx = lv + 1, why = nx <= ROOM_MAX && !busy ? roomBlock(id) : null;
  let ausbau = '';
  if (busy) ausbau = `<p class="gold">Im Bau: Stufe ${con.lv || nx} (${STUFE_NAME[con.lv || nx]}), fertig an Tag ${con.done}.</p>`;
  else if (nx > ROOM_MAX) ausbau = '<p class="good">Prächtiger geht es nicht.</p>';
  else {
    ausbau = `<p><b>${lv ? `Ausbau auf Stufe ${nx}` : 'Einrichten'}</b> (${STUFE_NAME[nx]}): ${bfEsc(roomEffText(id, nx))}</p>
      <p class="muted">${bfEsc(ROOM_LOOK[id][nx])} Kosten: ${bfEsc(bfCost(roomCost(id, nx)))}, ${roomDays(id, nx)} ${roomDays(id, nx) === 1 ? 'Tag' : 'Tage'}${C.level < roomNeed(id, nx) ? `; braucht die ${BF_BURG[roomNeed(id, nx)]}` : ''}.</p>
      <button class="btn" data-act="room" data-r="${id}" ${why ? `disabled title="${bfEsc(why)}"` : ''}>${lv ? `Auf Stufe ${nx} ausbauen` : 'Einrichten'}</button>${why ? ` <span class="muted">${bfEsc(why)}</span>` : ''}`;
  }
  return `<div class="kraum-kopf"><button class="btn" data-act="kzurueck">${sym('pfeil', 'links')} Zum Querschnitt</button>
      <span class="kraum-nav"><button class="btn" data-act="kraum" data-r="${prev}" title="${bfEsc(ROOMS[prev].name)}" aria-label="${bfEsc(ROOMS[prev].name)}">${sym('pfeil', 'links')}</button><button class="btn" data-act="kraum" data-r="${next}" title="${bfEsc(ROOMS[next].name)}" aria-label="${bfEsc(ROOMS[next].name)}">${sym('pfeil', 'rechts')}</button></span></div>
    <div class="kraum-bild${locked ? ' zu' : ''}">${bild ? `<img src="${bild}" alt="${bfEsc(r.name)}">` : ''}${n !== lv ? `<div class="kraum-hinweis">Vorschau: Stufe ${n}, ${STUFE_NAME[n]}</div>` : ''}${busy ? '<div class="kraum-hinweis gold">Gerüste und Handwerker: hier wird gebaut</div>' : ''}</div>
    <div class="kraum-vorschau">${vorschau}</div>
    <h3>${bfEsc(r.name)} <span class="ksterne">${sterne}</span> <span class="muted">${lv ? STUFE_NAME[lv] : locked ? `ab ${BF_BURG[r.lv]}` : 'noch nicht eingerichtet'}</span></h3>
    <p class="muted">${bfEsc(floor ? `${floor.name}. ${floor.text}` : '')}</p>
    <p>${bfEsc(ROOM_LOOK[id][n])}</p>
    ${lv ? `<p><b>Jetzt:</b> ${bfEsc(roomEffText(id, lv))}</p>` : ''}
    ${ausbau}`;
}
