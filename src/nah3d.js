// 3D-Nahansicht: Wer nah heranzoomt (Kamera-Zoom ab NAH3D_AB), sieht die Figuren zu Fuß nicht mehr als vorgerenderte
// Bögen mit acht Richtungen und acht Bildern, sondern live in 3D: dieselben Meshy-Körper mit Bemalung, Rüstung und Helm
// (tools/nah3d_export.py, als glTF in assets/modelle/), mit three.js gezeichnet. Die Bewegung läuft stufenlos, wechselt
// weich überblendet, und die Figur dreht sich stufenlos in ihre Richtung. Kamera, Licht und Farbanpassung sind die der
// Bögen (tools/sprites.py, tools/sprite_pack.py), die Wappenfarbe färbt der Shader nach derselben Maske wie dort.
// Gezeichnet wird je Figur in eine kleine WebGL-Leinwand, die gleich danach in das Spielbild kommt; so bleibt die
// Reihenfolge der Malerei (vorn verdeckt hinten) wie bei den Bögen. Waffen, Schilde, Werkzeug und Umhang zeichnet
// weiter render.js an die Hände, deren Lage hier aus dem Skelett kommt.
// Tiere (nah3dTier): Blender-Tiere aus tools/tiere.py --glb, Gitter mit Farbe je Eckpunkt und den Bewegungen in
// derselben Datei (assets/modelle/tier_<art>.glb), im Maßstab ihrer Bögen.
// three.js (r147, MIT) liegt in assets/vendor/three/ und wird erst beim ersten Heranzoomen geladen. Fehlt es (die
// Einzeldatei ohne Ordner) oder kann der Rechner kein WebGL, bleiben die Bögen.
import { G } from './state.js';
import { NAH3D_FIG, NAH3D_BEW } from './nah3d_daten.js';
import { NAH3D_TIER } from './nah3d_tiere.js';
import { opts } from './optionen.js';

// Ab diesem Kamera-Zoom (Standard 2, höchstens 5) sind die Figuren in 3D
export const NAH3D_AB = 3;
// Höchstens so viele 3D-Figuren je Bild; die übrigen bleiben Bögen
const N3_MAX = 48;
// Grenze je Bild, die sich nach der Zeit richtet: im Mittel über 12 ms für die 3D-Figuren eine weniger, unter 6 ms und
// ausgeschöpft eine mehr (höchstens N3_MAX, mindestens 6). Der Held zählt nicht mit.
let n3Grenze = N3_MAX, n3Schnitt = 0;
// Höhe einer Figur in Figureneinheiten (render.js FIG3D_H) und Blickwinkel der Bögen (30° von oben, 45° gedreht)
const N3_FIGH = 26, N3_EL = Math.PI / 6, N3_AZ = Math.PI / 4;
// Überblenden zwischen zwei Bewegungen (Sekunden) und Drehgeschwindigkeit (je Sekunde ein Anteil des Restwinkels)
const N3_BLEND = 0.18, N3_DREH = 12;

let n3 = null;               // null: nicht gestartet, 'laedt', 'fehler', 'zu langsam' oder die Werkzeuge
const n3Modelle = new Map(); // Schlüssel -> { st, gltf, uni }
const n3Bew = new Map();     // Grundfigur -> { st, clips }
const n3Fig = new Map();     // Figur (unit) -> Instanz mit eigenem Skelett und Mischer
let n3Bild = 0, n3ImBild = 0;
// figuren und ms: im letzten Bild nah gezeichnete Figuren und die Zeit dafür; msGesamt zählt auf
export const nah3dStats = { figuren: 0, ms: 0, msGesamt: 0 };
let n3Ms = 0;

function n3Skript(src) {
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = ok; s.onerror = () => no(new Error(`${src} fehlt`));
    document.head.appendChild(s);
  });
}

