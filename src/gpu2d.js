// Zeichnen über die Grafikkarte (WebGL2; unter Windows übersetzt der Browser das in Direct3D 11).
// gpuKontext(view) liefert ein Objekt mit denselben Zeichenbefehlen wie das 2D-Bild (CanvasRenderingContext2D), soweit
// render.js sie für das Weltbild braucht: Bilder, Pfade (Linien, Bögen, Ellipsen, Kurven), Füllen und Ziehen, Text,
// Verläufe, Ausschneiden (clip), Mischmodi. Statt jeden Befehl einzeln auszuführen, sammelt es Dreiecke und schickt sie
// gebündelt an die Grafikkarte. Bilder und Zwischenbilder (Canvas) liegen dafür auf großen Texturseiten (Atlas), so dass
// Tausende Figuren und Häuser in wenigen Zeichenaufrufen landen.
// Das Bild entsteht auf einer eigenen Zeichenfläche unter #view; #view selbst bleibt leer und durchsichtig und nimmt
// weiter Maus und Tasten an. Geht etwas schief (keine WebGL2-Unterstützung, Grafikkarte verloren), zeichnet render.js
// wie bisher über das 2D-Bild.

// ---------------------------------------------------------------- Änderungen an Zwischenbildern erkennen
// Jedes 2D-Zwischenbild zählt mit, wie oft es bemalt wurde (__gv); ändert sich die Zahl, wird es neu hochgeladen.
// WebGL-Zeichenflächen gelten immer als geändert, außer sie zählen ihre Fassungen selbst (__glFest, nah3d.js).
let gpGepatcht = false;
function gpAenderungenZaehlen() {
  if (gpGepatcht) return;
  gpGepatcht = true;
  const P = CanvasRenderingContext2D.prototype;
  for (const k of ['fillRect', 'strokeRect', 'clearRect', 'fill', 'stroke', 'drawImage', 'putImageData', 'fillText', 'strokeText', 'reset']) {
    const o = P[k];
    if (typeof o !== 'function') continue;
    P[k] = function (...a) { const cv = this.canvas; if (cv) cv.__gv = (cv.__gv | 0) + 1; return o.apply(this, a); };
  }
  const C = HTMLCanvasElement.prototype;
  for (const k of ['width', 'height']) {
    const d = Object.getOwnPropertyDescriptor(C, k);
    if (!d || !d.set) continue;
    Object.defineProperty(C, k, { get: d.get, set(v) { this.__gv = (this.__gv | 0) + 1; d.set.call(this, v); }, configurable: true, enumerable: d.enumerable });
  }
  const gc = C.getContext;
  C.getContext = function (typ, ...a) { const r = gc.call(this, typ, ...a); if (r && typ !== '2d') this.__gl = true; return r; };
}

// ---------------------------------------------------------------- Farben
const gpFarbCache = new Map();
let gpFarbCv = null;
// CSS-Farbe → [r, g, b, a] (0…255, a 0…1) oder null
function gpFarbe(s) {
  let f = gpFarbCache.get(s);
  if (f !== undefined) return f;
  f = gpFarbeLesen(s);
  if (gpFarbCache.size > 6000) gpFarbCache.clear();
  gpFarbCache.set(s, f);
  return f;
}
function gpFarbeLesen(s0) {
  const s = s0.trim().toLowerCase();
  if (s[0] === '#') {
    const h = s.slice(1);
    if (h.length === 3 || h.length === 4) {
      const v = [...h].map((c) => parseInt(c + c, 16));
      return [v[0], v[1], v[2], h.length === 4 ? v[3] / 255 : 1];
    }
    if (h.length === 6 || h.length === 8) {
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
    }
  }
  const m = /^rgba?\(\s*([-\d.]+%?)[\s,]+([-\d.]+%?)[\s,]+([-\d.]+%?)\s*(?:[,/]\s*([-\d.]+%?)\s*)?\)$/.exec(s);
  if (m) {
    const k = (x) => (x.endsWith('%') ? parseFloat(x) * 2.55 : parseFloat(x));
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    const r = [k(m[1]), k(m[2]), k(m[3]), a].map((x) => (Number.isFinite(x) ? x : 0));
    return [Math.max(0, Math.min(255, r[0])), Math.max(0, Math.min(255, r[1])), Math.max(0, Math.min(255, r[2])), Math.max(0, Math.min(1, r[3]))];
  }
  if (s === 'transparent') return [0, 0, 0, 0];
  // Alles andere (Namen, hsl …) lässt sich der Browser übersetzen
  if (!gpFarbCv) gpFarbCv = document.createElement('canvas').getContext('2d');
  gpFarbCv.fillStyle = '#010203';
  gpFarbCv.fillStyle = s0;
  const n = gpFarbCv.fillStyle;
  if (n === '#010203' && s !== '#010203') return null;
  return n === s ? null : gpFarbeLesen(n);
}
// Vormultipliziert in vier Bytes (r, g, b, a von unten nach oben)
function gpPack(f, ga) {
  const a = f[3] * ga;
  if (!(a > 0)) return 0;
  const aa = a > 1 ? 1 : a;
  return ((f[0] * aa + 0.5) | 0) | (((f[1] * aa + 0.5) | 0) << 8) | (((f[2] * aa + 0.5) | 0) << 16) | (((aa * 255 + 0.5) | 0) << 24);
}

// ---------------------------------------------------------------- Verläufe
class GpVerlauf {
  constructor(typ, p) { this.typ = typ; this.p = p; this.stops = []; this.ramp = null; }
  addColorStop(o, c) {
    const f = gpFarbe(String(c));
    if (!f || !(o >= 0 && o <= 1)) throw new DOMException('Ungültiger Farbstopp', 'SyntaxError');
    this.stops.push([o, f]);
    this.stops.sort((a, b) => a[0] - b[0]);
    this.ramp = null;
  }
  // 256 Farben, vormultipliziert (zwischen den Stopps ohne Vormultiplizieren gemischt, wie das 2D-Bild)
  rampe() {
    if (this.ramp) return this.ramp;
    const r = new Uint8Array(256 * 4), S = this.stops;
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let f;
      if (!S.length) f = [0, 0, 0, 0];
      else if (t <= S[0][0]) f = S[0][1];
      else if (t >= S[S.length - 1][0]) f = S[S.length - 1][1];
      else {
        let k = 1;
        while (k < S.length && S[k][0] < t) k++;
        const [o0, a] = S[k - 1], [o1, b] = S[k], u = o1 > o0 ? (t - o0) / (o1 - o0) : 1;
        f = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u];
      }
      r[i * 4] = f[0] * f[3]; r[i * 4 + 1] = f[1] * f[3]; r[i * 4 + 2] = f[2] * f[3]; r[i * 4 + 3] = f[3] * 255;
    }
    return (this.ramp = r);
  }
}

// ---------------------------------------------------------------- Schattierer
const GP_VS = `#version 300 es
in vec2 aPos; in vec2 aUV; in vec4 aRect; in vec4 aCol; in float aMode;
uniform vec2 uRes;
out vec2 vUV; flat out vec4 vRect; out vec4 vCol; flat out int vMode;
void main() {
  vUV = aUV; vRect = aRect; vCol = aCol; vMode = int(floor(aMode + 0.5));
  gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0, 0.0, 1.0);
}`;
const GP_FS = `#version 300 es
precision highp float;
uniform sampler2D uP0, uP1, uP2, uP3, uP4, uP5, uP6, uP7, uSolo, uRamp;
uniform int uGTyp; uniform vec4 uG; uniform vec2 uGR;
in vec2 vUV; flat in vec4 vRect; in vec4 vCol; flat in int vMode;
out vec4 o;
void main() {
  if (vMode < 0) { o = vCol; return; }
  if (vMode == 9) {
    float t;
    if (uGTyp == 0) { vec2 d = uG.zw - uG.xy; t = dot(vUV - uG.xy, d) / max(dot(d, d), 1e-9); }
    else { t = (length(vUV - uG.zw) - uGR.x) / max(uGR.y - uGR.x, 1e-6); }
    o = textureLod(uRamp, vec2(clamp(t, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0, 0.5), 0.0) * vCol.a;
    return;
  }
  vec2 uv = clamp(vUV, vRect.xy, vRect.zw);
  vec4 c;
  if (vMode == 0) c = textureLod(uP0, uv, 0.0);
  else if (vMode == 1) c = textureLod(uP1, uv, 0.0);
  else if (vMode == 2) c = textureLod(uP2, uv, 0.0);
  else if (vMode == 3) c = textureLod(uP3, uv, 0.0);
  else if (vMode == 4) c = textureLod(uP4, uv, 0.0);
  else if (vMode == 5) c = textureLod(uP5, uv, 0.0);
  else if (vMode == 6) c = textureLod(uP6, uv, 0.0);
  else if (vMode == 7) c = textureLod(uP7, uv, 0.0);
  else c = textureLod(uSolo, uv, 0.0);
  o = c * vCol;
}`;

