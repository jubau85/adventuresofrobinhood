// Kleine Kampagne (W23): Die Welt kennt nur England und Wales (world.js, opts.england). Eine geführte Einleitung in
// Ashcombe (Burg, Bau, Gefolge, Dorf, Markt, Truppen, Auftrag, Räuber, Ruhm) führt in den Streit zwischen König Richard
// und Prinz Johann im Jahr 1194: der Bote des Königs, der Treueid, Nottingham, das Erbe von Pontefract und die
// Festkrönung in Winchester. Wer Johann schwört, geht einen kürzeren, dunkleren Weg. Danach ist das Spiel frei.
// Die Schritte haken sich selbst ab; das aktuelle Ziel steht als goldener Wimpel am Bildrand und auf den Karten
// (render.js, eventMarks über G.kampagneZiel). Die Liste steht im Kasten des Ratgebers (#ratgeber), solange die
// Kampagne läuft. Stand im Spielstand: G.s.kampagne = { i, d: {Schritt: Tag}, k: {Kapitel: true}, zweig, … }.
import { G, log } from './state.js';
import { sym } from './symbole.js';
import { ratgeberDone, ratgeberNeu } from './ratgeber.js';
import { castleSite, bBuilt } from './castle.js';
import { troopList } from './banner.js';
import { allegiance, sideOfSeat, takeSeat } from './war.js';
import { siteById } from './economy.js';
import { addRenown, changeRep } from './politics.js';
import { isHeld, erbeHolding } from './holdings.js';
import { startSiege } from './siege.js';

// Spätestens an diesem Tag kommt der Bote des Königs, auch wenn die Einleitung noch nicht geschafft ist
const KG_SPAET = 30;
// Felder: so nah heißt „angekommen“ (1 Feld ≈ 200 m), so nah beginnt eine Belagerung mit dir
const KG_DA = 40, KG_LAGER = 70;
const KG_ROEM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

const KG_KAPITEL = {
  heim: { t: 'Heimkehr nach Ashcombe', kunde: ['Heimkehr nach Ashcombe', 'Die Palisade steht schief, im Bergfried riecht es nach nassem Holz, aber Ashcombe ist dein. Dein Vogt hat das Nötigste zusammengehalten. Sieh dir an, was dir geblieben ist, und bring die Burg wieder in Gang.'] },
  land: { t: 'Das Land um Ashcombe', kunde: ['Das Land um Ashcombe', 'Eine Burg lebt von ihrem Land. Reite hinaus zu den Dörfern, sieh nach den Märkten und hole dir Männer, die mit dir reiten.'] },
  recht: { t: 'Recht und Ordnung', kunde: ['Recht und Ordnung', 'Seit Johanns Vögte das Land auspressen, sind die Straßen unsicher. Wer hier Herr sein will, muss die Wege schützen. Die Leute werden es dir danken, und dein Name wird bekannt.'] },
  bote: { t: 'Der König ist frei', kunde: ['Ein Bote des Königs', 'Ein Reiter mit dem Löwenbanner hält vor deinem Tor: König Richard ist in England gelandet! Seine Getreuen sammeln sich, um die Burgen zurückzuholen, die Prinz Johanns Barone besetzt halten. Zuerst soll Nottingham fallen. Wem gehört deine Treue?'] },
  notts: { t: 'Vor Nottingham', kunde: ['Für den König', 'Du hast König Richard die Treue geschworen. Vor Nottingham sammelt sich sein Heer, und jeder Ritter mit eigenen Männern ist willkommen. Johanns Besatzung will nicht glauben, dass der König wirklich zurück ist.'] },
  erbe: { t: 'Das Erbe von Pontefract', kunde: ['Das Erbe von Pontefract', 'Nach dem Fall von Nottingham hält der König Rat. Dein Land um Ashcombe gehört zur Burg Pontefract, und dort sitzt noch immer Johanns Vogt und treibt Abgaben ein. Hol dir zurück, was deiner Familie zusteht.'] },
  krone: { t: 'Die Krone in Winchester', kunde: ['Nach Winchester', 'Der König will sich in Winchester feierlich die Krone aufsetzen lassen, damit alle Welt sieht, wer in England herrscht. Seine Getreuen sind geladen, und dein Name steht auf der Liste.'] },
  johann: { t: 'Prinz Johanns Mann', kunde: ['Für Prinz Johann', 'Du hast Prinz Johann die Treue geschworen. Der Prinz zahlt gut, aber die Zeit läuft gegen ihn: Das Heer seines Bruders zieht gegen Nottingham. Hält die Burg, kann Johann verhandeln.'] },
};