function n3Starten() {
  if (n3) return;
  n3 = 'laedt';
  (async () => {
    if (!window.THREE) await n3Skript('assets/vendor/three/three.min.js');
    if (!window.THREE.GLTFLoader) await n3Skript('assets/vendor/three/GLTFLoader.js');
    if (!window.THREE.SkeletonUtils) await n3Skript('assets/vendor/three/SkeletonUtils.js');
    const T = window.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 320;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    const scene = new T.Scene();
    scene.matrixWorldAutoUpdate = false;   // jede Figur rechnet ihre Matrizen selbst, bevor sie gerendert wird
    // Licht wie beim Rendern der Bögen (Sonne 4,6, Gegenlicht 2,5, Himmel 0,62/0,60/0,56 × 0,8), Blender-Richtungen
    // (x, y, z) als three.js (x, z, -y)
    const sun = new T.DirectionalLight(0xffffff, 4.6 / Math.PI); sun.position.set(-0.663, 0.643, 0.383);
    const rim = new T.DirectionalLight(0xffffff, 2.5 / Math.PI); rim.position.set(-0.579, 0.574, -0.579);
    scene.add(sun, rim, new T.AmbientLight(new T.Color(0.62, 0.60, 0.56), 0.8));
    // Kamera: senkrecht projiziert, 30° von oben, um 45° gedreht wie die Bögen; der Ursprung (Fußpunkt) liegt in der
    // Mitte der Blickebene, die Grenzen setzt jede Figur selbst
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
    cam.position.set(Math.sin(N3_AZ) * Math.cos(N3_EL) * 30, Math.sin(N3_EL) * 30, Math.cos(N3_AZ) * Math.cos(N3_EL) * 30);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true);
    const rechts = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const oben = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); n3 = 'fehler'; });
    n3 = { T, renderer, canvas, scene, cam, rechts, oben, loader: new T.GLTFLoader(), w: canvas.width, h: canvas.height, v: new T.Vector3() };
  })().catch((e) => { console.warn('3D-Nahansicht nicht verfügbar:', e && e.message); n3 = 'fehler'; });
}

