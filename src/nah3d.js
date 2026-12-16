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
import { G3_PAL, G3_DECK_TOL, g3Basis, g3Fehler, g3Kacheln, g3GitterFuer, g3TeilGitter, g3Decker, g3MasseTeile, g3Formen, g3Stand, g3Aussehen, g3Palette, g3Bewegung, g3Zeit, g3BewDatei, g3Traeger, g3GriffRuhe, g3Kipp, G3_DING_KN, g3DingeLaden, g3Ding, g3DingRaum, g3DingGitter } from './grund3d.js';

// Ab diesem Kamera-Zoom (Standard 2, höchstens 5) sind die Figuren in 3D
export const NAH3D_AB = 3;
// Höchstens so viele 3D-Figuren je Bild; die übrigen bleiben Bögen. Seit alle auf einem Sammelbogen liegen, kosten sie
// wenig (bei 48 Figuren gut 3 ms statt über 80 ms); in großen Schlachten sind sie sogar billiger als die vielen
// verschiedenen Bögen, die sonst neu zu malen wären
const N3_MAX = 120;
// In Masse (n3PoseMasse) kostet eine Figur nur noch wenige Mikrosekunden: dann bis zu N3_MAX_MASSE, anfangs N3_START_MASSE
const N3_MAX_MASSE = 3000, N3_START_MASSE = 400;
// Grenze je Bild, die sich nach der Zeit richtet: im Mittel über 12 ms für die 3D-Figuren weniger, unter 6 ms und
// ausgeschöpft mehr (anfangs 48, höchstens N3_MAX, mindestens 6). Der Held zählt nicht mit.
let n3Grenze = 48, n3Schnitt = 0, n3MasseStart = false;
// Bögen backen (tools/fernbilder_backen.cjs): keine Grenzen je Bild, kein Überblenden und Nachdrehen, nie abschalten
let n3Backen = false;
// Höhe einer Figur in Figureneinheiten (render.js FIG3D_H) und Blickwinkel der Bögen (30° von oben, 45° gedreht)
const N3_FIGH = 26, N3_EL = Math.PI / 6, N3_AZ = Math.PI / 4;
// Überblenden zwischen zwei Bewegungen (Sekunden) und Drehgeschwindigkeit (je Sekunde ein Anteil des Restwinkels)
const N3_BLEND = 0.18, N3_DREH = 12;
// Breite der Fläche, Abstand zwischen den Figuren, Raster der Flächengröße; kleiner wird sie erst nach N3_SCHRUMPF Bildern
const N3_BREITE = 2048, N3_RAND = 2, N3_RASTER = 256, N3_SCHRUMPF = 90;

let n3 = null;               // null: nicht gestartet, 'laedt', 'fehler', 'zu langsam' oder die Werkzeuge
const n3Modelle = new Map(); // Schlüssel -> { st, gltf, uni }
const n3Bew = new Map();     // Grundfigur -> { st, clips }
const n3Fig = new Map();     // Figur (unit) -> Instanz mit eigenem Skelett und Mischer
let n3Bild = 0, n3ImBild = 0;
// figuren und ms: im letzten Bild nah gezeichnete Figuren und die Zeit dafür; msGesamt zählt auf
export const nah3dStats = { figuren: 0, ms: 0, msGesamt: 0, msPose: 0, msMasse: 0 };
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
// Höhe der Kachellagen in Metern (G3_KACHELN: Haut, Leinen, Wolle, Leder, Kette, Haar, Fell, Metall) und der Himmel, den
// Eisen spiegelt (Farben in Licht, mal Faktor für Nicht-Eisen)
const G3_HOCH = [0.0003, 0.0005, 0.0007, 0.0010, 0.0030, 0.0006, 0.0012, 0.0008];
const N3_HIMMEL = { himmel: [0.42, 0.48, 0.58], horizont: [0.70, 0.66, 0.58], boden: [0.10, 0.09, 0.07], stoff: 0.3 };
// G3PAL(i): Farbe i der Palette (einzeln: Feld g3Pal, in Masse: aus der Textur der Figur)
// Kachel (tools/kachel_atlas.py): r Helligkeit, g Höhe, b Glanz. g3H ist die Höhe in Metern (je Lage G3_HOCH: Ringe
// stehen 3 mm vor, Webfäden einen halben), g3Gl der Glanz; beide braucht der Shader danach für Normale und Rauheit.
const N3_GRUND_FARBE = `
uniform mediump sampler2DArray g3Kach;
varying vec4 vG3C;
varying vec4 vG3S;
varying vec3 vG3P;
varying vec3 vG3N;
varying float vG3K;
float g3H = 0.0, g3Gl = 0.0;
float g3Hoch(int i) { vec4 a = vec4(${G3_HOCH.slice(0, 4).map((x) => x.toFixed(4)).join(', ')}), b = vec4(${G3_HOCH.slice(4).map((x) => x.toFixed(4)).join(', ')}); return i < 4 ? a[i] : b[i - 4]; }
vec3 g3Farbe() {
  vec3 c = mix(mix(G3PAL(vG3S.x), G3PAL(vG3S.y), vG3C.y), G3PAL(vG3S.z), vG3C.z);
  if (vG3S.w < 254.5) {
    vec3 w = pow(abs(normalize(vG3N)), vec3(4.0));
    w /= w.x + w.y + w.z + 1e-5;
    vec3 p = vG3P * vG3K;
    float l = floor(vG3S.w + 0.5);
    vec3 t = texture(g3Kach, vec3(-p.z, p.y, l)).rgb * w.x + texture(g3Kach, vec3(p.x, -p.z, l)).rgb * w.y + texture(g3Kach, vec3(p.x, p.y, l)).rgb * w.z;
    c *= t.r * 1.1 + 0.42;
    g3H = (t.g - 0.5) * g3Hoch(int(l)); g3Gl = t.b;
  }
  return c * vG3C.x;
}
// Normale nach der Höhe der Kachel neigen (wie three.js perturbNormalArb, die Höhe aus g3Farbe)
vec3 g3Beulen(vec3 n, float seite) {
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec2 dh = vec2(dFdx(g3H), dFdy(g3H));
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * seite;
  return normalize(abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2));
}
// Rauheit: Eisen glatter als Stoff, beides nach dem Glanz der Kachel
float g3Rau() { return vG3C.w > 0.5 ? mix(0.7, 0.32, g3Gl) : mix(0.92, 0.5, g3Gl); }
// Himmel und Boden als Spiegelbild (statt einer Umgebungskarte): Eisen glänzt hell oben, dunkel unten, raue Flächen
// sehen nur das Mittel. Richtung in die Welt (y oben) mit der Blickmatrix zurückgedreht
vec3 g3Himmel(vec3 n, vec3 v, float rau, float met) {
  vec3 r = reflect(-v, n);
  r = normalize((vec4(r, 0.0) * viewMatrix).xyz);
  vec3 himmel = vec3(${N3_HIMMEL.himmel.join(', ')}), horiz = vec3(${N3_HIMMEL.horizont.join(', ')}), boden = vec3(${N3_HIMMEL.boden.join(', ')});
  float y = r.y;
  vec3 c = y > 0.0 ? mix(horiz, himmel, pow(clamp(y, 0.0, 1.0), 0.6)) : mix(horiz, boden, clamp(-y * mix(5.0, 1.5, rau), 0.0, 1.0));
  c = mix(c, (himmel + horiz + boden) / 3.0, rau * rau);
  return c * mix(${N3_HIMMEL.stoff.toFixed(2)}, 1.0, met);
}
`;
const N3_GRUND_F = `
uniform float g3BeinArt;
varying float vG3Bein;
uniform vec3 g3Pal[${G3_PAL}];
#define G3PAL(i) g3Pal[int(i + 0.5)]
${N3_GRUND_FARBE}`;
let n3G = null;   // null: noch nicht angelegt, 'aus' (kein WebGL2) oder { mat, uni }
function n3GrundStoff() {
  if (n3G) return n3G === 'aus' ? null : n3G;
  const T = n3.T;
  if (!n3.renderer.capabilities.isWebGL2 || !T.DataArrayTexture) { n3G = 'aus'; return null; }
  const uni = { nahLivree: { value: new T.Color(0.6, 0.5, 0.4) }, nahMaske: { value: new T.Vector4(182, 26, 0.82, 0.18) }, nahMaskeS: { value: 0.2 }, nahMaskeAn: { value: 0 },
    nahWunde: { value: 0 }, nahWundeV: { value: 0 }, nahGradeAn: { value: 1 }, g3Pal: { value: new Float32Array(G3_PAL * 3) }, g3Kach: { value: g3Kacheln(T) },
    g3BeinK: { value: new T.Vector4(-9, -9, -9, -9) }, g3BeinArt: { value: 0 },
    g3WTex: { value: null }, g3WU: { value: new T.Vector4() }, g3WV: { value: new T.Vector4() }, g3WAn: { value: 0 } };
  // wappen: der Stoff der bemalten Schauseite der Schilde, die das Wappen ihres Trägers zeigen kann (N3_WAPPEN)
  // tuch: der Umhang der Helden (n3Umhang), ein Gitter ohne Haut in der Lage der Szene; Muster und Wunden folgen seiner
  // Ruhelage g3R, damit sie am Stoff bleiben, die Kachel liegt immer auf ihrer Ebene x-y
  const machen = (wappen, tuch = false) => {
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.8, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${N3_GRUND_V}${tuch ? 'attribute vec3 g3R;\n' : ''}`)
      .replace('#include <begin_vertex>', tuch ? '#include <begin_vertex>\nvG3C = g3C; vG3S = g3S; vG3P = g3R; vG3N = vec3(0.0, 0.0, 1.0); vG3K = g3K; vNahP = g3R; vG3Bein = 0.0;'
        : '#include <begin_vertex>\nvG3C = g3C; vG3S = g3S; vG3P = position; vG3N = normal; vG3K = g3K; vNahP = position;\n' +
        'vG3Bein = skinWeight.x * g3Im(skinIndex.x) + skinWeight.y * g3Im(skinIndex.y) + skinWeight.z * g3Im(skinIndex.z) + skinWeight.w * g3Im(skinIndex.w);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${N3_KOPF}\n${N3_GRUND_F}`)
      // Reiter in zwei Bildern (n3Bogen): 1 nur das abgewandte Bein (unter das Pferd), 2 alles andere (über das Pferd)
      .replace('#include <clipping_planes_fragment>', 'if (g3BeinArt > 0.5 && ((vG3Bein > 0.5) != (g3BeinArt < 1.5))) discard;\n#include <clipping_planes_fragment>')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = g3Farbe();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = g3Rau();')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vG3C.w > 0.5 ? 0.95 : 0.0;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = g3Beulen(normal, faceDirection);')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance += g3Himmel(geometry.normal, geometry.viewDir, material.roughness, metalnessFactor);')
      .replace('#include <encodings_fragment>', '#include <encodings_fragment>\ngl_FragColor.rgb = nahFarbe(gl_FragColor.rgb);');
    // Umhang: die Innenseite (abgewandte Fläche) liegt im Schatten des Körpers
    if (tuch) sh.fragmentShader = sh.fragmentShader.replace('diffuseColor.rgb = g3Farbe();', 'diffuseColor.rgb = g3Farbe() * (gl_FrontFacing ? 1.0 : 0.6);');
    if (wappen) sh.fragmentShader = sh.fragmentShader.replace('vec3 g3Farbe() {', `${N3_WAPPEN}vec3 g3Farbe() {`).replace('mix(mix(G3PAL(vG3S.x),', 'mix(mix(g3Wap(G3PAL(vG3S.x)),');
  };
  mat.customProgramCacheKey = () => (tuch ? 'nah3d_grund_t' : wappen ? 'nah3d_grund_w' : 'nah3d_grund');
  return mat;
  };
  const mat = machen(false);
  n3G = { mat, matW: machen(true), matT: machen(false, true), uni, ...n3MasseStoff(uni) };
  return n3G;
}
// Wappen auf dem Schild der Helden: statt der Wappenfarbe (erstes Fach der bemalten Schauseite) das Bild aus
// render.js wappenSchildBild, auf die Ebene des Schildes in seinen eigenen Maßen gelegt (g3WU, g3WV: Bildkoordinaten
// aus der Lage im Ding, n3WappenBild); das Bild ist sRGB, die Palette linear
const N3_WAPPEN = `
uniform sampler2D g3WTex;
uniform vec4 g3WU;
uniform vec4 g3WV;
uniform float g3WAn;
vec3 g3Wap(vec3 p) {
  if (g3WAn < 0.5) return p;
  vec2 t = vec2(dot(vec4(vG3P, 1.0), g3WU), dot(vec4(vG3P, 1.0), g3WV));
  vec3 s = texture(g3WTex, clamp(t, 0.003, 0.997)).rgb;
  return pow((s + 0.055) / 1.055, vec3(2.4));
}
`;
// Lage der Schauseite je Schild (tools/waffen3d.py): Drehung in der Ebene X-Y (schildarm: 70°) und der Umriss vor der
// Drehung [x0, x1, y0, y1] in Metern, etwas über den Rand hinaus
const N3_SCHILD_W = { drachenschild: [70, -0.29, 0.29, -0.69, 0.43], wappenschild: [70, -0.31, 0.31, -0.46, 0.31], rundschild: [0, -0.41, 0.41, -0.41, 0.41] };
const n3WBilder = new Map();   // "Schild|Wappen" -> { tex, U, V, fertig, bild }
function n3WappenBild(d, schild) {
  const L = N3_SCHILD_W[schild];
  if (!L || !d.w || !d.mal) return null;
  const key = `${schild}|${d.wk}`;
  let e = n3WBilder.get(key);
  // Solange das gemalte Wappenbild noch lädt, alle halbe Sekunde neu malen
  if (!e || (!e.fertig && n3Bild - e.bild > 30)) {
    let r = null;
    try { r = d.mal(d.w, schild); } catch (err) { r = null; }
    if (!r || !r.cv) return e || null;
    const T = n3.T;
    if (!e) {
      const a = (L[0] * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a), w = L[2] - L[1], h = L[4] - L[3];
      e = { tex: new T.CanvasTexture(r.cv), U: new T.Vector4(c / w, sn / w, 0, -L[1] / w), V: new T.Vector4(-sn / h, c / h, 0, -L[3] / h), fertig: false, bild: 0 };
      e.tex.anisotropy = 4;
      while (n3WBilder.size > 24) { const k0 = n3WBilder.keys().next().value; n3WBilder.get(k0).tex.dispose(); n3WBilder.delete(k0); }
      n3WBilder.set(key, e);
    } else { e.tex.image = r.cv; e.tex.needsUpdate = true; }
    e.fertig = !!r.fertig; e.bild = n3Bild;
  }
  return e;
}