function kgSite(id) { return G.world ? siteById(id) : null; }
function kgDist(s) { const p = G.s.player; return s ? Math.hypot(s.x - p.x, s.y - p.y) : Infinity; }
// Hält der König die Burg (oder du selbst)?
function kgKoenigs(id) { const s = kgSite(id); return !!s && (isHeld(s) || sideOfSeat('england', s) === 'richard'); }
function kgZiel(id, up) { const s = kgSite(id); return s ? { x: s.x, y: s.y, name: s.name, up } : null; }
// Das Heer des Königs schlägt vor der Burg das Lager auf, wenn du in der Nähe bist (Seitenwahl wie bei jeder Belagerung)
function kgBelagern(st, id) {
  const s = kgSite(id);
  if (!s || G.siege || G.battle || kgKoenigs(id) || kgDist(s) > KG_LAGER) return;
  if (st.versuch && G.s.day < st.versuch + 2) return;
  st.versuch = G.s.day;
  startSiege(s, 'heer_richard', 0.75);
}
function kgOrt(st) {
  let s = st.ort ? kgSite(st.ort) : null;
  if (!s) {
    const h = castleSite() || G.s.player;
    // Auch Weiler: Um Ashcombe liegen fast nur sie, das nächste große Dorf ist viele Meilen weiter. Größere Orte zählen
    // aber, als lägen sie näher, wenn der Weg nicht viel länger ist.
    const c = G.world.sites.filter((q) => q.type === 'dorf' || q.type === 'markt' || q.type === 'stadt');
    const w = (q) => Math.hypot(q.x - h.x, q.y - h.y) * (q.klein ? 1.6 : 1);
    s = c.sort((a, b) => w(a) - w(b))[0] || null;
    st.ort = s ? s.id : null;
  }
  return s;
}
// Die nächste Räuberbande (für das Zeichen am Bildrand), einmal je Sekunde neu gesucht
let kgBandeT = 0, kgBandeG = null;
function kgBande() {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (now - kgBandeT < 1000 && (!kgBandeG || G.groups.includes(kgBandeG))) return kgBandeG;
  kgBandeT = now;
  const p = G.s.player;
  let best = null, bd = 260;
  for (const g of G.groups) {
    if (g.type !== 'banditen' && g.type !== 'raubritter') continue;
    const d = Math.hypot(g.x - p.x, g.y - p.y);
    if (d < bd) { bd = d; best = g; }
  }
  kgBandeG = best;
  return best;
}