// ---------------------------------------------------------------- Shader: Wappenfarbe und Farbanpassung der Bögen
// Maske (tools/sprite_pack.py): Gewicht nach Farbton (um nahMaske.x, Breite .y), Sättigung (ab .w, Breite nahMaskeS)
// und Helligkeit (> 0,12) der angepassten Grundfarbe. Am Ende wie im Spiel: Farbanpassung, unter der Maske grau, darüber
// die Wappenfarbe × Helligkeit / hell (.z).
const N3_KOPF = `
uniform vec3 nahLivree;
uniform vec4 nahMaske;
uniform float nahMaskeS;
uniform float nahMaskeAn;
uniform float nahWunde;
uniform float nahWundeV;
uniform float nahGradeAn;
varying vec3 vNahP;
float nahW = 0.0;
vec3 nahSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 nahGrade(vec3 c) {
  c = pow(clamp(c * 1.25, 0.0, 1.0), vec3(0.92));
  c = clamp((c - 0.5) * 1.08 + 0.5, 0.0, 1.0);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = clamp(l + (c - l) * 1.35, 0.0, 1.0);
  return clamp(c * vec3(1.05, 1.015, 0.95), 0.0, 1.0);
}
float nahGewicht(vec3 lin) {
  if (nahMaskeAn < 0.5) return 0.0;
  vec3 c = nahGrade(nahSRGB(lin));
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), d = max(mx - mn, 1e-6);
  float h = mx == c.r ? mod((c.g - c.b) / d, 6.0) : (mx == c.g ? (c.b - c.r) / d + 2.0 : (c.r - c.g) / d + 4.0);
  h *= 60.0;
  float s = (mx - mn) / max(mx, 1e-6);
  return clamp(1.0 - abs(h - nahMaske.x) / nahMaske.y, 0.0, 1.0) * clamp((s - nahMaske.w) / nahMaskeS, 0.0, 1.0) * step(0.12, mx);
}
float nahHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float nahRausch(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(nahHash(i), nahHash(i + vec3(1, 0, 0)), f.x), mix(nahHash(i + vec3(0, 1, 0)), nahHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(nahHash(i + vec3(0, 0, 1)), nahHash(i + vec3(1, 0, 1)), f.x), mix(nahHash(i + vec3(0, 1, 1)), nahHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// Wunden wie auf den Bögen (render.js paintWounds): ab halbem Leben Blut am Leib und Dreck an Beinen und Saum, kaum noch
// stehend mehr davon und alles etwas verdreckt. Flecken an festen Stellen des Körpers (Lage im Grundmodell, in Metern),
// drei Muster nach nahWundeV
vec3 nahWunden(vec3 c) {
  if (nahWunde < 0.5) return c;
  vec3 p = vNahP * 8.0 + nahWundeV * 13.7;
  float n = nahRausch(p) * 0.65 + nahRausch(p * 2.3 + 5.1) * 0.35;
  float schwer = step(1.5, nahWunde), v = max(c.r, max(c.g, c.b));
  float oben = smoothstep(0.7, 0.85, vNahP.y);
  float blut = smoothstep(0.70 - 0.06 * schwer, 0.74 - 0.06 * schwer, n) * oben;
  float dreck = smoothstep(0.62 - 0.05 * schwer, 0.68 - 0.05 * schwer, nahRausch(p * 0.7 + 2.0)) * (1.0 - oben);
  if (schwer > 0.5) c = mix(c, vec3(0.157, 0.094, 0.047), 0.2);
  c = mix(c, vec3(0.66, 0.06, 0.05) * (0.45 + 0.55 * v), blut * (0.6 + 0.12 * schwer));
  return mix(c, vec3(0.26, 0.19, 0.11), dreck * (0.42 + 0.13 * schwer));
}
vec3 nahFarbe(vec3 c) {
  // Die Bögen der Figuren sind beim Packen farblich angepasst, die der Tiere nicht (tools/tiere_packen.py)
  if (nahGradeAn > 0.5) c = nahGrade(c);
  if (nahW > 0.0) {
    float v = max(c.r, max(c.g, c.b));
    vec3 grund = c * (1.0 - nahW) + vec3(0.92 * v * nahW);
    c = nahLivree * min(1.0, v / nahMaske.z) * nahW + grund * (1.0 - nahW);
  }
  return nahWunden(c);
}
`;