// ---------------------------------------------------------------- Massen-3D: die Grundfigur auf der Grafikkarte
// Je Figur ein Skelett mit Mischer zu rechnen und einzeln zu zeichnen kostet bei Hunderten Figuren zu viel. Darum liegen
// die Bewegungen der Grundfigur als Knochenproben (N3_FPS je Sekunde) im Speicher (n3Bank, beim ersten Gebrauch einer
// Bewegung gebacken). Je Bild mischt n3PoseMasse für jede Figur zwei Proben (beim Wechsel der Bewegung auch die der alten),
// dreht sie in ihre Richtung und legt die Hautmatrizen samt Palette in eine Textur (n3Posen). Die Grafikkarte zeichnet
// dann jedes Teil (Kleid, Helm, Kopf …) für alle Figuren, die es tragen, in einem Aufruf (Instanzen, n3MasseMalen) in
// ihre Zellen der Sammelfläche. Was beim Zusammensetzen unter den Deckern verschwindet (grund3d.js g3Bauen), prüft der
// Shader je Ecke an den Deckungen (m3Deck); so hält die Grafikkarte jedes Teil nur einmal, wie viele Aussehen es auch gibt.
// Hände, Hüfte, Griff und Rahmen kommen aus denselben Proben. So sind die Figuren auf jeder Zoomstufe 3D.
const N3_FPS = 30, N3_BACKEN_JE_BILD = 6;
// Textur n3Posen: je Figur N3_TX Texel: N3_KN Knochen × 3 Zeilen der Hautmatrix (24 des Skeletts, dahinter die beiden
// Dinge in den Händen, G3_DING_KN), die Palette, ab N3_EX: 0 Zelle (Bildpunkte
// von unten links; Reiter: die Zelle des Beins), 1 Blickebene links/unten in Metern und Bildpunkte je Meter, 2 Körperformen,
// 3 Knochen des abgewandten Beins (sonst −9), 4 Wunde und Muster, 5 … 8 die Decker der Figur (Zeile in m3Deck · 16 + Schicht,
// nach Schicht absteigend, −1 am Ende). N3_JE_ZEILE Figuren je Zeile der N3_PB Texel breiten Textur
const N3_KN = 26, N3_EX = N3_KN * 3 + G3_PAL, N3_DECK = 16, N3_TX = N3_EX + 5 + N3_DECK / 4, N3_PB = 2048, N3_JE_ZEILE = Math.floor(N3_PB / N3_TX);
// m3Deck: je Decker die Höhe über jeder Ecke des Grundkörpers (mm), in Zeilen zu N3_DB
const N3_DB = 2048;
// Werte je Instanz (ein Teil einer Figur, N3_IA): iTeil (Nummer der Figur in n3Posen, drei Palettenplätze), iTeil2
// (Kachel, Glanz, Kachelmaß, Bein-Art + 4 · Schicht des Teils)
const N3_IA = 8;
const N3_MASSE_V = `
attribute vec4 g3C;
attribute vec2 m3Kv;
attribute vec3 m3F0;
attribute vec3 m3F1;
attribute vec3 m3F2;
attribute vec3 m3F3;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec4 iTeil;
attribute vec4 iTeil2;
uniform highp sampler2D m3Posen;
uniform highp sampler2D m3Deck;
uniform vec2 m3Flaeche;
uniform float m3DeckN;
varying vec4 vG3C;
varying vec4 vG3S;
varying vec3 vG3P;
varying vec3 vG3N;
varying float vG3K;
varying vec3 vNahP;
varying float vG3Bein;
varying float vM3Weg;
flat varying vec4 vM3Zelle;
flat varying ivec2 vM3Pal;
flat varying float vM3Art;
flat varying float nahWunde;
flat varying float nahWundeV;
ivec2 m3Ort;
vec4 m3BeinK;
vec4 m3Ex(int i) { return texelFetch(m3Posen, m3Ort + ivec2(${N3_EX} + i, 0), 0); }
mat4 m3Knochen(float b) {
  ivec2 p = m3Ort + ivec2(int(b + 0.5) * 3, 0);
  vec4 a = texelFetch(m3Posen, p, 0), c = texelFetch(m3Posen, p + ivec2(1, 0), 0), d = texelFetch(m3Posen, p + ivec2(2, 0), 0);
  return mat4(a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0);
}
float g3Im(float i) { vec4 d = abs(m3BeinK - vec4(i)); return step(min(min(d.x, d.y), min(d.z, d.w)), 0.5); }
// Liegt die Ecke unter einem Decker einer höheren Schicht? (wie g3Bauen: Höhe über der Ecke größer als ihre Tiefe, ab
// Schicht 2 jede Deckung)
float m3Unter(float schicht) {
  int kv = int(clamp(m3Kv.x, 0.0, m3DeckN - 1.0) + 0.5);
  ivec2 kp = ivec2(kv % ${N3_DB}, kv / ${N3_DB});
  for (int k = 0; k < ${N3_DECK / 4}; k++) {
    vec4 e = m3Ex(5 + k);
    for (int c = 0; c < 4; c++) {
      float d = e[c];
      if (d < 0.0) return 0.0;
      float ds = mod(d, 16.0);
      if (ds < schicht + 0.5) return 0.0;
      float h = texelFetch(m3Deck, kp + ivec2(0, int((d - ds) / 16.0 + 0.5)), 0).r * 255.0;
      if (h > 0.5 && (h > m3Kv.y - ${G3_DECK_TOL.toFixed(1)} || schicht > 1.5)) return 1.0;
    }
  }
  return 0.0;
}
`;
const N3_MASSE_HAUT = `
int m3Nr = int(iTeil.x + 0.5), m3Z = m3Nr / ${N3_JE_ZEILE};
m3Ort = ivec2((m3Nr - m3Z * ${N3_JE_ZEILE}) * ${N3_TX}, m3Z);
m3BeinK = m3Ex(3);
mat4 m3Haut = m3Knochen(skinIndex.x) * skinWeight.x + m3Knochen(skinIndex.y) * skinWeight.y + m3Knochen(skinIndex.z) * skinWeight.z + m3Knochen(skinIndex.w) * skinWeight.w;
`;
const N3_MASSE_BEGINN = `
float m3Schicht = floor(iTeil2.w / 4.0 + 0.01);
vM3Art = iTeil2.w - m3Schicht * 4.0;
vG3C = vec4(g3C.xyz, iTeil2.y); vG3S = vec4(iTeil.yzw, iTeil2.x); vG3P = position; vG3N = normal; vG3K = iTeil2.z; vNahP = position;
vG3Bein = skinWeight.x * g3Im(skinIndex.x) + skinWeight.y * g3Im(skinIndex.y) + skinWeight.z * g3Im(skinIndex.z) + skinWeight.w * g3Im(skinIndex.w);
vec4 m3Ze = m3Ex(0);
vM3Zelle = vM3Art > 1.5 ? vec4(m3Ze.x + m3Ze.z + ${N3_RAND}.0, m3Ze.yzw) : m3Ze;
vM3Pal = m3Ort + ivec2(${N3_KN * 3}, 0);
vec4 m3Wu = m3Ex(4);
nahWunde = m3Wu.x; nahWundeV = m3Wu.y;
vM3Weg = m3Unter(m3Schicht);
`;
const N3_MASSE_FORM = `
vec4 m3Fo = m3Ex(2);
transformed += m3F0 * m3Fo.x + m3F1 * m3Fo.y + m3F2 * m3Fo.z + m3F3 * m3Fo.w;
`;
// Senkrecht projiziert: die Blickebene (mvPosition.xy, Meter) in die Zelle der Figur auf der Fläche
const N3_MASSE_PROJ = `
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
vec4 m3Ka = m3Ex(1);
vec2 m3px = vM3Zelle.xy + (mvPosition.xy - m3Ka.xy) * m3Ka.zw;
gl_Position = vec4(m3px / m3Flaeche * 2.0 - 1.0, (projectionMatrix * mvPosition).z, 1.0);
`;
const N3_MASSE_F = `
varying float vG3Bein;
varying float vM3Weg;
flat varying vec4 vM3Zelle;
flat varying ivec2 vM3Pal;
flat varying float vM3Art;
uniform highp sampler2D m3Posen;
#define G3PAL(i) texelFetch(m3Posen, vM3Pal + ivec2(int(i + 0.5), 0), 0).rgb
${N3_GRUND_FARBE}`;
function n3MasseStoff(uni) {
  const T = n3.T;
  const muni = { nahLivree: uni.nahLivree, nahMaske: uni.nahMaske, nahMaskeS: uni.nahMaskeS, nahMaskeAn: { value: 0 }, nahGradeAn: { value: 1 }, g3Kach: uni.g3Kach,
    m3Posen: { value: null }, m3Deck: { value: null }, m3DeckN: { value: 1 }, m3Flaeche: { value: new T.Vector2(256, 320) } };
  const mmat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.8, metalness: 0 });
  // Wunden je Figur statt für alle: aus der Instanz
  const kopf = N3_KOPF.replace('uniform float nahWunde;\nuniform float nahWundeV;', 'flat varying float nahWunde;\nflat varying float nahWundeV;');
  mmat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, muni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${N3_MASSE_V}`)
      .replace('#include <skinbase_vertex>', N3_MASSE_HAUT)
      .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(m3Haut) * objectNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${N3_MASSE_BEGINN}`)
      .replace('#include <morphtarget_vertex>', N3_MASSE_FORM)
      .replace('#include <skinning_vertex>', 'transformed = (m3Haut * vec4(transformed, 1.0)).xyz;')
      .replace('#include <project_vertex>', N3_MASSE_PROJ);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${kopf}\n${N3_MASSE_F}`)
      // nur in der eigenen Zelle; Reiter in zwei Zellen (1 nur das abgewandte Bein, 2 alles andere)
      .replace('#include <clipping_planes_fragment>', 'if (vM3Weg > 0.999 || any(lessThan(gl_FragCoord.xy, vM3Zelle.xy)) || any(greaterThan(gl_FragCoord.xy, vM3Zelle.xy + vM3Zelle.zw))) discard;\n' +
        'if (vM3Art > 0.5 && ((vG3Bein > 0.5) != (vM3Art < 1.5))) discard;\n#include <clipping_planes_fragment>')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = g3Farbe();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = g3Rau();')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vG3C.w > 0.5 ? 0.95 : 0.0;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = g3Beulen(normal, faceDirection);')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance += g3Himmel(geometry.normal, geometry.viewDir, material.roughness, metalnessFactor);')
      .replace('#include <encodings_fragment>', '#include <encodings_fragment>\ngl_FragColor.rgb = nahFarbe(gl_FragColor.rgb);');
  };
  mmat.customProgramCacheKey = () => 'nah3d_masse';
  return { mmat, muni };
}
function n3MasseAn() { const g = n3GrundStoff(); return !!(g && g.mmat) && opts().masse3d !== false; }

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
  if (f.skel2) f.skel2.dispose();
  if (f.um) f.um.mesh.geometry.dispose();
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
  let fade = f.prev && !n3Backen ? Math.min(1, (jetzt - f.f0) / N3_BLEND) : 1;
  if (f.prev === a) fade = 1;
  for (const [, x] of f.acts) x.setEffectiveWeight(x === a ? fade : x === f.prev && fade < 1 ? 1 - fade : 0);
  if (f.prev && fade < 1) f.prev.time = f.prevT; else f.prev = null;
  f.mixer.update(0);
  n3Drehen(f, richtung, dreh, jetzt);
  f.root.rotation.set(0, f.ang || 0, 0);
  f.root.updateMatrixWorld(true);
}
// Richtung d der Bögen ist um d·45° gedreht; stufenlos und gedämpft dorthin drehen
function n3Drehen(f, richtung, dreh, jetzt) {
  if (richtung) {
    const ziel = Math.atan2(richtung[0], richtung[1]);
    if (f.ang === null || n3Backen) f.ang = ziel;
    else {
      const dt = Math.min(0.25, Math.max(0, jetzt - (f.t || jetzt)));
      let d = ziel - f.ang;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      f.ang += d * Math.min(1, dt * dreh);
    }
  }
  f.t = jetzt;
}
// Ausschnitt um die Knochen (Blickebene, Meter) mit Rand: Größe in Bildpunkten, Kameragrenzen und Lage in
// Figureneinheiten relativ zum Fußpunkt. upm: Figureneinheiten je Meter, obenK: zusätzlicher Rand oben
function n3Rahmen(j, f, upm, rand, obenK, dazu = null) {
  const v = n3.v;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  if (dazu) [x0, x1, y0, y1] = dazu;
  // Die Weltmatrizen sind schon gerechnet (updateMatrixWorld): nur ablesen, nicht je Knochen neu rechnen
  for (const bo of f.alle) {
    v.setFromMatrixPosition(bo.matrixWorld);
    const vx = v.dot(n3.rechts), vy = v.dot(n3.oben);
    if (vx < x0) x0 = vx; if (vx > x1) x1 = vx; if (vy < y0) y0 = vy; if (vy > y1) y1 = vy;
  }
  n3Zelle(j, x0, x1, y0, y1, upm, rand, obenK);
}
// Zelle aus den Grenzen der Knochen in der Blickebene (Meter)
function n3Zelle(j, x0, x1, y0, y1, upm, rand, obenK) {
  const s = j.ss * upm;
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
  f.root.position.set(0, 0, 0);
  n3Stellen(f, a, j.q, j.richtung, j.reiter ? (j.pferd ? N3_PFERD_DREH : 1e3) : N3_DREH);
  const pf = j.pferd && n3PferdEinzeln(j, f);
  if (j.reiter && !pf) {
    if (!f.skb) f.root.traverse((o) => { if (o.isSkinnedMesh && !f.skb) f.skb = o.skeleton.bones; });
    j.bein = f.skb ? n3FernBein(j.m, f.skb, f) : null;
  }
  // Maßstab wie bei den Bögen: eine Figur von M.meter Höhe ist FIG3D_H Einheiten hoch (senkrecht projiziert, × cos 30°)
  const upm = N3_FIGH / (j.M.meter * Math.cos(N3_EL));
  n3Rahmen(j, f, upm, 0.32 * j.M.meter / 1.8, 1.2, pf ? n3PferdHuelle(j.pferd.m, f.ang || 0) : null);
  j.f = f; j.kn = {};
  const v = n3.v;
  for (const n in f.knochen) {
    v.setFromMatrixPosition(f.knochen[n].matrixWorld);
    j.kn[n] = { x: v.dot(n3.rechts) * upm, y: -v.dot(n3.oben) * upm };
  }
  if (pf) n3PferdPunkte(j, pf, upm);
  return true;
}
// Dinge in den Händen (render.js dinge3d: { r, l }, Namen aus tools/waffen3d.py): j.d3 je Ding { d: g3Ding, h: Platz
// ('r', 'l'), R: Raum der Hand oder des Fußes, der es gerade trägt }, j.d3an: { r, l } die gezeichneten Namen. Die
// Armbrust wandert beim Spannen von der rechten Hand an den Fuß und in die linke (g3Traeger)
function n3DingeWahl(j, zeit) {
  j.d3 = null; j.d3an = null;
  const d = j.dinge;
  if (!d || !g3DingeLaden(n3.loader)) return;
  const dazu = (name, h, w) => {
    const x = g3Ding(name, h), R = x && g3DingRaum(j.gb, j.a.g, w);
    if (!R) return;
    (j.d3 || (j.d3 = [])).push({ d: x, h, R });
    (j.d3an || (j.d3an = {}))[h] = name;
  };
  if (d.r) dazu(d.r, 'r', g3Traeger(j.bew, zeit));
  if (d.l) dazu(d.l, 'l', 'l');
}
// Haltung (grund3d.js G3_DING_HALT): Stäbe stehen in diesen Bewegungen aufrecht neben der Hand, sonst liegen sie fest in
// der Faust (Kampf, Arbeit, die eigenen Speerbewegungen); Schilde zeigen die Schauseite nach vorn, im Kampf fast gerade,
// sonst mehr zur Seite. Beim Wechsel blendet die Haltung in N3_HALT_S Sekunden über
const N3_RUHE = new Set(['stehen', 'stehen2', 'stehen_ruhig', 'gehen', 'gehen_frau', 'gehen_alt', 'humpeln', 'laufen', 'sturmlauf', 'tragen',
  'schleichen', 'pirschen', 'rueckwaerts', 'umsehen', 'verschnaufen', 'reden', 'reden_eifrig', 'plaudern', 'schimpfen', 'winken', 'jubeln',
  'sieg', 'treppe', 'trinken', 'schmerz', 'reiten']);
const N3_HALT_S = 0.25;
// Lage des Dings e als Hautmatrix (drei Zeilen nach out ab oo): aus der Hautmatrix S (ab so) des tragenden Knochens,
// der Haltung, der Blickrichtung ang (Bogenmaß um die Hochachse) und dem Überblendstand z (je Figur)
function n3DingLage(j, e, S, so, ang, zeit, z, out, oo) {
  const R = e.R, H = e.d.halt;
  let X = R.X, Y = R.Y;
  // Beim Hacken liegt der Stiel nicht auf der Daumenachse: zum Unterarm gekippt (wie n3Griff)
  if (e.h === 'r') {
    const ki = g3Kipp(j.bew.name, zeit / j.bew.dauer);
    if (ki) {
      const c = Math.cos(ki), sn = Math.sin(ki);
      Y = [c * R.Y[0] + sn * R.X[0], c * R.Y[1] + sn * R.X[1], c * R.Y[2] + sn * R.X[2]];
      X = [c * R.X[0] - sn * R.Y[0], c * R.X[1] - sn * R.Y[1], c * R.X[2] - sn * R.Y[2]];
    }
  }
  const dreh = (v) => [S[so] * v[0] + S[so + 1] * v[1] + S[so + 2] * v[2], S[so + 4] * v[0] + S[so + 5] * v[1] + S[so + 6] * v[2], S[so + 8] * v[0] + S[so + 9] * v[1] + S[so + 10] * v[2]];
  const o = (H && H.art === 'schild' && R.oHand) || R.o, p = dreh(o);
  p[0] += S[so + 3]; p[1] += S[so + 7]; p[2] += S[so + 11];
  let ax = dreh(X), ay = dreh(Y), drehS = 0;
  if (H) {
    const ruhe = N3_RUHE.has(j.bew.name), F = [Math.sin(ang), 0, Math.cos(ang)], L = [Math.cos(ang), 0, -Math.sin(ang)];
    let cx, cy, ziel;
    if (H.art === 'schild') {
      // Schauseite nach vorn, zur linken Seite gedreht; oben leicht zurück
      const a = ruhe ? 1.0 : 0.3, n = [F[0] * Math.cos(a) + L[0] * Math.sin(a), 0, F[2] * Math.cos(a) + L[2] * Math.sin(a)];
      cy = [-n[0] * 0.12, 1, -n[2] * 0.12];
      cx = [cy[1] * n[2] - cy[2] * n[1], cy[2] * n[0] - cy[0] * n[2], cy[0] * n[1] - cy[1] * n[0]];
      ziel = 1; drehS = (H.dreh || 0) * Math.PI / 180;
    } else if (H.art === 'armbrust') {
      // Armbrust: Säule nach vorn, vorn 20° gesenkt, die Rinne oben, der Bogen waagerecht; pendelt nicht mit dem Arm
      cy = [F[0] * 0.94, -0.34, F[2] * 0.94];
      cx = [-F[0] * 0.34, -0.94, -F[2] * 0.34];
      ziel = ruhe ? 1 : 0;
    } else {
      // Stab: aufrecht, etwas nach vorn und nach außen geneigt
      const sd = e.h === 'l' ? 0.06 : -0.06;
      cy = [F[0] * 0.12 + L[0] * sd, 1, F[2] * 0.12 + L[2] * sd];
      cx = F;
      ziel = ruhe ? 1 : 0;
    }
    const jetzt = performance.now() / 1000;
    let st = z[e.h];
    if (!st || st.n !== e.d.name || H.art === 'schild') st = z[e.h] = { n: e.d.name, w: ziel, t: jetzt };
    const schritt = n3Backen ? 1 : Math.min(0.2, jetzt - st.t) / N3_HALT_S;
    st.t = jetzt; st.w = ziel > st.w ? Math.min(ziel, st.w + schritt) : Math.max(ziel, st.w - schritt);
    const w = st.w;
    if (w > 0) for (let k = 0; k < 3; k++) { ax[k] += (cx[k] - ax[k]) * w; ay[k] += (cy[k] - ay[k]) * w; }
  }
  // senkrecht machen (Y führt), Z = X × Y
  let l = Math.hypot(ay[0], ay[1], ay[2]) || 1;
  const yn = [ay[0] / l, ay[1] / l, ay[2] / l], d = ax[0] * yn[0] + ax[1] * yn[1] + ax[2] * yn[2];
  let xn = [ax[0] - yn[0] * d, ax[1] - yn[1] * d, ax[2] - yn[2] * d];
  l = Math.hypot(xn[0], xn[1], xn[2]) || 1; xn = [xn[0] / l, xn[1] / l, xn[2] / l];
  const zn = [xn[1] * yn[2] - xn[2] * yn[1], xn[2] * yn[0] - xn[0] * yn[2], xn[0] * yn[1] - xn[1] * yn[0]];
  // Schilde liegen in der Datei mit der Längsachse zum Ellbogen gedreht: zurückdrehen, damit sie aufrecht stehen
  let c0 = xn, c1 = yn;
  if (drehS) {
    const c = Math.cos(drehS), sn = Math.sin(drehS);
    c0 = [c * xn[0] - sn * yn[0], c * xn[1] - sn * yn[1], c * xn[2] - sn * yn[2]];
    c1 = [sn * xn[0] + c * yn[0], sn * xn[1] + c * yn[1], sn * xn[2] + c * yn[2]];
  }
  const s = R.s;
  for (let k = 0; k < 3; k++) {
    out[oo + k * 4] = c0[k] * s; out[oo + k * 4 + 1] = c1[k] * s; out[oo + k * 4 + 2] = zn[k] * s; out[oo + k * 4 + 3] = p[k];
  }
}
// Alle Dinge der Figur nach M (ab mo, je Platz zwölf Werte; haut(i): Hautmatrix des Knochens i als [Werte, Stelle])
function n3DingeLagen(j, haut, ang, zeit, z, M, mo) {
  if (!j.d3) return;
  for (const e of j.d3) { const [S, so] = haut(e.R.i); n3DingLage(j, e, S, so, ang, zeit, z, M, mo + (e.d.kn - G3_DING_KN) * 12); }
}
// Grenzen der Dinge in der Blickebene (Meter) zu h ([x0, x1, y0, y1] oder null) hinzu: die Ecken ihres Kastens mit ihrer
// Lage (M ab mo wie n3DingeLagen)
function n3DingeHuelle(j, M, mo, h) {
  if (!j.d3) return h;
  const R = n3.rechts, O = n3.oben;
  h = h ? h.slice() : [Infinity, -Infinity, Infinity, -Infinity];
  for (const e of j.d3) {
    const o = mo + (e.d.kn - G3_DING_KN) * 12, k = e.d.ecken;
    for (let c = 0; c < 24; c += 3) {
      const x = k[c], y = k[c + 1], zz = k[c + 2];
      const px = M[o] * x + M[o + 1] * y + M[o + 2] * zz + M[o + 3], py = M[o + 4] * x + M[o + 5] * y + M[o + 6] * zz + M[o + 7];
      const pz = M[o + 8] * x + M[o + 9] * y + M[o + 10] * zz + M[o + 11];
      const vx = px * R.x + py * R.y + pz * R.z, vy = px * O.x + py * O.y + pz * O.z;
      if (vx < h[0]) h[0] = vx; if (vx > h[1]) h[1] = vx; if (vy < h[2]) h[2] = vy; if (vy > h[3]) h[3] = vy;
    }
  }
  return h;
}
// Einzeln: zwei Knochen außerhalb der Szene hinter dem Skelett der Figur (ihre Weltlage setzt n3DingeEinzeln), je Teil
// ein Gitter daran; nur die getragenen sichtbar
const n3Hm = new Float32Array(12);
function n3DingeEinzeln(f, j, zeit) {
  const T = n3.T, m = f.dinge || (f.dinge = new Map());
  for (const x of m.values()) x.visible = false;
  if (!j.d3) return;
  if (!f.skel2) {
    f.dingKn = [new T.Bone(), new T.Bone()];
    f.skel2 = new T.Skeleton([...f.alle, ...f.dingKn], [...j.gb.inverse.map((x) => x.clone()), new T.Matrix4(), new T.Matrix4()]);
    f.dingM = new Float32Array(24); f.dz = {};
  }
  const S = n3.m4 || (n3.m4 = new T.Matrix4());
  n3DingeLagen(j, (i) => {
    const e = S.multiplyMatrices(f.alle[i].matrixWorld, j.gb.inverse[i]).elements;
    n3Hm[0] = e[0]; n3Hm[1] = e[4]; n3Hm[2] = e[8]; n3Hm[3] = e[12]; n3Hm[4] = e[1]; n3Hm[5] = e[5]; n3Hm[6] = e[9]; n3Hm[7] = e[13];
    n3Hm[8] = e[2]; n3Hm[9] = e[6]; n3Hm[10] = e[10]; n3Hm[11] = e[14];
    return [n3Hm, 0];
  }, f.ang || 0, zeit, f.dz, f.dingM, 0);
  for (let k = 0; k < 2; k++) {
    const M = f.dingM, o = k * 12;
    f.dingKn[k].matrixWorld.set(M[o], M[o + 1], M[o + 2], M[o + 3], M[o + 4], M[o + 5], M[o + 6], M[o + 7], M[o + 8], M[o + 9], M[o + 10], M[o + 11], 0, 0, 0, 1);
  }
  for (const e of j.d3) for (const t of e.d.teile) {
    let x = m.get(t);
    if (!x) {
      // Schauseite der Schilde mit dem Stoff, der ein Wappen tragen kann (n3Bogen schaltet es je Figur)
      const w = t.art === 'bemalt' && N3_SCHILD_W[e.d.name];
      x = new T.SkinnedMesh(g3DingGitter(T, t), w ? n3G.matW : n3G.mat);
      x.frustumCulled = false;
      x.bind(f.skel2, new T.Matrix4());
      f.root.add(x);
      m.set(t, x);
    }
    x.visible = true;
  }
}
// ---------------------------------------------------------------- Umhang der Helden als Tuch
// Ein Gitter aus Punkten (quer N3_UM_S, längs N3_UM_T; die äußeren Linien fassen die Borte ein), die oberste Reihe an
// Nacken und Schultern geheftet (wie Haut an Spine02 und den Schulterknochen), darunter frei: Verlet in der Lage der
// Szene mit Schwerkraft, Fahrtwind aus der Gangart und festen Abständen zwischen den Punkten. Das Tuch stößt an den
// Rumpf (Höhenfeld des Rückens aus dem Gitter der Figur, in der Ruhelage ihrer Rumpfknochen), an Arme und Beine
// (Kapseln), an den Boden und an die Kruppe des Pferdes. Die Figur blickt in der Ruhelage nach +z, links ist +x.
const N3_UM_S = [-1, -0.95, ...Array.from({ length: 15 }, (_, i) => -0.84 + i * 0.12), 0.95, 1];
const N3_UM_T = [0, 0.06, 0.13, 0.2, 0.27, 0.34, 0.41, 0.48, 0.55, 0.62, 0.69, 0.76, 0.83, 0.9, 0.97, 1];
const N3_UM_NX = N3_UM_S.length, N3_UM_NY = N3_UM_T.length, N3_UM_N = N3_UM_NX * N3_UM_NY;
// Schritt (s), Durchgänge je Schritt, Luftwiderstand (1/s), Abstand zum Körper (m), Zellgröße des Höhenfelds (m)
const N3_UM_DT = 1 / 120, N3_UM_IT = 6, N3_UM_LUFT = 2.4, N3_UM_ABST = 0.02, N3_UM_FELD = 0.025;
// Fahrtwind je Bewegung zu Fuß und je Gangart des Pferdes (m/s, gedämpft: schwerer Wollstoff hebt sich beim Gehen kaum,
// im Lauf etwa 30°, im Galopp gut 40°)
const N3_UM_V = { gehen: 0.5, gehen_frau: 0.45, gehen_alt: 0.4, humpeln: 0.3, tragen: 0.45, laufen: 2.2, sturmlauf: 2.8 };
const N3_UM_PF = { schritt: 1, trab: 1.8, galopp: 2.6 };
// Fächer Livree, Borte, Dunkel (grund3d.js G3_FAECHER) und die Kachel Wolle (G3_KACHELN) mit ihrem Maßstab
const N3_UM_FACH = [6, 8, 9, 2], N3_UM_KM = 1 / 0.15;
const N3_UM_RUMPF = ['Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'LeftShoulder', 'RightShoulder'];
const N3_UM_KAPSEL = [['LeftUpLeg', 'LeftLeg', 0.095], ['LeftLeg', 'LeftFoot', 0.07], ['RightUpLeg', 'RightLeg', 0.095], ['RightLeg', 'RightFoot', 0.07],
  ['LeftArm', 'LeftArm', 0.085], ['RightArm', 'RightArm', 0.085],
  ['LeftArm', 'LeftForeArm', 0.07], ['LeftForeArm', 'LeftHand', 0.05], ['RightArm', 'RightForeArm', 0.07], ['RightForeArm', 'RightHand', 0.05]];
const n3UmMasse = new WeakMap();   // Gitter der Figur -> Maße des Körpers und Ruhelage des Tuchs (oder null)
function n3UmKoerper(gb, gi) {
  if (n3UmMasse.has(gi.geo)) return n3UmMasse.get(gi.geo);
  const T = n3.T, nr = (n) => gb.namen.indexOf(n), M = new T.Matrix4();
  const ruhe = (n) => (nr(n) < 0 ? null : new T.Vector3().setFromMatrixPosition(M.copy(gb.inverse[nr(n)]).invert()));
  const hals = ruhe('neck'), hu = ruhe('Hips'), la = ruhe('LeftArm'), ra = ruhe('RightArm'), kopf = ruhe('head_end') || ruhe('Head');
  const rumpfK = ['Hips', 'Spine', 'Spine01', 'Spine02'].map(nr), sl = nr('LeftShoulder'), sr = nr('RightShoulder');
  const kap = N3_UM_KAPSEL.map(([a, b, r]) => [nr(a), nr(b), r]).filter(([a, b]) => a >= 0 && b >= 0);
  if (!hals || !hu || !la || !ra || !kopf || rumpfK.some((i) => i < 0) || sl < 0 || sr < 0) { n3UmMasse.set(gi.geo, null); return null; }
  // Höhenfeld des Rückens: je Zelle (x, y) die hinterste (zb) und vorderste (zf) Lage der Punkte, die am Rumpf hängen
  const fx0 = -0.34, fy0 = hu.y - 0.16, fnx = Math.round(0.68 / N3_UM_FELD) + 1, fny = Math.round((hals.y + 0.1 - fy0) / N3_UM_FELD) + 1;
  let zb = new Float32Array(fnx * fny).fill(Infinity), zf = new Float32Array(fnx * fny).fill(-Infinity);
  const rumpf = new Set(N3_UM_RUMPF.map(nr).filter((i) => i >= 0)), kopfK = new Set(['Head', 'head_end', 'headfront'].map(nr));
  const P = gi.geo.attributes.position, SI = gi.geo.attributes.skinIndex, SW = gi.geo.attributes.skinWeight;
  // Oberkante von Schultern und Nacken (mit Kleidung und Rüstung) je Zelle (x, z): darauf liegt die oberste Reihe
  const xs = Math.max(Math.abs(la.x), Math.abs(ra.x)) * 1.1;
  const oz0 = la.z - 0.2, onz = Math.round(0.36 / N3_UM_FELD) + 1, oben = new Float32Array(fnx * onz).fill(-Infinity);
  for (let v = 0; v < P.count; v++) {
    let b = SI.getX(v), w = SW.getX(v);
    if (SW.getY(v) > w) { w = SW.getY(v); b = SI.getY(v); }
    if (SW.getZ(v) > w) { w = SW.getZ(v); b = SI.getZ(v); }
    if (SW.getW(v) > w) b = SI.getW(v);
    if (!kopfK.has(b) && P.getY(v) > la.y - 0.1 && P.getY(v) < hals.y + 0.12) {
      const cx = Math.round((P.getX(v) - fx0) / N3_UM_FELD), cz = Math.round((P.getZ(v) - oz0) / N3_UM_FELD);
      if (cx >= 0 && cz >= 0 && cx < fnx && cz < onz && P.getY(v) > oben[cz * fnx + cx]) oben[cz * fnx + cx] = P.getY(v);
    }
    if (!rumpf.has(b)) continue;
    const cx = Math.round((P.getX(v) - fx0) / N3_UM_FELD), cy = Math.round((P.getY(v) - fy0) / N3_UM_FELD);
    if (cx < 0 || cy < 0 || cx >= fnx || cy >= fny) continue;
    const c = cy * fnx + cx, z = P.getZ(v);
    if (z < zb[c]) zb[c] = z;
    if (z > zf[c]) zf[c] = z;
  }
  // Lücken aus den Nachbarn schließen
  for (let r = 0; r < 2; r++) {
    const b2 = zb.slice(), f2 = zf.slice();
    for (let cy = 0; cy < fny; cy++) for (let cx = 0; cx < fnx; cx++) {
      const c = cy * fnx + cx;
      if (zb[c] < Infinity) continue;
      let n = 0, lo = Infinity, hi = -Infinity;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= fnx || y >= fny || zb[y * fnx + x] === Infinity) continue;
        n++; lo = Math.min(lo, zb[y * fnx + x]); hi = Math.max(hi, zf[y * fnx + x]);
      }
      if (n >= 2) { b2[c] = lo; f2[c] = hi; }
    }
    zb = b2; zf = f2;
  }
  const feld = (x, y) => {
    const cx = Math.round((x - fx0) / N3_UM_FELD), cy = Math.round((y - fy0) / N3_UM_FELD);
    return cx < 0 || cy < 0 || cx >= fnx || cy >= fny ? Infinity : zb[cy * fnx + cx];
  };
  // Ruhelage des Tuchs: oben vom Nacken über die Schultern, unten bis über die Waden, weiter und in Falten, die nach unten
  // tiefer werden (je vier Linien eine Welle)
  const hk = kopf.y / 1.8;
  const yN = hals.y - 0.02, yS = (la.y + ra.y) / 2 + 0.06, L = 1.02 * hk, unten = 0.42 * hk;
  // höchste Stelle des Körpers im Umkreis von r um (x, z), oder -Infinity
  const aufliegen = (x, z, r) => {
    let m = -Infinity;
    for (let dx = -r; dx <= r + 1e-6; dx += N3_UM_FELD) for (let dz = -r; dz <= r + 1e-6; dz += N3_UM_FELD) {
      const cx = Math.round((x + dx - fx0) / N3_UM_FELD), cz = Math.round((z + dz - oz0) / N3_UM_FELD);
      if (cx >= 0 && cz >= 0 && cx < fnx && cz < onz) m = Math.max(m, oben[cz * fnx + cx]);
    }
    return m;
  };
  let zMin = Infinity;
  for (let y = fy0; y < hals.y; y += N3_UM_FELD) for (let x = -0.15; x <= 0.15; x += N3_UM_FELD) zMin = Math.min(zMin, feld(x, y));
  if (zMin === Infinity) zMin = hals.z - 0.14;
  let zNacken = Infinity;
  for (let x = -0.04; x <= 0.04; x += N3_UM_FELD) zNacken = Math.min(zNacken, feld(x, yN));
  if (zNacken === Infinity) zNacken = hals.z - 0.07;
  const R = new Float32Array(N3_UM_N * 3);
  for (let i = 0; i < N3_UM_NY; i++) for (let k = 0; k < N3_UM_NX; k++) {
    const t = N3_UM_T[i], s = N3_UM_S[k], o = (i * N3_UM_NX + k) * 3;
    const hw = xs + (unten - xs) * Math.pow(t, 0.75);
    const zo = zNacken - 0.012 + (la.z + 0.01 - (zNacken - 0.012)) * Math.pow(Math.abs(s), 1.6);
    const falte = k > 0 && k < N3_UM_NX - 1 ? Math.cos((k - 1) * Math.PI / 2) * 0.042 * Math.pow(t, 0.8) * hk : 0;
    const zu = zMin - 0.035 + 0.05 * s * s - falte, m = Math.min(1, t / 0.25), mm = m * m * (3 - 2 * m);
    R[o] = s * hw; R[o + 1] = yN + (yS - yN) * s * s - t * L; R[o + 2] = zo + (zu - zo) * mm;
  }
  // oberste Reihe auf Nacken und Schultern legen (nie in den Körper), die nächsten Reihen nicht höher als sie
  for (let kk = 0; kk < N3_UM_NX; kk++) {
    const y = aufliegen(R[kk * 3], R[kk * 3 + 2], 0.03);
    if (y > -Infinity) R[kk * 3 + 1] = Math.max(R[kk * 3 + 1], y + 0.012);
    for (let i = 1; i < N3_UM_NY; i++) {
      const o = (i * N3_UM_NX + kk) * 3;
      R[o + 1] = Math.min(R[o + 1], R[kk * 3 + 1] - N3_UM_T[i] * L);
    }
  }
  // Fäden: quer und längs fest, schräg weicher, über zwei Punkte als Biegung
  const fa = [], fl = [], fs = [];
  const faden = (a, b, st) => { fa.push(a, b); fl.push(Math.hypot(R[a * 3] - R[b * 3], R[a * 3 + 1] - R[b * 3 + 1], R[a * 3 + 2] - R[b * 3 + 2])); fs.push(st); };
  for (let i = 0; i < N3_UM_NY; i++) for (let k = 0; k < N3_UM_NX; k++) {
    const a = i * N3_UM_NX + k;
    if (k + 1 < N3_UM_NX) faden(a, a + 1, 1);
    if (i + 1 < N3_UM_NY) faden(a, a + N3_UM_NX, 1);
    if (k + 1 < N3_UM_NX && i + 1 < N3_UM_NY) { faden(a, a + N3_UM_NX + 1, 0.6); faden(a + 1, a + N3_UM_NX, 0.6); }
    if (k + 2 < N3_UM_NX) faden(a, a + 2, 0.15);
    if (i + 2 < N3_UM_NY) faden(a, a + 2 * N3_UM_NX, 0.15);
  }
  // Heftung der obersten Reihe: Mitte am Rücken (Spine02), außen an der Schulter ihrer Seite
  const links = la.x > 0 ? sl : sr, rechts = la.x > 0 ? sr : sl;
  const heft = [];
  for (let k = 0; k < N3_UM_NX; k++) {
    const s = N3_UM_S[k], a = Math.abs(s), w = Math.min(1, Math.max(0, (a - 0.2) / 0.7)), ws = w * w * (3 - 2 * w);
    heft.push({ seite: s > 0 ? links : rechts, ws });
  }
  // Rumpfknochen je Reihe (der in der Ruhelage nächste nach der Höhe)
  const kn = rumpfK.map((i) => new T.Vector3().setFromMatrixPosition(M.copy(gb.inverse[i]).invert()).y);
  const reihe = N3_UM_T.map((t, i) => {
    const y = R[(i * N3_UM_NX + (N3_UM_NX >> 1)) * 3 + 1];
    let best = 0;
    for (let b = 1; b < kn.length; b++) if (Math.abs(kn[b] - y) < Math.abs(kn[best] - y)) best = b;
    return rumpfK[best];
  });
  const k = { R, fa: Int32Array.from(fa), fl: Float32Array.from(fl), fs: Float32Array.from(fs), heft, mitte: nr('Spine02'), reihe, rumpfK, kap,
    feld: { x0: fx0, y0: fy0, nx: fnx, ny: fny, zb, zf } };
  n3UmMasse.set(gi.geo, k);
  return k;
}
// Gitter zum Zeichnen: an den Rändern der Borte doppelte Punkte, damit die Borte scharf absetzt (je Fläche ihre Kopie)
function n3UmGitter(T, k) {
  const borte = (i, kk) => i >= N3_UM_NY - 2 || kk === 0 || kk === N3_UM_NX - 2;
  const nach = new Map(), zu = [], idx = [];
  const punkt = (p, b) => {
    const key = p * 2 + (b ? 1 : 0);
    if (!nach.has(key)) { nach.set(key, zu.length); zu.push([p, b]); }
    return nach.get(key);
  };
  for (let i = 0; i + 1 < N3_UM_NY; i++) for (let kk = 0; kk + 1 < N3_UM_NX; kk++) {
    const b = borte(i, kk), a = i * N3_UM_NX + kk;
    const p00 = punkt(a, b), p01 = punkt(a + 1, b), p10 = punkt(a + N3_UM_NX, b), p11 = punkt(a + N3_UM_NX + 1, b);
    idx.push(p00, p01, p10, p01, p11, p10);
  }
  const n = zu.length, C = new Uint8Array(n * 4), S = new Float32Array(n * 4), K = new Float32Array(n).fill(N3_UM_KM), G = new Float32Array(n * 3);
  const karte = new Int32Array(n);
  zu.forEach(([p, b], v) => {
    karte[v] = p;
    const t = N3_UM_T[Math.floor(p / N3_UM_NX)];
    C[v * 4] = Math.round(255 * (0.84 + 0.16 * Math.min(1, t / 0.2))); C[v * 4 + 1] = b ? 255 : 0;
    S.set(N3_UM_FACH, v * 4);
    G[v * 3] = k.R[p * 3]; G[v * 3 + 1] = k.R[p * 3 + 1]; G[v * 3 + 2] = k.R[p * 3 + 2];
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('g3C', new T.BufferAttribute(C, 4, true));
  geo.setAttribute('g3S', new T.BufferAttribute(S, 4));
  geo.setAttribute('g3K', new T.BufferAttribute(K, 1));
  geo.setAttribute('g3R', new T.BufferAttribute(G, 3));
  geo.setIndex(idx);
  return { geo, karte };
}
// Tuch der Figur f stellen und einen Schritt weiter rechnen; gibt die Grenzen in der Blickebene [x0, x1, y0, y1] (Meter)
// zurück oder null (kein Umhang)
const n3UmV = [];
function n3Umhang(j, f) {
  const T = n3.T;
  if (!j.a.umhang || n3Backen || !n3G.matT) { if (f.um) f.um.mesh.visible = false; return null; }
  const k = n3UmKoerper(j.gb, j.gi);
  if (!k) { if (f.um) f.um.mesh.visible = false; return null; }
  let u = f.um;
  if (!u || u.k !== k) {
    if (u) { f.root.remove(u.mesh); u.mesh.geometry.dispose(); }
    const { geo, karte } = n3UmGitter(T, k);
    const mesh = new T.Mesh(geo, n3G.matT);
    mesh.frustumCulled = false;
    f.root.add(mesh);
    u = f.um = { k, mesh, karte, P: new Float32Array(N3_UM_N * 3), Q: new Float32Array(N3_UM_N * 3), A0: new Float32Array(N3_UM_NX * 3), t: 0, an: false, uhr: 0 };
  }
  u.mesh.visible = true;
  if (!n3UmV.length) for (let i = 0; i < 12; i++) n3UmV.push(new T.Vector3());
  const [a, b, c, F, V, W] = n3UmV;
  // Hautmatrizen der gebrauchten Knochen (Ruhelage -> Szene) und ihre Umkehrung für das Höhenfeld
  const haut = u.haut || (u.haut = new Map()), um = u.um || (u.um = new Map());
  const H = (i) => {
    let m = haut.get(i);
    if (!m) { m = new T.Matrix4(); haut.set(i, m); um.set(i, new T.Matrix4()); }
    return m;
  };
  for (const i of new Set([k.mitte, ...k.heft.map((h) => h.seite), ...k.rumpfK])) {
    H(i).multiplyMatrices(f.alle[i].matrixWorld, j.gb.inverse[i]);
    um.get(i).copy(haut.get(i)).invert();
  }
  // Heftpunkte jetzt
  const A1 = u.A1 || (u.A1 = new Float32Array(N3_UM_NX * 3));
  for (let kk = 0; kk < N3_UM_NX; kk++) {
    const h = k.heft[kk];
    a.fromArray(k.R, kk * 3).applyMatrix4(haut.get(k.mitte));
    b.fromArray(k.R, kk * 3).applyMatrix4(haut.get(h.seite));
    a.lerp(b, h.ws).toArray(A1, kk * 3);
  }
  const jetzt = performance.now() / 1000;
  const dt = jetzt - u.t;
  let sprung = 0;
  for (let kk = 0; kk < N3_UM_NX * 3; kk++) sprung = Math.max(sprung, Math.abs(A1[kk] - u.A0[kk]));
  let schritte;
  if (!u.an || dt > 0.6 || dt < 0 || sprung > 0.8) {
    // neu hängen: die Ruhelage mit dem Rücken mitgedreht, dann eine Weile fallen lassen
    const m = haut.get(k.mitte);
    for (let p = 0; p < N3_UM_N; p++) a.fromArray(k.R, p * 3).applyMatrix4(m).toArray(u.P, p * 3);
    u.Q.set(u.P); u.A0.set(A1); u.an = true; schritte = 90;
  } else schritte = Math.min(4, Math.max(dt > 0.002 ? 1 : 0, Math.round(dt / N3_UM_DT)));
  u.t = jetzt;
  // Fahrtwind: die Figur zieht mit v (m/s) nach vorn, die Luft kommt ihr entgegen
  const ang = f.ang || 0, pf = j.pferdAn && j.pf;
  F.set(Math.sin(ang), 0, Math.cos(ang));
  const v = pf ? N3_UM_PF[j.pferd.anim] || 0 : N3_UM_V[j.bew.name] || 0;
  V.copy(F).multiplyScalar(-v);
  // Kapseln (Szene): Glieder und die Kruppe des Pferdes
  const kaps = u.kaps || (u.kaps = []);
  kaps.length = 0;
  for (const [i0, i1, r] of k.kap) {
    a.setFromMatrixPosition(f.alle[i0].matrixWorld); b.setFromMatrixPosition(f.alle[i1].matrixWorld);
    kaps.push(a.x, a.y, a.z, b.x, b.y, b.z, r);
  }
  if (pf && pf.kn && pf.kn.sattel) {
    c.setFromMatrixPosition(pf.kn.sattel.matrixWorld);
    kaps.push(c.x - F.x * 0.15, c.y - 0.3, c.z - F.z * 0.15, c.x - F.x * 0.8, c.y - 0.34, c.z - F.z * 0.8, 0.32);
  }
  const P = u.P, Q = u.Q, fp = k.fa, fl = k.fl, fst = k.fs, nf = fl.length, d2 = N3_UM_DT * N3_UM_DT;
  const stoss = () => {
    for (let p = N3_UM_NX; p < N3_UM_N; p++) {
      const o = p * 3;
      let x = P[o], y = P[o + 1], z = P[o + 2];
      // Rücken: im Raum des Rumpfknochens der Reihe aus dem Körper nach hinten schieben
      const bi = k.reihe[(p / N3_UM_NX) | 0];
      c.set(x, y, z).applyMatrix4(um.get(bi));
      const fe = k.feld, cx = Math.round((c.x - fe.x0) / N3_UM_FELD), cy = Math.round((c.y - fe.y0) / N3_UM_FELD);
      if (cx >= 0 && cy >= 0 && cx < fe.nx && cy < fe.ny) {
        const zb = fe.zb[cy * fe.nx + cx];
        if (zb < Infinity && c.z > zb - N3_UM_ABST && c.z < (zb + fe.zf[cy * fe.nx + cx]) / 2) {
          c.z = zb - N3_UM_ABST; c.applyMatrix4(haut.get(bi)); x = c.x; y = c.y; z = c.z;
        }
      }
      for (let q = 0; q < kaps.length; q += 7) {
        const ax = kaps[q], ay = kaps[q + 1], az = kaps[q + 2], bx = kaps[q + 3] - ax, by = kaps[q + 4] - ay, bz = kaps[q + 5] - az, r = kaps[q + 6] + N3_UM_ABST;
        const ll = bx * bx + by * by + bz * bz;
        let s = ll > 1e-8 ? ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / ll : 0;
        s = s < 0 ? 0 : s > 1 ? 1 : s;
        const dx = x - (ax + bx * s), dy = y - (ay + by * s), dz = z - (az + bz * s), dd = dx * dx + dy * dy + dz * dz;
        if (dd < r * r && dd > 1e-10) { const kf = r / Math.sqrt(dd); x = ax + bx * s + dx * kf; y = ay + by * s + dy * kf; z = az + bz * s + dz * kf; }
      }
      if (y < 0.01) { y = 0.01; Q[o] += (x - Q[o]) * 0.5; Q[o + 2] += (z - Q[o + 2]) * 0.5; }
      P[o] = x; P[o + 1] = y; P[o + 2] = z;
    }
  };
  for (let st = 0; st < schritte; st++) {
    u.uhr += N3_UM_DT;
    const q = schritte >= 90 ? 1 : (st + 1) / schritte, wind = schritte >= 90 ? 0 : 1;
    for (let kk = 0; kk < N3_UM_NX * 3; kk++) P[kk] = u.A0[kk] + (A1[kk] - u.A0[kk]) * q;
    for (let p = N3_UM_NX; p < N3_UM_N; p++) {
      const o = p * 3, i = (p / N3_UM_NX) | 0, kk = p % N3_UM_NX;
      const vx = (P[o] - Q[o]) * 0.992, vy = (P[o + 1] - Q[o + 1]) * 0.992, vz = (P[o + 2] - Q[o + 2]) * 0.992;
      // Flattern: wechselnder Zug quer und hoch, mit der Fahrt stärker
      const fl1 = Math.sin(u.uhr * 7 - i * 0.8 + kk * 0.9), fl2 = Math.sin(u.uhr * 10.3 - i * 1.1 - kk * 0.5);
      const ws = v * 0.35 * wind * N3_UM_T[i];
      const lx = V.x * wind + F.z * fl1 * ws * 0.6, ly = fl2 * ws * 0.6, lz = V.z * wind - F.x * fl1 * ws * 0.6;
      const ax = N3_UM_LUFT * (lx - vx / N3_UM_DT), ay = -9.81 + N3_UM_LUFT * (ly - vy / N3_UM_DT), az = N3_UM_LUFT * (lz - vz / N3_UM_DT);
      Q[o] = P[o]; Q[o + 1] = P[o + 1]; Q[o + 2] = P[o + 2];
      P[o] += vx + ax * d2; P[o + 1] += vy + ay * d2; P[o + 2] += vz + az * d2;
    }
    for (let it = 0; it < N3_UM_IT; it++) {
      for (let e = 0; e < nf; e++) {
        const p0 = fp[e * 2], p1 = fp[e * 2 + 1], o0 = p0 * 3, o1 = p1 * 3;
        const dx = P[o1] - P[o0], dy = P[o1 + 1] - P[o0 + 1], dz = P[o1 + 2] - P[o0 + 2];
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (l < 1e-9) continue;
        const fest0 = p0 < N3_UM_NX, fest1 = p1 < N3_UM_NX;
        if (fest0 && fest1) continue;
        const kf = (l - fl[e]) / l * fst[e], w0 = fest0 ? 0 : fest1 ? 1 : 0.5, w1 = fest1 ? 0 : fest0 ? 1 : 0.5;
        P[o0] += dx * kf * w0; P[o0 + 1] += dy * kf * w0; P[o0 + 2] += dz * kf * w0;
        P[o1] -= dx * kf * w1; P[o1 + 1] -= dy * kf * w1; P[o1 + 2] -= dz * kf * w1;
      }
      if (it === 2 || it === N3_UM_IT - 1) stoss();
    }
  }
  u.A0.set(A1);
  // ins Gitter schreiben (Raum der Figur: die Szene mit der Drehung und Lage der Wurzel zurückgerechnet)
  const inv = u.inv || (u.inv = new T.Matrix4());
  inv.copy(f.root.matrixWorld).invert();
  const pos = u.mesh.geometry.attributes.position, nor = u.mesh.geometry.attributes.normal, n = u.karte.length;
  const NN = u.NN || (u.NN = new Float32Array(N3_UM_N * 3));
  for (let i = 0; i < N3_UM_NY; i++) for (let kk = 0; kk < N3_UM_NX; kk++) {
    const p = i * N3_UM_NX + kk, l = p - (kk > 0 ? 1 : 0), r = p + (kk < N3_UM_NX - 1 ? 1 : 0);
    const o = p - (i > 0 ? N3_UM_NX : 0), un = p + (i < N3_UM_NY - 1 ? N3_UM_NX : 0);
    a.set(P[r * 3] - P[l * 3], P[r * 3 + 1] - P[l * 3 + 1], P[r * 3 + 2] - P[l * 3 + 2]);
    b.set(P[un * 3] - P[o * 3], P[un * 3 + 1] - P[o * 3 + 1], P[un * 3 + 2] - P[o * 3 + 2]);
    W.crossVectors(a, b).transformDirection(inv).toArray(NN, p * 3);
  }
  const R = n3.rechts, O = n3.oben, h = [Infinity, -Infinity, Infinity, -Infinity];
  for (let p = 0; p < N3_UM_N; p++) {
    const px = P[p * 3], py = P[p * 3 + 1], pz = P[p * 3 + 2];
    const vx = px * R.x + py * R.y + pz * R.z, vy = px * O.x + py * O.y + pz * O.z;
    if (vx < h[0]) h[0] = vx; if (vx > h[1]) h[1] = vx; if (vy < h[2]) h[2] = vy; if (vy > h[3]) h[3] = vy;
  }
  for (let vtx = 0; vtx < n; vtx++) {
    const p = u.karte[vtx];
    a.fromArray(P, p * 3).applyMatrix4(inv);
    pos.setXYZ(vtx, a.x, a.y, a.z);
    nor.setXYZ(vtx, NN[p * 3], NN[p * 3 + 1], NN[p * 3 + 2]);
  }
  pos.needsUpdate = true; nor.needsUpdate = true;
  return h;
}
function n3PoseGrund(j) {
  const f = n3GrundInstanz(j.u, j.key, j.gb, j.gi, j.a), a = n3Aktion(f, j.b, j.bew.name);
  if (!a) return false;
  const zeit = g3Zeit(j.bew, j.q, j.lauf);
  // Reiter wenden mit dem 3D-Pferd gedämpft, mit dem Bogenpferd (acht feste Richtungen) sofort
  f.root.position.set(0, 0, 0);
  n3Stellen(f, a, j.q, j.richtung, j.reiter ? (j.pferd ? N3_PFERD_DREH : 1e3) : N3_DREH, zeit);
  const pf = j.pferd && n3PferdEinzeln(j, f);
  if (j.reiter && !pf) j.bein = n3FernBein(j.gb, f.alle, f);
  n3DingeWahl(j, zeit);
  n3DingeEinzeln(f, j, zeit);
  // Maßstab wie bei den Meshy-Körpern (1,8 m sind FIG3D_H Einheiten); Frauen und Kinder sind kleiner als die Männer
  const upm = N3_FIGH / (1.8 * Math.cos(N3_EL));
  // Umhang der Helden als Tuch (nach dem Pferd: der Sitz verschiebt die Figur), seine Grenzen zum Ausschnitt
  const hu = n3Umhang(j, f);
  let hd = n3DingeHuelle(j, f.dingM, 0, pf ? n3PferdHuelle(j.pferd.m, f.ang || 0) : null);
  if (hu) hd = hd ? [Math.min(hd[0], hu[0]), Math.max(hd[1], hu[1]), Math.min(hd[2], hu[2]), Math.max(hd[3], hu[3])] : hu;
  n3Rahmen(j, f, upm, 0.32, 1.2, hd);
  j.f = f; j.kn = {};
  const v = n3.v;
  for (const n in f.knochen) {
    v.setFromMatrixPosition(f.knochen[n].matrixWorld);
    j.kn[n] = { x: v.dot(n3.rechts) * upm, y: -v.dot(n3.oben) * upm };
  }
  if (pf) n3PferdPunkte(j, pf, upm);
  j.kn._griff = n3Griff(j, f, upm, zeit);
  return true;
}
// Knochenbank einer Grundfigur (gb: Körper aus grund3d.js, b: ihre Bewegungen): Skelett zum Backen, Bindung, Ruhelage
// der Knochen und je gebackener Bewegung { n Proben, dur, m: Hautmatrizen (je Probe und Knochen drei Zeilen) }
function n3Bank(gb, b) {
  if (gb.bank) return gb.bank;
  const T = n3.T, root = new T.Group(), wurzel = gb.wurzel.clone(true), nach = new Map();
  root.add(wurzel);
  wurzel.traverse((o) => { if (o.isBone) nach.set(o.name, o); });
  const alle = gb.namen.map((n) => nach.get(n)), B = alle.length;
  const bind = gb.inverse.map((m) => m.clone().invert());
  const ruhe = new Float32Array(B * 3);
  bind.forEach((m, i) => { ruhe[i * 3] = m.elements[12]; ruhe[i * 3 + 1] = m.elements[13]; ruhe[i * 3 + 2] = m.elements[14]; });
  const nr = (n) => gb.namen.indexOf(n);
  const punkte = Object.fromEntries([...N3_PUNKTE, 'RightToeBase'].map((n) => [n, nr(n)]).filter((x) => x[1] >= 0));
  // Griff (n3Griff): Weltmatrizen der Knochen, die er liest, und die Drehung der Figur
  const falsch = { knochen: {}, root: { matrixWorld: new T.Matrix4() }, S: new T.Matrix4() };
  for (const n of ['RightHand', 'LeftHand', 'RightToeBase', 'Hips', 'Head']) if (punkte[n] != null) falsch.knochen[n] = { matrixWorld: new T.Matrix4(), i: punkte[n] };
  gb.bank = { B, root, alle, bind, ruhe, punkte, falsch, b, mixer: new T.AnimationMixer(root), clips: new Map(),
    bein: { Left: N3_BEIN.Left.map(nr), Right: N3_BEIN.Right.map(nr) }, ok: B <= G3_DING_KN && !alle.includes(undefined) };
  return gb.bank;
}
let n3Gebacken = 0;
function n3BankClip(k, name, immer = false) {
  let c = k.clips.get(name);
  if (c) return c;
  if (n3Gebacken >= N3_BACKEN_JE_BILD && !n3Backen && !immer) return null;
  const clip = k.b.clips.get(name);
  if (!clip) return null;
  n3Gebacken++;
  const T = n3.T, dur = clip.duration, n = Math.max(2, Math.ceil(dur * N3_FPS) + 1), B = k.B, m = new Float32Array(n * B * 12);
  const a = k.mixer.clipAction(clip), M = new T.Matrix4(), inv = k.bind.map((x) => x.clone().invert());
  a.reset(); a.play(); a.setEffectiveWeight(1);
  for (let s = 0; s < n; s++) {
    a.time = Math.min(dur - 1e-4, (s / (n - 1)) * dur);
    k.mixer.update(0);
    k.root.updateMatrixWorld(true);
    for (let i = 0; i < B; i++) {
      const e = M.multiplyMatrices(k.alle[i].matrixWorld, inv[i]).elements, o = (s * B + i) * 12;
      m[o] = e[0]; m[o + 1] = e[4]; m[o + 2] = e[8]; m[o + 3] = e[12];
      m[o + 4] = e[1]; m[o + 5] = e[5]; m[o + 6] = e[9]; m[o + 7] = e[13];
      m[o + 8] = e[2]; m[o + 9] = e[6]; m[o + 10] = e[10]; m[o + 11] = e[14];
    }
  }
  a.stop(); k.mixer.uncacheAction(clip);
  c = { n, dur, m };
  k.clips.set(name, c);
  return c;
}
const n3Leute = new Map();   // Figur -> Lage auf der Grafikkarte { k, ang, t, cur, zeit, prev, prevZ, f0, fern, bild, gi }
let n3Slot = 0, n3Posen = null;
const n3Pos = new Float32Array(N3_KN * 3), n3W = new Float32Array(12);
function n3PosenPlatz(n) {
  const zeilen = Math.ceil(n / N3_JE_ZEILE);
  if (n3Posen && n3Posen.zeilen >= zeilen) return;
  const T = n3.T, z = Math.max(16, 2 ** Math.ceil(Math.log2(zeilen)));
  const data = new Float32Array(N3_PB * z * 4);
  if (n3Posen) { data.set(n3Posen.data); n3Posen.tex.dispose(); }
  const tex = new T.DataTexture(data, N3_PB, z, T.RGBAFormat, T.FloatType);
  tex.minFilter = tex.magFilter = T.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  n3Posen = { data, tex, zeilen: z };
}
// Hautmatrizen zur Zeit zeit (zwischen zwei Proben), beim Wechsel mit der alten Bewegung p zur Zeit pz überblendet, um
// ang gedreht, nach P ab o0
function n3Mischen(k, c, zeit, p, pz, fade, ang, P, o0) {
  const B = k.B, w = n3W, m = c.m;
  const fa = (zeit / c.dur) * (c.n - 1), a0 = Math.min(c.n - 1, Math.floor(fa)), a1 = Math.min(c.n - 1, a0 + 1), fr = fa - a0;
  let pm = null, p0 = 0, p1 = 0, pr = 0;
  if (p && fade < 1) {
    const fb = (Math.max(0, Math.min(p.dur, pz)) / p.dur) * (p.n - 1), b0 = Math.min(p.n - 1, Math.floor(fb));
    pm = p.m; p0 = b0 * B * 12; p1 = Math.min(p.n - 1, b0 + 1) * B * 12; pr = fb - b0;
  }
  const A0 = a0 * B * 12, A1 = a1 * B * 12, cs = Math.cos(ang), sn = Math.sin(ang);
  for (let i = 0; i < B; i++) {
    const q = i * 12;
    for (let e = 0; e < 12; e++) {
      const x = m[A0 + q + e];
      let v = x + (m[A1 + q + e] - x) * fr;
      if (pm) { const y = pm[p0 + q + e], u = y + (pm[p1 + q + e] - y) * pr; v = u + (v - u) * fade; }
      w[e] = v;
    }
    // um Y drehen: x' = cos·x + sin·z, z' = −sin·x + cos·z (auch die Verschiebung)
    const o = o0 + i * 12;
    for (let e = 0; e < 4; e++) {
      P[o + e] = cs * w[e] + sn * w[8 + e];
      P[o + 4 + e] = w[4 + e];
      P[o + 8 + e] = cs * w[8 + e] - sn * w[e];
    }
  }
}
function n3PoseMasse(j) {
  const k = n3Bank(j.gb, j.b);
  const c = n3BankClip(k, j.bew.name);
  if (!c) return false;
  // Pferd: Knochenbank und Gangart (klein, darum gleich gebacken)
  const pk = j.pferd ? n3PferdBank(j.pferd.m) : null, pc = pk ? n3BankClip(pk, j.pferd.anim, true) || n3BankClip(pk, 'stehen', true) : null;
  const jetzt = performance.now() / 1000;
  let s = n3Leute.get(j.u);
  if (!s || s.k !== k) { s = { k, ang: null, t: 0, cur: null, zeit: 0, prev: null, prevZ: 0, f0: 0, fern: null }; n3Leute.set(j.u, s); }
  s.bild = n3Bild;
  const zeit = Math.max(0, Math.min(c.dur, g3Zeit(j.bew, j.q, j.lauf)));
  if (s.cur !== c) { if (s.cur) { s.prev = s.cur; s.prevZ = s.zeit; s.f0 = jetzt; } s.cur = c; }
  s.zeit = zeit;
  const fade = s.prev && s.prev !== c && !n3Backen ? Math.min(1, (jetzt - s.f0) / N3_BLEND) : 1;
  if (fade >= 1) s.prev = null;
  // Reiter wenden mit dem 3D-Pferd gedämpft, mit dem Bogenpferd (acht feste Richtungen) sofort, sonst gedämpft
  n3Drehen(s, j.richtung, j.reiter ? (pc ? N3_PFERD_DREH : 1e3) : N3_DREH, jetzt);
  const ang = s.ang || 0, nr = n3Slot++, pnr = pc ? n3Slot++ : -1;
  n3PosenPlatz(n3Slot);
  const P = n3Posen.data, o0 = n3SlotOrt(nr);
  n3Mischen(k, c, zeit, s.prev, s.prevZ, fade, ang, P, o0);
  // Pferd auf seinen Platz (eigene Überblendung der Gangarten), der Reiter mit der Mitte der Hüftgelenke über den Sattel
  let po = 0, sattel = null, kopf = null;
  if (pc) {
    po = n3SlotOrt(pnr);
    const pz = Math.max(0, Math.min(pc.dur, j.pferd.q * pc.dur));
    if (s.pc !== pc) { if (s.pc) { s.pPrev = s.pc; s.pPrevZ = s.pZeit; s.pF0 = jetzt; } s.pc = pc; }
    s.pZeit = pz;
    const pf = s.pPrev && s.pPrev !== pc && !n3Backen ? Math.min(1, (jetzt - s.pF0) / N3_BLEND) : 1;
    if (pf >= 1) s.pPrev = null;
    n3Mischen(pk, pc, pz, s.pPrev, s.pPrevZ, pf, ang, P, po);
    sattel = n3KnochenOrt(pk, P, po, pk.sattel); kopf = n3KnochenOrt(pk, P, po, pk.kopf);
    const iL = k.punkte.LeftUpLeg, iR = k.punkte.RightUpLeg, iH = k.punkte.Hips;
    const a = n3KnochenOrt(k, P, o0, iL != null ? iL : iH), b = n3KnochenOrt(k, P, o0, iR != null ? iR : iH);
    const dx = sattel[0] - (a[0] + b[0]) / 2, dy = sattel[1] + N3_SITZ - (a[1] + b[1]) / 2, dz = sattel[2] - (a[2] + b[2]) / 2;
    for (let i = 0; i < k.B; i++) { const o = o0 + i * 12; P[o + 3] += dx; P[o + 7] += dy; P[o + 11] += dz; }
    // Farbe des Fells (Reitpferd) oder der Schabracke (Ross) an die erste Stelle der Palette des Pferdes
    n3.c.set(j.pferd.farbe);
    const pp = po + N3_KN * 12;
    P[pp] = n3.c.r; P[pp + 1] = n3.c.g; P[pp + 2] = n3.c.b; P[pp + 3] = 1;
  }
  // Dinge in den Händen auf ihre Plätze hinter den Knochen
  n3DingeWahl(j, zeit);
  if (j.d3) n3DingeLagen(j, (i) => [P, o0 + i * 12], ang, zeit, s.dz || (s.dz = {}), P, o0 + G3_DING_KN * 12);
  // Palette hinter die Knochen
  const pal = g3Palette(n3.T, j.a, j.m3, j.farbe, n3.c), op = o0 + N3_KN * 12;
  for (let i = 0; i < G3_PAL; i++) { P[op + i * 4] = pal[i * 3]; P[op + i * 4 + 1] = pal[i * 3 + 1]; P[op + i * 4 + 2] = pal[i * 3 + 2]; P[op + i * 4 + 3] = 1; }
  // Lage der Knochen (Hautmatrix × Ruhelage), daraus Zelle und Punkte für render.js
  const R = n3.rechts, O = n3.oben, upm = N3_FIGH / (1.8 * Math.cos(N3_EL)), ru = k.ruhe, pos = n3Pos;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  if (pc) [x0, x1, y0, y1] = n3PferdHuelle(j.pferd.m, ang);
  for (let i = 0; i < k.B; i++) {
    const o = o0 + i * 12, rx = ru[i * 3], ry = ru[i * 3 + 1], rz = ru[i * 3 + 2];
    const px = P[o] * rx + P[o + 1] * ry + P[o + 2] * rz + P[o + 3];
    const py = P[o + 4] * rx + P[o + 5] * ry + P[o + 6] * rz + P[o + 7];
    const pz = P[o + 8] * rx + P[o + 9] * ry + P[o + 10] * rz + P[o + 11];
    pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz;
    const vx = px * R.x + py * R.y + pz * R.z, vy = px * O.x + py * O.y + pz * O.z;
    if (vx < x0) x0 = vx; if (vx > x1) x1 = vx; if (vy < y0) y0 = vy; if (vy > y1) y1 = vy;
  }
  if (j.d3) [x0, x1, y0, y1] = n3DingeHuelle(j, P, o0 + G3_DING_KN * 12, [x0, x1, y0, y1]);
  n3Zelle(j, x0, x1, y0, y1, upm, 0.32, 1.2);
  j.kn = {};
  for (const n in k.punkte) {
    const i = k.punkte[n], px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    j.kn[n] = { x: (px * R.x + py * R.y + pz * R.z) * upm, y: -(px * O.x + py * O.y + pz * O.z) * upm };
  }
  // Griff aus den Weltmatrizen der Hände (Hautmatrix × Bindung)
  const fk = k.falsch, S = fk.S;
  fk.root.matrixWorld.makeRotationY(ang);
  for (const n in fk.knochen) {
    const kn = fk.knochen[n], o = o0 + kn.i * 12;
    S.set(P[o], P[o + 1], P[o + 2], P[o + 3], P[o + 4], P[o + 5], P[o + 6], P[o + 7], P[o + 8], P[o + 9], P[o + 10], P[o + 11], 0, 0, 0, 1);
    kn.matrixWorld.multiplyMatrices(S, k.bind[kn.i]);
  }
  j.kn._griff = n3Griff(j, fk, upm, zeit);
  if (pc) {
    j.kn._sattel = { x: (sattel[0] * R.x + sattel[1] * R.y + sattel[2] * R.z) * upm, y: -(sattel[0] * O.x + sattel[1] * O.y + sattel[2] * O.z) * upm };
    j.kn._kopf = { x: (kopf[0] * R.x + kopf[1] * R.y + kopf[2] * R.z) * upm, y: -(kopf[0] * O.x + kopf[1] * O.y + kopf[2] * O.z) * upm };
    j.pferdAn = true;
  }
  // Reiter (auf dem Bogenpferd): das Bein weiter weg von der Kamera, mit etwas Spiel (wie n3FernBein)
  if (j.reiter && !pc) {
    const Bl = n3.blick, iL = k.bein.Left[0], iR = k.bein.Right[0];
    if (iL >= 0 && iR >= 0) {
      const l = pos[iL * 3] * Bl.x + pos[iL * 3 + 1] * Bl.y + pos[iL * 3 + 2] * Bl.z, r = pos[iR * 3] * Bl.x + pos[iR * 3 + 1] * Bl.y + pos[iR * 3 + 2] * Bl.z;
      if (!s.fern || Math.abs(l - r) > 0.03) s.fern = l > r ? 'Left' : 'Right';
      j.bein = k.bein[s.fern];
    } else j.bein = null;
  }
  j.masse = { nr, o0, form: g3Formen(j.a), pnr, po };
  return true;
}
// Deckungen der Decker einer Gruppe in m3Deck (beim ersten Gebrauch der Gruppe; die Textur wächst um ihre Zeilen)
let n3Deck = null;   // { tex, data, zeilen, n }
function n3DeckPlatz(gb) {
  if (gb.deckZ != null) return;
  const T = n3.T, dl = g3Decker(gb), N = dl.reduce((m, t) => Math.max(m, t.q.length), 1), dz = Math.ceil(N / N3_DB);
  const alt = n3Deck ? n3Deck.zeilen : 0, zeilen = alt + Math.max(1, dl.length * dz), data = new Uint8Array(N3_DB * zeilen);
  if (n3Deck) { data.set(n3Deck.data); n3Deck.tex.dispose(); }
  dl.forEach((t, i) => { t.m3Zeile = alt + i * dz; data.set(t.q, t.m3Zeile * N3_DB); });
  const tex = new T.DataTexture(data, N3_DB, zeilen, T.RedFormat, T.UnsignedByteType);
  tex.minFilter = tex.magFilter = T.NearestFilter; tex.generateMipmaps = false; tex.unpackAlignment = 1; tex.needsUpdate = true;
  n3Deck = { tex, data, zeilen, n: Math.min(n3Deck ? n3Deck.n : N, N) };
  n3G.muni.m3Deck.value = tex; n3G.muni.m3DeckN.value = n3Deck.n;
  gb.deckZ = dz;
}
// Teil t als Instanzen: Merkmale des Teils geteilt (g3TeilGitter), dazu je Figur N3_IA Werte (wächst nach Bedarf).
// bein: hängt das Teil an einem Bein (sonst braucht ein Reiter es nicht im Bild des abgewandten Beins)
function n3MasseTeil(t, k) {
  let m = t.m3n;
  if (!m) {
    const T = n3.T, g = g3TeilGitter(T, t), geo = new T.InstancedBufferGeometry();
    for (const name in g.attributes) geo.setAttribute(name, g.attributes[name]);
    if (g.index) geo.setIndex(g.index);
    geo.instanceCount = 0;
    const mesh = new T.Mesh(geo, n3G.mmat);
    mesh.frustumCulled = false;
    const beine = new Set([...k.bein.Left, ...k.bein.Right].filter((i) => i >= 0)), si = t.d.si, sw = t.d.sw;
    let bein = false;
    for (let i = 0; i < si.length && !bein; i++) if (sw[i] > 0.01 && beine.has(si[i])) bein = true;
    m = t.m3n = { geo, mesh, buf: null, a: null, cap: 0, n: 0, o: 0, bild: -1, bein };
  }
  return m;
}
function n3MasseGroesse(m) {
  if (m.cap >= m.n) return;
  const T = n3.T, cap = Math.max(64, 2 ** Math.ceil(Math.log2(m.n)));
  const buf = new T.InstancedInterleavedBuffer(new Float32Array(cap * N3_IA), N3_IA, 1);
  buf.setUsage(T.DynamicDrawUsage);
  if (m.buf) { m.geo.deleteAttribute('iTeil'); m.geo.deleteAttribute('iTeil2'); }
  m.geo.setAttribute('iTeil', new T.InterleavedBufferAttribute(buf, 4, 0));
  m.geo.setAttribute('iTeil2', new T.InterleavedBufferAttribute(buf, 4, 4));
  m.buf = buf; m.a = buf.array; m.cap = cap;
}
// Alle Figuren der Masse: je Teil ein Aufruf für alle, die es tragen
function n3MasseMalen(platz) {
  const T = n3.T, r = n3.renderer, P = n3Posen && n3Posen.data, teile = [];
  for (const j of platz) {
    if (!j.masse) continue;
    const k = j.gb.bank;
    for (const x of j.m3.teile) {
      const m = n3MasseTeil(x.t, k);
      if (m.bild !== n3Bild) { m.bild = n3Bild; m.n = 0; m.o = 0; teile.push(m); }
      m.n += j.bein && m.bein ? 2 : 1;
    }
    // Dinge in den Händen wie Teile (über allen Deckern, Schicht 9)
    if (j.d3) for (const e of j.d3) for (const t of e.d.teile) {
      const m = n3MasseTeil(t, k);
      if (m.bild !== n3Bild) { m.bild = n3Bild; m.n = 0; m.o = 0; teile.push(m); }
      m.n += j.bein && m.bein ? 2 : 1;
    }
    if (j.masse.pnr >= 0) {
      const m = n3PferdMasse(j.pferd.m);
      if (m.bild !== n3Bild) { m.bild = n3Bild; m.n = 0; m.o = 0; teile.push(m); }
      m.n++;
    }
  }
  if (!teile.length || !P) return;
  for (const m of teile) n3MasseGroesse(m);
  for (const j of platz) {
    if (!j.masse) continue;
    // Was die Figur sonst noch braucht, hinter Knochen und Palette (N3_EX)
    const e = j.masse.o0 + N3_EX * 4, c = j.cam, f = j.masse.form, dk = j.m3.deck;
    P[e] = j.x; P[e + 1] = n3.h - j.y - j.H; P[e + 2] = j.W; P[e + 3] = j.H;
    P[e + 4] = c[0]; P[e + 5] = c[2]; P[e + 6] = j.W / (c[1] - c[0]); P[e + 7] = j.H / (c[3] - c[2]);
    for (let i = 0; i < 4; i++) { P[e + 8 + i] = f[i] || 0; P[e + 12 + i] = j.bein ? j.bein[i] : -9; }
    P[e + 16] = Math.min(2, j.wunde | 0); P[e + 17] = (j.muster | 0) % 3; P[e + 18] = 0; P[e + 19] = 0;
    for (let i = 0; i < N3_DECK; i++) P[e + 20 + i] = i < dk.length && dk[i].m3Zeile != null ? dk[i].m3Zeile * 16 + dk[i].schicht : -1;
    const nr = j.masse.nr;
    // Pferd: dieselbe Zelle und Blickebene wie sein Reiter, sonst nichts
    if (j.masse.pnr >= 0) {
      const e2 = j.masse.po + N3_EX * 4, m = j.pferd.m.pfm, a = m.a, o = m.o;
      for (let i = 0; i < 8; i++) P[e2 + i] = P[e + i];
      a[o] = j.masse.pnr; a[o + 1] = j.pferd.tuch; for (let i = 2; i < N3_IA; i++) a[o + i] = 0;
      m.o = o + N3_IA;
    }
    const fuellen = (t, fa) => {
      const m = t.m3n, a = m.a, sch = 4 * t.schicht;
      for (let art = j.bein ? (m.bein ? 1 : 2) : 0; art <= (j.bein ? 2 : 0); art++) {
        const o = m.o;
        a[o] = nr; a[o + 1] = fa.f[0]; a[o + 2] = fa.f[1]; a[o + 3] = fa.f[2];
        a[o + 4] = fa.kachel; a[o + 5] = fa.glanz; a[o + 6] = fa.km; a[o + 7] = art + sch;
        m.o = o + N3_IA;
      }
    };
    for (const x of j.m3.teile) fuellen(x.t, x.fa);
    if (j.d3) for (const e of j.d3) for (const t of e.d.teile) fuellen(t, t.fa);
  }
  // Hautmatrizen, Paletten und das Übrige: nur die benutzten Zeilen hochladen
  const zeilen = Math.ceil(n3Slot / N3_JE_ZEILE);
  // copyTextureToTexture bindet die Zieltextur nur, wenn sie laut three nicht schon auf Einheit 0 liegt, und schaltet
  // dann nicht auf Einheit 0 um: Ohne diese Zeile landen die Daten in der Textur der zuletzt benutzten Einheit
  r.state.activeTexture(r.getContext().TEXTURE0);
  r.copyTextureToTexture(new T.Vector2(0, 0), new T.DataTexture(P.subarray(0, zeilen * N3_PB * 4), N3_PB, zeilen, T.RGBAFormat, T.FloatType), n3Posen.tex);
  n3G.muni.m3Posen.value = n3Posen.tex;
  n3G.muni.m3Flaeche.value.set(n3.w, n3.h);
  for (const m of teile) {
    m.geo.instanceCount = m.o / N3_IA;
    m.buf.updateRange.offset = 0; m.buf.updateRange.count = m.o;
    m.buf.needsUpdate = true;
    n3.scene.add(m.mesh);
  }
  r.setScissorTest(false);
  r.setViewport(0, 0, n3.w, n3.h);
  r.render(n3.scene, n3.cam);
  for (const m of teile) n3.scene.remove(m.mesh);
  nah3dStats.teile = teile.length;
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
// ---------------------------------------------------------------- Pferd unter dem Reiter
// Reitpferd und Schlachtross (tools/pferd3d_export.py: Meshy-Pferd verdichtet, eine Textur, Gangarten stehen, schritt,
// galopp, beim Reitpferd grasen) stehen in derselben Zelle wie ihr Reiter. Er sitzt mit der Mitte seiner Hüftgelenke
// N3_SITZ über dem Sattelknochen (tiefster Punkt der Sitzfläche), beide drehen sich gemeinsam stufenlos, und der
// Tiefenpuffer verdeckt, was hinter dem Pferdeleib liegt: das abgewandte Bein, von vorn den Reiter hinter Hals und Kopf.
// Das cyane Fell des Reitpferds und die cyane Schabracke des Rosses färbt die Maske der Wappenfarbe (N3_KOPF).
// Einzeln (Held, ohne Massen-3D) ein eigenes Skelett je Pferd; in Masse die Knochenbank wie bei der Grundfigur, ein Platz
// in n3Posen je Pferd und ein Aufruf je Pferdeart (n3PferdMasse).
const N3_SITZ = 0.09, N3_PFERD_DREH = N3_DREH * 0.5;
// Wappen-Tücher der Schlachtrösser: render.js wappenTuch malt aus dem Wappen des Reiters ein flaches Tuch im Kasten
// ROSS_LAGE (render.js; y von vorn nach hinten, z Höhe, 160 Bildpunkte je Meter), hier liegen bis zu 30 davon in einem
// Atlas. Der Shader liest das Tuch an der Ruhelage des Punkts (vNahP; three.js y = Höhe, -z = Blender-y), wo die Maske
// die cyane Schabracke findet; so folgt das Wappen wie auf den Bögen jeder Falte und Gangart.
const N3_TUCH_LAGE = [-1.236, 1.098, 1.999], N3_TUCH_K = 160, N3_TUCH_SP = 5, N3_TUCH_ZL = 6;
const N3_TUCH_W = Math.round((N3_TUCH_LAGE[1] - N3_TUCH_LAGE[0]) * N3_TUCH_K), N3_TUCH_H = Math.round(N3_TUCH_LAGE[2] * N3_TUCH_K);
const N3_TUCH = `
uniform sampler2D nahTuch;
vec3 nahTuchFarbe() {
  if (nahTuchP < -0.5) return nahLivree;
  float s = floor(nahTuchP + 0.5), zl = floor(s / ${N3_TUCH_SP}.0), sp = s - zl * ${N3_TUCH_SP}.0;
  vec2 q = clamp(vec2((-vNahP.z - (${N3_TUCH_LAGE[0]})) * ${N3_TUCH_K}.0, (${N3_TUCH_LAGE[2]} - vNahP.y) * ${N3_TUCH_K}.0),
    vec2(0.5), vec2(${N3_TUCH_W - 0.5}, ${N3_TUCH_H - 0.5}));
  return texture2D(nahTuch, (vec2(sp * ${N3_TUCH_W}.0, zl * ${N3_TUCH_H}.0) + q) / vec2(${N3_TUCH_W * N3_TUCH_SP}.0, ${N3_TUCH_H * N3_TUCH_ZL}.0)).rgb;
}
`;
const n3TuchUni = { value: null };
let n3Tuch = null;
// Platz des Tuchs im Atlas für das Pferd p ({ tuch: Wappen, tk: Schlüssel, mal: wappenTuch }), -1 ohne
function n3TuchPlatz(p) {
  if (!p || !p.tuch || !p.mal) return -1;
  if (!n3Tuch) {
    const cv = document.createElement('canvas');
    cv.width = N3_TUCH_W * N3_TUCH_SP; cv.height = N3_TUCH_H * N3_TUCH_ZL;
    const tex = new n3.T.CanvasTexture(cv);
    tex.flipY = false;
    n3Tuch = { g: cv.getContext('2d'), tex, plaetze: new Map() };
    n3TuchUni.value = tex;
  }
  const P = n3Tuch.plaetze;
  let e = P.get(p.tk);
  if (!e) {
    // Frei oder der am längsten nicht gebrauchte aus einem früheren Bild
    let i = P.size < N3_TUCH_SP * N3_TUCH_ZL ? P.size : -1;
    if (i < 0) {
      let alt = null;
      for (const [k, x] of P) if (x.bild < n3Bild && (!alt || x.bild < alt[1].bild)) alt = [k, x];
      if (!alt) return -1;
      P.delete(alt[0]); i = alt[1].i;
    }
    e = { i, bild: n3Bild, fertig: false, gemalt: false, wann: 0, n: 0 };
    P.set(p.tk, e);
  }
  e.bild = n3Bild;
  if (!e.fertig && n3Bild >= e.wann) {
    // Solange das gemalte Wappenbild noch lädt, alle 30 Bilder neu (höchstens 20-mal)
    e.wann = n3Bild + 30;
    let T = null;
    try { T = p.mal(p.tuch); } catch (err) { T = null; }
    if (T && T.W === N3_TUCH_W && T.H === N3_TUCH_H) {
      n3Tuch.g.putImageData(new ImageData(T.d, T.W, T.H), (e.i % N3_TUCH_SP) * N3_TUCH_W, Math.floor(e.i / N3_TUCH_SP) * N3_TUCH_H);
      n3Tuch.tex.needsUpdate = true;
      e.gemalt = true; e.fertig = !!T.ready || ++e.n >= 20;
    } else if (++e.n >= 20) e.fertig = true;
  }
  return e.gemalt ? e.i : -1;
}
// Kopf des Pferde-Shaders: N3_KOPF, die Wappenfarbe aus dem Tuch, wo eines liegt; die Schabracke (Ross) etwas dunkler
// als das Fell (Licht der Maske wie auf den Bögen, dort im Mittel 0,7)
function n3PferdKopf(kopf) {
  return kopf.replace('vec3 nahFarbe(vec3 c) {', `${N3_TUCH}vec3 nahFarbe(vec3 c) {\n  vec3 nahTF = nahTuchFarbe();`)
    .replace('c = nahLivree * min(1.0, v / nahMaske.z)', 'c = nahTF * min(1.0, v / nahMaske.z)');
}
const n3PferdHell = (art) => (art === 'ross' ? 1.2 : 0.82);
function n3SlotOrt(nr) { return (Math.floor(nr / N3_JE_ZEILE) * N3_PB + (nr % N3_JE_ZEILE) * N3_TX) * 4; }
// Lage des Knochens i (Hautmatrix ab o0 × Ruhelage) in Metern
function n3KnochenOrt(k, P, o0, i) {
  const o = o0 + i * 12, ru = k.ruhe, rx = ru[i * 3], ry = ru[i * 3 + 1], rz = ru[i * 3 + 2];
  return [P[o] * rx + P[o + 1] * ry + P[o + 2] * rz + P[o + 3], P[o + 4] * rx + P[o + 5] * ry + P[o + 6] * rz + P[o + 7],
    P[o + 8] * rx + P[o + 9] * ry + P[o + 10] * rz + P[o + 11]];
}
// Modell der Pferdeart (lädt beim ersten Mal); dazu das Gitter und seine Hülle (Ruhelage, mit Spiel für die Gangarten)
function n3PferdModell(art) {
  const m = n3Modell(`pferd3d_${art}`);
  if (!m) return null;
  if (!m.pf) {
    let sm = null;
    m.gltf.scene.traverse((o) => { if (o.isSkinnedMesh && !sm) sm = o; });
    if (!sm) { m.pf = 'fehler'; return null; }
    sm.geometry.computeBoundingBox();
    const bb = sm.geometry.boundingBox.clone();
    bb.min.x -= 0.1; bb.max.x += 0.1; bb.min.z -= 0.18; bb.max.z += 0.18; bb.max.y += 0.05;
    m.pf = { sm, box: bb, hell: n3PferdHell(art) };
  }
  return m.pf === 'fehler' ? null : m;
}
// Hülle des Pferdes um ang gedreht in der Blickebene: [links, rechts, unten, oben] in Metern
function n3PferdHuelle(m, ang) {
  const b = m.pf.box, R = n3.rechts, O = n3.oben, cs = Math.cos(ang), sn = Math.sin(ang);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
    const wx = cs * x + sn * z, wz = -sn * x + cs * z;
    const vx = wx * R.x + y * R.y + wz * R.z, vy = wx * O.x + y * O.y + wz * O.z;
    if (vx < x0) x0 = vx; if (vx > x1) x1 = vx; if (vy < y0) y0 = vy; if (vy > y1) y1 = vy;
  }
  return [x0, x1, y0, y1];
}
// Knochenbank des Pferdes (wie n3Bank: Skelett aus dem Modell, Bindung = Knochen-Inverse × Bindematrix)
function n3PferdBank(m) {
  if (!m.bank) {
    const sm = m.pf.sm, sk = sm.skeleton, wurzel = sk.bones.find((b) => !b.parent || !b.parent.isBone);
    const gb = { wurzel, namen: sk.bones.map((b) => b.name), inverse: sk.boneInverses.map((x) => x.clone().multiply(sm.bindMatrix)) };
    const k = n3Bank(gb, { clips: m.clips });
    k.sattel = gb.namen.indexOf('sattel'); k.kopf = gb.namen.indexOf('kopfmitte');
    m.bank = k.ok && k.sattel >= 0 && k.kopf >= 0 ? k : 'fehler';
  }
  return m.bank === 'fehler' ? null : m.bank;
}
// Einzeln: Pferd des Reiters f stellen (Gangart, Richtung des Reiters) und den Reiter auf den Sattel setzen
function n3PferdEinzeln(j, f) {
  const p = j.pferd, m = p.m, T = n3.T;
  let h = f.pf;
  if (!h || h.key !== p.art) {
    const root = T.SkeletonUtils.clone(m.gltf.scene), kn = {}, stoff = n3PferdStoffEinzeln(m);
    root.traverse((o) => { if (o.isBone && (o.name === 'sattel' || o.name === 'kopfmitte')) kn[o.name] = o; if (o.isMesh) o.material = stoff; });
    h = f.pf = { key: p.art, root, kn, mixer: new T.AnimationMixer(root), acts: new Map(), cur: null, prev: null, prevT: 0, f0: 0, ang: null, t: 0 };
  }
  const a = n3Aktion(h, m, p.anim) || n3Aktion(h, m, 'stehen');
  if (!a || !h.kn.sattel || !h.kn.kopfmitte) return null;
  h.ang = f.ang;
  n3Stellen(h, a, p.q, null, 0);
  const [S, H, v] = n3.gv, kn = f.knochen;
  S.setFromMatrixPosition(h.kn.sattel.matrixWorld);
  if (kn.LeftUpLeg && kn.RightUpLeg) { H.setFromMatrixPosition(kn.LeftUpLeg.matrixWorld); v.setFromMatrixPosition(kn.RightUpLeg.matrixWorld); H.add(v).multiplyScalar(0.5); }
  else if (kn.Hips) H.setFromMatrixPosition(kn.Hips.matrixWorld);
  else H.set(0, 0.95, 0);
  f.root.position.set(S.x - H.x, S.y + N3_SITZ - H.y, S.z - H.z);
  f.root.updateMatrixWorld(true);
  j.pf = h; j.bein = null; j.pferdAn = true;
  return h;
}
// Sattel und Kopfmitte des Pferdes für render.js (Zügel)
function n3PferdPunkte(j, h, upm) {
  const v = n3.v;
  v.setFromMatrixPosition(h.kn.sattel.matrixWorld);
  j.kn._sattel = { x: v.dot(n3.rechts) * upm, y: -v.dot(n3.oben) * upm };
  v.setFromMatrixPosition(h.kn.kopfmitte.matrixWorld);
  j.kn._kopf = { x: v.dot(n3.rechts) * upm, y: -v.dot(n3.oben) * upm };
}
// In Masse: Haut aus dem Platz des Pferdes in n3Posen, Zelle und Blickebene wie beim Reiter (n3MasseMalen kopiert sie),
// die Wappenfarbe aus der ersten Stelle seiner Palette
const N3_PFERD_V = `
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec4 iTeil;
uniform highp sampler2D m3Posen;
uniform vec2 m3Flaeche;
varying vec3 vNahP;
flat varying vec4 vM3Zelle;
flat varying vec3 nahLivree;
flat varying float nahTuchP;
ivec2 m3Ort;
vec4 m3Ex(int i) { return texelFetch(m3Posen, m3Ort + ivec2(${N3_EX} + i, 0), 0); }
mat4 m3Knochen(float b) {
  ivec2 p = m3Ort + ivec2(int(b + 0.5) * 3, 0);
  vec4 a = texelFetch(m3Posen, p, 0), c = texelFetch(m3Posen, p + ivec2(1, 0), 0), d = texelFetch(m3Posen, p + ivec2(2, 0), 0);
  return mat4(a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0);
}
`;
const N3_PFERD_HAUT = `
int m3Nr = int(iTeil.x + 0.5), m3Z = m3Nr / ${N3_JE_ZEILE};
m3Ort = ivec2((m3Nr - m3Z * ${N3_JE_ZEILE}) * ${N3_TX}, m3Z);
mat4 m3Haut = m3Knochen(skinIndex.x) * skinWeight.x + m3Knochen(skinIndex.y) * skinWeight.y + m3Knochen(skinIndex.z) * skinWeight.z + m3Knochen(skinIndex.w) * skinWeight.w;
`;
function n3PferdStoff(m) {
  if (m.pmat) return m.pmat;
  const T = n3.T, mu = n3G.muni;
  const uni = { m3Posen: mu.m3Posen, m3Flaeche: mu.m3Flaeche, nahMaske: { value: new T.Vector4(182, 26, m.pf.hell, 0.18) }, nahMaskeS: { value: 0.2 },
    nahMaskeAn: { value: 1 }, nahWunde: { value: 0 }, nahWundeV: { value: 0 }, nahGradeAn: { value: 1 }, nahTuch: n3TuchUni };
  const alt = m.pf.sm.material;
  const mat = new T.MeshStandardMaterial({ map: alt.map, roughness: 0.7, metalness: 0, side: T.DoubleSide });
  const kopf = n3PferdKopf(N3_KOPF.replace('uniform vec3 nahLivree;', 'flat varying vec3 nahLivree;\nflat varying float nahTuchP;')
    .replace('varying vec3 vNahP;', 'varying vec3 vNahP;\nflat varying vec4 vM3Zelle;'));
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${N3_PFERD_V}`)
      .replace('#include <skinbase_vertex>', N3_PFERD_HAUT)
      .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(m3Haut) * objectNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvNahP = position; vM3Zelle = m3Ex(0); nahTuchP = iTeil.y; nahLivree = texelFetch(m3Posen, m3Ort + ivec2(${N3_KN * 3}, 0), 0).rgb;`)
      .replace('#include <skinning_vertex>', 'transformed = (m3Haut * vec4(transformed, 1.0)).xyz;')
      .replace('#include <project_vertex>', N3_MASSE_PROJ);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${kopf}`)
      .replace('#include <clipping_planes_fragment>', 'if (any(lessThan(gl_FragCoord.xy, vM3Zelle.xy)) || any(greaterThan(gl_FragCoord.xy, vM3Zelle.xy + vM3Zelle.zw))) discard;\n#include <clipping_planes_fragment>')
      .replace('#include <map_fragment>', '#include <map_fragment>\nnahW = nahGewicht(diffuseColor.rgb);')
      .replace('#include <encodings_fragment>', '#include <encodings_fragment>\ngl_FragColor.rgb = nahFarbe(gl_FragColor.rgb);');
  };
  mat.customProgramCacheKey = () => 'nah3d_pferd';
  m.pmat = mat;
  return mat;
}
// Einzeln (eigenes Skelett je Pferd): derselbe Kopf, Wappenfarbe und Tuchplatz als Uniform, die n3Bogen je Pferd setzt
function n3PferdStoffEinzeln(m) {
  if (m.pmat1) return m.pmat1;
  const T = n3.T;
  const uni = { nahLivree: { value: new T.Color(0.6, 0.5, 0.4) }, nahTuchP: { value: -1 }, nahTuch: n3TuchUni, nahMaske: { value: new T.Vector4(182, 26, m.pf.hell, 0.18) },
    nahMaskeS: { value: 0.2 }, nahMaskeAn: { value: 1 }, nahWunde: { value: 0 }, nahWundeV: { value: 0 }, nahGradeAn: { value: 1 } };
  const mat = new T.MeshStandardMaterial({ map: m.pf.sm.material.map, roughness: 0.7, metalness: 0, side: T.DoubleSide });
  const kopf = n3PferdKopf(N3_KOPF.replace('uniform vec3 nahLivree;', 'uniform vec3 nahLivree;\nuniform float nahTuchP;'));
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNahP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNahP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${kopf}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nnahW = nahGewicht(diffuseColor.rgb);')
      .replace('#include <encodings_fragment>', '#include <encodings_fragment>\ngl_FragColor.rgb = nahFarbe(gl_FragColor.rgb);');
  };
  mat.customProgramCacheKey = () => 'nah3d_pferd1';
  mat.userData.uni = uni;
  m.pmat1 = mat;
  return mat;
}
// Gitter der Pferdeart als Instanzen (Felder wie n3MasseTeil, damit n3MasseGroesse und n3MasseMalen es gleich behandeln)
function n3PferdMasse(m) {
  if (!m.pfm) {
    const T = n3.T, g = m.pf.sm.geometry, geo = new T.InstancedBufferGeometry();
    for (const name in g.attributes) geo.setAttribute(name, g.attributes[name]);
    if (g.index) geo.setIndex(g.index);
    geo.instanceCount = 0;
    const mesh = new T.Mesh(geo, n3PferdStoff(m));
    mesh.frustumCulled = false;
    m.pfm = { geo, mesh, buf: null, a: null, cap: 0, n: 0, o: 0, bild: -1 };
  }
  return m.pfm;
}

