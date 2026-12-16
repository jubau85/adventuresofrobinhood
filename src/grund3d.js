// Grundfigur für die 3D-Nahansicht (nah3d.js): ein Körper je Gruppe (Mann, Frau, Kind) aus tools/grundfigur.py mit allen
// Kleidern, Rüstungen, Haaren und Bärten aus tools/kleider.py als Teilen (assets/modelle/grund_<gruppe>.glb) und der
// Bewegungsbibliothek (bew_grund_<gruppe>.glb), verdichtet von tools/grund3d_export.py.
// Jede Figur bekommt aus ihrem Modellschlüssel (render.js modelFor: bauer, frau_nord, soldat_kette …) und ihrer Kennung
// ein festes Aussehen: Teile, Körperform, Haut-, Haar- und Kleiderfarben. Figuren mit gleichen sichtbaren Teilen teilen
// sich ein Gitter: die Teile zusammengefügt und verdeckte Dreiecke weggelassen (dieselbe Regel wie grundfigur.py
// verdeckte_weg). Die Körperform (muskulös, dick, dünn, alt …) bleibt als Morph-Ziel im Gitter und wird je Figur
// gewichtet. Die Farben kommen je Figur als Palette in den Shader (nah3d.js), dazu je Ecke Fächer, Masken (Borte,
// Lippen), Umgebungsverdeckung, Glanz und die Musterkachel.
import { GRUND3D, GRUND3D_KACHEL } from './grund3d_daten.js';

// Palette: Fächer, die jede Figur selbst wählt, danach die festen Farben eines Gitters (Farbe 'eigen' der Helme).
// Holz und Stahl tragen die Dinge in der Hand (g3Ding)
const G3_FAECHER = ['haut', 'haar', 'stoff', 'stoff2', 'leder', 'eisen', 'livree', 'weiss', 'borte', 'dunkel', 'lippen', 'augweiss', 'iris', 'pupille', 'holz', 'stahl'];
const G3_FACH = Object.fromEntries(G3_FAECHER.map((n, i) => [n, i]));
export const G3_PAL = 26;   // 16 benannte Fächer, 10 feste Farben
const G3_KACHELN = ['haut', 'leinen', 'wolle', 'leder', 'kette', 'haar', 'fell', 'metall'];
// Kachelgröße fürs Auge (Meter je Kachel) statt der echten: Kettenringe 2 cm statt 1,25 cm, sonst verschwimmen sie schon bei
// Zoom 5 zu glattem Grau (ein Ring wäre dort kleiner als ein Bildpunkt)
const G3_SICHT_M = { kette: 0.16 };
// Deckung (tools/grundfigur.py KD_SKALA, DECK_TOL): Höhe über der Haut im Nachkommateil von _KV, in Millimetern
const G3_KD = 256, G3_TOL = 3.0;
// Gitter im Speicher: so viele verschiedene Aussehen; ältere ohne Figur werden freigegeben
const G3_GITTER_MAX = 72;

// ---------------------------------------------------------------- Laden
const g3Basen = new Map();   // Gruppe -> { st, teile, koerper, wurzel, namen, inverse }
export function g3Datei(g) { return `assets/modelle/grund_${g}.glb`; }
export function g3BewDatei(g) { return `grund_${g}`; }   // nah3d.js n3Bewegungen: assets/modelle/bew_grund_<g>.glb

// Merkmal eines Gitters dicht und als Gleitkomma lesen (normierte Ganzzahlen und verschränkte Puffer aus dem Verdichten)
function g3Lies(a) {
  const n = a.count, k = a.itemSize, out = new Float32Array(n * k);
  const il = !!a.isInterleavedBufferAttribute, arr = il ? a.data.array : a.array, st = il ? a.data.stride : k, off = il ? a.offset : 0;
  const s = !a.normalized ? 1 : arr instanceof Int8Array ? 1 / 127 : arr instanceof Uint8Array ? 1 / 255 : arr instanceof Int16Array ? 1 / 32767 : arr instanceof Uint16Array ? 1 / 65535 : 1;
  for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) { const x = arr[i * st + off + c] * s; out[i * k + c] = x < -1 && s !== 1 ? -1 : x; }
  return out;
}

// Deckung eines Teils: "N:" + Base64 aus Bitmaske (little endian) und je gesetzter Ecke die Höhe in mm
function g3DecktLesen(s) {
  const i = s.indexOf(':'), n = +s.slice(0, i), roh = atob(s.slice(i + 1)), nb = (n + 7) >> 3, q = new Uint8Array(n);
  let k = nb;
  for (let v = 0; v < n; v++) if ((roh.charCodeAt(v >> 3) >> (v & 7)) & 1) q[v] = roh.charCodeAt(k++);
  return q;
}

function g3Vorbereiten(g, gltf) {
  const b = { st: 'ok', teile: new Map(), koerper: [], wurzel: null, namen: null, inverse: null, faust: {} };
  gltf.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const ud = o.userData || {}, name = ud.name || o.name;
    if (!b.namen) {
      b.namen = o.skeleton.bones.map((x) => x.name);
      b.inverse = o.skeleton.boneInverses;
      let w = o.skeleton.bones[0];
      while (w.parent && w.parent.isBone) w = w.parent;
      b.wurzel = w;
    }
    const t = { name, mesh: o, geo: o.geometry, ud, schicht: ud.schicht ?? 0, platz: ud.platz || '', stueck: ud.stueck || null,
      verdeckt: new Set((ud.verdeckt || '').split(',').filter(Boolean)), vplaetze: new Set((ud.verdeckt_plaetze || '').split(',').filter(Boolean)),
      farben: typeof ud.farben === 'string' ? JSON.parse(ud.farben) : ud.farben || {}, q: null, kv: null, kd: null };
    if (t.stueck) b.koerper.push(t); else b.teile.set(name, t);
    // Faust je Hand (tools/grundfigur.py faeuste): ersetzt die offene Hand, sobald sie etwas hält; griff: Mitte des Griffs
    if (ud.faust) b.faust[ud.faust] = typeof ud.griff === 'string' ? JSON.parse(ud.griff) : ud.griff || null;
  });
  if (!b.namen) throw new Error(`grund_${g}: kein Skelett`);
  return b;
}

// Gruppe laden (loader: GLTFLoader aus nah3d.js); null, solange sie lädt oder fehlt
export function g3Basis(g, loader) {
  let b = g3Basen.get(g);
  if (!b) {
    b = { st: 'laedt' };
    g3Basen.set(g, b);
    loader.load(g3Datei(g), (gltf) => {
      try { Object.assign(b, g3Vorbereiten(g, gltf)); } catch (e) { console.warn('Grundfigur', g, e && e.message); b.st = 'fehler'; }
    }, undefined, (e) => { console.warn('Grundfigur', g, e && e.message); b.st = 'fehler'; });
  }
  return b.st === 'ok' ? b : null;
}
export function g3Fehler(g) { const b = g3Basen.get(g); return !!b && b.st === 'fehler'; }

// Musterkacheln als Textur mit acht Lagen (256², RGBA: Helligkeit, Höhe, Glanz), aus assets/modelle/grund_kacheln.bin
export function g3Kacheln(T, fertig) {
  const leer = new Uint8Array(GRUND3D_KACHEL * GRUND3D_KACHEL * 8 * 4);
  for (let i = 0; i < leer.length; i += 4) { leer[i] = 160; leer[i + 1] = 128; leer[i + 2] = 40; leer[i + 3] = 255; }
  const tex = new T.DataArrayTexture(leer, GRUND3D_KACHEL, GRUND3D_KACHEL, 8);
  tex.format = T.RGBAFormat; tex.type = T.UnsignedByteType;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.needsUpdate = true;
  const fl = new T.FileLoader();
  fl.setResponseType('arraybuffer');
  fl.load('assets/modelle/grund_kacheln.bin', (buf) => {
    if (buf.byteLength === tex.image.data.length) { tex.image.data.set(new Uint8Array(buf)); tex.needsUpdate = true; if (fertig) fertig(); }
  });
  return tex;
}

// ---------------------------------------------------------------- Gitter je Aussehen
const g3Gitter = new Map();   // Merkmal -> { sig, geo, konst, bild }
let g3Bild = 0;