function n3Vorbereiten(g) {
  const T = n3.T;
  const uni = { nahLivree: { value: new T.Color(0.6, 0.5, 0.4) }, nahMaske: { value: new T.Vector4(182, 26, 0.82, 0.18) }, nahMaskeS: { value: 0.2 }, nahMaskeAn: { value: 0 },
    nahWunde: { value: 0 }, nahWundeV: { value: 0 }, nahGradeAn: { value: 1 } };
  const fertig = new Set();
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (fertig.has(m)) continue;
      fertig.add(m);
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, uni);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vNahP;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNahP = position;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\n${N3_KOPF}`)
          .replace('#include <map_fragment>', '#include <map_fragment>\nnahW = nahGewicht(diffuseColor.rgb);')
          .replace('#include <encodings_fragment>', '#include <encodings_fragment>\ngl_FragColor.rgb = nahFarbe(gl_FragColor.rgb);');
      };
      m.customProgramCacheKey = () => 'nah3d';
      m.needsUpdate = true;
    }
  });
  return uni;
}

function n3Modell(key) {
  let m = n3Modelle.get(key);
  if (!m) {
    m = { st: 'laedt' };
    n3Modelle.set(key, m);
    n3.loader.load(`assets/modelle/${key}.glb`, (g) => { m.uni = n3Vorbereiten(g); m.gltf = g; m.clips = new Map(g.animations.map((a) => [a.name, a])); m.st = 'ok'; }, undefined, () => { m.st = 'fehler'; });
  }
  return m.st === 'ok' ? m : null;
}
function n3Bewegungen(base) {
  let b = n3Bew.get(base);
  if (!b) {
    b = { st: 'laedt' };
    n3Bew.set(base, b);
    n3.loader.load(`assets/modelle/bew_${base}.glb`, (g) => { b.clips = new Map(g.animations.map((a) => [a.name, a])); b.st = 'ok'; }, undefined, () => { b.st = 'fehler'; });
  }
  return b.st === 'ok' ? b : null;
}

// ---------------------------------------------------------------- Figuren
function n3Instanz(u, key, m) {
  const T = n3.T;
  let f = n3Fig.get(u);
  if (f && f.key !== key) { n3Fig.delete(u); f = null; }
  if (!f) {
    const root = T.SkeletonUtils.clone(m.gltf.scene);
    const knochen = {};
    root.traverse((o) => { if (o.isBone && (o.name === 'RightHand' || o.name === 'LeftHand' || o.name === 'Hips' || o.name === 'Head')) knochen[o.name] = o; });
    const alle = [];
    root.traverse((o) => { if (o.isBone) alle.push(o); });
    f = { key, root, knochen, alle, mixer: new T.AnimationMixer(root), acts: new Map(), cur: null, prev: null, prevT: 0, f0: 0, ang: null, t: 0 };
    n3Fig.set(u, f);
  }
  f.bild = n3Bild;
  return f;
}
function n3Aktion(f, b, name) {
  let a = f.acts.get(name);
  if (!a) {
    const clip = b.clips.get(name);
    if (!clip) return null;
    a = f.mixer.clipAction(clip);
    a.play(); a.setEffectiveWeight(0);
    f.acts.set(name, a);
  }
  return a;
}

// Neues Bild (render.js, vor den Figuren): Figuren, die eine Weile nicht mehr nah gezeichnet wurden, vergessen
export function nah3dNeuesBild() {
  n3Bild++;
  nah3dStats.figuren = n3ImBild; n3ImBild = 0;
  nah3dStats.ms = n3Ms; nah3dStats.msGesamt += n3Ms;
  if (nah3dStats.figuren) {
    n3Schnitt = n3Schnitt * 0.9 + n3Ms * 0.1;
    if (n3Bild % 10 === 0) {
      if (n3Schnitt > 12 && n3Grenze > 6) n3Grenze--;
      else if (n3Schnitt < 6 && nah3dStats.figuren >= n3Grenze && n3Grenze < N3_MAX) n3Grenze++;
    }
    // Selbst mit wenigen Figuren zu langsam (etwa ohne Grafikkarte): ganz abschalten, die Bögen übernehmen
    if (n3Grenze <= 6 && n3Schnitt > 30 && typeof n3 === 'object') {
      console.warn('3D-Nahansicht zu langsam, bleibe bei den Bögen');
      n3.renderer.dispose(); n3Fig.clear(); n3 = 'zu langsam';
    }
  }
  nah3dStats.grenze = n3Grenze; n3Ms = 0;
  if (n3Bild % 60 === 0) for (const [u, f] of n3Fig) if (n3Bild - f.bild > 120) n3Fig.delete(u);
}

// Soll in 3D gezeichnet werden? Startet beim ersten Mal three.js. zoom: Kamera-Zoom
export function nah3dAn(zoom) {
  if (zoom < NAH3D_AB || opts().nah3d === false || n3 === 'fehler') return false;
  if (!n3) n3Starten();
  return typeof n3 === 'object';
}

// Figur u mit Modell key in der Bewegung anim zum Anteil q (0…1) zeichnen. ss: Bildpunkte je Figureneinheit,
// farbe: Wappenfarbe (CSS), richtung: [dx, dy] Blickrichtung in Feldern oder null (dann die alte), wunde: 0 heil, 1 blutig,
// 2 schwer verwundet (render.js hurtLevel), muster: welches der drei Fleckenmuster. Gibt null zurück,
// solange Modell oder Bewegung fehlen (dann zeichnet render.js den Bogen), sonst { pt(name), malen(c) }:
// pt liefert die Lage eines Knochens (RightHand, LeftHand, Hips, Head) in Figureneinheiten relativ zum Fußpunkt.
export function nah3dFigur(u, key, anim, q, farbe, ss, richtung, wunde = 0, muster = 0) {
  if (typeof n3 !== 'object' || (n3ImBild >= n3Grenze && u.kind !== 'player')) return null;
  const M = NAH3D_FIG[key];
  if (!M || !NAH3D_BEW[M.grund] || !NAH3D_BEW[M.grund][anim]) return null;
  const m = n3Modell(key), b = n3Bewegungen(M.grund);
  if (!m || !b) return null;
  const t0 = performance.now();
  const T = n3.T, f = n3Instanz(u, key, m);
  const a = n3Aktion(f, b, anim);
  if (!a) return null;
  n3ImBild++;
  // Bewegung: Anteil q der Dauer, beim Wechsel die alte eingefroren ausblenden
  const jetzt = t0 / 1000;
  if (f.cur !== a) {
    if (f.cur) { f.prev = f.cur; f.prevT = f.cur.time; f.f0 = jetzt; }
    f.cur = a;
  }
  const dur = a.getClip().duration;
  a.time = Math.max(0, Math.min(dur - 1e-4, q * dur));
  let fade = f.prev ? Math.min(1, (jetzt - f.f0) / N3_BLEND) : 1;
  if (f.prev === a) fade = 1;
  for (const [, x] of f.acts) x.setEffectiveWeight(x === a ? fade : x === f.prev && fade < 1 ? 1 - fade : 0);
  if (f.prev && fade < 1) f.prev.time = f.prevT; else f.prev = null;
  f.mixer.update(0);
  // Richtung: Richtung d der Bögen ist um d·45° gedreht; stufenlos und gedämpft nachgeführt
  if (richtung) {
    const ziel = Math.atan2(richtung[0], richtung[1]);
    if (f.ang === null) f.ang = ziel;
    else {
      const dt = Math.min(0.25, Math.max(0, jetzt - (f.t || jetzt)));
      let d = ziel - f.ang;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      f.ang += d * Math.min(1, dt * N3_DREH);
    }
  }
  f.t = jetzt;
  f.root.rotation.set(0, f.ang || 0, 0);
  f.root.updateMatrixWorld(true);
  // Ausschnitt aus den Knochen (Blickebene, Meter) mit Rand; Maßstab wie bei den Bögen: eine Figur von M.meter Höhe
  // ist FIG3D_H Einheiten hoch (senkrecht projiziert, also × cos 30°)
  const upm = N3_FIGH / (M.meter * Math.cos(N3_EL)), s = ss * upm;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const v = n3.v;
  // Die Weltmatrizen sind oben schon gerechnet (updateMatrixWorld): nur ablesen, nicht je Knochen neu rechnen
  for (const bo of f.alle) {
    v.setFromMatrixPosition(bo.matrixWorld);
    const vx = v.dot(n3.rechts), vy = v.dot(n3.oben);
    if (vx < x0) x0 = vx; if (vx > x1) x1 = vx; if (vy < y0) y0 = vy; if (vy > y1) y1 = vy;
  }
  const rand = 0.32 * M.meter / 1.8;
  x0 -= rand; x1 += rand; y0 -= rand; y1 += rand * 1.2;
  let W = Math.ceil((x1 - x0) * s), H = Math.ceil((y1 - y0) * s), sk = 1;
  if (W > 1024 || H > 1024) { sk = 1024 / Math.max(W, H); W = Math.ceil(W * sk); H = Math.ceil(H * sk); }
  W = Math.max(8, W); H = Math.max(8, H);
  if (W > n3.w || H > n3.h) {
    n3.w = Math.max(n3.w, W); n3.h = Math.max(n3.h, H);
    n3.renderer.setSize(n3.w, n3.h, false);
  }
  const cam = n3.cam;
  cam.left = x0; cam.right = x0 + W / (s * sk); cam.bottom = y1 - H / (s * sk); cam.top = y1;
  cam.updateProjectionMatrix();
  // Wappenfarbe und Maske dieses Modells
  m.uni.nahLivree.value.set(farbe || '#8a6e4b');
  if (M.maske) { m.uni.nahMaske.value.set(M.maske[0], M.maske[1], M.maske[2], M.maske[3]); m.uni.nahMaskeS.value = M.maske[4]; m.uni.nahMaskeAn.value = 1; }
  else m.uni.nahMaskeAn.value = 0;
  m.uni.nahWunde.value = wunde; m.uni.nahWundeV.value = muster;
  const r = n3.renderer;
  r.setViewport(0, n3.h - H, W, H);
  r.setScissor(0, n3.h - H, W, H);
  r.setScissorTest(true);
  r.clear();
  n3.scene.add(f.root);
  r.render(n3.scene, cam);
  n3.scene.remove(f.root);
  const bx = x0 * upm, by = -y1 * upm, bw = W / (s * sk) * upm, bh = H / (s * sk) * upm;
  const kn = {};
  for (const n in f.knochen) {
    v.setFromMatrixPosition(f.knochen[n].matrixWorld);
    kn[n] = { x: v.dot(n3.rechts) * upm, y: -v.dot(n3.oben) * upm };
  }
  n3Ms += performance.now() - t0;
  const cv = n3.canvas;
  return {
    pt: (name) => kn[name] || null,
    // Das Übertragen ins Spielbild wartet auf die Grafikkarte: mitmessen
    malen: (c) => { const t1 = performance.now(); c.drawImage(cv, 0, 0, W, H, bx, by, bw, bh); n3Ms += performance.now() - t1; },
  };
}

// Tier a der Art kind in der Bewegung anim (stehen, gehen, rennen, grasen, erlegt) zeichnen. t: Uhr der Bewegung in
// Sekunden (Gehen und Rennen: die Laufzeit des Tiers, sonst die Spielzeit), ss: Bildpunkte je Figureneinheit, richtung:
// [dx, dy] in Feldern, K: Figureneinheiten je Bildpunkt seines Bogens (render.js TIER_K). Gibt null zurück, solange das
// Modell fehlt oder lädt (dann zeichnet render.js den Bogen), sonst { malen(c) } mit dem Fußpunkt im Ursprung.
export function nah3dTier(a, kind, anim, t, ss, richtung, K) {
  if (typeof n3 !== 'object' || n3ImBild >= n3Grenze) return null;
  const D = NAH3D_TIER[kind];
  if (!D || !D.bew[anim]) return null;
  const key = `tier_${kind}`, m = n3Modell(key);
  if (!m) return null;
  const t0 = performance.now();
  const f = n3Instanz(a, key, m);
  const act = n3Aktion(f, m, anim);
  if (!act) return null;
  n3ImBild++;
  const hz = anim === 'gehen' ? D.gehen : anim === 'rennen' ? D.rennen : 1 / Math.max(0.5, D.bew[anim]);
  const q = anim === 'erlegt' ? 0 : ((t * hz) % 1 + 1) % 1;
  const jetzt = t0 / 1000;
  if (f.cur !== act) {
    if (f.cur) { f.prev = f.cur; f.prevT = f.cur.time; f.f0 = jetzt; }
    f.cur = act;
  }
  const dur = act.getClip().duration;
  act.time = Math.max(0, Math.min(dur - 1e-4, q * dur));
  let fade = f.prev ? Math.min(1, (jetzt - f.f0) / N3_BLEND) : 1;
  if (f.prev === act) fade = 1;
  for (const [, x] of f.acts) x.setEffectiveWeight(x === act ? fade : x === f.prev && fade < 1 ? 1 - fade : 0);
  if (f.prev && fade < 1) f.prev.time = f.prevT; else f.prev = null;
  f.mixer.update(0);
  if (richtung) {
    const ziel = Math.atan2(richtung[0], richtung[1]);
    if (f.ang === null) f.ang = ziel;
    else {
      const dt = Math.min(0.25, Math.max(0, jetzt - (f.t || jetzt)));
      let d = ziel - f.ang;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      f.ang += d * Math.min(1, dt * N3_DREH * 0.6);
    }
  }
  f.t = jetzt;
  f.root.rotation.set(0, f.ang || 0, 0);
  f.root.updateMatrixWorld(true);
  // Maßstab wie der Bogen: ein Meter senkrecht sind K · px_m Figureneinheiten (in der Blickebene / cos 30°)
  const upm = K * D.px_m / Math.cos(N3_EL), s = ss * upm;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const v = n3.v;
  for (const bo of f.alle) {
    v.setFromMatrixPosition(bo.matrixWorld);
    const vx = v.dot(n3.rechts), vy = v.dot(n3.oben);
    if (vx < x0) x0 = vx; if (vx > x1) x1 = vx; if (vy < y0) y0 = vy; if (vy > y1) y1 = vy;
  }
  // Knochen enden vor Nase, Ohren, Pfoten und Schwanzspitze: Rand nach der Größe des Tiers
  const rand = 0.3 * D.hoehe + 0.03;
  x0 -= rand; x1 += rand; y0 -= rand; y1 += rand * 1.3;
  let W = Math.ceil((x1 - x0) * s), H = Math.ceil((y1 - y0) * s), sk = 1;
  if (W > 1024 || H > 1024) { sk = 1024 / Math.max(W, H); W = Math.ceil(W * sk); H = Math.ceil(H * sk); }
  W = Math.max(8, W); H = Math.max(8, H);
  if (W > n3.w || H > n3.h) {
    n3.w = Math.max(n3.w, W); n3.h = Math.max(n3.h, H);
    n3.renderer.setSize(n3.w, n3.h, false);
  }
  const cam = n3.cam;
  cam.left = x0; cam.right = x0 + W / (s * sk); cam.bottom = y1 - H / (s * sk); cam.top = y1;
  cam.updateProjectionMatrix();
  m.uni.nahMaskeAn.value = 0; m.uni.nahWunde.value = 0; m.uni.nahGradeAn.value = 0;
  const r = n3.renderer;
  r.setViewport(0, n3.h - H, W, H);
  r.setScissor(0, n3.h - H, W, H);
  r.setScissorTest(true);
  r.clear();
  n3.scene.add(f.root);
  r.render(n3.scene, cam);
  n3.scene.remove(f.root);
  const bx = x0 * upm, by = -y1 * upm, bw = W / (s * sk) * upm, bh = H / (s * sk) * upm;
  n3Ms += performance.now() - t0;
  const cv = n3.canvas;
  return { malen: (c) => { const t1 = performance.now(); c.drawImage(cv, 0, 0, W, H, bx, by, bw, bh); n3Ms += performance.now() - t1; } };
}

// Für Proben: Zustand der 3D-Nahansicht
if (typeof window !== 'undefined') {
  window.__nah3d = () => ({ ...nah3dStats, zustand: n3 && typeof n3 === 'object' ? 'bereit' : n3, figurenGesamt: n3Fig.size,
    modelle: [...n3Modelle].map(([k, m]) => `${k}:${m.st}`), bewegungen: [...n3Bew].map(([k, b]) => `${k}:${b.st}`) });
}