// Alle Aufträge des letzten Bildes auf die Fläche: stellen, in Reihen packen (der Held zuerst, dann nach Höhe), zeichnen
function n3Bogen() {
  n3Fertig.clear();
  if (typeof n3 !== 'object' || !n3Wunsch.size) { n3Wunsch.clear(); return; }
  const t0 = performance.now();
  const auf = [];
  let masse = false;
  n3Slot = 0;
  for (const j of n3Wunsch.values()) {
    if (j.art === 'tier' ? n3PoseTier(j) : j.art === 'grund' ? (j.m3 ? n3PoseMasse(j) : n3PoseGrund(j)) : n3PoseFigur(j)) auf.push(j);
    if (j.m3) masse = true;
  }
  n3Wunsch.clear();
  const t1 = performance.now();
  nah3dStats.msPose = t1 - t0;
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
    if (j.masse) {
      // zeichnet n3MasseMalen gleich für alle auf einmal
      n3Fertig.set(j.u, { key: j.key, x: j.bein ? j.x + j.W + N3_RAND : j.x, xb: j.bein ? j.x : null, y: j.y, W: j.W, H: j.H, bx: j.bx, by: j.by, bw: j.bw, bh: j.bh,
        kn: j.kn, bew: j.bew.name, reiter: !!j.reiter, pferd: !!j.pferdAn, dinge: j.d3an || null, grund: true });
      continue;
    }
    cam.left = j.cam[0]; cam.right = j.cam[1]; cam.bottom = j.cam[2]; cam.top = j.cam[3];
    cam.updateProjectionMatrix();
    const uni = j.art === 'grund' ? n3G.uni : j.m.uni;
    if (j.art === 'grund') {
      uni.g3Pal.value = g3Palette(n3.T, j.a, j.gi, j.farbe, n3.c);
      uni.nahWunde.value = j.wunde; uni.nahWundeV.value = j.muster;
      // Wappen auf dem Schild (Helden der Spieler, render.js dinge3d: w)
      const wp = j.d3an && j.d3an.l && j.dinge && j.dinge.w ? n3WappenBild(j.dinge, j.d3an.l) : null;
      uni.g3WAn.value = wp ? 1 : 0;
      if (wp) { uni.g3WTex.value = wp.tex; uni.g3WU.value.copy(wp.U); uni.g3WV.value.copy(wp.V); }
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
    if (j.pf) {
      // Pferd mit in die Zelle: Fell oder Schabracke in seiner Farbe
      const hu = n3PferdStoffEinzeln(j.pferd.m).userData.uni;
      hu.nahLivree.value.set(j.pferd.farbe); hu.nahTuchP.value = j.pferd.tuch;
      n3.scene.add(j.pf.root);
    }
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
    if (j.pf) n3.scene.remove(j.pf.root);
    n3Fertig.set(j.u, { key: j.key, x: x0, xb: j.bein ? j.x : null, y: j.y, W: j.W, H: j.H, bx: j.bx, by: j.by, bw: j.bw, bh: j.bh, kn: j.kn || null,
      bew: j.bew ? j.bew.name : null, reiter: !!j.reiter, pferd: !!j.pferdAn, dinge: j.d3an || null, grund: j.art === 'grund' });
  }
  if (masse) { const t2 = performance.now(); n3MasseMalen(platz); nah3dStats.msMasse = performance.now() - t2; }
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
  if (nah3dStats.figuren && !n3Backen) {
    const masse = n3MasseAn(), max = masse ? N3_MAX_MASSE : N3_MAX;
    if (masse && !n3MasseStart) { n3MasseStart = true; n3Grenze = Math.max(n3Grenze, N3_START_MASSE); }
    n3Schnitt = n3Schnitt * 0.9 + n3Ms * 0.1;
    if (n3Bild % 10 === 0) {
      // in Schritten von etwa einem Zehntel, damit die Grenze rasch dorthin kommt, wo sie hingehört
      if (n3Schnitt > 12 && n3Grenze > 6) n3Grenze = Math.max(6, n3Grenze - Math.max(1, Math.round(n3Grenze * 0.1)));
      else if (n3Schnitt < 6 && nah3dStats.figuren >= n3Grenze && n3Grenze < max) n3Grenze = Math.min(max, n3Grenze + Math.max(1, Math.round(n3Grenze * 0.08)));
    }
    if (n3Grenze > max) n3Grenze = max;
    // Selbst mit wenigen Figuren zu langsam (etwa ohne Grafikkarte): ganz abschalten, die Bögen übernehmen
    if (n3Grenze <= 6 && n3Schnitt > 30 && typeof n3 === 'object') {
      console.warn('3D-Nahansicht zu langsam, bleibe bei den Bögen');
      n3.renderer.dispose(); n3Fig.clear(); n3Leute.clear(); n3Wunsch.clear(); n3Fertig.clear(); n3 = 'zu langsam';
    }
  }
  nah3dStats.grenze = n3Grenze; n3Ms = 0;
  if (n3Bild % 60 === 0) {
    for (const [u, f] of n3Fig) if (n3Bild - f.bild > 120) n3Weg(u, f);
    for (const [u, f] of n3Leute) if (n3Bild - f.bild > 120) n3Leute.delete(u);
  }
  n3Neu = 0; n3Gebacken = 0;
  n3Alle = !!n3 && typeof n3 === 'object' && n3MasseAn() && opts().nah3d !== false;
  n3Bogen();
}
// Zeichnet die Grafikkarte gerade alle Figuren in 3D (Massen-3D)? Dann lässt render.js den schnellen Weg der
// kleinen Bögen (drawFigureSmall) aus
let n3Alle = false;
export function nah3dAlle() { return n3Alle; }

