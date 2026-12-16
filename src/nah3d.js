// 3D-Nahansicht: Wer nah heranzoomt (Kamera-Zoom ab NAH3D_AB), sieht die Figuren zu Fuß nicht mehr als vorgerenderte
// Bögen mit acht Richtungen und acht Bildern, sondern live in 3D: dieselben Meshy-Körper mit Bemalung, Rüstung und Helm
// (tools/nah3d_export.py, als glTF in assets/modelle/), mit three.js gezeichnet. Die Bewegung läuft stufenlos, wechselt
// weich überblendet, und die Figur dreht sich stufenlos in ihre Richtung. Kamera, Licht und Farbanpassung sind die der
// Bögen (tools/sprites.py, tools/sprite_pack.py), die Wappenfarbe färbt der Shader nach derselben Maske wie dort.
// Gezeichnet wird je Figur in eine kleine WebGL-Leinwand, die gleich danach in das Spielbild kommt; so bleibt die
// Reihenfolge der Malerei (vorn verdeckt hinten) wie bei den Bögen. Waffen, Schilde, Werkzeug und Umhang zeichnet
// weiter render.js an die Hände, deren Lage hier aus dem Skelett kommt.
// Grundfigur (grund3d.js): Bauern, Bürger, Frauen, Kinder, Soldaten und Ritter des Spiels sind statt der Meshy-Körper
// eine gemeinsame Blender-Figur mit Kleiderschrank, zufälligem Aussehen und der großen Bewegungsbibliothek. Der Held,
// Mitspieler und die Vorschau bleiben die Meshy-Körper. Braucht WebGL2 (Musterkacheln als Texturfeld).
// Tiere (nah3dTier): Blender-Tiere aus tools/tiere.py --glb, Gitter mit Farbe je Eckpunkt und den Bewegungen in
// derselben Datei (assets/modelle/tier_<art>.glb), im Maßstab ihrer Bögen.
// three.js (r147, MIT) liegt in assets/vendor/three/ und wird erst beim ersten Heranzoomen geladen. Fehlt es (die
// Einzeldatei ohne Ordner) oder kann der Rechner kein WebGL, bleiben die Bögen.
import { G } from './state.js';
import { NAH3D_FIG, NAH3D_BEW } from './nah3d_daten.js';
import { NAH3D_TIER } from './nah3d_tiere.js';
import { opts } from './optionen.js';
import { G3_PAL, g3Basis, g3Fehler, g3Kacheln, g3GitterFuer, g3Formen, g3Stand, g3Aussehen, g3Palette, g3Bewegung, g3Zeit, g3BewDatei, g3Traeger, g3GriffRuhe, g3Kipp } from './grund3d.js';

// Ab diesem Kamera-Zoom (Standard 2, höchstens 5) sind die Figuren in 3D
export const NAH3D_AB = 3;
// Höchstens so viele 3D-Figuren je Bild; die übrigen bleiben Bögen. Seit alle auf einem Sammelbogen liegen, kosten sie
// wenig (bei 48 Figuren gut 3 ms statt über 80 ms); in großen Schlachten sind sie sogar billiger als die vielen
// verschiedenen Bögen, die sonst neu zu malen wären
const N3_MAX = 120;
// Grenze je Bild, die sich nach der Zeit richtet: im Mittel über 12 ms für die 3D-Figuren weniger, unter 6 ms und
// ausgeschöpft mehr (anfangs 48, höchstens N3_MAX, mindestens 6). Der Held zählt nicht mit.
let n3Grenze = 48, n3Schnitt = 0;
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
    canvas.__glFest = true;   // gpu2d.js: nur hochladen, wenn n3Bogen eine neue Fassung gezeichnet hat (__gv)
    // blick: Blickrichtung in die Szene (Tiefe der Waffe gegenüber dem Körper, n3Griff)
    const blick = cam.position.clone().normalize().negate();
    n3 = { T, renderer, canvas, scene, cam, rechts, oben, blick, loader: new T.GLTFLoader(), w: canvas.width, h: canvas.height, v: new T.Vector3(), c: new T.Color(),
      gv: [new T.Vector3(), new T.Vector3(), new T.Vector3()] };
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
    nahWunde: { value: 0 }, nahWundeV: { value: 0 }, nahGradeAn: { value: 1 }, g3BeinK: { value: new T.Vector4(-9, -9, -9, -9) }, g3BeinArt: { value: 0 } };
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
        // Reiter (wie die Grundfigur, N3_GRUND_V): Anteil der Ecke am abgewandten Bein, je nach g3BeinArt nur dieses Bein
        // (1) oder alles außer ihm (2)
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vNahP;\nvarying float vG3Bein;\n#ifdef USE_SKINNING\nuniform vec4 g3BeinK;
float g3Im(float i) { vec4 d = abs(g3BeinK - vec4(i)); return step(min(min(d.x, d.y), min(d.z, d.w)), 0.5); }\n#endif`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvNahP = position;\n#ifdef USE_SKINNING
vG3Bein = skinWeight.x * g3Im(skinIndex.x) + skinWeight.y * g3Im(skinIndex.y) + skinWeight.z * g3Im(skinIndex.z) + skinWeight.w * g3Im(skinIndex.w);
#else\nvG3Bein = 0.0;\n#endif`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nuniform float g3BeinArt;\nvarying float vG3Bein;\n${N3_KOPF}`)
          .replace('#include <clipping_planes_fragment>', 'if (g3BeinArt > 0.5 && ((vG3Bein > 0.5) != (g3BeinArt < 1.5))) discard;\n#include <clipping_planes_fragment>')
          .replace('#include <map_fragment>', '#include <map_fragment>\nnahW = nahGewicht(diffuseColor.rgb);')
          .replace('#include <encodings_fragment>', '#include <encodings_fragment>\ngl_FragColor.rgb = nahFarbe(gl_FragColor.rgb);');
      };
      m.customProgramCacheKey = () => 'nah3d';
      m.needsUpdate = true;
    }
  });
  return uni;
}