// Die Schritte der Reihe nach; z: nur auf einem Weg (r: König Richard, j: Prinz Johann)
const KG_SCHRITTE = [
  { id: 'burg', kap: 'heim', s: 'burg', t: 'Die Burg in Besitz nehmen', x: 'Geh zum Bergfried, dem Turm auf dem Hügel, und drücke E oder klicke ihn an. Die Burgtafel zeigt Lager, Ausbau und Gefährten.',
    ok: () => ratgeberDone('burg'), ziel: () => { const s = castleSite(); return s ? { x: s.x, y: s.y, name: 'Bergfried', up: 150 } : null; } },
  { id: 'bau', kap: 'heim', s: 'hammer', t: 'Eine Unterkunft bauen', x: 'In der Burgtafel unter „Ausbau“ einen freien Bauplatz anklicken und die Unterkunft wählen (100 Gold, 25 Holz). Dort schlafen deine Leute, und die Garnison übt. Holz liefert dein Holzfällerlager jeden Tag nach.',
    ok: () => bBuilt('kaserne') > 0 || !!(G.s.castle.construction && G.s.castle.construction.id === 'kaserne') },
  { id: 'gefolge', kap: 'heim', s: 'gefolge', t: 'Dein Gefolge mustern', x: 'Taste I oder unten „Gefolge“: Werte und Ausrüstung deiner Leute. Aus der Truhe legst du Waffen und Rüstung an.',
    ok: () => ratgeberDone('ausruest') },
  { id: 'dorf', kap: 'land', s: 'ort', t: (st) => { const o = kgOrt(st); return o ? `${o.name} besuchen` : 'Eine Siedlung besuchen'; },
    x: 'Folge dem goldenen Wimpel am Bildrand oder öffne die Karte (M) und klicke den Ort an. Dort drückst du E.',
    ok: () => ratgeberDone('ort'), ziel: (st) => { const o = kgOrt(st); return o ? { x: o.x, y: o.y, name: o.name } : null; } },
  { id: 'markt', kap: 'land', s: 'markt', t: 'Auf dem Markt handeln', x: 'Im Reiter „Markt“ einer Siedlung: Kauf, wo eine Ware „von hier“ ist, verkauf, wo sie „gefragt“ ist.',
    ok: () => ratgeberDone('handel') },
  { id: 'werben', kap: 'land', s: 'truppen', t: () => `Vier Männer anwerben (${Math.min(4, troopList().filter((u) => !u.dead).length)}/4)`,
    x: 'Im Reiter „Truppen werben“ einer Siedlung oder unter „Truppen“ in deiner Burg. Geworbene Männer reiten in deinem Banner mit.',
    ok: () => troopList().filter((u) => !u.dead).length >= 4 },
  { id: 'auftrag', kap: 'recht', s: 'auftrag', t: 'Einen Auftrag annehmen', x: 'Im Reiter „Aufträge“ einer Siedlung. Angenommene Aufträge stehen unter J und sind auf der Karte gelb umkreist.',
    ok: () => ratgeberDone('auftrag') },
  { id: 'bande', kap: 'recht', s: 'schwert', t: 'Eine Räuberbande schlagen',
    x: () => (kgBande() ? 'Der Wimpel am Bildrand führt zur nächsten Bande. Zieh mit deinen Männern hin und stell die Räuber.' : 'Gerade ist keine Bande in der Nähe bekannt. Frag in den Siedlungen nach Aufträgen gegen Wegelagerer.'),
    ok: (st) => (st.sieg || 0) > 0, ziel: () => { const g = kgBande(); return g ? { x: g.x, y: g.y, name: 'Räuberbande', up: 60 } : null; } },
  { id: 'ruhm', kap: 'recht', s: 'ruhm', t: () => `10 Ruhm sammeln (${Math.min(10, G.s.renown)}/10)`, x: 'Aufträge, Siege und Turniere bringen Ruhm. Wer Ruhm hat, auf den hört man, auch am Hof des Königs.',
    ok: () => G.s.renown >= 10, ab: (st) => { st.introAus = G.s.day; } },
  // Der Handlungsbogen 1194
  { id: 'eid', kap: 'bote', s: 'krone', t: 'Einen Treueid schwören', bereit: (st) => G.s.day > (st.introAus ?? Infinity) || G.s.day >= KG_SPAET,
    warte: 'Ruh dich aus, handle oder jage. Es heißt, ein Bote sei aus dem Süden unterwegs.',
    x: 'Karte (M), Reiter „Krieg“: König Richard oder Prinz Johann. Wer Johann dient, geht einen kürzeren, dunkleren Weg.',
    ok: () => allegiance() === 'richard' || allegiance() === 'john', ab: (st) => { st.zweig = allegiance() === 'john' ? 'j' : 'r'; } },
  { id: 'r_zug', kap: 'notts', z: 'r', s: 'banner', t: 'Nach Nottingham ziehen', x: 'Das Heer des Königs sammelt sich vor Nottingham. Nimm deine Männer mit; der Wimpel führt dich hin.',
    ok: () => kgDist(kgSite('nottingham')) < KG_DA || kgKoenigs('nottingham'), ziel: () => kgZiel('nottingham', 150) },
  { id: 'r_nott', kap: 'notts', z: 'r', s: 'turm', t: 'Nottingham für den König nehmen', x: 'Wenn die Belagerung beginnt, stell dich auf die Seite des Königs und hilf beim Sturm. Ziehst du weg, wartet das Heer auf dich.',
    tick: (st) => kgBelagern(st, 'nottingham'), ok: () => kgKoenigs('nottingham'), ziel: () => kgZiel('nottingham', 150),
    ab: () => { addRenown(10); kgKunde('Nottingham ist gefallen', 'Als die Besatzung das Löwenbanner über dem Lager sieht, öffnet sie die Tore. Der König hält Rat in der großen Halle, und er hat bemerkt, wer an seiner Seite stand.'); } },
  { id: 'r_pont', kap: 'erbe', z: 'r', s: 'burg', t: 'Pontefract zurückholen',
    x: () => (G.s.renown >= 15 ? 'Reite nach Pontefract, drück an der Burg E und wähle „Belagern“: Söldner und Gerät kosten Gold. Oder warte, bis das Heer des Königs kommt.' : 'Für eine eigene Belagerung brauchst du 15 Ruhm. Oder du wartest, bis das Heer des Königs nach Pontefract zieht.'),
    tick: (st) => {
      // Nach zehn Tagen zieht das Heer des Königs selbst gegen Pontefract
      if (G.s.day < (st.seit || 0) + 10 || kgKoenigs('pontefract')) return;
      const s = kgSite('pontefract');
      if (kgDist(s) < KG_LAGER) kgBelagern(st, 'pontefract');
      else if (s && !G.siege) takeSeat(s, 'sachsen', 'Das Heer des Königs hat Pontefract genommen');
    },
    ok: () => kgKoenigs('pontefract'), ziel: () => kgZiel('pontefract', 150) },
  { id: 'r_krone', kap: 'krone', z: 'r', s: 'krone', t: 'Zur Festkrönung nach Winchester', bereit: (st) => G.s.day >= (st.d.r_pont || 0) + 2,
    warte: 'Der König ordnet seine Burgen. In ein, zwei Tagen ruft er seine Getreuen zusammen.',
    x: 'Reite nach Winchester, weit im Süden. Die Feier wartet nicht ewig, aber ohne dich fängt sie auch nicht an.',
    ok: () => kgDist(kgSite('winchester')) < KG_DA, ziel: () => kgZiel('winchester', 98), ab: () => kgEndeRichard() },
  { id: 'j_zug', kap: 'johann', z: 'j', s: 'banner', t: 'Nach Nottingham reiten', x: 'Johanns Kastellan in Nottingham braucht jeden Mann. Reite hin, bevor das Heer des Königs dort ist.',
    ok: () => kgDist(kgSite('nottingham')) < KG_DA || kgKoenigs('nottingham'), ziel: () => kgZiel('nottingham', 150),
    ab: (st) => { st.bis = G.s.day + 6; } },
  { id: 'j_halt', kap: 'johann', z: 'j', s: 'schild', t: (st) => st.bis ? `Nottingham halten bis Tag ${st.bis}` : 'Nottingham halten, bis das Heer abzieht',
    x: 'Das Heer des Königs zieht heran. Wenn die Belagerung beginnt, stell dich auf die Seite der Besatzung.',
    tick: (st) => kgBelagern(st, 'nottingham'), ok: (st) => kgKoenigs('nottingham') || G.s.day >= (st.bis || 0), ziel: () => kgZiel('nottingham', 150),
    ab: () => kgEndeJohann() },
];