// ---------------------------------------------------------------- Grenzen
const GP_SEITE = 2048, GP_SEITEN = 8, GP_SOLO_AB = 512, GP_CAP = 98304;
const GP_SOLID = -1, GP_SOLO = 8, GP_VERL = 9;
const GP_MISCH = { 'source-over': 0, lighter: 1, multiply: 2, screen: 3, 'destination-out': 4, 'destination-in': 5, 'source-atop': 6, copy: 7, 'destination-over': 8 };

// Ein Zeichenzustand (save/restore)
function gpZustand() {
  return {
    a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, alpha: 1,
    fillRoh: '#000000', fillF: [0, 0, 0, 1], fillV: null, strokeRoh: '#000000', strokeF: [0, 0, 0, 1], strokeV: null,
    lw: 1, cap: 'butt', join: 'miter', ml: 10, dash: null, dashOff: 0, font: '10px sans-serif', align: 'start', base: 'alphabetic',
    misch: 0, mischRoh: 'source-over', glatt: true, sBlur: 0, sFarbe: null, sFarbeRoh: 'rgba(0, 0, 0, 0)', sx: 0, sy: 0, clips: null, tiefe: 0,
  };
}
function gpKopie(z, q) {
  z.a = q.a; z.b = q.b; z.c = q.c; z.d = q.d; z.e = q.e; z.f = q.f; z.alpha = q.alpha;
  z.fillRoh = q.fillRoh; z.fillF = q.fillF; z.fillV = q.fillV; z.strokeRoh = q.strokeRoh; z.strokeF = q.strokeF; z.strokeV = q.strokeV;
  z.lw = q.lw; z.cap = q.cap; z.join = q.join; z.ml = q.ml; z.dash = q.dash; z.dashOff = q.dashOff; z.font = q.font; z.align = q.align; z.base = q.base;
  z.misch = q.misch; z.mischRoh = q.mischRoh; z.glatt = q.glatt; z.sBlur = q.sBlur; z.sFarbe = q.sFarbe; z.sFarbeRoh = q.sFarbeRoh; z.sx = q.sx; z.sy = q.sy;
  z.clips = null; z.tiefe = q.tiefe;
  return z;
}

// Ohrenschneiden: Dreiecke eines einfachen (auch nicht konvexen) Vielecks; P: [x0, y0, x1, y1, …], n Punkte
function gpOhren(P, o, n, aus) {
  const idx = [];
  let fl = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; fl += P[o + 2 * i] * P[o + 2 * j + 1] - P[o + 2 * j] * P[o + 2 * i + 1]; }
  for (let i = 0; i < n; i++) idx.push(fl >= 0 ? i : n - 1 - i);
  let schutz = n * n + 10;
  const X = (i) => P[o + 2 * idx[i]], Y = (i) => P[o + 2 * idx[i] + 1];
  let i = 0;
  while (idx.length > 3 && schutz-- > 0) {
    const m = idx.length, i0 = (i + m - 1) % m, i1 = i % m, i2 = (i + 1) % m;
    const ax = X(i0), ay = Y(i0), bx = X(i1), by = Y(i1), cx = X(i2), cy = Y(i2);
    const kr = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    let ohr = kr > 0;
    if (ohr) {
      for (let k = 0; k < m; k++) {
        if (k === i0 || k === i1 || k === i2) continue;
        const px = X(k), py = Y(k);
        if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) >= 0 && (cx - bx) * (py - by) - (cy - by) * (px - bx) >= 0 && (ax - cx) * (py - cy) - (ay - cy) * (px - cx) >= 0) { ohr = false; break; }
      }
    }
    if (ohr) { aus.push(ax, ay, bx, by, cx, cy); idx.splice(i1, 1); i = i1; } else i++;
  }
  if (idx.length === 3) aus.push(X(0), Y(0), X(1), Y(1), X(2), Y(2));
  else for (let k = 1; k + 1 < idx.length; k++) aus.push(X(0), Y(0), X(k), Y(k), X(k + 1), Y(k + 1));   // zerfallene Form: Fächer
}
function gpKonvex(P, o, n) {
  let vz = 0;
  for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n, i2 = (i + 2) % n;
    const kr = (P[o + 2 * i1] - P[o + 2 * i]) * (P[o + 2 * i2 + 1] - P[o + 2 * i1 + 1]) - (P[o + 2 * i1 + 1] - P[o + 2 * i + 1]) * (P[o + 2 * i2] - P[o + 2 * i1]);
    if (Math.abs(kr) < 1e-9) continue;
    const s = kr > 0 ? 1 : -1;
    if (!vz) vz = s; else if (s !== vz) return false;
  }
  return true;
}