// ---------------------------------------------------------------- Grundfigur: ein Stoff für alle
// Farbe aus der Palette der Figur (drei Fächer je Ecke, gemischt nach den Masken), Musterkachel als Würfelprojektion auf
// die Ruhelage (das Muster bleibt am Stoff), Umgebungsverdeckung, Glanz für Eisen; danach dieselbe Farbanpassung und
// dieselben Wunden wie bei den Meshy-Körpern. Wie die Probe in tools/grundfigur.py.
const N3_GRUND_V = `
attribute vec4 g3C;
attribute vec4 g3S;
attribute float g3K;
varying vec4 vG3C;
varying vec4 vG3S;
varying vec3 vG3P;
varying vec3 vG3N;
varying float vG3K;
varying vec3 vNahP;
// Reiter: Knochen des abgewandten Beins (Oberschenkel, Unterschenkel, Fuß, Zehen); vG3Bein wie stark der Punkt an ihnen hängt
uniform vec4 g3BeinK;
varying float vG3Bein;
float g3Im(float i) { vec4 d = abs(g3BeinK - vec4(i)); return step(min(min(d.x, d.y), min(d.z, d.w)), 0.5); }
`;
const N3_GRUND_F = `
uniform float g3BeinArt;
varying float vG3Bein;
uniform vec3 g3Pal[${G3_PAL}];
uniform mediump sampler2DArray g3Kach;
varying vec4 vG3C;
varying vec4 vG3S;
varying vec3 vG3P;
varying vec3 vG3N;
varying float vG3K;
vec3 g3Farbe() {
  vec3 c = mix(mix(g3Pal[int(vG3S.x + 0.5)], g3Pal[int(vG3S.y + 0.5)], vG3C.y), g3Pal[int(vG3S.z + 0.5)], vG3C.z);
  if (vG3S.w < 254.5) {
    vec3 w = pow(abs(normalize(vG3N)), vec3(4.0));
    w /= w.x + w.y + w.z + 1e-5;
    vec3 p = vG3P * vG3K;
    float l = floor(vG3S.w + 0.5);
    float t = texture(g3Kach, vec3(-p.z, p.y, l)).r * w.x + texture(g3Kach, vec3(p.x, -p.z, l)).r * w.y + texture(g3Kach, vec3(p.x, p.y, l)).r * w.z;
    c *= t * 0.9 + 0.55;
  }
  return c * vG3C.x;
}
`;
let n3G = null;   // null: noch nicht angelegt, 'aus' (kein WebGL2) oder { mat, uni }
function n3GrundStoff() {
  if (n3G) return n3G === 'aus' ? null : n3G;
  const T = n3.T;
  if (!n3.renderer.capabilities.isWebGL2 || !T.DataArrayTexture) { n3G = 'aus'; return null; }
  const uni = { nahLivree: { value: new T.Color(0.6, 0.5, 0.4) }, nahMaske: { value: new T.Vector4(182, 26, 0.82, 0.18) }, nahMaskeS: { value: 0.2 }, nahMaskeAn: { value: 0 },
    nahWunde: { value: 0 }, nahWundeV: { value: 0 }, nahGradeAn: { value: 1 }, g3Pal: { value: new Float32Array(G3_PAL * 3) }, g3Kach: { value: g3Kacheln(T) },
    g3BeinK: { value: new T.Vector4(-9, -9, -9, -9) }, g3BeinArt: { value: 0 } };
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.8, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${N3_GRUND_V}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvG3C = g3C; vG3S = g3S; vG3P = position; vG3N = normal; vG3K = g3K; vNahP = position;\n' +
        'vG3Bein = skinWeight.x * g3Im(skinIndex.x) + skinWeight.y * g3Im(skinIndex.y) + skinWeight.z * g3Im(skinIndex.z) + skinWeight.w * g3Im(skinIndex.w);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${N3_KOPF}\n${N3_GRUND_F}`)
      // Reiter in zwei Bildern (n3Bogen): 1 nur das abgewandte Bein (unter das Pferd), 2 alles andere (über das Pferd)
      .replace('#include <clipping_planes_fragment>', 'if (g3BeinArt > 0.5 && ((vG3Bein > 0.5) != (g3BeinArt < 1.5))) discard;\n#include <clipping_planes_fragment>')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = g3Farbe();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vG3C.w > 0.5 ? 0.45 : 0.8;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vG3C.w * 0.5;')
      .replace('#include <encodings_fragment>', '#include <encodings_fragment>\ngl_FragColor.rgb = nahFarbe(gl_FragColor.rgb);');
  };
  mat.customProgramCacheKey = () => 'nah3d_grund';
  n3G = { mat, uni };
  return n3G;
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
function n3Weg(u, f) {
  if (f.skel) f.skel.dispose();
  n3Fig.delete(u);
}
// Knochen, deren Lage render.js braucht (pt): Hände für Waffe und Schild, Hüfte und Kopf, die Hüftgelenke für den Sitz
// im Sattel
const N3_PUNKTE = ['RightHand', 'LeftHand', 'Hips', 'Head', 'LeftUpLeg', 'RightUpLeg'];
function n3Instanz(u, key, m) {
  const T = n3.T;
  let f = n3Fig.get(u);
  if (f && (f.key !== key || f.grund)) { n3Weg(u, f); f = null; }
  if (!f) {
    const root = T.SkeletonUtils.clone(m.gltf.scene);
    const knochen = {};
    root.traverse((o) => { if (o.isBone && N3_PUNKTE.includes(o.name)) knochen[o.name] = o; });
    const alle = [];
    root.traverse((o) => { if (o.isBone) alle.push(o); });
    f = { key, root, knochen, alle, mixer: new T.AnimationMixer(root), acts: new Map(), cur: null, prev: null, prevT: 0, f0: 0, ang: null, t: 0 };
    n3Fig.set(u, f);
  }
  f.bild = n3Bild;
  return f;
}
// Grundfigur: eigenes Skelett (Knochen der Gruppe kopiert, Ruhelage und Bindung von dort) um das gemeinsame Gitter
function n3GrundInstanz(u, key, b, gi, a) {
  const T = n3.T;
  let f = n3Fig.get(u);
  if (f && (f.key !== key || f.gi !== gi)) { n3Weg(u, f); f = null; }
  if (!f) {
    const root = new T.Group(), wurzel = b.wurzel.clone(true), nach = new Map();
    root.add(wurzel);
    wurzel.traverse((o) => { if (o.isBone) nach.set(o.name, o); });
    const alle = b.namen.map((n) => nach.get(n));
    const skel = new T.Skeleton(alle, b.inverse.slice());
    const mesh = new T.SkinnedMesh(gi.geo, n3G.mat);
    mesh.frustumCulled = false;
    mesh.bind(skel, new T.Matrix4());
    const w = g3Formen(a);
    if (mesh.morphTargetInfluences) w.forEach((x, i) => { mesh.morphTargetInfluences[i] = x; });
    root.add(mesh);
    const knochen = {};
    for (const n of N3_PUNKTE) if (nach.get(n)) knochen[n] = nach.get(n);
    if (nach.get('RightToeBase')) knochen.RightToeBase = nach.get('RightToeBase');
    f = { key, grund: true, gi, a, root, mesh, skel, knochen, alle, mixer: new T.AnimationMixer(root), acts: new Map(), cur: null, prev: null, prevT: 0, f0: 0, ang: null, t: 0 };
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

// ---------------------------------------------------------------- Sammelbogen
// Früher zeichnete jede Figur sofort in die eine 3D-Fläche, und das Spielbild lud diese Fläche danach je Figur neu auf
// die Grafikkarte: bei 48 Figuren über 90 Übertragungen je Bild, in 4K Hunderte Millisekunden. Jetzt merken sich
// nah3dFigur und nah3dTier nur den Auftrag. Am Anfang des nächsten Bildes (nah3dNeuesBild) zeichnet n3Bogen alle
// Aufträge nebeneinander auf eine Fläche, die das Spielbild einmal hochlädt. Die Figuren sind damit ein Bild hinterher,
// was man nicht sieht; ihre Knochen (pt) gehören zum selben Bild wie die Zeichnung.
const n3Wunsch = new Map();   // Figur oder Tier -> Auftrag aus diesem Bild
const n3Fertig = new Map();   // Figur oder Tier -> Platz auf der Fläche und Lage (aus dem Auftrag des Bildes davor)
// Breite der Fläche, Abstand zwischen den Figuren, Raster der Flächengröße; kleiner wird sie erst nach N3_SCHRUMPF Bildern
const N3_BREITE = 2048, N3_RAND = 2, N3_RASTER = 256, N3_SCHRUMPF = 90;
let n3Kleiner = 0;

// Bewegung zum Anteil q (beim Wechsel die alte eingefroren ausblenden) und Blickrichtung (stufenlos, gedämpft)
function n3Stellen(f, a, q, richtung, dreh, zeit = null) {
  const jetzt = performance.now() / 1000;
  if (f.cur !== a) {
    if (f.cur) { f.prev = f.cur; f.prevT = f.cur.time; f.f0 = jetzt; }
    f.cur = a;
  }
  const dur = a.getClip().duration;
  a.time = Math.max(0, Math.min(dur - 1e-4, zeit ?? q * dur));
  let fade = f.prev ? Math.min(1, (jetzt - f.f0) / N3_BLEND) : 1;
  if (f.prev === a) fade = 1;
  for (const [, x] of f.acts) x.setEffectiveWeight(x === a ? fade : x === f.prev && fade < 1 ? 1 - fade : 0);
  if (f.prev && fade < 1) f.prev.time = f.prevT; else f.prev = null;
  f.mixer.update(0);
  // Richtung d der Bögen ist um d·45° gedreht
  if (richtung) {
    const ziel = Math.atan2(richtung[0], richtung[1]);
    if (f.ang === null) f.ang = ziel;
    else {
      const dt = Math.min(0.25, Math.max(0, jetzt - (f.t || jetzt)));
      let d = ziel - f.ang;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      f.ang += d * Math.min(1, dt * dreh);
    }
  }
  f.t = jetzt;
  f.root.rotation.set(0, f.ang || 0, 0);
  f.root.updateMatrixWorld(true);
}
// Ausschnitt um die Knochen (Blickebene, Meter) mit Rand: Größe in Bildpunkten, Kameragrenzen und Lage in
// Figureneinheiten relativ zum Fußpunkt. upm: Figureneinheiten je Meter, obenK: zusätzlicher Rand oben
function n3Rahmen(j, f, upm, rand, obenK) {
  const s = j.ss * upm, v = n3.v;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  // Die Weltmatrizen sind schon gerechnet (updateMatrixWorld): nur ablesen, nicht je Knochen neu rechnen
  for (const bo of f.alle) {
    v.setFromMatrixPosition(bo.matrixWorld);
    const vx = v.dot(n3.rechts), vy = v.dot(n3.oben);
    if (vx < x0) x0 = vx; if (vx > x1) x1 = vx; if (vy < y0) y0 = vy; if (vy > y1) y1 = vy;
  }
  x0 -= rand; x1 += rand; y0 -= rand; y1 += rand * obenK;
  let W = Math.ceil((x1 - x0) * s), H = Math.ceil((y1 - y0) * s), sk = 1;
  if (W > 1024 || H > 1024) { sk = 1024 / Math.max(W, H); W = Math.ceil(W * sk); H = Math.ceil(H * sk); }
  W = Math.max(8, W); H = Math.max(8, H);
  const kw = W / (s * sk), kh = H / (s * sk);
  j.W = W; j.H = H; j.cam = [x0, x0 + kw, y1 - kh, y1];
  j.bx = x0 * upm; j.by = -y1 * upm; j.bw = kw * upm; j.bh = kh * upm;
}
function n3PoseFigur(j) {
  const f = n3Instanz(j.u, j.key, j.m), a = n3Aktion(f, j.b, j.anim);
  if (!a) return false;
  n3Stellen(f, a, j.q, j.richtung, j.reiter ? 1e3 : N3_DREH);
  if (j.reiter) {
    if (!f.skb) f.root.traverse((o) => { if (o.isSkinnedMesh && !f.skb) f.skb = o.skeleton.bones; });
    j.bein = f.skb ? n3FernBein(j.m, f.skb, f) : null;
  }
  // Maßstab wie bei den Bögen: eine Figur von M.meter Höhe ist FIG3D_H Einheiten hoch (senkrecht projiziert, × cos 30°)
  const upm = N3_FIGH / (j.M.meter * Math.cos(N3_EL));
  n3Rahmen(j, f, upm, 0.32 * j.M.meter / 1.8, 1.2);
  j.f = f; j.kn = {};
  const v = n3.v;
  for (const n in f.knochen) {
    v.setFromMatrixPosition(f.knochen[n].matrixWorld);
    j.kn[n] = { x: v.dot(n3.rechts) * upm, y: -v.dot(n3.oben) * upm };
  }
  return true;
}
function n3PoseGrund(j) {
  const f = n3GrundInstanz(j.u, j.key, j.gb, j.gi, j.a), a = n3Aktion(f, j.b, j.bew.name);
  if (!a) return false;
  const zeit = g3Zeit(j.bew, j.q, j.lauf);
  // Reiter wenden mit dem Pferd (dessen Bild hat acht feste Richtungen), sonst gedämpft
  n3Stellen(f, a, j.q, j.richtung, j.reiter ? 1e3 : N3_DREH, zeit);
  if (j.reiter) j.bein = n3FernBein(j.gb, f.alle, f);
  // Maßstab wie bei den Meshy-Körpern (1,8 m sind FIG3D_H Einheiten); Frauen und Kinder sind kleiner als die Männer
  const upm = N3_FIGH / (1.8 * Math.cos(N3_EL));
  n3Rahmen(j, f, upm, 0.32, 1.2);
  j.f = f; j.kn = {};
  const v = n3.v;
  for (const n in f.knochen) {
    v.setFromMatrixPosition(f.knochen[n].matrixWorld);
    j.kn[n] = { x: v.dot(n3.rechts) * upm, y: -v.dot(n3.oben) * upm };
  }
  j.kn._griff = n3Griff(j, f, upm, zeit);
  return true;
}
// Reiter: welches Bein liegt weiter weg von der Kamera (hinter dem Pferdeleib)? Mit etwas Spiel, damit es von vorn und
// hinten (beide gleich weit) nicht hin und her springt. Gibt die Knochennummern dieses Beins (für g3BeinK).
// c: Grundfigur oder Modell (merkt sich die Nummern), knochen: die Knochen in der Reihenfolge des Skeletts
const N3_BEIN = { Left: ['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase'], Right: ['RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'] };
function n3FernBein(c, knochen, f) {
  if (!c.beinNr) { const namen = knochen.map((k) => k.name); c.beinNr = { Left: N3_BEIN.Left.map((n) => namen.indexOf(n)), Right: N3_BEIN.Right.map((n) => namen.indexOf(n)) }; }
  const nr = c.beinNr, v = n3.v, B = n3.blick;
  if (nr.Left[0] < 0 || nr.Right[0] < 0) return null;
  v.setFromMatrixPosition(knochen[nr.Left[0]].matrixWorld); const l = v.dot(B);
  v.setFromMatrixPosition(knochen[nr.Right[0]].matrixWorld); const r = v.dot(B);
  if (!f.fern || Math.abs(l - r) > 0.03) f.fern = l > r ? 'Left' : 'Right';
  return nr[f.fern];
}
// Ruhelage der Handfläche und Daumenachse (GRUND3D[g].griff) über die Bindung in den Raum des Handknochens: im Spiel
// liegen sie dann mit der Weltmatrix des Knochens an jeder Stelle der Bewegung (wie die Haut, mesh.bind mit Einheitsmatrix)
function n3GriffLokal(gb, gr, w) {
  const c = gb.griffLokal || (gb.griffLokal = {});
  if (c[w] === undefined) {
    const T = n3.T, i = gb.namen.indexOf(w === 'l' ? 'LeftHand' : 'RightHand'), r = gr[w];
    c[w] = i < 0 || !r ? null : { p: new T.Vector3(r[0][0], r[0][1], r[0][2]).applyMatrix4(gb.inverse[i]),
      d: new T.Vector3(r[1][0], r[1][1], r[1][2]).transformDirection(gb.inverse[i]) };
  }
  return c[w];
}
// Waffe oder Werkzeug der Grundfigur aus ihrem Skelett, im Format von render.js gripOf: { dx, dy: Handfläche gegenüber
// RightHand (Figureneinheiten), vx, vy: Klinge im Bild (Länge 1 = quer zum Blick), zp, zm: Tiefe von Handfläche und
// Klingenmitte (0,4 m) gegenüber der Körpermitte in Metern (+ = dahinter), frei: keine Faust am Griff }. Die Klinge liegt
// auf der Daumenachse der tragenden Hand (beim Hacken zum Unterarm gekippt, g3Kipp); steht die Armbrust beim Spannen am
// Fuß, liegt ihr Griff 0,64 m über den Zehen, der Bügel unten (tools/grund_bewegungen.py STUETZE_AUF)
function n3Griff(j, f, upm, zeit) {
  const gr = g3GriffRuhe(j.a.g), rh = f.knochen.RightHand;
  if (!gr || !rh || !f.knochen.Hips || !f.knochen.Head) return null;
  const [P, D, v] = n3.gv, w = g3Traeger(j.bew, zeit);
  if (w === 'rfuss') {
    if (!f.knochen.RightToeBase) return null;
    P.setFromMatrixPosition(f.knochen.RightToeBase.matrixWorld);
    D.set(0, 1, -0.15).transformDirection(f.root.matrixWorld);
    P.addScaledVector(D, 0.64 * gr.k);
    D.negate();
  } else {
    const bo = f.knochen[w === 'l' ? 'LeftHand' : 'RightHand'], lok = n3GriffLokal(j.gb, gr, w);
    if (!bo || !lok) return null;
    P.copy(lok.p).applyMatrix4(bo.matrixWorld);
    D.copy(lok.d).transformDirection(bo.matrixWorld);
    const ki = g3Kipp(j.bew.name, zeit / j.bew.dauer);
    if (ki) {
      v.setFromMatrixPosition(bo.matrixWorld).sub(P).negate().normalize();   // Handrücken -> Finger (Achse Y der Hand)
      D.multiplyScalar(Math.cos(ki)).addScaledVector(v, Math.sin(ki)).normalize();
    }
  }
  const R = n3.rechts, O = n3.oben, B = n3.blick;
  v.setFromMatrixPosition(rh.matrixWorld);
  const dx = (P.dot(R) - v.dot(R)) * upm, dy = -(P.dot(O) - v.dot(O)) * upm;
  v.setFromMatrixPosition(f.knochen.Hips.matrixWorld);
  const mz = v.dot(B) / 2;
  v.setFromMatrixPosition(f.knochen.Head.matrixWorld);
  const m = mz + v.dot(B) / 2, zp = P.dot(B) - m;
  return { dx, dy, vx: D.dot(R), vy: -D.dot(O), zp, zm: zp + 0.4 * D.dot(B), frei: w === 'rfuss' };
}
function n3PoseTier(j) {
  const f = n3Instanz(j.u, j.key, j.m), a = n3Aktion(f, j.m, j.anim);
  if (!a) return false;
  n3Stellen(f, a, j.q, j.richtung, N3_DREH * 0.6);
  // Ein Meter senkrecht sind K · px_m Figureneinheiten (in der Blickebene / cos 30°); die Knochen enden vor Nase, Ohren,
  // Pfoten und Schwanzspitze: Rand nach der Größe des Tiers
  n3Rahmen(j, f, j.K * j.D.px_m / Math.cos(N3_EL), 0.3 * j.D.hoehe + 0.03, 1.3);
  j.f = f;
  return true;
}
// Alle Aufträge des letzten Bildes auf die Fläche: stellen, in Reihen packen (der Held zuerst, dann nach Höhe), zeichnen
function n3Bogen() {
  n3Fertig.clear();
  if (typeof n3 !== 'object' || !n3Wunsch.size) { n3Wunsch.clear(); return; }
  const t0 = performance.now();
  const auf = [];
  for (const j of n3Wunsch.values()) if (j.art === 'tier' ? n3PoseTier(j) : j.art === 'grund' ? n3PoseGrund(j) : n3PoseFigur(j)) auf.push(j);
  n3Wunsch.clear();
  if (!auf.length) return;
  auf.sort((a, b) => (b.held ? 1 : 0) - (a.held ? 1 : 0) || b.H - a.H);
  const maxH = Math.min(4096, n3.renderer.capabilities.maxTextureSize || 4096);
  const platz = [];
  let x = 0, y = 0, rh = 0, breit = 0, hoch = 0;
  for (const j of auf) {
    // Reiter: links das abgewandte Bein allein, rechts daneben der Rest (j.bein)
    const W = j.bein ? 2 * j.W + N3_RAND : j.W;
    if (x + W > N3_BREITE) { x = 0; y += rh + N3_RAND; rh = 0; }
    if (y + j.H > maxH) continue;   // kein Platz mehr: bleibt in diesem Bild ein Bogen
    j.x = x; j.y = y;
    x += W + N3_RAND; rh = Math.max(rh, j.H);
    breit = Math.max(breit, j.x + W); hoch = Math.max(hoch, j.y + j.H);
    platz.push(j);
  }
  // Flächengröße im Raster: größer sofort, kleiner erst, wenn sie eine Weile zu groß war (neu anlegen kostet)
  const zw = Math.ceil(breit / N3_RASTER) * N3_RASTER, zh = Math.ceil(hoch / N3_RASTER) * N3_RASTER;
  if (zw > n3.w || zh > n3.h) { n3.w = Math.max(n3.w, zw); n3.h = Math.max(n3.h, zh); n3.renderer.setSize(n3.w, n3.h, false); n3Kleiner = 0; }
  else if ((zw < n3.w || zh < n3.h) && ++n3Kleiner > N3_SCHRUMPF) { n3.w = zw; n3.h = zh; n3.renderer.setSize(n3.w, n3.h, false); n3Kleiner = 0; }
  else if (zw === n3.w && zh === n3.h) n3Kleiner = 0;
  const r = n3.renderer, cam = n3.cam;
  r.setScissorTest(false);
  r.clear();
  r.setScissorTest(true);
  for (const j of platz) {
    cam.left = j.cam[0]; cam.right = j.cam[1]; cam.bottom = j.cam[2]; cam.top = j.cam[3];
    cam.updateProjectionMatrix();
    const uni = j.art === 'grund' ? n3G.uni : j.m.uni;
    if (j.art === 'grund') {
      uni.g3Pal.value = g3Palette(n3.T, j.a, j.gi, j.farbe, n3.c);
      uni.nahWunde.value = j.wunde; uni.nahWundeV.value = j.muster;
    } else if (j.art === 'tier') { uni.nahMaskeAn.value = 0; uni.nahWunde.value = 0; uni.nahGradeAn.value = 0; }
    else {
      // Wappenfarbe und Maske dieses Modells
      const M = j.M;
      uni.nahLivree.value.set(j.farbe || '#8a6e4b');
      if (M.maske) { uni.nahMaske.value.set(M.maske[0], M.maske[1], M.maske[2], M.maske[3]); uni.nahMaskeS.value = M.maske[4]; uni.nahMaskeAn.value = 1; }
      else uni.nahMaskeAn.value = 0;
      uni.nahWunde.value = j.wunde; uni.nahWundeV.value = j.muster;
    }
    const vy = n3.h - j.y - j.H;
    n3.scene.add(j.f.root);
    let x0 = j.x;
    if (j.bein) {
      // Reiter: erst nur das abgewandte Bein, dann alles andere gleich daneben (render.js malt das Pferd dazwischen)
      uni.g3BeinK.value.set(j.bein[0], j.bein[1], j.bein[2], j.bein[3]); uni.g3BeinArt.value = 1;
      r.setViewport(j.x, vy, j.W, j.H); r.setScissor(j.x, vy, j.W, j.H);
      r.render(n3.scene, cam);
      uni.g3BeinArt.value = 2; x0 = j.x + j.W + N3_RAND;
    }
    r.setViewport(x0, vy, j.W, j.H);
    r.setScissor(x0, vy, j.W, j.H);
    r.render(n3.scene, cam);
    if (j.bein) uni.g3BeinArt.value = 0;
    n3.scene.remove(j.f.root);
    n3Fertig.set(j.u, { key: j.key, x: x0, xb: j.bein ? j.x : null, y: j.y, W: j.W, H: j.H, bx: j.bx, by: j.by, bw: j.bw, bh: j.bh, kn: j.kn || null,
      bew: j.bew ? j.bew.name : null });
  }
  // Neue Fassung für gpu2d.js: einmal je Bild hochladen statt bei jedem Zeichnen
  n3.canvas.__gv = (n3.canvas.__gv | 0) + 1;
  n3Ms += performance.now() - t0;
}
// Zeichnen vom Bogen: Ausschnitt e der Fläche an seine Lage (Figureneinheiten, Fußpunkt im Ursprung)
// dx, dy: verschoben (Reiter: Hüfte auf dem Sattel); bein: das abgewandte Bein eines Reiters statt des Rests
function n3Maler(e, bein = false) {
  const cv = n3.canvas, sx = bein ? e.xb : e.x;
  // Das Übertragen ins Spielbild wartet auf die Grafikkarte: mitmessen
  return (c, dx = 0, dy = 0) => { const t1 = performance.now(); c.drawImage(cv, sx, e.y, e.W, e.H, e.bx + dx, e.by + dy, e.bw, e.bh); n3Ms += performance.now() - t1; };
}

// Neues Bild (render.js, vor den Figuren): die Aufträge des letzten Bildes zeichnen; Figuren, die eine Weile nicht mehr
// nah gezeichnet wurden, vergessen
export function nah3dNeuesBild() {
  n3Bild++;
  nah3dStats.figuren = n3ImBild; n3ImBild = 0;
  nah3dStats.ms = n3Ms; nah3dStats.msGesamt += n3Ms;
  if (nah3dStats.figuren) {
    n3Schnitt = n3Schnitt * 0.9 + n3Ms * 0.1;
    if (n3Bild % 10 === 0) {
      // in Schritten von etwa einem Zehntel, damit die Grenze rasch dorthin kommt, wo sie hingehört
      if (n3Schnitt > 12 && n3Grenze > 6) n3Grenze = Math.max(6, n3Grenze - Math.max(1, Math.round(n3Grenze * 0.1)));
      else if (n3Schnitt < 6 && nah3dStats.figuren >= n3Grenze && n3Grenze < N3_MAX) n3Grenze = Math.min(N3_MAX, n3Grenze + Math.max(1, Math.round(n3Grenze * 0.08)));
    }
    // Selbst mit wenigen Figuren zu langsam (etwa ohne Grafikkarte): ganz abschalten, die Bögen übernehmen
    if (n3Grenze <= 6 && n3Schnitt > 30 && typeof n3 === 'object') {
      console.warn('3D-Nahansicht zu langsam, bleibe bei den Bögen');
      n3.renderer.dispose(); n3Fig.clear(); n3Wunsch.clear(); n3Fertig.clear(); n3 = 'zu langsam';
    }
  }
  nah3dStats.grenze = n3Grenze; n3Ms = 0;
  if (n3Bild % 60 === 0) for (const [u, f] of n3Fig) if (n3Bild - f.bild > 120) n3Weg(u, f);
  n3Neu = 0;
  n3Bogen();
}

// Soll in 3D gezeichnet werden? Startet beim ersten Mal three.js. zoom: Kamera-Zoom
export function nah3dAn(zoom) {
  if (zoom < NAH3D_AB || opts().nah3d === false || n3 === 'fehler') return false;
  if (!n3) n3Starten();
  return typeof n3 === 'object';
}

// Figur u mit Modell key in der Bewegung anim zum Anteil q (0…1) zeichnen. ss: Bildpunkte je Figureneinheit,
// farbe: Wappenfarbe (CSS), richtung: [dx, dy] Blickrichtung in Feldern oder null (dann die alte), wunde: 0 heil, 1 blutig,
// 2 schwer verwundet (render.js hurtLevel), muster: welches der drei Fleckenmuster. Gibt null zurück, solange Modell
// oder Bewegung fehlen oder die Figur noch nicht auf dem Bogen ist (dann zeichnet render.js den Bogen), sonst
// { pt(name), malen(c) }: pt liefert die Lage eines Knochens (RightHand, LeftHand, Hips, Head) in Figureneinheiten
// relativ zum Fußpunkt, bei der Grundfigur pt('_griff') auch Griff und Klinge der Waffe (n3Griff).
// lauf: { z, s } fortlaufende Zyklen und Sekunden, g3: eigene Bewegung der Grundfigur ({ name, q } oder { name, s }).
// reiter: zu Pferd (Grundfigur, Held und Heldin mit der Reit-Bewegung aus g3): dann auch malenBein(c, dx, dy), das
// abgewandte Bein allein, das render.js unter das Pferd malt; malen(c, dx, dy) malt dann den Reiter ohne dieses Bein.
export function nah3dFigur(u, key, anim, q, farbe, ss, richtung, wunde = 0, muster = 0, lauf = null, g3 = null, reiter = false) {
  if (typeof n3 !== 'object') return null;
  const held = u.kind === 'player', neu = !n3Wunsch.has(u);
  if (neu && !held && n3ImBild >= n3Grenze) return null;
  const gr = n3Grund(u, key, anim, q, farbe, ss, richtung, wunde, muster, lauf, neu, g3, reiter);
  if (gr !== undefined) return gr || null;
  const M = NAH3D_FIG[key], BW = M && NAH3D_BEW[M.grund];
  // Zu Pferd die Reit-Bewegung der Grundfigur (g3), wo der Körper sie hat (Held und Heldin), sonst der Bogen
  if (reiter) { if (!g3 || !BW || !BW[g3.name]) return null; anim = g3.name; q = g3.q ?? 0; }
  if (!BW || !BW[anim]) return null;
  const m = n3Modell(key), b = n3Bewegungen(M.grund);
  if (!m || !b) return null;
  if (neu) n3ImBild++;
  n3Wunsch.set(u, { art: 'figur', u, key, anim, q, farbe, ss, richtung: richtung ? [richtung[0], richtung[1]] : null, wunde, muster, M, m, b, held, reiter });
  const e = n3Fertig.get(u);
  if (!e || e.key !== key || !e.kn || reiter !== (e.xb != null)) return null;
  return { pt: (name) => e.kn[name] || null, malen: n3Maler(e), malenBein: reiter ? n3Maler(e, true) : null };
}

// Grundfigur für u, wenn sie den Schlüssel kleidet: undefined heißt Meshy-Körper wie bisher (Held, Mitspieler, Vorschau,
// ohne WebGL2, abgeschaltet, Datei fehlt), null heißt Bogen (lädt noch oder kein neues Gitter mehr in diesem Bild)
let n3Neu = 0;
const N3_NEU_JE_BILD = 3;
function n3GrundSigs() { const s = new Set(); for (const f of n3Fig.values()) if (f.grund) s.add(f.gi.sig); return s; }
function n3Grund(u, key, anim, q, farbe, ss, richtung, wunde, muster, lauf, neu, g3, reiter) {
  if (u.kind === 'player' || u.kind === 'remote' || u.kind === 'preview' || opts().grundfigur === false || !n3GrundStoff()) return undefined;
  const a = g3Aussehen(u, key);
  if (!a || g3Fehler(a.g)) return undefined;
  // g3: eigene Bewegung der Grundfigur, wo die alten Körper keine haben ({ name, q: Anteil oder s: Uhr in Sekunden })
  let bw = g3 ? g3Bewegung(a.g, key, g3.name) : null;
  if (bw) { if (g3.q != null) q = g3.q; lauf = g3.s != null ? { s: g3.s } : null; }
  else bw = g3Bewegung(a.g, key, anim) || g3Bewegung(a.g, key, 'stehen');
  if (!bw) return undefined;
  const gb = g3Basis(a.g, n3.loader), b = n3Bewegungen(g3BewDatei(a.g));
  if (b === null && n3Bew.get(g3BewDatei(a.g)).st === 'fehler') return undefined;
  if (!gb || !b) return null;
  // Ein neues Gitter kostet einige Millisekunden: höchstens N3_NEU_JE_BILD je Bild, die übrigen Figuren bleiben solange Bögen
  const gi = g3GitterFuer(n3.T, gb, a, n3GrundSigs, n3Neu < N3_NEU_JE_BILD);
  if (!gi) return null;
  if (gi.neu) { gi.neu = false; n3Neu++; }
  if (neu) n3ImBild++;
  n3Wunsch.set(u, { art: 'grund', u, key, anim, q, farbe, ss, richtung: richtung ? [richtung[0], richtung[1]] : null, wunde, muster,
    lauf: lauf ? { z: lauf.z, s: lauf.s } : null, a, gb, gi, b, bew: bw, reiter });
  const e = n3Fertig.get(u);
  if (!e || e.key !== key || !e.kn || reiter !== (e.xb != null)) return null;
  return { pt: (name) => e.kn[name] || null, malen: n3Maler(e), malenBein: reiter ? n3Maler(e, true) : null };
}

// Tier a der Art kind in der Bewegung anim (stehen, gehen, rennen, grasen, erlegt) zeichnen. t: Uhr der Bewegung in
// Sekunden (Gehen und Rennen: die Laufzeit des Tiers, sonst die Spielzeit), ss: Bildpunkte je Figureneinheit, richtung:
// [dx, dy] in Feldern, K: Figureneinheiten je Bildpunkt seines Bogens (render.js TIER_K). Gibt null zurück, solange das
// Modell fehlt oder lädt oder das Tier noch nicht auf dem Bogen ist (dann zeichnet render.js den Bogen), sonst
// { malen(c) } mit dem Fußpunkt im Ursprung.
// weg: gelaufene Strecke in Feldern; Tiere mit vorlauf setzen den Beintakt danach, damit die Hufe nicht rutschen
// (Meter je Feld = 54.43 / (K * px_m), siehe tools/tiere.py vorlauf)
export function nah3dTier(a, kind, anim, t, ss, richtung, K, weg) {
  if (typeof n3 !== 'object') return null;
  const neu = !n3Wunsch.has(a);
  if (neu && n3ImBild >= n3Grenze) return null;
  const D = NAH3D_TIER[kind];
  if (!D || !D.bew[anim]) return null;
  const key = `tier_${kind}`, m = n3Modell(key);
  if (!m) return null;
  if (neu) n3ImBild++;
  const hz = anim === 'gehen' ? D.gehen : anim === 'rennen' ? D.rennen : 1 / Math.max(0.5, D.bew[anim]);
  const vl = weg != null && D.vorlauf && D.vorlauf[anim];
  const q = anim === 'erlegt' ? 0 : vl ? ((weg * 54.43 / (K * D.px_m) / vl) % 1 + 1) % 1 : ((t * hz) % 1 + 1) % 1;
  n3Wunsch.set(a, { art: 'tier', u: a, key, anim, q, ss, richtung: richtung ? [richtung[0], richtung[1]] : null, K, D, m });
  const e = n3Fertig.get(a);
  if (!e || e.key !== key) return null;
  return { malen: n3Maler(e) };
}

// Für Proben: Zustand der 3D-Nahansicht
if (typeof window !== 'undefined') {
  window.__nah3d = () => ({ ...nah3dStats, zustand: n3 && typeof n3 === 'object' ? 'bereit' : n3, figurenGesamt: n3Fig.size,
    modelle: [...n3Modelle].map(([k, m]) => `${k}:${m.st}`), bewegungen: [...n3Bew].map(([k, b]) => `${k}:${b.st}`),
    grund: { stoff: n3G && typeof n3G === 'object' ? 'ok' : n3G, figuren: [...n3Fig.values()].filter((f) => f.grund).length, ...g3Stand() } });
  // Für Proben: wie die Einheit u zuletzt gezeichnet wurde (Modell, Bewegung der Grundfigur, Griff aus dem Skelett)
  window.__nah3dWer = (u) => {
    let e = n3Fertig.get(u), gleich = true;
    if (!e) for (const [k, v] of n3Fertig) if (k && k.id === u.id) { e = v; gleich = false; break; }
    return e ? { key: e.key, bew: e.bew, griff: e.kn && e.kn._griff, gleich } : { fertig: n3Fertig.size };
  };
}