function g3Teil(t) {
  if (!t.d) {
    // Merkmale einmal dicht lesen (der Teil wird in vielen Gittern gebraucht)
    const g = t.geo, ca = g.getAttribute('color'), mz = (g.morphAttributes && g.morphAttributes.position) || [];
    t.d = { p: g3Lies(g.getAttribute('position')), nr: g3Lies(g.getAttribute('normal')), si: g3Lies(g.getAttribute('skinIndex')),
      sw: g3Lies(g.getAttribute('skinWeight')), c: ca ? g3Lies(ca) : null, ck: ca ? ca.itemSize : 4, mz: mz.map(g3Lies) };
  }
  if (!t.kv) {
    const a = t.geo.getAttribute('_kv'), x = a ? g3Lies(a) : null, n = t.geo.getAttribute('position').count;
    t.kv = new Int32Array(n); t.kd = new Float32Array(n);
    if (x) for (let i = 0; i < n; i++) { const k = Math.floor(x[i] + 1e-4); t.kv[i] = k; t.kd[i] = Math.min(1, Math.max(0, x[i] - k)) * G3_KD; }
  }
  if (t.q === null) t.q = t.ud.deckt ? g3DecktLesen(t.ud.deckt) : false;
  return t;
}

// Fächer eines Teils: [Grund, Zweitfarbe (Borte, Brauen), Drittfarbe (Lippen, Dunkles)] als Palettenplatz, Glanz, Kachel
function g3Faecher(t, tausch, konst) {
  const fest = (c) => {
    let i = konst.findIndex((k) => Math.abs(k[0] - c[0]) + Math.abs(k[1] - c[1]) + Math.abs(k[2] - c[2]) < 0.004);
    if (i < 0) { if (konst.length >= G3_PAL - G3_FAECHER.length) i = 0; else { konst.push(c); i = konst.length - 1; } }
    return G3_FAECHER.length + i;
  };
  if (t.stueck === 'augen') return { f: [G3_FACH.augweiss, G3_FACH.iris, G3_FACH.pupille], glanz: 0, kachel: 255, km: 1 };
  if (t.stueck) return { f: [G3_FACH.haut, G3_FACH.haar, G3_FACH.lippen], glanz: 0, kachel: G3_KACHELN.indexOf('haut'), km: 1 / 0.15 };
  const slot = tausch[t.name] || t.ud.farbe || 'stoff', fa = t.farben;
  const grund = slot === 'eigen' ? fest(fa.haupt || [0.42, 0.3, 0.17]) : G3_FACH[slot] ?? G3_FACH.stoff;
  const zweit = fa.zweit ? fest(fa.zweit) : G3_FACH.borte, dritt = fa.dritt ? fest(fa.dritt) : G3_FACH.dunkel;
  const glanz = t.ud.glanz != null && !tausch[t.name] ? t.ud.glanz : slot === 'eisen' ? 0.8 : 0;
  const k = G3_KACHELN.indexOf(t.ud.kachel);
  return { f: [grund, zweit, dritt], glanz, kachel: k < 0 ? 255 : k, km: 1 / (G3_SICHT_M[t.ud.kachel] || t.ud.kachel_m || 0.15) };
}

// Sichtbare Teile wie in der Probe (grundfigur.py probe): verdeckte Körperstücke und Plätze fallen weg. Das Merkmal
// nennt nur sie (eine Frisur unter dem Helm ändert das Gitter nicht). a.faust: Hände, die etwas halten ('r', 'l', 'rl'),
// zeigen die Faust statt der offenen Hand
function g3Sicht(b, a) {
  const teile = a.teile.map((n) => b.teile.get(n)).filter(Boolean);
  const verdeckt = new Set(), plaetze = new Set();
  for (const t of teile) { for (const s of t.verdeckt) verdeckt.add(s); for (const p of t.vplaetze) plaetze.add(p); }
  const sicht = teile.filter((t) => !plaetze.has(t.platz));
  const namen = sicht.map((t) => t.name).sort();
  const tausch = namen.filter((n) => a.tausch[n]).map((n) => `${n}=${a.tausch[n]}`).join(',');
  const fz = a.faust || '';
  for (const t of b.koerper) {
    if (verdeckt.has(t.stueck)) continue;
    const f = t.ud.faust, h = t.ud.hand;
    if (f ? !fz.includes(f) : h && fz.includes(h) && b.faust[h]) continue;
    sicht.push(t);
  }
  return { sicht, sig: `${a.g}|${namen.join(',')}|${tausch}|${fz}` };
}

function g3Bauen(T, b, a, sicht) {
  for (const t of sicht) g3Teil(t);
  const decker = sicht.filter((t) => t.q);
  const formen = GRUND3D[a.g].formen;
  const konst = [], stuecke = [];
  let nv = 0, ni = 0;
  for (const t of sicht) {
    const pos = t.geo.getAttribute('position'), n = pos.count, weg = new Uint8Array(n);
    for (const d of decker) {
      if (d === t || d.schicht <= t.schicht) continue;
      const q = d.q, ql = q.length - 1;
      for (let v = 0; v < n; v++) {
        if (weg[v]) continue;
        const h = q[Math.min(ql, Math.max(0, t.kv[v]))];
        if (h > 0 && (h > t.kd[v] - G3_TOL || t.schicht >= 2)) weg[v] = 1;
      }
    }
    const idx = t.geo.index ? t.geo.index.array : null;
    const nt = idx ? idx.length / 3 : n / 3, keep = [];
    for (let f = 0; f < nt; f++) {
      const i0 = idx ? idx[f * 3] : f * 3, i1 = idx ? idx[f * 3 + 1] : f * 3 + 1, i2 = idx ? idx[f * 3 + 2] : f * 3 + 2;
      if (!(weg[i0] && weg[i1] && weg[i2])) keep.push(i0, i1, i2);
    }
    if (!keep.length) continue;
    // nur benutzte Ecken übernehmen
    const map = new Int32Array(n).fill(-1);
    let m = 0;
    for (const i of keep) if (map[i] < 0) map[i] = m++;
    stuecke.push({ t, keep, map, m, fa: g3Faecher(t, a.tausch, konst) });
    nv += m; ni += keep.length;
  }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 3), SI = new Uint8Array(nv * 4), SW = new Uint8Array(nv * 4);
  const MZ = formen.map(() => new Float32Array(nv * 3));
  const C = new Uint8Array(nv * 4), S = new Uint8Array(nv * 4), K = new Float32Array(nv);
  const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let ov = 0, oi = 0;
  for (const s of stuecke) {
    const { p, nr, si, sw, c, ck, mz } = s.t.d;
    const n = s.map.length, fa = s.fa;
    for (let v = 0; v < n; v++) {
      const j = s.map[v];
      if (j < 0) continue;
      const o = ov + j;
      P[o * 3] = p[v * 3]; P[o * 3 + 1] = p[v * 3 + 1]; P[o * 3 + 2] = p[v * 3 + 2];
      // Körperform: Morph-Ziele sind Verschiebungen (in allen Teilen einer Gruppe in derselben Reihenfolge)
      for (let fi = 0; fi < MZ.length; fi++) if (mz[fi]) { const d = mz[fi]; MZ[fi][o * 3] = d[v * 3]; MZ[fi][o * 3 + 1] = d[v * 3 + 1]; MZ[fi][o * 3 + 2] = d[v * 3 + 2]; }
      for (let k = 0; k < 3; k++) N[o * 3 + k] = Math.round(Math.max(-1, Math.min(1, nr[v * 3 + k])) * 127);
      let ws = 0;
      for (let k = 0; k < 4; k++) { SI[o * 4 + k] = si[v * 4 + k]; ws += sw[v * 4 + k]; }
      for (let k = 0; k < 4; k++) SW[o * 4 + k] = Math.round((sw[v * 4 + k] / (ws || 1)) * 255);
      C[o * 4] = c ? Math.round(c[v * ck] * 255) : 255;
      C[o * 4 + 1] = c ? Math.round(c[v * ck + 1] * 255) : 0;
      C[o * 4 + 2] = c ? Math.round(c[v * ck + 2] * 255) : 0;
      C[o * 4 + 3] = Math.round(fa.glanz * 255);
      S[o * 4] = fa.f[0]; S[o * 4 + 1] = fa.f[1]; S[o * 4 + 2] = fa.f[2]; S[o * 4 + 3] = fa.kachel;
      K[o] = fa.km;
    }
    for (const i of s.keep) I[oi++] = ov + s.map[i];
    ov += s.m;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(P, 3));
  geo.setAttribute('normal', new T.BufferAttribute(N, 3, true));
  geo.setAttribute('skinIndex', new T.BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(SW, 4, true));
  geo.setAttribute('g3C', new T.BufferAttribute(C, 4, true));
  geo.setAttribute('g3S', new T.BufferAttribute(S, 4));
  geo.setAttribute('g3K', new T.BufferAttribute(K, 1));
  geo.setIndex(new T.BufferAttribute(I, 1));
  geo.morphAttributes.position = MZ.map((m, i) => { const x = new T.BufferAttribute(m, 3); x.name = formen[i]; return x; });
  geo.morphTargetsRelative = true;
  geo.computeBoundingSphere();
  return { geo, konst, ecken: nv, dreiecke: ni / 3 };
}