class GpKontext {
  constructor(view, glcv, gl) {
    this.canvas = view; this.glcv = glcv; this.gl = gl;
    this.verloren = false; this.fehler = null;
    this.stapel = []; this.pool = []; this.z = gpZustand();
    // Pfad in Bildpunkten: Punkte, Beginn und Schluss je Teilpfad
    this.px = new Float64Array(4096); this.pn = 0; this.tp = []; this.tpZu = []; this.offen = false;
    // Ecken der Dreiecke
    this.vb = new ArrayBuffer(GP_CAP * 32); this.vf = new Float32Array(this.vb); this.vu = new Uint32Array(this.vb); this.n = 0;
    this.solo = null; this.glMisch = -1; this.glGlatt = true; this.nr = 1; this.bild = 0;
    this.seiten = []; this.solos = new Set(); this.texte = new Map(); this.messCtx = null; this.ep = 1;
    this.stat = { aufrufe: 0, hoch: 0, dreiecke: 0 }; this.letzt = this.stat;
    this.tmp = []; this.tmp2 = [];
    this.flushGeplant = false;
    try { document.fonts.addEventListener('loadingdone', () => this.texte.clear()); } catch (e) { /* ohne Schriftereignisse */ }
    this.initGl();
  }
  initGl() {
    const gl = this.gl;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error('Schattierer: ' + gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, GP_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, GP_FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('Programm: ' + gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    this.pr = pr;
    this.uRes = gl.getUniformLocation(pr, 'uRes'); this.uGTyp = gl.getUniformLocation(pr, 'uGTyp');
    this.uG = gl.getUniformLocation(pr, 'uG'); this.uGR = gl.getUniformLocation(pr, 'uGR');
    for (let i = 0; i < 8; i++) gl.uniform1i(gl.getUniformLocation(pr, 'uP' + i), i);
    gl.uniform1i(gl.getUniformLocation(pr, 'uSolo'), 8); gl.uniform1i(gl.getUniformLocation(pr, 'uRamp'), 9);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.vb.byteLength, gl.STREAM_DRAW);
    const at = (n) => gl.getAttribLocation(pr, n);
    gl.enableVertexAttribArray(at('aPos')); gl.vertexAttribPointer(at('aPos'), 2, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(at('aUV')); gl.vertexAttribPointer(at('aUV'), 2, gl.FLOAT, false, 32, 8);
    gl.enableVertexAttribArray(at('aRect')); gl.vertexAttribPointer(at('aRect'), 4, gl.UNSIGNED_SHORT, true, 32, 16);
    gl.enableVertexAttribArray(at('aCol')); gl.vertexAttribPointer(at('aCol'), 4, gl.UNSIGNED_BYTE, true, 32, 24);
    gl.enableVertexAttribArray(at('aMode')); gl.vertexAttribPointer(at('aMode'), 1, gl.FLOAT, false, 32, 28);
    // Farbverlauf: 256 × 1
    this.rampTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.rampTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Leere Textur auf allen Einheiten, damit nie eine ungebundene gelesen wird
    this.leer = gl.createTexture();
    for (let i = 0; i <= 8; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.leer); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.sampLin = gl.createSampler(); this.sampNah = gl.createSampler();
    for (const [s, f] of [[this.sampLin, gl.LINEAR], [this.sampNah, gl.NEAREST]]) {
      gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f);
      gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    for (let i = 0; i <= 8; i++) gl.bindSampler(i, this.sampLin);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    // Seitengröße: Auf großen Schirmen (4K) sind viel mehr Figuren auf einmal zu sehen, deren Bilder alle auf die
    // Seiten müssen. Passen sie nicht, wird Bild für Bild eine Seite geleert und neu beladen (in einer Schlacht mit 400
    // Mann Hunderte Übertragungen je Bild). Dort viermal so große Seiten, wenn die Grafikkarte sie kann.
    const sch = typeof screen !== 'undefined' ? screen.width * screen.height * (window.devicePixelRatio || 1) ** 2 : 0;
    this.seiteGr = this.maxTex >= 8192 && sch >= 3.5e6 ? 4096 : GP_SEITE;
    this.setMisch(0);
  }

  // ------------------------------------------------------------ Bild für Bild
  // Zu Beginn jedes Bildes (render.js): Größe angleichen, Zustand zurücksetzen, Fläche leeren
  bildAnfang() {
    const gl = this.gl, v = this.canvas, g = this.glcv;
    if (g.width !== v.width) g.width = v.width;
    if (g.height !== v.height) g.height = v.height;
    gl.viewport(0, 0, g.width, g.height);
    gl.uniform2f(this.uRes, g.width, g.height);
    this.n = 0; this.solo = null;
    while (this.stapel.length) this.pool.push(this.stapel.pop());
    const alt = this.z; gpKopie(alt, gpZustand()); alt.clips = null; alt.tiefe = 0;
    this.pn = 0; this.tp.length = 0; this.tpZu.length = 0; this.offen = false;
    gl.disable(gl.STENCIL_TEST); gl.stencilMask(0xff);
    gl.clearColor(0, 0, 0, 1); gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this.bild++;
    this.letzt = { aufrufe: this.stat.aufrufe, hoch: this.stat.hoch, dreiecke: Math.round(this.stat.dreiecke) };
    this.stat.aufrufe = 0; this.stat.hoch = 0; this.stat.dreiecke = 0;
    if (this.bild % 120 === 0) this.aufraeumen();
  }
  // Gesammelte Dreiecke zeichnen (am Ende jedes Bildes und wann immer sich Zustand der Grafikkarte ändert)
  flush() {
    if (!this.n) return;
    const gl = this.gl;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vf, 0, this.n * 8);
    gl.drawArrays(gl.TRIANGLES, 0, this.n);
    this.stat.aufrufe++; this.stat.dreiecke += this.n / 3;
    this.n = 0; this.nr++; this.solo = null;
  }
  // Nach dem Aufruf (Ende der Aufgabe) sicher zeichnen
  planen() {
    if (this.flushGeplant) return;
    this.flushGeplant = true;
    queueMicrotask(() => { this.flushGeplant = false; try { this.flush(); } catch (e) { this.fehler = e; } });
  }
  platz(k) { if (this.n + k > GP_CAP) this.flush(); }
  setMisch(m) {
    const gl = this.gl;
    this.glMisch = m;
    switch (m) {
      case 1: gl.blendFunc(gl.ONE, gl.ONE); break;
      case 2: gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); break;
      case 3: gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); break;
      case 4: gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); break;
      case 5: gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); break;
      case 6: gl.blendFunc(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA); break;
      case 7: gl.blendFunc(gl.ONE, gl.ZERO); break;
      case 8: gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE); break;
      case 9: gl.blendFunc(gl.ZERO, gl.ZERO); break;   // clearRect
      default: gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
  }
  // Vor dem Zeichnen: Mischmodus und Glätten des Zustands an die Grafikkarte
  bereit(m = this.z.misch) {
    if (m !== this.glMisch) { this.flush(); this.setMisch(m); }
    const gla = this.z.glatt;
    if (gla !== this.glGlatt) {
      this.flush(); this.glGlatt = gla;
      const s = gla ? this.sampLin : this.sampNah;
      for (let i = 0; i <= 8; i++) this.gl.bindSampler(i, s);
    }
    this.planen();
  }
  ecke(x, y, u, v, r0, r1, col, mode) {
    const i = this.n * 8, f = this.vf, w = this.vu;
    f[i] = x; f[i + 1] = y; f[i + 2] = u; f[i + 3] = v; w[i + 4] = r0; w[i + 5] = r1; w[i + 6] = col; f[i + 7] = mode;
    this.n++;
  }
  // Einfarbige Dreiecke aus T (x, y in Bildpunkten)
  dreiecke(T, col, mode = GP_SOLID, lok = false) {
    const z = this.z;
    let ia = 0, ib = 0, ic = 0, id = 0, ie = 0, iff = 0;
    if (lok) {
      const det = z.a * z.d - z.b * z.c || 1e-12;
      ia = z.d / det; ib = -z.b / det; ic = -z.c / det; id = z.a / det; ie = (z.c * z.f - z.d * z.e) / det; iff = (z.b * z.e - z.a * z.f) / det;
    }
    for (let k = 0; k + 5 < T.length; k += 6) {
      this.platz(3);
      for (let j = 0; j < 6; j += 2) {
        const x = T[k + j], y = T[k + j + 1];
        if (lok) this.ecke(x, y, ia * x + ic * y + ie, ib * x + id * y + iff, 0, 0, col, mode);
        else this.ecke(x, y, 0, 0, 0, 0, col, mode);
      }
    }
  }

  // ------------------------------------------------------------ Zustand
  save() { const s = this.pool.pop() || gpZustand(); this.stapel.push(this.z); this.z = gpKopie(s, this.z); }
  restore() {
    if (!this.stapel.length) return;
    const z = this.z;
    if (z.clips) this.clipsWeg(z);
    this.pool.push(z);
    this.z = this.stapel.pop();
  }
  reset() { this.bildAnfang(); }
  isContextLost() { return this.verloren; }
  getContextAttributes() { return { alpha: false, desynchronized: false, colorSpace: 'srgb', willReadFrequently: false }; }
  setTransform(a, b, c, d, e, f) {
    const z = this.z;
    if (typeof a === 'object' && a) { z.a = a.a ?? a.m11 ?? 1; z.b = a.b ?? a.m12 ?? 0; z.c = a.c ?? a.m21 ?? 0; z.d = a.d ?? a.m22 ?? 1; z.e = a.e ?? a.m41 ?? 0; z.f = a.f ?? a.m42 ?? 0; return; }
    if (a === undefined) { z.a = 1; z.b = 0; z.c = 0; z.d = 1; z.e = 0; z.f = 0; return; }
    if (![a, b, c, d, e, f].every(Number.isFinite)) return;
    z.a = a; z.b = b; z.c = c; z.d = d; z.e = e; z.f = f;
  }
  resetTransform() { this.setTransform(1, 0, 0, 1, 0, 0); }
  getTransform() { const z = this.z; return { a: z.a, b: z.b, c: z.c, d: z.d, e: z.e, f: z.f, is2D: true }; }
  transform(a, b, c, d, e, f) {
    if (!(Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d) && Number.isFinite(e) && Number.isFinite(f))) return;
    const z = this.z;
    const na = z.a * a + z.c * b, nb = z.b * a + z.d * b, nc = z.a * c + z.c * d, nd = z.b * c + z.d * d;
    const ne = z.a * e + z.c * f + z.e, nf = z.b * e + z.d * f + z.f;
    z.a = na; z.b = nb; z.c = nc; z.d = nd; z.e = ne; z.f = nf;
  }
  translate(x, y) { if (!(Number.isFinite(x) && Number.isFinite(y))) return; const z = this.z; z.e += z.a * x + z.c * y; z.f += z.b * x + z.d * y; }
  scale(x, y) { if (!(Number.isFinite(x) && Number.isFinite(y))) return; const z = this.z; z.a *= x; z.b *= x; z.c *= y; z.d *= y; }
  rotate(r) { if (!Number.isFinite(r)) return; const c = Math.cos(r), s = Math.sin(r); this.transform(c, s, -s, c, 0, 0); }

  get globalAlpha() { return this.z.alpha; }
  set globalAlpha(v) { if (v >= 0 && v <= 1) this.z.alpha = v; }
  get fillStyle() { return this.z.fillRoh; }
  set fillStyle(v) { this.stil(v, 'fill'); }
  get strokeStyle() { return this.z.strokeRoh; }
  set strokeStyle(v) { this.stil(v, 'stroke'); }
  stil(v, k) {
    const z = this.z;
    if (v instanceof GpVerlauf) { z[k + 'Roh'] = v; z[k + 'V'] = v; z[k + 'F'] = null; return; }
    if (typeof v !== 'string') { if (v && typeof v === 'object') { z[k + 'Roh'] = v; z[k + 'V'] = 'muster'; z[k + 'F'] = null; } return; }
    const f = gpFarbe(v);
    if (!f) return;
    z[k + 'Roh'] = v; z[k + 'F'] = f; z[k + 'V'] = null;
  }
  get lineWidth() { return this.z.lw; }
  set lineWidth(v) { if (v > 0 && Number.isFinite(v)) this.z.lw = v; }
  get lineCap() { return this.z.cap; }
  set lineCap(v) { if (v === 'butt' || v === 'round' || v === 'square') this.z.cap = v; }
  get lineJoin() { return this.z.join; }
  set lineJoin(v) { if (v === 'miter' || v === 'round' || v === 'bevel') this.z.join = v; }
  get miterLimit() { return this.z.ml; }
  set miterLimit(v) { if (v > 0 && Number.isFinite(v)) this.z.ml = v; }
  setLineDash(a) { if (!Array.isArray(a) || a.some((x) => !(x >= 0) || !Number.isFinite(x))) return; const d = a.length % 2 ? [...a, ...a] : [...a]; this.z.dash = d.some((x) => x > 0) ? d : null; }
  getLineDash() { return this.z.dash ? [...this.z.dash] : []; }
  get lineDashOffset() { return this.z.dashOff; }
  set lineDashOffset(v) { if (Number.isFinite(v)) this.z.dashOff = v; }
  get font() { return this.z.font; }
  set font(v) { if (typeof v === 'string' && v) this.z.font = v; }
  get textAlign() { return this.z.align; }
  set textAlign(v) { this.z.align = v; }
  get textBaseline() { return this.z.base; }
  set textBaseline(v) { this.z.base = v; }
  get globalCompositeOperation() { return this.z.mischRoh; }
  set globalCompositeOperation(v) { const m = GP_MISCH[v]; if (m === undefined) return; this.z.misch = m; this.z.mischRoh = v; }
  get imageSmoothingEnabled() { return this.z.glatt; }
  set imageSmoothingEnabled(v) { this.z.glatt = !!v; }
  get imageSmoothingQuality() { return 'low'; }
  set imageSmoothingQuality(v) { /* immer linear */ }
  get shadowBlur() { return this.z.sBlur; }
  set shadowBlur(v) { if (v >= 0 && Number.isFinite(v)) this.z.sBlur = v; }
  get shadowColor() { return this.z.sFarbeRoh; }
  set shadowColor(v) { const f = typeof v === 'string' ? gpFarbe(v) : null; if (f) { this.z.sFarbe = f; this.z.sFarbeRoh = v; } }
  get shadowOffsetX() { return this.z.sx; }
  set shadowOffsetX(v) { if (Number.isFinite(v)) this.z.sx = v; }
  get shadowOffsetY() { return this.z.sy; }
  set shadowOffsetY(v) { if (Number.isFinite(v)) this.z.sy = v; }
  get filter() { return 'none'; }
  set filter(v) { /* Filter gibt es auf dem Weltbild nicht */ }
  get direction() { return 'ltr'; }
  set direction(v) { /* nur links nach rechts */ }

  // ------------------------------------------------------------ Pfade
  beginPath() { this.pn = 0; this.tp.length = 0; this.tpZu.length = 0; this.offen = false; }
  punkt(x, y) {
    if (this.pn * 2 + 2 > this.px.length) { const n = new Float64Array(this.px.length * 2); n.set(this.px); this.px = n; }
    this.px[this.pn * 2] = x; this.px[this.pn * 2 + 1] = y; this.pn++;
  }
  neuTeil() { this.tp.push(this.pn); this.tpZu.push(false); this.offen = true; }
  moveTo(x, y) {
    if (!(Number.isFinite(x) && Number.isFinite(y))) return;
    const z = this.z;
    this.neuTeil(); this.punkt(z.a * x + z.c * y + z.e, z.b * x + z.d * y + z.f);
  }
  lineTo(x, y) {
    if (!(Number.isFinite(x) && Number.isFinite(y))) return;
    const z = this.z;
    if (!this.offen) this.neuTeil();
    this.punkt(z.a * x + z.c * y + z.e, z.b * x + z.d * y + z.f);
  }
  closePath() {
    if (!this.offen || !this.tp.length) return;
    const s = this.tp[this.tp.length - 1];
    if (this.pn - s < 1) return;
    this.tpZu[this.tpZu.length - 1] = true;
    const x = this.px[s * 2], y = this.px[s * 2 + 1];
    this.tp.push(this.pn); this.tpZu.push(false); this.punkt(x, y);
  }
  letzter() { return this.pn ? [this.px[this.pn * 2 - 2], this.px[this.pn * 2 - 1]] : null; }
  // Auflösung eines Bogens vom Halbmesser r (in Benutzerkoordinaten) bei der jetzigen Vergrößerung
  stufen(r, winkel) {
    const z = this.z, s = Math.sqrt(Math.max(z.a * z.a + z.b * z.b, z.c * z.c + z.d * z.d)) * r;
    if (!(s > 0)) return 1;
    const st = s < 0.5 ? Math.PI / 2 : 2 * Math.acos(Math.max(-1, 1 - 0.25 / s));
    return Math.max(1, Math.min(360, Math.ceil(Math.abs(winkel) / Math.max(st, 0.01))));
  }
  ellipse(x, y, rx, ry, rot, a0, a1, ccw = false) {
    if (![x, y, rx, ry, rot, a0, a1].every(Number.isFinite)) return;
    if (rx < 0 || ry < 0) throw new DOMException('Negativer Halbmesser', 'IndexSizeError');
    const T = Math.PI * 2;
    let sw;
    if (!ccw && a1 - a0 >= T) sw = T;
    else if (ccw && a0 - a1 >= T) sw = -T;
    else {
      sw = a1 - a0;
      if (!ccw) { sw %= T; if (sw < 0) sw += T; } else { sw %= T; if (sw > 0) sw -= T; }
      if (sw === 0 && a1 !== a0) sw = ccw ? -T : T;
    }
    const n = this.stufen(Math.max(rx, ry), sw), z = this.z, cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i <= n; i++) {
      const t = a0 + (sw * i) / n, ex = rx * Math.cos(t), ey = ry * Math.sin(t);
      const ux = x + ex * cr - ey * sr, uy = y + ex * sr + ey * cr;
      const dx = z.a * ux + z.c * uy + z.e, dy = z.b * ux + z.d * uy + z.f;
      if (i === 0 && !this.offen) { this.neuTeil(); }
      this.punkt(dx, dy);
    }
  }
  arc(x, y, r, a0, a1, ccw = false) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); }
  rect(x, y, w, h) {
    if (![x, y, w, h].every(Number.isFinite)) return;
    this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath();
  }
  roundRect(x, y, w, h, r = 0) {
    if (![x, y, w, h].every(Number.isFinite)) return;
    let rr = Array.isArray(r) ? r[0] ?? 0 : r;
    rr = typeof rr === 'object' ? rr.x || 0 : rr;
    rr = Math.max(0, Math.min(rr, Math.abs(w) / 2, Math.abs(h) / 2));
    if (!rr) { this.rect(x, y, w, h); return; }
    const P = Math.PI;
    this.moveTo(x + rr, y);
    this.lineTo(x + w - rr, y); this.arc(x + w - rr, y + rr, rr, -P / 2, 0);
    this.lineTo(x + w, y + h - rr); this.arc(x + w - rr, y + h - rr, rr, 0, P / 2);
    this.lineTo(x + rr, y + h); this.arc(x + rr, y + h - rr, rr, P / 2, P);
    this.lineTo(x, y + rr); this.arc(x + rr, y + rr, rr, P, P * 1.5);
    this.closePath();
  }
  // Benutzerpunkt des letzten Pfadpunkts (für Kurven)
  benutzer(dx, dy) {
    const z = this.z, det = z.a * z.d - z.b * z.c || 1e-12;
    const x = dx - z.e, y = dy - z.f;
    return [(z.d * x - z.c * y) / det, (-z.b * x + z.a * y) / det];
  }
  quadraticCurveTo(cx, cy, x, y) {
    if (![cx, cy, x, y].every(Number.isFinite)) return;
    if (!this.offen) { this.moveTo(cx, cy); }
    const l = this.letzter(), [x0, y0] = this.benutzer(l[0], l[1]);
    const n = this.stufen(Math.hypot(cx - x0, cy - y0) + Math.hypot(x - cx, y - cy), 1.2);
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      this.lineTo(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y);
    }
  }
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) {
    if (![c1x, c1y, c2x, c2y, x, y].every(Number.isFinite)) return;
    if (!this.offen) { this.moveTo(c1x, c1y); }
    const l = this.letzter(), [x0, y0] = this.benutzer(l[0], l[1]);
    const n = this.stufen(Math.hypot(c1x - x0, c1y - y0) + Math.hypot(c2x - c1x, c2y - c1y) + Math.hypot(x - c2x, y - c2y), 1.2);
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      this.lineTo(u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x, u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y);
    }
  }
  arcTo(x1, y1, x2, y2, r) {
    if (![x1, y1, x2, y2, r].every(Number.isFinite)) return;
    if (!this.offen) { this.moveTo(x1, y1); return; }
    const l = this.letzter(), [x0, y0] = this.benutzer(l[0], l[1]);
    const ax = x0 - x1, ay = y0 - y1, bx = x2 - x1, by = y2 - y1, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    const cos = (ax * bx + ay * by) / (la * lb || 1);
    if (!r || la === 0 || lb === 0 || Math.abs(cos) > 0.99999) { this.lineTo(x1, y1); return; }
    const half = Math.acos(cos) / 2, d = r / Math.tan(half);
    const p1x = x1 + (ax / la) * d, p1y = y1 + (ay / la) * d, p2x = x1 + (bx / lb) * d, p2y = y1 + (by / lb) * d;
    const mx = (ax / la + bx / lb), my = (ay / la + by / lb), ml = Math.hypot(mx, my) || 1, cd = r / Math.sin(half);
    const cx = x1 + (mx / ml) * cd, cy = y1 + (my / ml) * cd;
    const s0 = Math.atan2(p1y - cy, p1x - cx), s1 = Math.atan2(p2y - cy, p2x - cx);
    const kr = ax * by - ay * bx;
    this.lineTo(p1x, p1y);
    this.arc(cx, cy, r, s0, s1, kr > 0);
  }
  // Teilpfade als Liste [beginn, anzahl, zu]
  teile() {
    const out = [];
    for (let i = 0; i < this.tp.length; i++) {
      const s = this.tp[i], e = i + 1 < this.tp.length ? this.tp[i + 1] : this.pn;
      if (e - s >= 1) out.push([s, e - s, this.tpZu[i]]);
    }
    return out;
  }

  // ------------------------------------------------------------ Füllen
  // Dreiecke der Fläche des jetzigen Pfades (Teilpfade einzeln)
  flaeche(aus) {
    const P = this.px;
    for (const [s, n0] of this.teile()) {
      let n = n0;
      // Schlusspunkt gleich Anfang: weglassen
      if (n > 3 && P[2 * s] === P[2 * (s + n - 1)] && P[2 * s + 1] === P[2 * (s + n - 1) + 1]) n--;
      if (n < 3) continue;
      if (gpKonvex(P, 2 * s, n)) {
        const x0 = P[2 * s], y0 = P[2 * s + 1];
        for (let k = 1; k + 1 < n; k++) aus.push(x0, y0, P[2 * (s + k)], P[2 * (s + k) + 1], P[2 * (s + k + 1)], P[2 * (s + k + 1) + 1]);
      } else gpOhren(P, 2 * s, n, aus);
    }
    return aus;
  }
  fill(a, b) {
    if (a && typeof a === 'object') { this.unbekannt('fill(Path2D)'); return; }
    const z = this.z;
    if (z.fillV === 'muster') { this.unbekannt('Muster'); return; }
    const T = this.flaeche((this.tmp.length = 0, this.tmp));
    if (!T.length) return;
    if (z.sBlur > 0 && z.sFarbe && z.sFarbe[3] > 0) this.schatten(T);
    this.malen(T, z.fillF, z.fillV);
  }
  // Dreiecke T in Farbe f oder mit Verlauf v
  malen(T, f, v) {
    const z = this.z;
    if (v) { this.verlauf(v, T); return; }
    const col = gpPack(f, z.alpha);
    if (!col && z.misch !== 7 && z.misch !== 5) return;
    this.bereit();
    this.dreiecke(T, col);
  }
  verlauf(v, T) {
    const gl = this.gl, z = this.z;
    this.bereit();
    this.flush();
    gl.activeTexture(gl.TEXTURE9);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, v.rampe());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const p = v.p;
    if (v.typ === 'linear') { gl.uniform1i(this.uGTyp, 0); gl.uniform4f(this.uG, p[0], p[1], p[2], p[3]); }
    else { gl.uniform1i(this.uGTyp, 1); gl.uniform4f(this.uG, p[0], p[1], p[3], p[4]); gl.uniform2f(this.uGR, p[2], p[5]); }
    const ga = Math.max(0, Math.min(1, z.alpha)), c = ((ga * 255 + 0.5) | 0) * 0x01010101 >>> 0;
    this.dreiecke(T, c, GP_VERL, true);
    this.flush();
  }
  createLinearGradient(x0, y0, x1, y1) { return new GpVerlauf('linear', [x0, y0, x1, y1]); }
  createRadialGradient(x0, y0, r0, x1, y1, r1) { return new GpVerlauf('radial', [x0, y0, r0, x1, y1, r1]); }
  createPattern() { this.unbekannt('createPattern'); return { setTransform() {} }; }
  rechteck(x, y, w, h) {
    const z = this.z, T = this.tmp2; T.length = 0;
    const p = (u, v) => [z.a * u + z.c * v + z.e, z.b * u + z.d * v + z.f];
    const [ax, ay] = p(x, y), [bx, by] = p(x + w, y), [cx, cy] = p(x + w, y + h), [dx, dy] = p(x, y + h);
    T.push(ax, ay, bx, by, cx, cy, ax, ay, cx, cy, dx, dy);
    return T;
  }
  fillRect(x, y, w, h) {
    if (![x, y, w, h].every(Number.isFinite) || !w || !h) return;
    const z = this.z;
    if (z.fillV === 'muster') { this.unbekannt('Muster'); return; }
    const T = this.rechteck(x, y, w, h);
    this.malen(T, z.fillF, z.fillV);
  }
  clearRect(x, y, w, h) {
    if (![x, y, w, h].every(Number.isFinite)) return;
    const T = this.rechteck(x, y, w, h);
    this.bereit(9);
    this.dreiecke(T, 0xffffffff);
    this.bereit();
  }
  strokeRect(x, y, w, h) {
    if (![x, y, w, h].every(Number.isFinite)) return;
    const px = this.px, pn = this.pn, tp = this.tp.slice(), tz = this.tpZu.slice(), of = this.offen;
    this.px = new Float64Array(64); this.beginPath(); this.rect(x, y, w, h); this.stroke();
    this.px = px; this.pn = pn; this.tp = tp; this.tpZu = tz; this.offen = of;
  }

  // ------------------------------------------------------------ Ziehen (Linien)
  stroke(a) {
    if (a && typeof a === 'object') { this.unbekannt('stroke(Path2D)'); return; }
    const z = this.z;
    if (z.strokeV === 'muster') { this.unbekannt('Muster'); return; }
    const T = this.linien((this.tmp.length = 0, this.tmp), z.lw);
    if (!T.length) return;
    if (z.sBlur > 0 && z.sFarbe && z.sFarbe[3] > 0) {
      // Leuchtschatten: dieselbe Linie breiter und blasser darunter
      const f = z.sFarbe, al = z.alpha;
      for (const [k, a2] of [[2.2, 0.12], [1.5, 0.2], [0.8, 0.3]]) {
        const T2 = this.linien([], z.lw + z.sBlur * k);
        this.bereit(); this.dreiecke(T2, gpPack(f, al * a2));
      }
    }
    if (this.duenn) { const f = z.strokeF; if (f && !z.strokeV) { this.bereit(); this.dreiecke(T, gpPack(f, z.alpha * this.duenn)); return; } }
    this.malen(T, z.strokeF, z.strokeV);
  }
  // Dreiecke der Linien des jetzigen Pfades bei Breite lw
  linien(aus, lw) {
    const z = this.z, P = this.px;
    const det = z.a * z.d - z.b * z.c, sxx = z.a * z.a + z.b * z.b, syy = z.c * z.c + z.d * z.d, sxy = z.a * z.c + z.b * z.d;
    // Gleichmäßig vergrößert: in Bildpunkten ziehen; sonst in Benutzerkoordinaten und danach umrechnen
    const gleich = Math.abs(sxx - syy) < 1e-6 * Math.max(sxx, syy, 1e-12) && Math.abs(sxy) < 1e-6 * Math.max(sxx, 1e-12);
    const sk = Math.sqrt(Math.abs(det));
    let hw = (lw * (gleich ? sk : 1)) / 2;
    this.duenn = 0;
    if (gleich && hw < 0.5) { this.duenn = Math.max(0.05, hw * 2); hw = 0.5; }
    let Q = P, inv = null;
    if (!gleich) {
      Q = new Float64Array(this.pn * 2);
      const d = det || 1e-12;
      for (let i = 0; i < this.pn; i++) { const x = P[2 * i] - z.e, y = P[2 * i + 1] - z.f; Q[2 * i] = (z.d * x - z.c * y) / d; Q[2 * i + 1] = (-z.b * x + z.a * y) / d; }
      inv = z;
    }
    const start = aus.length;
    for (const [s, n, zu] of this.teile()) {
      if (z.dash) this.gestrichelt(Q, s, n, zu, hw, aus, gleich ? sk : 1);
      else this.linie(Q, s, n, zu, hw, aus);
    }
    if (inv) for (let i = start; i < aus.length; i += 2) { const x = aus[i], y = aus[i + 1]; aus[i] = inv.a * x + inv.c * y + inv.e; aus[i + 1] = inv.b * x + inv.d * y + inv.f; }
    return aus;
  }
  gestrichelt(Q, s, n, zu, hw, aus, sk) {
    const D = this.z.dash.map((x) => x * sk), sum = D.reduce((a, b) => a + b, 0);
    if (!(sum > 0)) { this.linie(Q, s, n, zu, hw, aus); return; }
    const pts = [];
    for (let i = 0; i < n; i++) pts.push(Q[2 * (s + i)], Q[2 * (s + i) + 1]);
    if (zu) pts.push(pts[0], pts[1]);
    let off = ((this.z.dashOff * sk) % sum + sum) % sum, di = 0;
    while (off >= D[di]) { off -= D[di]; di = (di + 1) % D.length; }
    let rest = D[di] - off, an = di % 2 === 0, cur = an ? [pts[0], pts[1]] : null;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      let x0 = pts[i], y0 = pts[i + 1];
      const x1 = pts[i + 2], y1 = pts[i + 3];
      let len = Math.hypot(x1 - x0, y1 - y0);
      while (len > 0) {
        if (rest >= len) { rest -= len; if (cur) cur.push(x1, y1); len = 0; }
        else {
          const t = rest / len, mx = x0 + (x1 - x0) * t, my = y0 + (y1 - y0) * t;
          if (cur) { cur.push(mx, my); this.linie(cur, 0, cur.length / 2, false, hw, aus); cur = null; } else cur = [mx, my];
          len -= rest; x0 = mx; y0 = my; di = (di + 1) % D.length; rest = D[di];
        }
      }
    }
    if (cur && cur.length >= 4) this.linie(cur, 0, cur.length / 2, false, hw, aus);
  }
  // Eine Linie durch n Punkte ab s in Q mit halber Breite hw: Streifen je Strecke, Ecken nach lineJoin, Enden nach lineCap
  linie(Q, s, n0, zu, hw, aus) {
    const z = this.z;
    const X = [], Y = [];
    for (let i = 0; i < n0; i++) {
      const x = Q[2 * (s + i)], y = Q[2 * (s + i) + 1];
      if (X.length && Math.abs(x - X[X.length - 1]) < 1e-9 && Math.abs(y - Y[Y.length - 1]) < 1e-9) continue;
      X.push(x); Y.push(y);
    }
    if (n0 < 2) return;   // nur ein Punkt (moveTo, Rest nach closePath): nichts zu ziehen
    let n = X.length;
    if (zu && n > 2 && Math.abs(X[0] - X[n - 1]) < 1e-9 && Math.abs(Y[0] - Y[n - 1]) < 1e-9) { X.pop(); Y.pop(); n--; }
    if (n === 1) {
      if (z.cap === 'round') this.fan(X[0], Y[0], hw, 0, Math.PI * 2, aus);
      else if (z.cap === 'square') aus.push(X[0] - hw, Y[0] - hw, X[0] + hw, Y[0] - hw, X[0] + hw, Y[0] + hw, X[0] - hw, Y[0] - hw, X[0] + hw, Y[0] + hw, X[0] - hw, Y[0] + hw);
      return;
    }
    if (n < 2) return;
    const zuE = zu && n > 2, m = zuE ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % n;
      let x0 = X[i], y0 = Y[i], x1 = X[j], y1 = Y[j];
      const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy * hw, ny = ux * hw;
      if (!zuE && z.cap === 'square') { if (i === 0) { x0 -= ux * hw; y0 -= uy * hw; } if (i === m - 1) { x1 += ux * hw; y1 += uy * hw; } }
      aus.push(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 + nx, y0 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny);
    }
    // Ecken
    const k0 = zuE ? 0 : 1, k1 = zuE ? n : n - 1;
    for (let k = k0; k < k1; k++) {
      const ip = (k - 1 + n) % n, inx = (k + 1) % n;
      const ax = X[k] - X[ip], ay = Y[k] - Y[ip], bx = X[inx] - X[k], by = Y[inx] - Y[k];
      const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
      const ux = ax / la, uy = ay / la, vx = bx / lb, vy = by / lb, kr = ux * vy - uy * vx;
      if (Math.abs(kr) < 1e-6 && ux * vx + uy * vy > 0) continue;
      const sg = kr > 0 ? -1 : 1;   // Außenseite
      const p1x = X[k] + -uy * hw * sg, p1y = Y[k] + ux * hw * sg, p2x = X[k] + -vy * hw * sg, p2y = Y[k] + vx * hw * sg;
      if (z.join === 'round') {
        const a0 = Math.atan2(p1y - Y[k], p1x - X[k]);
        let a1 = Math.atan2(p2y - Y[k], p2x - X[k]), d = a1 - a0;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        this.fan(X[k], Y[k], hw, a0, a0 + d, aus);
      } else {
        aus.push(X[k], Y[k], p1x, p1y, p2x, p2y);
        if (z.join === 'miter') {
          const cosT = -(ux * vx + uy * vy), sinH = Math.sqrt(Math.max(0, (1 - cosT) / 2));
          if (sinH > 1e-6 && 1 / sinH <= z.ml) {
            const mx = (-uy - vy) * sg, my = (ux + vx) * sg, ml = Math.hypot(mx, my) || 1, L = hw / sinH;
            const qx = X[k] + (mx / ml) * L, qy = Y[k] + (my / ml) * L;
            aus.push(p1x, p1y, qx, qy, p2x, p2y);
          }
        }
      }
    }
    if (!zuE && z.cap === 'round') {
      const a = Math.atan2(Y[1] - Y[0], X[1] - X[0]), b = Math.atan2(Y[n - 1] - Y[n - 2], X[n - 1] - X[n - 2]);
      this.fan(X[0], Y[0], hw, a + Math.PI / 2, a + Math.PI * 1.5, aus);
      this.fan(X[n - 1], Y[n - 1], hw, b - Math.PI / 2, b + Math.PI / 2, aus);
    }
  }
  fan(cx, cy, r, a0, a1, aus) {
    const st = r < 0.5 ? Math.PI / 2 : 2 * Math.acos(Math.max(-1, 1 - 0.25 / r));
    const n = Math.max(2, Math.min(64, Math.ceil(Math.abs(a1 - a0) / Math.max(st, 0.05))));
    let px = cx + Math.cos(a0) * r, py = cy + Math.sin(a0) * r;
    for (let i = 1; i <= n; i++) {
      const t = a0 + ((a1 - a0) * i) / n, qx = cx + Math.cos(t) * r, qy = cy + Math.sin(t) * r;
      aus.push(cx, cy, px, py, qx, qy);
      px = qx; py = qy;
    }
  }
  // Schatten einer Fläche: versetzt und blass (ohne Unschärfe)
  schatten(T) {
    const z = this.z, S = [];
    const dx = z.sx, dy = z.sy;
    for (let i = 0; i < T.length; i += 2) S.push(T[i] + dx, T[i + 1] + dy);
    this.bereit(); this.dreiecke(S, gpPack(z.sFarbe, z.alpha * 0.5));
  }

  // ------------------------------------------------------------ Ausschneiden (Schablone)
  clip(a) {
    if (a && typeof a === 'object') { this.unbekannt('clip(Path2D)'); return; }
    const z = this.z, gl = this.gl;
    const T = this.flaeche([]);
    if (z.tiefe >= 250) return;
    this.flush();
    gl.enable(gl.STENCIL_TEST);
    gl.colorMask(false, false, false, false);
    gl.stencilFunc(gl.EQUAL, z.tiefe, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    this.dreiecke(T, 0); this.flush();
    gl.colorMask(true, true, true, true);
    z.tiefe++;
    (z.clips || (z.clips = [])).push(T);
    gl.stencilFunc(gl.EQUAL, z.tiefe, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
  }
  clipsWeg(z) {
    const gl = this.gl;
    this.flush();
    gl.colorMask(false, false, false, false);
    for (let i = z.clips.length - 1; i >= 0; i--) {
      gl.stencilFunc(gl.EQUAL, z.tiefe, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.DECR);
      this.dreiecke(z.clips[i], 0); this.flush();
      z.tiefe--;
    }
    gl.colorMask(true, true, true, true);
    z.clips = null;
    const t = this.stapel.length ? this.stapel[this.stapel.length - 1].tiefe : 0;
    if (t > 0) { gl.stencilFunc(gl.EQUAL, t, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); } else gl.disable(gl.STENCIL_TEST);
  }

  // ------------------------------------------------------------ Bilder
  drawImage(src, a1, a2, a3, a4, a5, a6, a7, a8) {
    if (!src) return;
    let sw0, sh0;
    if (src instanceof HTMLImageElement) { if (!src.complete || !src.naturalWidth) return; sw0 = src.naturalWidth; sh0 = src.naturalHeight; }
    else { sw0 = src.width; sh0 = src.height; }
    if (!(sw0 > 0 && sh0 > 0)) return;
    let sx = 0, sy = 0, sw = sw0, sh = sh0, dx, dy, dw, dh;
    const n = arguments.length;
    if (n === 3) { dx = a1; dy = a2; dw = sw0; dh = sh0; }
    else if (n === 5) { dx = a1; dy = a2; dw = a3; dh = a4; }
    else { sx = a1; sy = a2; sw = a3; sh = a4; dx = a5; dy = a6; dw = a7; dh = a8; }
    if (!(Number.isFinite(dx) && Number.isFinite(dy) && Number.isFinite(dw) && Number.isFinite(dh) && Number.isFinite(sx) && Number.isFinite(sy) && Number.isFinite(sw) && Number.isFinite(sh))) return;
    if (sw < 0) { sx += sw; sw = -sw; dx += dw; dw = -dw; }
    if (sh < 0) { sy += sh; sh = -sh; dy += dh; dh = -dh; }
    // Ausschnitt auf das Bild begrenzen (wie das 2D-Bild: Ziel im selben Verhältnis kürzen)
    if (sx < 0) { const k = -sx / sw; dx += dw * k; dw -= dw * k; sw += sx; sx = 0; }
    if (sy < 0) { const k = -sy / sh; dy += dh * k; dh -= dh * k; sh += sy; sy = 0; }
    if (sx + sw > sw0) { const k = (sx + sw - sw0) / sw; dw -= dw * k; sw = sw0 - sx; }
    if (sy + sh > sh0) { const k = (sy + sh - sh0) / sh; dh -= dh * k; sh = sh0 - sy; }
    if (!(sw > 0 && sh > 0) || !dw || !dh) return;
    const z = this.z;
    const al = z.alpha;
    if (!(al > 0)) return;
    const E = this.eintrag(src, sw0, sh0);
    if (!E) return;
    this.bereit();
    let mode;
    if (E.solo) {
      if (this.solo !== E.solo) {
        if (this.solo) this.flush();
        const gl = this.gl;
        gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, E.solo);
        this.solo = E.solo;
      }
      mode = GP_SOLO;
    } else mode = E.seite;
    E.nr = this.nr;
    const S = E.solo ? 1 : this.seiteGr, ox = E.solo ? 0 : E.x, oy = E.solo ? 0 : E.y, kx = E.solo ? 1 / sw0 : 1 / S, ky = E.solo ? 1 / sh0 : 1 / S;
    const u0 = (ox + sx) * kx, v0 = (oy + sy) * ky, u1 = (ox + sx + sw) * kx, v1 = (oy + sy + sh) * ky;
    // Grenzen für das Abtasten: eine halbe Texelbreite innen
    const hx = 0.5 * kx, hy = 0.5 * ky;
    const r0 = (Math.round(Math.min(1, u0 + hx) * 65535) | (Math.round(Math.min(1, v0 + hy) * 65535) << 16)) >>> 0;
    const r1 = (Math.round(Math.max(0, u1 - hx) * 65535) | (Math.round(Math.max(0, v1 - hy) * 65535) << 16)) >>> 0;
    const col = ((al >= 1 ? 255 : (al * 255 + 0.5) | 0) * 0x01010101) >>> 0;
    const x0 = z.a * dx + z.c * dy + z.e, y0 = z.b * dx + z.d * dy + z.f;
    const ax = z.a * dw, ay = z.b * dw, bx = z.c * dh, by = z.d * dh;
    this.platz(6);
    this.ecke(x0, y0, u0, v0, r0, r1, col, mode);
    this.ecke(x0 + ax, y0 + ay, u1, v0, r0, r1, col, mode);
    this.ecke(x0 + ax + bx, y0 + ay + by, u1, v1, r0, r1, col, mode);
    this.ecke(x0, y0, u0, v0, r0, r1, col, mode);
    this.ecke(x0 + ax + bx, y0 + ay + by, u1, v1, r0, r1, col, mode);
    this.ecke(x0 + bx, y0 + by, u0, v1, r0, r1, col, mode);
  }
  // Platz des Bildes auf der Grafikkarte; lädt es hoch, wenn es neu ist oder sich geändert hat
  eintrag(src, w, h) {
    let E = src.__gp;
    if (E && E.ep !== this.ep) E = null;   // aus der Zeit vor freigeben()
    // 3D-Flächen ändern sich ohne Zählung und werden bei jedem Zeichnen neu geholt; eine mit __glFest zählt ihre
    // Fassungen selbst (__gv, nah3d.js Sammelbogen) und wird nur bei einer neuen hochgeladen
    const lebt = src.__gl && !src.__glFest;
    const ver = lebt ? -this.nr - this.bild * 1e6 : (src.__gv | 0);
    if (E && E.ctx === this && E.w === w && E.h === h && (E.solo || (E.seite >= 0 && this.seiten[E.seite].gen === E.gen)) && E.ver === ver && !lebt) {
      if (E.solo) E.zuletzt = this.bild; else this.seiten[E.seite].zuletzt = this.bild;
      return E;
    }
    if (w > this.maxTex || h > this.maxTex) { this.unbekannt('Bild zu groß'); return null; }
    const gl = this.gl;
    // Noch im gesammelten Stapel benutzt: erst zeichnen, dann überschreiben
    if (E && E.ctx === this && E.nr === this.nr) this.flush();
    if (!E || E.ctx !== this) { E = { ctx: this, ep: this.ep, w: 0, h: 0, seite: -1, x: 0, y: 0, solo: null, ver: -1, nr: 0, zuletzt: 0, gen: 0 }; try { src.__gp = E; } catch (e) { /* eingefroren */ } }
    const gross = w > GP_SOLO_AB || h > GP_SOLO_AB;
    if (gross) {
      if (E.seite >= 0) E.seite = -1;
      if (!E.solo) { E.solo = gl.createTexture(); this.solos.add(E); }
      if (this.solo) this.flush();   // die Einheit 8 wird umgebunden: Gesammeltes vorher zeichnen
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, E.solo);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { this.unbekannt('Hochladen: ' + e.message); return null; }
      this.solo = E.solo;
    } else {
      if (E.solo) { this.soloWeg(E); }
      if (E.seite < 0 || E.w !== w || E.h !== h || !this.seiten[E.seite] || this.seiten[E.seite].gen !== E.gen) {
        if (!this.platzNehmen(E, w, h)) return null;
      }
      const sd = this.seiten[E.seite];
      gl.activeTexture(gl.TEXTURE0 + E.seite); gl.bindTexture(gl.TEXTURE_2D, sd.tex);
      try { gl.texSubImage2D(gl.TEXTURE_2D, 0, E.x, E.y, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { this.unbekannt('Hochladen: ' + e.message); return null; }
      sd.zuletzt = this.bild;
    }
    E.w = w; E.h = h; E.ver = ver; E.zuletzt = this.bild;
    this.stat.hoch++;
    if (globalThis.__gpHoch) { const k = `${src.__gl ? 'gl' : src.constructor.name} ${w}x${h} ${(new Error().stack.split('\n')[3] || '').trim().slice(0, 90)}`; globalThis.__gpHoch[k] = (globalThis.__gpHoch[k] || 0) + 1; }
    return E;
  }
  soloWeg(E) {
    if (this.solo === E.solo) this.flush();
    this.gl.deleteTexture(E.solo); E.solo = null; this.solos.delete(E);
  }
  // Freien Platz auf einer Seite suchen (Regale: Reihen gleicher Höhe); sind alle voll, wird die am längsten unbenutzte
  // Seite geleert
  platzNehmen(E, w, h) {
    const W = w + 2, H = Math.ceil((h + 2) / 8) * 8;
    for (let versuch = 0; versuch < 2; versuch++) {
      for (let i = 0; i < this.seiten.length; i++) if (this.regal(this.seiten[i], i, E, W, H)) return true;
      if (this.seiten.length < GP_SEITEN) {
        const gl = this.gl, tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + this.seiten.length); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, this.seiteGr, this.seiteGr);
        this.seiten.push({ tex, reihen: [], frei: 0, zuletzt: this.bild, gen: 1 });
        if (this.regal(this.seiten[this.seiten.length - 1], this.seiten.length - 1, E, W, H)) return true;
        return false;
      }
      // Älteste Seite leeren (vorher alles zeichnen, was sie noch braucht)
      let alt = 0;
      for (let i = 1; i < this.seiten.length; i++) if (this.seiten[i].zuletzt < this.seiten[alt].zuletzt) alt = i;
      this.flush();
      const sd = this.seiten[alt];
      sd.reihen = []; sd.frei = 0; sd.gen++;
    }
    return false;
  }
  regal(sd, i, E, W, H) {
    for (const r of sd.reihen) {
      if (r.h >= H && r.h <= H * 1.5 + 8 && r.x + W <= this.seiteGr) {
        E.seite = i; E.x = r.x + 1; E.y = r.y + 1; E.gen = sd.gen; r.x += W; return true;
      }
    }
    if (sd.frei + H <= this.seiteGr) {
      const r = { y: sd.frei, h: H, x: 0 };
      sd.reihen.push(r); sd.frei += H;
      E.seite = i; E.x = 1; E.y = r.y + 1; E.gen = sd.gen; r.x = W; return true;
    }
    return false;
  }
  // Zurück ins Hauptmenü: Texturen und Zeichenfläche freigeben (beim nächsten Bild wird alles neu hochgeladen)
  freigeben() {
    const gl = this.gl;
    this.n = 0; this.solo = null;
    for (const sd of this.seiten) gl.deleteTexture(sd.tex);
    for (const E of this.solos) gl.deleteTexture(E.solo);
    this.seiten = []; this.solos = new Set(); this.texte.clear(); this.ep++;
    this.glcv.width = 1; this.glcv.height = 1;
  }
  // Selten benutzte große Texturen freigeben, Textzwischenbilder begrenzen
  aufraeumen() {
    for (const E of this.solos) if (this.bild - E.zuletzt > 600) this.soloWeg(E);
    if (this.texte.size > 600) this.texte.clear();
  }

  // ------------------------------------------------------------ Text
  messen() {
    if (!this.messCtx) this.messCtx = document.createElement('canvas').getContext('2d');
    return this.messCtx;
  }
  measureText(t) { const m = this.messen(); m.font = this.z.font; return m.measureText(String(t)); }
  fillText(t, x, y) { this.text(String(t), x, y, false); }
  strokeText(t, x, y) { this.text(String(t), x, y, true); }
  text(t, x, y, ziehen) {
    const z = this.z;
    if (!t || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const f = ziehen ? z.strokeF : z.fillF;
    if (!f) { this.unbekannt('Text mit Verlauf'); return; }
    // In der Größe zeichnen, in der er auf dem Bildschirm erscheint
    const sk = Math.max(0.25, Math.round(Math.sqrt(Math.abs(z.a * z.d - z.b * z.c)) * 4) / 4);
    const key = `${ziehen ? 'S' : 'F'}|${z.font}|${ziehen ? z.strokeRoh : z.fillRoh}|${ziehen ? z.lw : 0}|${z.join}|${sk}|${t}`;
    let T = this.texte.get(key);
    if (!T) {
      const m = this.messen();
      m.font = z.font;
      const mt = m.measureText(t);
      const asc = Math.ceil(mt.fontBoundingBoxAscent ?? mt.actualBoundingBoxAscent ?? 10), desc = Math.ceil(mt.fontBoundingBoxDescent ?? mt.actualBoundingBoxDescent ?? 3);
      const rand = Math.ceil((ziehen ? z.lw : 0) / 2) + 2, w = Math.ceil(mt.width) + rand * 2, h = asc + desc + rand * 2;
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.ceil(w * sk)); cv.height = Math.max(1, Math.ceil(h * sk));
      const g = cv.getContext('2d');
      g.scale(sk, sk); g.font = z.font; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      if (ziehen) { g.strokeStyle = z.strokeRoh; g.lineWidth = z.lw; g.lineJoin = z.join; g.strokeText(t, rand, rand + asc); }
      else { g.fillStyle = z.fillRoh; g.fillText(t, rand, rand + asc); }
      T = { cv, w, h, asc, desc, breite: mt.width, rand };
      this.texte.set(key, T);
    }
    let ox = 0;
    const al = z.align;
    if (al === 'center') ox = -T.breite / 2; else if (al === 'right' || al === 'end') ox = -T.breite;
    let oy = 0;
    const b = z.base;
    if (b === 'top' || b === 'hanging') oy = T.asc; else if (b === 'middle') oy = (T.asc - T.desc) / 2; else if (b === 'bottom' || b === 'ideographic') oy = -T.desc;
    let ux = x + ox - T.rand, uy = y + oy - T.asc - T.rand;
    if (!z.b && !z.c && z.a > 0 && z.d > 0) {
      const dx = z.a * ux + z.e, dy = z.d * uy + z.f;
      ux += (Math.round(dx) - dx) / z.a; uy += (Math.round(dy) - dy) / z.d;
    }
    this.drawImage(T.cv, ux, uy, T.w, T.h);
  }

  // ------------------------------------------------------------ Sonstiges
  isPointInPath() { return false; }
  isPointInStroke() { return false; }
  getImageData() { this.unbekannt('getImageData'); return new ImageData(1, 1); }
  putImageData() { this.unbekannt('putImageData'); }
  createImageData(w, h) { return new ImageData(Math.max(1, w | 0), Math.max(1, h | 0)); }
  // Was dieser Zeichner nicht kann, einmal melden
  unbekannt(was) {
    const s = this.gemeldet || (this.gemeldet = new Set());
    if (s.has(was)) return;
    s.add(was);
    console.warn('Grafikkarte: nicht unterstützt:', was);
  }
}