// Nachrichten nacheinander: die nächste erst, wenn die vorige weggeklickt oder abgelaufen ist
const kgPost = [];
function kgKunde(t, x) {
  log(`${t}: ${x}`, 'gold');
  kgPost.push([t, x]);
  kgZeige();
}
function kgZeige() {
  const k = typeof document !== 'undefined' ? document.getElementById('kunde') : null;
  if (!kgPost.length || !G.onKunde || (k && !k.hidden)) return;
  const [t, x] = kgPost.shift();
  G.onKunde(t, x);
}
function kgEndeRichard() {
  addRenown(30);
  changeRep('sachsen', 10);
  const s = kgSite('pontefract');
  let lohn;
  if (s && !isHeld(s) && erbeHolding(s, null)) lohn = 'Vor allen Baronen belehnt er dich mit Pontefract: Die Burg und die Grafschaft gehören jetzt dir.';
  else { G.s.gold += 400; lohn = 'Weil Pontefract schon dir gehört, füllt er dir die Truhe mit 400 Gold.'; }
  kgKunde('Die Krone in Winchester', `In der Kathedrale von Winchester trägt König Richard die Krone, und du stehst unter seinen Getreuen. ${lohn} England ist noch lange nicht befriedet, aber dein Name hat Gewicht.`);
}
function kgEndeJohann() {
  if (kgKoenigs('nottingham')) {
    kgKunde('Johann unterwirft sich', 'Nottingham ist gefallen, und bald darauf wirft sich Johann seinem Bruder zu Füßen. Der König vergibt ihm, und auch seine Leute kommen mit einer Buße davon. Ruhm hat dir dieser Dienst nicht gebracht.');
    return;
  }
  addRenown(15);
  changeRep('normannen', 10);
  G.s.gold += 300;
  kgKunde('Nottingham hält', 'Die Burg hat gehalten, und Johann kann mit seinem Bruder verhandeln statt um Gnade zu bitten. Er schickt dir 300 Gold und vergisst nicht, wer ihm treu war.');
}
function kgFrei(st) {
  st.frei = G.s.day;
  kgKunde('Die kleine Kampagne ist geschafft', 'Von hier an schreibst du deine Geschichte selbst: Baue Ashcombe aus, gewinne Land, reite Turniere. Die Barone streiten weiter, und England wartet nicht.');
}