// Gitter zum Aussehen a (gemeinsam für alle Figuren mit denselben sichtbaren Teilen). benutzt(): Merkmale, die noch
// Figuren tragen; darf: ein neues Gitter bauen (nah3d.js begrenzt das je Bild), sonst null, solange es keines gibt
export function g3GitterFuer(T, b, a, benutzt, darf) {
  if (!a.sicht) a.sicht = g3Sicht(b, a);
  let e = g3Gitter.get(a.sicht.sig);
  if (!e) {
    if (!darf) return null;
    if (g3Gitter.size >= G3_GITTER_MAX) {
      const frei = benutzt ? benutzt() : new Set();
      const alt = [...g3Gitter.values()].filter((x) => !frei.has(x.sig)).sort((x, y) => x.bild - y.bild);
      for (const x of alt.slice(0, Math.max(1, g3Gitter.size - G3_GITTER_MAX + 8))) { x.geo.dispose(); g3Gitter.delete(x.sig); }
    }
    const t0 = performance.now();
    e = { sig: a.sicht.sig, ...g3Bauen(T, b, a, a.sicht.sicht), bild: 0, neu: true };
    e.ms = performance.now() - t0;
    g3Gitter.set(e.sig, e);
  }
  e.bild = ++g3Bild;
  return e;
}
// ---------------------------------------------------------------- Massen-3D (nah3d.js)
// Dort hält die Grafikkarte jedes Teil nur einmal (für alle Figuren geteilt) statt eines Gitters je Aussehen; was
// g3Bauen beim Zusammensetzen wegschneidet (Körper und untere Schichten unter den Deckern), prüft dort der Shader je Ecke
// an den Deckungen (g3Decker). Gitter eines Teils: Lage, Normale, Haut, Farbmasken (g3C), Deckungsplatz und -tiefe (m3Kv),
// Körperformen als eigene Merkmale (m3F0 … m3F3, Verschiebungen)
export function g3TeilGitter(T, t) {
  if (t.mg) return t.mg;
  g3Teil(t);
  const { p, nr, si, sw, c, ck, mz } = t.d, n = p.length / 3;
  const N = new Int8Array(n * 3), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), C = new Uint8Array(n * 4), KV = new Float32Array(n * 2);
  for (let v = 0; v < n; v++) {
    for (let k = 0; k < 3; k++) N[v * 3 + k] = Math.round(Math.max(-1, Math.min(1, nr[v * 3 + k])) * 127);
    let ws = 0;
    for (let k = 0; k < 4; k++) { SI[v * 4 + k] = si[v * 4 + k]; ws += sw[v * 4 + k]; }
    for (let k = 0; k < 4; k++) SW[v * 4 + k] = Math.round((sw[v * 4 + k] / (ws || 1)) * 255);
    C[v * 4] = c ? Math.round(c[v * ck] * 255) : 255;
    C[v * 4 + 1] = c ? Math.round(c[v * ck + 1] * 255) : 0;
    C[v * 4 + 2] = c ? Math.round(c[v * ck + 2] * 255) : 0;
    KV[v * 2] = t.kv[v]; KV[v * 2 + 1] = t.kd[v];
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(p, 3));
  geo.setAttribute('normal', new T.BufferAttribute(N, 3, true));
  geo.setAttribute('skinIndex', new T.BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(SW, 4, true));
  geo.setAttribute('g3C', new T.BufferAttribute(C, 4, true));
  geo.setAttribute('m3Kv', new T.BufferAttribute(KV, 2));
  for (let i = 0; i < 4; i++) geo.setAttribute(`m3F${i}`, new T.BufferAttribute(mz[i] || new Float32Array(n * 3), 3));
  if (t.geo.index) geo.setIndex(new T.BufferAttribute(t.geo.index.array.slice(), 1));
  geo.boundingSphere = new T.Sphere(new T.Vector3(), 10);
  t.mg = geo;
  return geo;
}
// Decker einer Gruppe: Teile mit Deckung (je Ecke des Grundkörpers die Höhe in mm, t.q)
export function g3Decker(b) {
  if (!b.decker) { b.decker = []; for (const t of b.teile.values()) { g3Teil(t); if (t.q) b.decker.push(t); } }
  return b.decker;
}
// Sichtbare Teile einer Figur mit ihren Fächern (Palettenplätze, Glanz, Kachel) und den festen Farben ihrer Palette
// (konst, wie gi.konst für g3Palette); einmal je Aussehen
export function g3MasseTeile(b, a) {
  if (a.m3 && a.m3.b === b) return a.m3;
  if (!a.sicht) a.sicht = g3Sicht(b, a);
  const konst = [], teile = [];
  for (const t of a.sicht.sicht) { g3Teil(t); teile.push({ t, fa: g3Faecher(t, a.tausch, konst) }); }
  a.m3 = { b, teile, konst, deck: teile.filter((x) => x.t.q).map((x) => x.t).sort((x, y) => y.schicht - x.schicht) };
  return a.m3;
}
export const G3_DECK_TOL = G3_TOL;
// ---------------------------------------------------------------- Dinge in der Hand (tools/waffen3d.py)
// Waffen, Schilde und Werkzeuge als starre Teile in ihren eigenen Maßen (Meter; Griff im Ursprung, X zu den Fingern, Y
// entlang der Daumenachse, Z zum Handrücken). Jedes hängt ganz an einem eigenen Knochen hinter dem Skelett (G3_DING_KN:
// rechts, + 1 links), dessen Lage nah3d.js je Bild aus der Hand und der Haltung des Dings rechnet (n3DingLage): fest in
// der Faust, aufrecht wie ein Stab beim Stehen und Gehen, der Schild mit der Schauseite nach vorn. So zeichnen sie Shader,
// Licht, Tiefe und Palette der Grundfigur mit, einzeln wie in Masse. Werkstoffe der Datei (Gitter "<ding>.<art>"):
// Palettenfächer [Grund, Zweit, Dritt], Glanz, Kachel und ihr Maß; hell: so weit reicht die Helligkeit im Modell
const G3_DING_ART = {
  metall: { f: ['stahl', 'eisen', 'dunkel'], glanz: 0.8, kachel: 'metall', m: 0.1, hell: 1.4 },
  holz: { f: ['holz', 'leder', 'weiss'], glanz: 0, kachel: 'haar', m: 0.3, hell: 1 },
  leder: { f: ['leder', 'holz', 'dunkel'], glanz: 0, kachel: 'leder', m: 0.15, hell: 1 },
  bemalt: { f: ['livree', 'holz', 'leder'], glanz: 0, kachel: 'leinen', m: 0.15, hell: 1 },
};
export const G3_DING_KN = 24;   // erster Knochen der Dinge (das Meshy-Skelett hat 24)
const G3_DING_SCHICHT = 9;      // über allen Deckern: kein Kleid verdeckt eine Waffe
// Haltung je Ding (sonst fest in der Faust): stab aufrecht beim Stehen und Gehen, schild mit der Schauseite nach vorn,
// armbrust beim Stehen und Gehen waagerecht nach vorn getragen, der Bügel vorn ein wenig gesenkt
// (dreh: so weit liegt seine Längsachse in der Datei zum Ellbogen gedreht, tools/waffen3d.py schildarm)
const G3_DING_HALT = {
  speer: { art: 'stab' }, wurfspeer: { art: 'stab' }, mistgabel: { art: 'stab' }, pilgerstab: { art: 'stab' }, sense: { art: 'stab' },
  daenenaxt: { art: 'stab' }, armbrust: { art: 'armbrust' },
  holzschild: { art: 'schild', dreh: 0 }, rundschild: { art: 'schild', dreh: 0 },
  drachenschild: { art: 'schild', dreh: 70 }, wappenschild: { art: 'schild', dreh: 70 },
};
export function g3DingHalt(name) { return G3_DING_HALT[name] || null; }
let g3DingQ = null;   // { st, dinge: Map(Name -> [{ art, p, n, c, ck, idx }]), fertig: Map("Name|Hand" -> Ding) }
// Datei laden (loader: GLTFLoader aus nah3d.js); true, sobald sie da ist
export function g3DingeLaden(loader) {
  if (!g3DingQ) {
    g3DingQ = { st: 'laedt', dinge: new Map(), fertig: new Map() };
    loader.load('assets/modelle/waffen3d.glb', (gltf) => {
      try {
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return;
          const nm = (o.userData && o.userData.name) || o.name, punkt = nm.lastIndexOf('.');
          // three.js nimmt den Punkt aus o.name; userData.name hat ihn noch
          const art = punkt > 0 ? nm.slice(punkt + 1) : Object.keys(G3_DING_ART).find((x) => nm.endsWith(x));
          if (!art || !G3_DING_ART[art]) return;
          const ding = punkt > 0 ? nm.slice(0, punkt) : nm.slice(0, -art.length);
          // Erst lesen (verdichtete Normalen als Ganzzahlen), dann die Lage des Knotens anwenden
          const g = o.geometry, ca = g.getAttribute('color');
          if (!g.index || !ca) return;
          const r = { art, p: g3Lies(g.getAttribute('position')), n: g3Lies(g.getAttribute('normal')), c: g3Lies(ca), ck: ca.itemSize, idx: g.index.array };
          const m = o.matrixWorld.elements;
          if (!o.matrixWorld.equals(new o.matrixWorld.constructor())) {
            for (let v = 0; v < r.p.length; v += 3) {
              const x = r.p[v], y = r.p[v + 1], z = r.p[v + 2], a = r.n[v], b = r.n[v + 1], d = r.n[v + 2];
              for (let k = 0; k < 3; k++) {
                r.p[v + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k];
                r.n[v + k] = m[k] * a + m[4 + k] * b + m[8 + k] * d;
              }
            }
          }
          if (!g3DingQ.dinge.has(ding)) g3DingQ.dinge.set(ding, []);
          g3DingQ.dinge.get(ding).push(r);
        });
        g3DingQ.st = 'ok';
      } catch (e) { console.warn('Waffen 3D', e && e.message); g3DingQ.st = 'fehler'; }
    }, undefined, (e) => { console.warn('Waffen 3D', e && e.message); g3DingQ.st = 'fehler'; });
  }
  return g3DingQ.st === 'ok';
}
const g3V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], kreuz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
// Lage des Knochens i in der Ruhelage (Bindung)
function g3Bind(b, i) { const m = b.inverse[i].clone().invert().elements; return [m[12], m[13], m[14]]; }
// Raum der Hand w ('r', 'l', 'rfuss') in der Ruhelage der Gruppe g (b: g3Basis): Knochen i, Ursprung o, Achsen X, Y, Z
// (rechtshändig, links also mit Z zur Handfläche) und Maß s. Je Gruppe und Hand einmal. Hat die Gruppe eine Faust, liegt
// der Ursprung in der Mitte ihres Griffs (die Achsen bleiben, wie die Dinge gebaut sind); oHand: die Handfläche wie
// ohne Faust (Schilde: ihr Griff liegt hinter dem Buckel, die Faust bleibt so dahinter)
export function g3DingRaum(b, g, w) {
  const c = b.dingRaum || (b.dingRaum = {});
  if (c[w] !== undefined) return c[w];
  const gr = GRUND3D[g] && GRUND3D[g].griff, V = g3V;
  let L = null;
  if (gr) {
    const s = g === 'kind' ? gr.k : 1;   // Frauen führen dieselben Waffen, Kinder kleineres Werkzeug
    if (w === 'rfuss') {
      // Armbrust beim Spannen: Griff 0,64 m über den Zehen, die Säule nach unten (der Bügel an den Zehen), die Rinne zur Figur
      const i = b.namen.indexOf('RightToeBase');
      if (i >= 0) {
        const Y = V.norm([0, -1, 0.15]), o = V.sub(g3Bind(b, i), V.mul(Y, 0.64 * gr.k)), X = V.norm(V.sub([0, 0, 1], V.mul(Y, Y[2])));
        L = { i, o, X, Y, Z: V.kreuz(X, Y), s };
      }
    } else {
      const i = b.namen.indexOf(w === 'l' ? 'LeftHand' : 'RightHand'), r = gr[w];
      if (i >= 0 && r) {
        const p = r[0], Y = V.norm(r[1]), e = V.sub(p, g3Bind(b, i)), X = V.norm(V.sub(e, V.mul(Y, V.dot(e, Y))));
        L = { i, o: (b.faust && b.faust[w]) || p, oHand: p, X, Y, Z: V.kreuz(X, Y), s };
      }
    }
  }
  c[w] = L;
  return L;
}
// Ein Teil der Datei als Teil der Grundfigur: Ecken und Normalen in den Maßen des Dings, ganz am Knochen kn,
// Farbmasken; dazu alles, was g3Teil, g3TeilGitter und nah3d.js n3MasseTeil sonst aus einem Kleid lesen
function g3DingTeil(r, kn, ding) {
  const A = G3_DING_ART[r.art], n = r.p.length / 3;
  const si = new Float32Array(n * 4), sw = new Float32Array(n * 4), c = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    si[v * 4] = kn; sw[v * 4] = 1;
    // Helligkeit: im Modell /1,6 gespeichert (tools/waffen3d.py gitter), hier auf das Maß des Werkstoffs
    c[v * 4] = Math.min(1, (r.c[v * r.ck] * 1.6) / A.hell); c[v * 4 + 1] = r.c[v * r.ck + 1]; c[v * 4 + 2] = r.c[v * r.ck + 2]; c[v * 4 + 3] = 1;
  }
  return { name: `${ding}.${r.art}`, ding, art: r.art, schicht: G3_DING_SCHICHT, platz: '', stueck: null, verdeckt: new Set(), vplaetze: new Set(),
    farben: {}, ud: {}, q: false, kv: new Int32Array(n), kd: new Float32Array(n), d: { p: r.p, nr: r.n, si, sw, c, ck: 4, mz: [] },
    geo: { index: { array: r.idx } }, fa: { f: A.f.map((x) => G3_FACH[x]), glanz: A.glanz, kachel: G3_KACHELN.indexOf(A.kachel), km: 1 / A.m } };
}
// Das Ding name in der Hand h ('r' oder 'l'): { name, teile, kn: sein Knochen, ecken: sein Kasten (8 Ecken in seinen
// Maßen, für die Zelle in nah3d.js), halt: Haltung }; null, solange die Datei lädt oder es das Ding nicht gibt
export function g3Ding(name, h) {
  if (!g3DingQ || g3DingQ.st !== 'ok') return null;
  const key = `${name}|${h}`, c = g3DingQ.fertig;
  if (!c.has(key)) {
    const roh = g3DingQ.dinge.get(name);
    let d = null;
    if (roh) {
      const kn = G3_DING_KN + (h === 'l' ? 1 : 0), teile = roh.map((r) => g3DingTeil(r, kn, name));
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (const t of teile) for (let v = 0; v < t.d.p.length; v += 3) for (let k = 0; k < 3; k++) { const x = t.d.p[v + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
      const ecken = new Float32Array(24);
      for (let e = 0; e < 8; e++) { ecken[e * 3] = e & 1 ? hi[0] : lo[0]; ecken[e * 3 + 1] = e & 2 ? hi[1] : lo[1]; ecken[e * 3 + 2] = e & 4 ? hi[2] : lo[2]; }
      d = { name, teile, kn, ecken, halt: G3_DING_HALT[name] || null };
    }
    c.set(key, d);
  }
  return c.get(key);
}
// Gitter eines Dings für die einzelne Figur (nah3d.js n3DingeEinzeln: SkinnedMesh an ihrem Skelett), wie g3Bauen
export function g3DingGitter(T, t) {
  if (t.eg) return t.eg;
  const { p, nr, si, c } = t.d, n = p.length / 3, fa = t.fa;
  const N = new Int8Array(n * 3), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), C = new Uint8Array(n * 4), S = new Uint8Array(n * 4), K = new Float32Array(n).fill(fa.km);
  for (let v = 0; v < n; v++) {
    for (let k = 0; k < 3; k++) N[v * 3 + k] = Math.round(Math.max(-1, Math.min(1, nr[v * 3 + k])) * 127);
    SI[v * 4] = si[v * 4]; SW[v * 4] = 255;
    for (let k = 0; k < 3; k++) C[v * 4 + k] = Math.round(c[v * 4 + k] * 255);
    C[v * 4 + 3] = Math.round(fa.glanz * 255);
    S[v * 4] = fa.f[0]; S[v * 4 + 1] = fa.f[1]; S[v * 4 + 2] = fa.f[2]; S[v * 4 + 3] = fa.kachel;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(p, 3));
  geo.setAttribute('normal', new T.BufferAttribute(N, 3, true));
  geo.setAttribute('skinIndex', new T.BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(SW, 4, true));
  geo.setAttribute('g3C', new T.BufferAttribute(C, 4, true));
  geo.setAttribute('g3S', new T.BufferAttribute(S, 4));
  geo.setAttribute('g3K', new T.BufferAttribute(K, 1));
  geo.setIndex(new T.BufferAttribute(t.geo.index.array, 1));
  geo.computeBoundingSphere();
  t.eg = geo;
  return geo;
}
// Gewichte der Morph-Ziele (Körperform) in der Reihenfolge der Gruppe
export function g3Formen(a) { return GRUND3D[a.g].formen.map((n) => a.form[n] || 0); }
export function g3Stand() {
  let ecken = 0;
  let ms = 0;
  for (const e of g3Gitter.values()) { ecken += e.ecken; ms += e.ms || 0; }
  return { gitter: g3Gitter.size, ecken, msBauen: Math.round(ms), gruppen: [...g3Basen].map(([g, b]) => `${g}:${b.st}`) };
}

// ---------------------------------------------------------------- Aussehen
// Farben linear (wie die Probe in tools/grundfigur.py). Stoffe der Leute auf dem Land: ungefärbt, Krapp-Rot, Waid-Blau,
// Wau-Gelb, gedeckte Grüntöne; in der Stadt kräftiger gefärbt
const G3_STOFF_LAND = [[0.42, 0.3, 0.17], [0.5, 0.42, 0.28], [0.3, 0.2, 0.12], [0.36, 0.13, 0.07], [0.17, 0.25, 0.16], [0.14, 0.18, 0.28],
  [0.45, 0.37, 0.2], [0.26, 0.25, 0.23], [0.55, 0.5, 0.4], [0.22, 0.15, 0.1]];
const G3_STOFF_STADT = [[0.5, 0.08, 0.06], [0.08, 0.15, 0.4], [0.12, 0.3, 0.12], [0.55, 0.4, 0.1], [0.32, 0.12, 0.26], [0.62, 0.57, 0.46],
  [0.2, 0.32, 0.45], [0.45, 0.18, 0.08], [0.1, 0.1, 0.12]];
const G3_STOFF_WALD = [[0.17, 0.25, 0.16], [0.22, 0.28, 0.14], [0.3, 0.22, 0.12], [0.2, 0.16, 0.1], [0.26, 0.25, 0.2]];
const G3_LEDER = [[0.26, 0.15, 0.08], [0.18, 0.1, 0.05], [0.33, 0.21, 0.11], [0.12, 0.08, 0.05]];
const G3_HAAR = [[0.45, 0.33, 0.15], [0.3, 0.2, 0.09], [0.2, 0.12, 0.06], [0.12, 0.07, 0.04], [0.06, 0.04, 0.03], [0.025, 0.02, 0.018], [0.3, 0.1, 0.04]];
// Gewichte der Haarfarben je Gegend: blond, hellbraun, braun, dunkelbraun, sehr dunkel, schwarz, rot
const G3_HAAR_GEW = { '': [2, 3, 4, 3, 2, 1, 1], nord: [4, 3, 3, 2, 1, 0.5, 1], gael: [2, 2, 3, 3, 2, 1, 3], kymr: [1, 2, 3, 4, 3, 1, 2],
  polen: [3, 3, 4, 3, 1, 0.5, 0.5], ungarn: [1, 2, 3, 4, 3, 2, 0.5], maur: [0, 0.3, 1, 3, 4, 5, 0], sarazen: [0, 0.3, 1, 3, 4, 5, 0] };
const G3_HAUT = { '': [[0.62, 0.42, 0.3], [0.7, 0.5, 0.38], [0.6, 0.38, 0.27], [0.66, 0.45, 0.33]], nord: [[0.7, 0.5, 0.38], [0.66, 0.46, 0.35], [0.62, 0.42, 0.3]],
  maur: [[0.42, 0.26, 0.16], [0.5, 0.32, 0.2], [0.36, 0.22, 0.13]], ungarn: [[0.58, 0.38, 0.26], [0.62, 0.42, 0.3]] };
G3_HAUT.sarazen = G3_HAUT.maur;
// Stiele, Schäfte und Bögen: Esche, Eiche, Ulme, Eibe
const G3_HOLZ = [[0.34, 0.22, 0.11], [0.28, 0.18, 0.09], [0.4, 0.29, 0.16], [0.22, 0.14, 0.07]];
const G3_IRIS = [[0.18, 0.1, 0.04], [0.12, 0.07, 0.03], [0.15, 0.25, 0.38], [0.18, 0.24, 0.12], [0.3, 0.32, 0.33]];
const G3_REGIONEN = ['gael', 'kymr', 'maur', 'nord', 'polen', 'ungarn', 'sarazen'];

function g3Zufall(s) {
  let a = s >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function g3Hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }

const g3Aus = new WeakMap();   // Figur -> { key, a }
let g3Zaehler = 1;

// Gewichtete Wahl: [[wert, gewicht], …]
function g3Wahl(r, liste) {
  let s = 0;
  for (const [, w] of liste) s += w;
  let x = r() * s;
  for (const [v, w] of liste) { x -= w; if (x <= 0) return v; }
  return liste[liste.length - 1][0];
}
function g3Eins(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
function g3Mischen(c, d, t) { return [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, c[2] + (d[2] - c[2]) * t]; }
function g3Streuen(r, c, s = 0.12) { const f = 1 + (r() - 0.5) * 2 * s; return [c[0] * f, c[1] * f, c[2] * f]; }

// Helm und Haube der Krieger nach Gegend (wie die Bögen: Spangenhelm im Norden, Spitzhelm in Ungarn, Turbanhelm bei
// Almohaden und Sarazenen, sonst der normannische Nasalhelm)
function g3Helm(reg) { return reg === 'nord' || reg === 'polen' ? 'helm_spangen' : reg === 'ungarn' ? 'helm_spitz' : reg === 'sarazen' || reg === 'maur' ? 'helm_turban' : 'helm_nasal'; }

// Aussehen zum Schlüssel; null, wenn die Grundfigur diesen Schlüssel (noch) nicht kleidet
function g3Entwurf(key, r) {
  let reg = '';
  let basis = key;
  for (const x of G3_REGIONEN) if (key.endsWith(`_${x}`)) { reg = x; basis = key.slice(0, -x.length - 1); break; }
  const T = []; const tausch = {}; const form = {};
  let g = 'mann', stoff = g3Eins(r, G3_STOFF_LAND), stoff2 = g3Eins(r, G3_STOFF_LAND);
  const alt = r() < 0.16 ? 0.35 + r() * 0.6 : 0;
  const koerper = () => {
    if (g === 'kind') {
      const w = r();
      if (w < 0.25) form.dick = r() * 0.6; else if (w < 0.5) form.duenn = r() * 0.6;
      return;
    }
    form.muskel = r() * (basis.startsWith('soldat') || basis.startsWith('held') || basis === 'handwerker' ? 0.9 : 0.5);
    const w = r();
    if (w < 0.3) form.dick = 0.2 + r() * 0.6; else if (w < 0.6) form.duenn = 0.2 + r() * 0.5;
    if (alt && !basis.startsWith('soldat') && !basis.startsWith('held') && !basis.startsWith('ritterin')) form.alt = alt;
  };
  const kopfMann = (helm) => {
    if (!helm || r() < 0.5) T.push(g3Wahl(r, [['haar_kurz', 5], ['haar_lang', reg === 'gael' || reg === 'kymr' ? 4 : 2], ['haar_kranz', form.alt ? 4 : 0.6]]));
    const bart = g3Wahl(r, [[null, reg === 'maur' || reg === 'sarazen' ? 0.5 : 3], ['bart_kurz', 3], ['bart_voll', reg === 'maur' || reg === 'sarazen' ? 4 : 2],
      ['bart_schnurrbart', reg === 'gael' || reg === 'polen' || reg === 'ungarn' ? 3 : 0.8], ['bart_lang', form.alt ? 3 : 0.5]]);
    if (bart) T.push(bart);
  };
  const schuhe = (barfuss = 0.12) => { const s = g3Wahl(r, [['schuhe', 6], ['stiefel', 1.5], [null, barfuss * 10]]); if (s) T.push(s); };
  const krieger = (art) => {
    // art: gambeson, leder, kette, schuppe, ritter, leicht
    const helm = art === 'ritter' ? g3Wahl(r, [['helm_topf', 3], ['helm_nasal', 2]]) : g3Helm(reg);
    if (art === 'gambeson') { T.push('gambeson'); tausch.gambeson = 'livree'; T.push(r() < 0.6 ? 'beinlinge' : 'bruche'); }
    else if (art === 'leder') { T.push('tunika_kurz', 'lederwams', 'beinlinge'); tausch.tunika_kurz = 'livree'; }
    else if (art === 'leicht') { T.push('tunika_kurz', 'beinlinge'); tausch.tunika_kurz = 'livree'; }
    else {
      T.push(art === 'schuppe' ? 'kettenhemd_kurz' : 'kettenhemd');
      if (reg === 'sarazen' || r() < 0.3) { T.push('tunika'); tausch.tunika = 'livree'; } else T.push('waffenrock');
      T.push(art === 'ritter' || r() < 0.25 ? 'kettenbeinlinge' : 'beinlinge');
      if (art === 'ritter' || r() < 0.7) T.push('kettenhaube');
    }
    T.push('guertel_ruestung');
    T.push(r() < 0.6 ? 'stiefel' : 'schuhe');
    const mitHelm = art === 'ritter' || art === 'kette' || art === 'schuppe' ? r() < 0.9 : r() < 0.65;
    if (mitHelm) T.push(helm);
    return mitHelm;
  };
  let haut = g3Eins(r, G3_HAUT[reg] || G3_HAUT['']);
  switch (basis) {
    case 'bauer': {
      koerper();
      const unter = g3Wahl(r, [['kittel', 4], ['tunika', 3], ['tunika_kurz', 2]]);
      T.push(unter);
      if (reg === 'maur') tausch[unter] = 'weiss';
      if (reg === 'gael') { stoff = g3Wahl(r, [[[0.55, 0.42, 0.12], 3], [[0.6, 0.55, 0.42], 2], [stoff, 2]]); }
      if (unter !== 'tunika' || r() < 0.5) T.push(r() < 0.6 ? 'beinlinge' : 'bruche');
      schuhe(reg === 'gael' || reg === 'kymr' ? 0.4 : 0.15);
      if (r() < 0.65) T.push('guertel');
      if ((reg === 'gael' || reg === 'kymr' || reg === 'nord') && r() < 0.45) T.push('mantel');
      const h = reg === 'maur' ? g3Wahl(r, [['helm_turban_zivil', 6], [null, 2]])
        : reg === 'polen' || reg === 'ungarn' ? g3Wahl(r, [['helm_pelzmuetze', 3], ['helm_wollmuetze', 2], [null, 4]])
        : g3Wahl(r, [['gugel', reg === 'nord' ? 4 : 2], ['kapuze', 1], ['helm_wollmuetze', 1], ['helm_kaeppchen', 1], [null, 5]]);
      if (h) T.push(h);
      kopfMann(h && h.startsWith('helm'));
      break;
    }
    case 'buerger': {
      koerper();
      stoff = g3Eins(r, G3_STOFF_STADT); stoff2 = g3Eins(r, G3_STOFF_STADT);
      T.push('tunika', 'beinlinge');
      if (reg === 'maur') tausch.tunika = 'weiss';
      schuhe(0);
      if (r() < 0.8) T.push('guertel');
      if (r() < 0.45) T.push('mantel');
      const h = reg === 'maur' ? 'helm_turban_zivil' : reg === 'polen' || reg === 'ungarn' ? g3Wahl(r, [['helm_kolpak', 2], ['helm_pelzmuetze', 2], [null, 3]])
        : g3Wahl(r, [['helm_kaeppchen', 2], ['gugel', 1], [null, 4]]);
      if (h) T.push(h);
      kopfMann(h && h.startsWith('helm'));
      break;
    }
    case 'handwerker': {
      koerper();
      T.push(r() < 0.6 ? 'kittel' : 'tunika_kurz', r() < 0.6 ? 'beinlinge' : 'bruche');
      schuhe(0.05);
      if (r() < 0.65) { T.push('schuerze'); tausch.schuerze = 'leder'; }
      if (r() < 0.7) T.push('guertel');
      const h = g3Wahl(r, [['helm_wollmuetze', 2], ['helm_kaeppchen', 2], ['gugel', 1], [null, 4]]);
      if (h) T.push(h);
      kopfMann(h && h.startsWith('helm'));
      break;
    }
    case 'bettler': {
      koerper(); form.duenn = 0.4 + r() * 0.5; delete form.dick;
      if (r() < 0.5) form.alt = 0.5 + r() * 0.5;
      stoff = g3Mischen(g3Eins(r, G3_STOFF_LAND), [0.3, 0.28, 0.24], 0.5); stoff2 = g3Mischen(g3Eins(r, G3_STOFF_LAND), [0.3, 0.28, 0.24], 0.5);
      T.push('kittel');
      if (r() < 0.5) T.push('bruche');
      if (r() < 0.35) T.push('gugel');
      schuhe(0.6);
      T.push(g3Wahl(r, [['haar_lang', 3], ['haar_kranz', 1]]), g3Wahl(r, [['bart_lang', 2], ['bart_voll', 2]]));
      break;
    }
    case 'geistlicher': {
      koerper();
      stoff = g3Wahl(r, [[[0.035, 0.035, 0.04], 5], [[0.55, 0.52, 0.46], 2], [[0.28, 0.2, 0.13], 2]]);
      T.push('kutte', r() < 0.6 ? 'strick' : 'guertel', 'schuhe', 'haar_tonsur');
      if (r() < 0.3) T.push(g3Wahl(r, [['bart_kurz', 1], ['bart_voll', 1]]));
      break;
    }
    case 'jaeger': {
      koerper();
      stoff = g3Eins(r, G3_STOFF_WALD); stoff2 = g3Eins(r, G3_STOFF_WALD);
      T.push('tunika_kurz', 'beinlinge', 'guertel');
      tausch.tunika_kurz = 'livree';
      T.push(r() < 0.6 ? 'stiefel' : 'schuhe');
      const h = g3Wahl(r, [['kapuze', 3], ['gugel', 3], [null, 2]]);
      if (h) T.push(h);
      kopfMann(false);
      break;
    }
    case 'soldat': case 'soldat_leder': case 'soldat_kette': case 'soldat_schuppe': case 'held_ritter': {
      koerper();
      const art = basis === 'soldat' ? 'gambeson' : basis === 'held_ritter' ? 'ritter' : basis.slice(7);
      const helm = krieger(art);
      kopfMann(helm);
      break;
    }
    case 'frau': case 'ritterin': case 'ritterin_gambeson': case 'ritterin_leder': case 'ritterin_kette': case 'ritterin_schuppe': case 'ritterin_ritter': {
      g = 'frau';
      koerper();
      if (basis === 'frau') {
        stoff = g3Eins(r, r() < 0.25 ? G3_STOFF_STADT : G3_STOFF_LAND);
        T.push('kleid');
        schuhe(reg === 'gael' || reg === 'kymr' ? 0.4 : 0.15);
        if (r() < 0.55) T.push('guertel');
        if (r() < 0.3) T.push('schuerze');
        if (r() < (reg === 'gael' || reg === 'nord' ? 0.45 : 0.22)) T.push('mantel');
        const h = g3Wahl(r, [['schleier', reg === 'maur' ? 8 : 4], ['bundhaube', 3], ['gugel', 1], [null, reg === 'maur' ? 0.5 : 3]]);
        if (h) T.push(h);
        if (reg === 'maur' && h === 'schleier') tausch.schleier = 'stoff2';
        T.push(g3Wahl(r, [['haar_zopf', 3], ['haar_lang', h ? 1 : 2]]));
      } else {
        const art = basis === 'ritterin' ? 'leicht' : basis === 'ritterin_ritter' ? 'ritter' : basis.slice(9);
        const helm = krieger(art);
        if (!helm || r() < 0.4) T.push('haar_zopf');
      }
      break;
    }
    case 'kind': {
      g = 'kind';
      koerper();
      if (r() < 0.5) {
        form.junge = 0.5 + r() * 0.5;
        T.push(r() < 0.6 ? 'kittel' : 'tunika_kurz');
        if (r() < 0.6) T.push(r() < 0.5 ? 'beinlinge' : 'bruche');
        T.push(g3Wahl(r, [['haar_kurz', 3], ['haar_lang', 1]]));
        if (r() < 0.15) T.push('kapuze');
      } else {
        form.maedchen = 0.5 + r() * 0.5;
        T.push('kleid', g3Wahl(r, [['haar_zopf', 3], ['haar_lang', 2]]));
      }
      schuhe(0.5);
      break;
    }
    default: return null;
  }
  // Farben
  const greis = (form.alt || 0) > 0.55;
  const gw = G3_HAAR_GEW[reg] || G3_HAAR_GEW[''];
  let haar = g3Wahl(r, G3_HAAR.map((c, i) => [c, gw[i]]));
  if (g === 'kind' && r() < 0.4) haar = g3Mischen(haar, G3_HAAR[0], 0.5);
  if (greis) haar = g3Mischen(haar, [0.55, 0.53, 0.5], 0.55 + r() * 0.4);
  else if (form.alt) haar = g3Mischen(haar, [0.45, 0.43, 0.4], 0.35);
  const farben = {
    haut: g3Streuen(r, haut, 0.06), haar: g3Streuen(r, haar, 0.1), stoff: g3Streuen(r, stoff), stoff2: g3Streuen(r, stoff2), leder: g3Streuen(r, g3Eins(r, G3_LEDER), 0.1),
    eisen: g3Streuen(r, [0.42, 0.43, 0.45], 0.08), livree: [0.4, 0.3, 0.2], weiss: g3Streuen(r, g3Eins(r, [[0.8, 0.77, 0.68], [0.72, 0.68, 0.58], [0.66, 0.62, 0.52]]), 0.04),
    borte: g3Eins(r, [[0.65, 0.47, 0.16], [0.5, 0.1, 0.07], [0.12, 0.2, 0.42], [0.6, 0.58, 0.5], [0.2, 0.14, 0.08]]), dunkel: [0.04, 0.03, 0.03],
    lippen: g3Mischen(haut, [0.55, 0.22, 0.2], 0.6), augweiss: [0.85, 0.82, 0.78], iris: g3Eins(r, G3_IRIS), pupille: [0.02, 0.02, 0.02],
  };
  // Klingen blanker als die Rüstung; Holz zuletzt gezogen, damit alle übrigen Farben bleiben, wie sie waren
  farben.stahl = farben.eisen.map((x) => Math.min(1, x * 1.45));
  farben.holz = g3Streuen(r, g3Eins(r, G3_HOLZ), 0.08);
  const teile = [...new Set(T)].sort();
  const pal = new Float32Array(G3_PAL * 3);
  G3_FAECHER.forEach((n, i) => { const c = farben[n]; pal[i * 3] = c[0]; pal[i * 3 + 1] = c[1]; pal[i * 3 + 2] = c[2]; });
  return { g, basis, teile, form, tausch, sicht: null, pal, livree: null, konstGesetzt: null };
}
// Held und Heldin der Spieler (render.js modelFor: held_<Stufe>, ritterin_<Stufe>): feste Kleidung je Rüstung, darüber der
// Umhang in der Wappenfarbe (kein Teil aus dem Kleiderschrank: nah3d.js n3Umhang hängt ihn als Tuch an, umhang: true);
// Kopf (Haar, Bart, Haut, Augen) nach dem Namen, so hat jeder Mitspieler seinen eigenen.
// Ohne Rüstung der schwarze Wams des Edelmanns, im Gambeson ungefärbtes Leinen, ab dem Kettenhemd der Waffenrock in der
// Wappenfarbe, als Ritter mit Kettenbeinlingen und Nasalhelm (das Gesicht bleibt frei)
const G3_HELD = {
  edel: ['tunika_kurz', 'beinlinge', 'stiefel', 'guertel'],
  gambeson: ['gambeson', 'beinlinge', 'stiefel', 'guertel_ruestung'],
  leder: ['tunika_kurz', 'lederwams', 'beinlinge', 'stiefel', 'guertel_ruestung'],
  kette: ['kettenhemd', 'waffenrock', 'beinlinge', 'stiefel', 'guertel_ruestung', 'kettenhaube'],
  schuppe: ['kettenhemd_kurz', 'waffenrock', 'beinlinge', 'stiefel', 'guertel_ruestung', 'kettenhaube'],
  ritter: ['kettenhemd', 'waffenrock', 'kettenbeinlinge', 'stiefel', 'guertel_ruestung', 'kettenhaube', 'helm_nasal'],
};
const G3_HELDIN = { ritterin: 'edel', ritterin_gambeson: 'gambeson', ritterin_leder: 'leder', ritterin_kette: 'kette', ritterin_schuppe: 'schuppe', ritterin_ritter: 'ritter' };
const G3_HELD_STOFF = { edel: [0.03, 0.028, 0.032], gambeson: [0.5, 0.44, 0.33], leder: [0.07, 0.06, 0.05] };
function g3HeldEntwurf(key, r) {
  const frau = key.startsWith('ritterin'), stufe = frau ? G3_HELDIN[key] : key.slice(5);
  if (!G3_HELD[stufe]) return null;
  const g = frau ? 'frau' : 'mann';
  const T = [...G3_HELD[stufe]];
  const form = { muskel: 0.45 + r() * 0.35 };
  if (frau) T.push(g3Wahl(r, [['haar_zopf', 3], ['haar_lang', 2]]));
  else {
    T.push(g3Wahl(r, [['haar_kurz', 5], ['haar_lang', 3]]));
    const bart = g3Wahl(r, [[null, 2], ['bart_kurz', 4], ['bart_voll', 2], ['bart_schnurrbart', 1]]);
    if (bart) T.push(bart);
  }
  const haut = g3Eins(r, G3_HAUT['']);
  const farben = {
    haut: g3Streuen(r, haut, 0.05), haar: g3Wahl(r, G3_HAAR.map((c, i) => [c, G3_HAAR_GEW[''][i]])), stoff: G3_HELD_STOFF[stufe] || [0.07, 0.06, 0.05],
    stoff2: [0.075, 0.068, 0.062], leder: [0.2, 0.11, 0.05], eisen: [0.46, 0.47, 0.5], livree: [0.4, 0.3, 0.2], weiss: [0.78, 0.75, 0.66],
    borte: [0.66, 0.48, 0.15], dunkel: [0.03, 0.025, 0.02], lippen: g3Mischen(haut, [0.55, 0.22, 0.2], 0.6), augweiss: [0.85, 0.82, 0.78],
    iris: g3Eins(r, G3_IRIS), pupille: [0.02, 0.02, 0.02], holz: [0.3, 0.19, 0.09],
  };
  farben.stahl = farben.eisen.map((x) => Math.min(1, x * 1.45));
  const pal = new Float32Array(G3_PAL * 3);
  G3_FAECHER.forEach((n, i) => { const c = farben[n]; pal[i * 3] = c[0]; pal[i * 3 + 1] = c[1]; pal[i * 3 + 2] = c[2]; });
  return { g, basis: frau ? 'ritterin' : 'held', held: true, umhang: true, teile: [...new Set(T)].sort(), form, tausch: { mantel: 'livree' }, sicht: null, pal, livree: null, konstGesetzt: null };
}
const G3_ZIVIL = new Set(['bauer', 'buerger', 'handwerker', 'frau', 'kind']);
function g3Lin(hex) {
  const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16);
  if (!(n >= 0)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
}
function g3Setzen(pal, fach, c) { if (c) { const o = G3_FACH[fach] * 3; pal[o] = c[0]; pal[o + 1] = c[1]; pal[o + 2] = c[2]; } }

// Aussehen der Figur u mit Modellschlüssel key (fest je Kennung, damit sie bei jedem Heranzoomen gleich aussieht und
// alle Mitspieler dieselbe Figur sehen); null, wenn die Grundfigur den Schlüssel nicht kleidet
export function g3Aussehen(u, key) {
  let e = g3Aus.get(u);
  if (e && e.key === key) return e.a;
  // Helden der Spieler: der Kopf nach dem Namen (gleich in jeder Rüstung und bei allen Mitspielern)
  if (u.kind === 'player' || u.kind === 'remote') {
    e = { key, a: g3HeldEntwurf(key, g3Zufall(g3Hash(`held|${u.name || ''}|${u.female ? 'f' : 'm'}`))) };
    g3Aus.set(u, e);
    return e.a;
  }
  if (u.g3s === undefined && u.id == null) Object.defineProperty(u, 'g3s', { value: g3Zaehler++, enumerable: false });
  const a = g3Entwurf(key, g3Zufall(g3Hash(`${u.id ?? `n${u.g3s}`}|${key}`)));
  // Kittelfarbe der Dorf- und Stadtleute wie auf ihren Bögen (life.js); Haarfarbe nach Gegend (G3_HAAR_GEW)
  if (a && typeof u.tunic === 'string' && G3_ZIVIL.has(a.basis) && u.kind === 'peasant') g3Setzen(a.pal, 'stoff', g3Lin(u.tunic));
  e = { key, a };
  g3Aus.set(u, e);
  return a;
}

// Palette für den Shader: Livreefarbe (CSS, sRGB) aus dem Spiel, feste Farben des Gitters dahinter
export function g3Palette(T, a, gi, farbe, c) {
  if (a.livree !== farbe) {
    c.set(farbe || '#8a6e4b').convertSRGBToLinear();
    a.pal[G3_FACH.livree * 3] = c.r; a.pal[G3_FACH.livree * 3 + 1] = c.g; a.pal[G3_FACH.livree * 3 + 2] = c.b;
    a.livree = farbe;
  }
  if (a.konstGesetzt !== gi) {
    gi.konst.forEach((k, i) => { const o = (G3_FAECHER.length + i) * 3; a.pal[o] = k[0]; a.pal[o + 1] = k[1]; a.pal[o + 2] = k[2]; });
    a.konstGesetzt = gi;
  }
  return a.pal;
}

// ---------------------------------------------------------------- Bewegungen
// Spielbewegung -> Bewegung der Bibliothek. Fehlt sie dort, eine verwandte (springen -> jubeln …). Gangarten: [Schritte
// im Clip, Schritte je Schritt des alten Bogens] (gemessen mit tools/zyklus.py und schritt.py an Schrittweite und Takt);
// beim Kind mit seinen kürzeren Beinen entsprechend mehr Schritte
const G3_ERSATZ = { segnen: 'winken', springen: 'jubeln', huepfen: 'laufen' };
const G3_GANG = { gehen: [3, 1.139], laufen: [1, 0.777], gehen_frau: [1, 1], gehen_alt: [1, 1], eimer: [1, 1], schleichen: [1, 1] };
export function g3Bewegung(g, key, anim) {
  const B = GRUND3D[g] && GRUND3D[g].bew;
  if (!B) return null;
  let name = anim;
  if (g === 'frau' && (anim === 'gehen' || anim === 'aufheben') && B[`${anim}_frau`]) name = `${anim}_frau`;
  else if (key === 'bettler' && anim === 'gehen') name = 'gehen_alt';
  // Meshy „Idle“ (stehen) schaut sich um, dreht den Leib bis 90° weg und hebt ein Bein, „Idle_02“ steht breitbeinig
  // geduckt: ruhig steht die eigene Bewegung „stehen_ruhig“ (tools/grund_bewegungen.py)
  else if (anim === 'stehen' && B.stehen_ruhig) name = 'stehen_ruhig';
  else if (anim === 'stehen' && B.stehen2) name = 'stehen2';
  if (!B[name] && G3_ERSATZ[anim]) name = G3_ERSATZ[anim];
  if (!B[name]) return null;
  let gang = G3_GANG[name] || null;
  if (gang) {
    let k = gang[1];
    if (anim === 'huepfen') k = 0.61;
    if (g === 'kind' && (name === 'gehen' || name === 'laufen')) k *= GRUND3D.mann.hoehe / GRUND3D.kind.hoehe;
    gang = [gang[0], k];
  }
  // stuetze: [[ab Sekunde, Träger], …], wo nicht die rechte Faust die Waffe hält (tools/grund_bewegungen.py STUETZE)
  return { name, dauer: B[name][0], schleife: !!B[name][1], gang, stuetze: B[name][2] || null };
}
// Wer die Waffe zur Zeit zeit (Sekunden in der Bewegung) trägt: 'r' die rechte Faust, 'l' die linke, 'rfuss' sie steht mit
// dem Bügel an den Zehen des rechten Fußes (die Armbrust beim Spannen)
export function g3Traeger(bw, zeit) {
  let w = 'r';
  if (bw && bw.stuetze) for (const [t, x] of bw.stuetze) if (t <= zeit + 1e-6) w = x;
  return w;
}
// Handfläche und Daumenachse beider Hände in der Ruhelage (three.js-Achsen, Meter) und Größe k gegenüber dem Mann
export function g3GriffRuhe(g) { return (GRUND3D[g] && GRUND3D[g].griff) || null; }
// Wo die Meshy-Bewegung mit leerer Hand aufgenommen ist, zeigt der Daumen nicht dorthin, wo die Waffe hinge: die Klinge
// über die Bewegung verteilt zum Unterarm hin kippen (Grad, wie tools/griffe_packen.py KIPP bei den alten Figuren;
// der Schnitt der Bibliothek ist derselbe). Die eigenen Bewegungen (tools/grund_bewegungen.py) setzen die Klinge selbst.
const G3_KIPP = { hacken: [0, 0, 110, 135, 135, 135] };
export function g3Kipp(name, q) {
  const k = G3_KIPP[name];
  if (!k) return 0;
  const s = Math.max(0, Math.min(1, q)) * k.length - 0.5, i = Math.floor(s), f = s - i, n = k.length - 1;
  const a = k[Math.max(0, Math.min(n, i))], b = k[Math.max(0, Math.min(n, i + 1))];
  return ((a + (b - a) * f) * Math.PI) / 180;
}
// Zeitpunkt in der Bewegung: Gangarten nach dem Weg (z: alte Schritte, fortlaufend), Schleifen nach der Uhr (s: Sekunden),
// einmalige Bewegungen nach dem Anteil q
export function g3Zeit(bw, q, lauf) {
  const d = bw.dauer;
  if (lauf && bw.gang) { const x = (lauf.z * bw.gang[1]) / bw.gang[0]; return (x - Math.floor(x)) * d; }
  if (lauf && lauf.s != null) return ((lauf.s % d) + d) % d;
  return Math.max(0, Math.min(1, q)) * d;
}