// Kann der Rechner über WebGL2 zeichnen? Dann eine Zeichenfläche unter view anlegen und den Zeichner liefern, sonst null
export function gpuKontext(view) {
  if (typeof WebGL2RenderingContext === 'undefined' || !view || !view.parentNode) return null;
  gpAenderungenZaehlen();
  const glcv = document.createElement('canvas');
  glcv.id = 'view-gpu';
  glcv.setAttribute('aria-hidden', 'true');
  glcv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
  glcv.width = view.width || 1; glcv.height = view.height || 1;
  const gl = glcv.getContext('webgl2', { alpha: false, antialias: true, depth: false, stencil: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !globalThis.__gpErzwingen });
  if (!gl) return null;
  let k;
  try { k = new GpKontext(view, glcv, gl); } catch (e) { console.warn('Grafikkarte: Start fehlgeschlagen', e); return null; }
  view.parentNode.insertBefore(glcv, view);
  glcv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); k.verloren = true; console.warn('Grafikkarte: Zeichenfläche verloren'); });
  return k;
}
// Zeichenfläche der Grafikkarte wieder entfernen (Rückfall auf das 2D-Bild)
export function gpuWeg(k) {
  if (!k) return;
  try { const ext = k.gl.getExtension('WEBGL_lose_context'); if (ext && !k.verloren) ext.loseContext(); } catch (e) { /* schon fort */ }
  if (k.glcv.parentNode) k.glcv.parentNode.removeChild(k.glcv);
}