export function kampagneState() {
  if (!G.s || !G.s.england || G.s.testfeld || !G.world) return null;
  const st = G.s.kampagne || (G.s.kampagne = { i: 0, d: {}, k: {}, zu: false, beg: G.s.day, sieg: 0 });
  if (!st.d) st.d = {};
  if (!st.k) st.k = {};
  return st;
}
function kgNext(st, from) {
  for (let i = from + 1; i < KG_SCHRITTE.length; i++) { const z = KG_SCHRITTE[i].z; if (!z || z === st.zweig) return i; }
  return -1;
}
function kgIdx(id) { return KG_SCHRITTE.findIndex((x) => x.id === id); }
function kgBeginne(st, i) { st.i = i; st.seit = G.s.day; st.versuch = 0; }
// Die Einleitung überspringen: weiter mit dem Boten des Königs (am nächsten Tag)
export function kampagneSkip() {
  const st = kampagneState();
  if (!st || st.frei || KG_SCHRITTE[st.i].kap !== 'heim' && KG_SCHRITTE[st.i].kap !== 'land' && KG_SCHRITTE[st.i].kap !== 'recht') return;
  st.introAus = G.s.day;
  for (const k of ['heim', 'land', 'recht']) st.k[k] = true;
  kgBeginne(st, kgIdx('eid'));
  kgSig = '';
}
// Fortschritt: aus der Oberfläche einige Male je Sekunde (renderKampagne)
let kgTickT = 0;
export function kampagneTick(force = false) {
  const st = kampagneState();
  if (!st || !G.started) return;
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (!force && now - kgTickT < 400) return;
  kgTickT = now;
  // Wartende Nachrichten auch nach dem Ende zeigen (Krönung, Abschluss)
  kgZeige();
  if (st.frei) return;
  let x = KG_SCHRITTE[st.i];
  if (!x) { kgFrei(st); return; }
  // Wer die Einleitung liegen lässt, den holt der Bote trotzdem ein
  if (['heim', 'land', 'recht'].includes(x.kap) && G.s.day >= KG_SPAET) { kampagneSkip(); x = KG_SCHRITTE[st.i]; }
  for (let n = 0; n < 6 && x; n++) {
    if (x.bereit && !x.bereit(st)) return;
    if (!st.k[x.kap]) { st.k[x.kap] = true; const k = KG_KAPITEL[x.kap]; if (k.kunde) kgKunde(k.kunde[0], k.kunde[1]); }
    if (x.tick && !x.ok(st)) x.tick(st);
    if (!x.ok(st)) return;
    st.d[x.id] = G.s.day;
    if (x.ab) x.ab(st);
    const j = kgNext(st, st.i);
    if (j < 0) { kgFrei(st); kgSig = ''; return; }
    kgBeginne(st, j);
    x = KG_SCHRITTE[j];
    kgSig = '';
  }
}