// Soll in 3D gezeichnet werden? Startet beim ersten Mal three.js. zoom: Kamera-Zoom
export function nah3dAn(zoom) {
  if (opts().nah3d === false || n3 === 'fehler') return false;
  // Unterhalb von NAH3D_AB nur die Grundfigur in Masse (und der Held); ohne sie dort die Bögen
  if (zoom < NAH3D_AB && (opts().masse3d === false || n3G === 'aus' || n3 === 'zu langsam')) return false;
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
// reiter: zu Pferd (Grundfigur, Held und Heldin mit der Reit-Bewegung aus g3). pferd: { art: 'pferd' | 'ross', anim:
// Gangart (stehen, schritt, galopp, grasen), q: Anteil, farbe: Fell oder Schabracke }: ist das 3D-Pferd geladen, steht
// es mit in der Zelle (Rückgabe pferd: true), die Hüfte des Reiters sitzt schon auf dem Sattel, pt('_sattel') und
// pt('_kopf') liefern Sitz und Kopfmitte des Pferdes für die Zügel. Sonst (Bogenpferd) auch malenBein(c, dx, dy), das
// abgewandte Bein allein, das render.js unter das Pferd malt; malen(c, dx, dy) malt dann den Reiter ohne dieses Bein,
// und der Reiter dreht sich in den acht Richtungen des Pferdebogens.
export function nah3dFigur(u, key, anim, q, farbe, ss, richtung, wunde = 0, muster = 0, lauf = null, g3 = null, reiter = false, pferd = null, dinge = null) {
  if (typeof n3 !== 'object') return null;
  const pm = reiter && pferd ? n3PferdModell(pferd.art) : null;
  if (reiter && !pm && richtung) {
    const d = Math.round(Math.atan2(richtung[0], richtung[1]) / (Math.PI / 4)) * (Math.PI / 4);
    richtung = [Math.sin(d), Math.cos(d)];
  }
  const pj = pm ? { art: pferd.art, anim: pferd.anim, q: pferd.q, farbe: pferd.farbe, m: pm, tuch: n3TuchPlatz(pferd) } : null;
  const held = u.kind === 'player', neu = !n3Wunsch.has(u);
  if (neu && !held && !n3Backen && n3ImBild >= n3Grenze) return null;
  // Fern (unter NAH3D_AB) nur die Grundfigur in Masse und der Held; die übrigen Meshy-Körper einzeln wären zu teuer
  const fern = !held && !n3Backen && G.cam.zoom < NAH3D_AB;
  if (fern && !n3MasseAn()) return null;
  const gr = n3Grund(u, key, anim, q, farbe, ss, richtung, wunde, muster, lauf, neu, g3, reiter, pj, dinge);
  if (gr !== undefined) return gr || null;
  if (fern) return null;
  const M = NAH3D_FIG[key], BW = M && NAH3D_BEW[M.grund];
  // Zu Pferd die Reit-Bewegung der Grundfigur (g3), wo der Körper sie hat (Held und Heldin), sonst der Bogen
  if (reiter) { if (!g3 || !BW || !BW[g3.name]) return null; anim = g3.name; q = g3.q ?? 0; }
  if (!BW || !BW[anim]) return null;
  const m = n3Modell(key), b = n3Bewegungen(M.grund);
  if (!m || !b) return null;
  if (neu) n3ImBild++;
  n3Wunsch.set(u, { art: 'figur', u, key, anim, q, farbe, ss, richtung: richtung ? [richtung[0], richtung[1]] : null, wunde, muster, M, m, b, held, reiter, pferd: pj });
  return n3Ergebnis(u, key, reiter);
}
// Was render.js vom letzten Bild der Figur bekommt (null: noch nicht da oder anders gezeichnet, dann der Bogen)
function n3Ergebnis(u, key, reiter) {
  const e = n3Fertig.get(u);
  if (!e || e.key !== key || !e.kn || reiter !== e.reiter || (reiter && !e.pferd && e.xb == null)) return null;
  return { pt: (name) => e.kn[name] || null, malen: n3Maler(e), malenBein: e.xb != null ? n3Maler(e, true) : null, pferd: e.pferd, dinge: e.dinge, grund: !!e.grund };
}

// Grundfigur für u, wenn sie den Schlüssel kleidet: undefined heißt Meshy-Körper wie bisher (Held, Mitspieler, Vorschau,
// ohne WebGL2, abgeschaltet, Datei fehlt), null heißt Bogen (lädt noch oder kein neues Gitter mehr in diesem Bild)
let n3Neu = 0;
const N3_NEU_JE_BILD = 3;
function n3GrundSigs() {
  const s = new Set();
  for (const f of n3Fig.values()) if (f.grund) s.add(f.gi.sig);
  return s;
}
function n3Grund(u, key, anim, q, farbe, ss, richtung, wunde, muster, lauf, neu, g3, reiter, pferd, dinge) {
  if (u.kind === 'preview' || opts().grundfigur === false || !n3GrundStoff()) return undefined;
  // Helden der Spieler: immer einzeln (eigenes Gitter, Wappen auf dem Schild), auch wenn schon drei neue Gitter gebaut sind
  const held = u.kind === 'player' || u.kind === 'remote';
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
  // Hände mit einem Ding darin zeigen die Faust (grund3d.js g3Sicht); ein Wechsel baut Sicht und Gitter neu
  const fz = dinge && g3DingeLaden(n3.loader) ? (dinge.r && g3Ding(dinge.r, 'r') ? 'r' : '') + (dinge.l && g3Ding(dinge.l, 'l') ? 'l' : '') : '';
  if ((a.faust || '') !== fz) { a.faust = fz; a.sicht = null; a.m3 = null; }
  // Massen-3D: die geteilten Teile (n3MasseMalen), kein eigenes Gitter
  let gi = null, m3 = null;
  if (!held && n3MasseAn() && n3Bank(gb, b).ok) { n3DeckPlatz(gb); m3 = g3MasseTeile(gb, a); }
  else {
    // Ein neues Gitter kostet einige Millisekunden: höchstens N3_NEU_JE_BILD je Bild, die übrigen Figuren bleiben solange Bögen
    gi = g3GitterFuer(n3.T, gb, a, n3GrundSigs, n3Backen || held || n3Neu < N3_NEU_JE_BILD);
    if (!gi) return null;
    if (gi.neu) { gi.neu = false; n3Neu++; }
  }
  if (neu) n3ImBild++;
  n3Wunsch.set(u, { art: 'grund', u, key, anim, q, farbe, ss, richtung: richtung ? [richtung[0], richtung[1]] : null, wunde, muster,
    lauf: lauf ? { z: lauf.z, s: lauf.s } : null, a, gb, gi, m3, b, bew: bw, reiter, pferd, dinge: dinge && (dinge.r || dinge.l) ? dinge : null, held });
  return n3Ergebnis(u, key, reiter);
}

// Tier a der Art kind in der Bewegung anim (stehen, gehen, rennen, grasen, erlegt) zeichnen. t: Uhr der Bewegung in
// Sekunden (Gehen und Rennen: die Laufzeit des Tiers, sonst die Spielzeit), ss: Bildpunkte je Figureneinheit, richtung:
// [dx, dy] in Feldern, K: Figureneinheiten je Bildpunkt seines Bogens (render.js TIER_K). Gibt null zurück, solange das
// Modell fehlt oder lädt oder das Tier noch nicht auf dem Bogen ist (dann zeichnet render.js den Bogen), sonst
// { malen(c) } mit dem Fußpunkt im Ursprung.
// weg: gelaufene Strecke in Feldern; Tiere mit vorlauf setzen den Beintakt danach, damit die Hufe nicht rutschen
// (Meter je Feld = 54.43 / (K * px_m), siehe tools/tiere.py vorlauf)
export function nah3dTier(a, kind, anim, t, ss, richtung, K, weg) {
  if (typeof n3 !== 'object' || G.cam.zoom < NAH3D_AB) return null;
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
  // Für Proben: Punkte des Umhangs der Einheit u (Szene und Ruhelage, Meter) und die Blickrichtung der Figur
  window.__nah3dUmhang = (u) => { const f = n3Fig.get(u); return f && f.um ? { P: Array.from(f.um.P), R: Array.from(f.um.k.R), ang: f.ang, nx: N3_UM_NX } : null; };
  // Bögen backen: an oder aus (tools/fernbilder_backen.cjs)
  window.__nah3dBacken = (an) => { n3Backen = !!an; };
  // Für Proben: wie die Einheit u zuletzt gezeichnet wurde (Modell, Bewegung der Grundfigur, Griff aus dem Skelett)
  window.__nah3dWer = (u) => {
    let e = n3Fertig.get(u), gleich = true;
    if (!e) for (const [k, v] of n3Fertig) if (k && k.id === u.id) { e = v; gleich = false; break; }
    return e ? { key: e.key, bew: e.bew, griff: e.kn && e.kn._griff, gleich } : { fertig: n3Fertig.size };
  };
}