// Ziel für die Zeichen am Bildrand und auf den Karten (render.js eventMarks)
G.kampagneZiel = () => {
  const st = kampagneState();
  if (!st || st.frei) return null;
  const x = KG_SCHRITTE[st.i];
  if (!x || !x.ziel || (x.bereit && !x.bereit(st))) return null;
  const z = x.ziel(st);
  return z ? { ...z, label: `Ziel: ${z.name}`, short: z.name } : null;
};
// Siege über Räuber zählen (units.js victorySpoils)
G.kampagneSieg = (type) => {
  const st = kampagneState();
  if (st && (type === 'banditen' || type === 'raubritter')) st.sieg = (st.sieg || 0) + 1;
};

const kgVal = (v, st) => (typeof v === 'function' ? v(st) : v);
let kgSig = '', kgFrage = false;
// Den Kasten des Ratgebers füllen; false: keine kleine Kampagne, dann zeigt der Ratgeber seine ersten Schritte
export function renderKampagne() {
  const el = typeof document !== 'undefined' ? document.getElementById('ratgeber') : null;
  const st = kampagneState();
  if (!el || !st) { if (kgSig) { kgSig = ''; ratgeberNeu(); } return false; }
  kampagneTick();
  const show = G.started && !st.frei && !G.bb && !G.s.captive && !G.s.abroad;
  const x = KG_SCHRITTE[st.i];
  const wartet = !!(x && x.bereit && !x.bereit(st));
  const liste = x ? KG_SCHRITTE.filter((y) => y.kap === x.kap && (!y.z || y.z === st.zweig)) : [];
  const zeilen = liste.map((y) => {
    const done = st.d[y.id] != null, jetzt = y === x;
    const t = jetzt && wartet ? 'Auf Nachricht warten' : kgVal(y.t, st);
    return `<li class="${done ? 'ok' : jetzt ? 'jetzt' : ''}">${sym(done ? 'haken' : y.s)}<div><b>${t}</b>${jetzt ? `<p>${wartet ? y.warte || '' : kgVal(y.x, st)}</p>` : ''}</div></li>`;
  }).join('');
  const key = `${show}|${st.zu}|${st.i}|${wartet}|${kgFrage}|${zeilen}`;
  if (key === kgSig) return true;
  kgSig = key;
  el.hidden = !show;
  if (!show) return true;
  const kapNr = x ? Object.keys(KG_KAPITEL).indexOf(x.kap) : 0;
  const kap = x ? KG_KAPITEL[x.kap] : null;
  const nr = x && x.z === 'j' ? 'V' : KG_ROEM[kapNr] || '';
  const head = `<button type="button" class="rg-head" data-kg="zu" aria-expanded="${!st.zu}">${sym('krone')}<b>${kap ? kap.t : 'Kleine Kampagne'}</b><span class="rg-n">${nr}</span>${sym(st.zu ? 'plus' : 'minus', 'rg-auf')}</button>`;
  if (st.zu) { el.innerHTML = head; el.classList.add('zu'); return true; }
  el.classList.remove('zu');
  const intro = x && ['heim', 'land', 'recht'].includes(x.kap);
  const fuss = intro
    ? (kgFrage ? '<span>Einleitung überspringen?</span><span><button type="button" class="rg-aus" data-kg="ja">Ja</button> · <button type="button" class="rg-aus" data-kg="nein">Nein</button></span>'
      : '<button type="button" class="rg-aus" data-kg="skip">Einleitung überspringen</button><span>Kleine Kampagne</span>')
    : '<span>Kleine Kampagne · 1194</span><span>Hilfe <kbd>H</kbd></span>';
  el.innerHTML = `${head}<ol class="rg-list">${zeilen}</ol><div class="rg-fuss">${fuss}</div>`;
  return true;
}

export function initKampagne() {
  const el = typeof document !== 'undefined' ? document.getElementById('ratgeber') : null;
  if (!el) return;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-kg]');
    if (!b) return;
    const st = kampagneState();
    if (!st) return;
    const a = b.dataset.kg;
    if (a === 'zu') st.zu = !st.zu;
    if (a === 'skip') kgFrage = true;
    if (a === 'nein') kgFrage = false;
    if (a === 'ja') { kgFrage = false; kampagneSkip(); }
    kgSig = '';
    renderKampagne();
  });
}
