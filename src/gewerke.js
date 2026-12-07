// Handwerker nach Gewerk (0.8.52), streng nach dem Stand um 1194. In den Städten arbeitet jedes Handwerk für sich:
// Waffen machen der Schwertfeger (Klingenschmied), der Messerschmied und der Speer- und Axtschmied; Rüstung der
// Sarwürker oder Brünnenmacher (Kettenhemden aus vernieteten Ringen; den Plattner gibt es erst im 14. Jahrhundert), der
// Helmschmied, der Schilter und der Gambesonnäher (Wappner); für den Fernkampf Bogner, Pfeilschnitzer und Armbruster.
// Dazu die Handwerke, die Ware für den Markt machen (wirtschaft.js, RECIPES mit gewerk): Grob- und Hufschmied,
// Nagelschmied, Zimmermann, Schreiner (Kistler; das Wort „Tischler“ ist jünger), Böttcher, Drechsler, Wagner
// (Stellmacher), Schneider, Schuster, Sattler, Töpfer und Goldschmied.
// Welche Handwerker ein Ort hat und wie gut sie sind (1 Meister allein, 2 Meister mit Gesellen, 3 berühmte Werkstatt),
// folgt aus Ortsart und Größe, einem festen Zufall je Ort und Handwerk (aus dem Namen) und den berühmten Orten (Kölner
// Klingen und Goldschmiede, Mailänder Brünnen, Genueser Armbrüste, Limoger Email, Corduanleder aus Córdoba, walisische
// Bogner). Ein Gegenstand braucht sein Gewerk auf seiner Stufe (economy.js); Rüstung mit Helm braucht dazu den
// Helmschmied, Langbogen, Eibenbogen und Armbrust den Pfeilschnitzer (Pfeile und Bolzen), ein Reitpferd ab dem Zelter
// den Sattler. Die eigene Burg rechnet mit Schmiede und Stall (economy.js).

// gruppe: wo es im Laden steht; tage: Arbeitstage für ein Stück der Stufe 1, 2, 3 auf Bestellung (Stufe 0 und 1 liegen
// meist fertig da); ware: was es für den Markt macht (wirtschaft.js RECIPES)
export const GEWERKE = {
  schwertfeger: { name: 'Schwertfeger', text: 'Klingenschmied: schmiedet Schwerter und Falchions, härtet, schleift und fasst sie', gruppe: 'waffen', tage: [0, 1, 2] },
  messerschmied: { name: 'Messerschmied', text: 'Messer und Dolche', gruppe: 'waffen', tage: [0, 0.5, 1] },
  waffenschmied: { name: 'Speer- und Axtschmied', text: 'Speer- und Lanzeneisen, Äxte, Streitkolben und Hämmer', gruppe: 'waffen', tage: [0, 1, 2], ware: 'waffen' },
  sarwuerker: { name: 'Sarwürker', text: 'Brünnenmacher: flicht und vernietet Kettenhemden aus Tausenden Ringen. Plattner gibt es noch nicht', gruppe: 'ruestung', tage: [0, 2, 3.5] },
  helmschmied: { name: 'Helmschmied', text: 'treibt Nasalhelme, Spangenhelme und die neuen Topfhelme aus dem Blech', gruppe: 'ruestung', tage: [0, 1, 1.5] },
  schilter: { name: 'Schilter', text: 'Schildmacher: Holz, Leder und Leim, bemalt mit dem Wappen', gruppe: 'ruestung', tage: [0, 0.5, 1] },
  wappner: { name: 'Gambesonnäher', text: 'Wappner: steppt Gambesons und Waffenröcke', gruppe: 'ruestung', tage: [0, 0.5, 1] },
  bogner: { name: 'Bogner', text: 'Bögen aus Ulme, Esche und Eibe', gruppe: 'fern', tage: [0, 0.5, 1.5] },
  pfeilschnitzer: { name: 'Pfeilschnitzer', text: 'Schäfte, Federn und Eisenspitzen: Pfeile und Armbrustbolzen', gruppe: 'fern', tage: [0, 0.5, 1] },
  armbruster: { name: 'Armbruster', text: 'Armbrüste mit Säule aus Holz und Bogen aus Horn oder Holz', gruppe: 'fern', tage: [0, 1.5, 2] },
  grobschmied: { name: 'Grob- und Hufschmied', text: 'Werkzeug, Hufeisen und Beschläge; auf dem Dorf auch Messer, Speer und Beil', gruppe: 'eisen', ware: 'werkzeug' },
  nagelschmied: { name: 'Nagelschmied', text: 'Nägel für Zimmerleute, Schreiner und Hufschmiede', gruppe: 'eisen', ware: 'naegel' },
  zimmermann: { name: 'Zimmermann', text: 'Fachwerk, Dachstühle, Bauholz; macht auch einfache Holzschilde', gruppe: 'holz', ware: 'balken' },
  schreiner: { name: 'Schreiner', text: 'Kistler: Truhen, Tische und Bänke', gruppe: 'holz', ware: 'truhen' },
  boettcher: { name: 'Böttcher', text: 'Fässer und Bottiche für Wein, Bier, Hering und Salz', gruppe: 'holz', ware: 'faesser' },
  drechsler: { name: 'Drechsler', text: 'Schüsseln, Becher und Löffel von der Drehbank', gruppe: 'holz', ware: 'holzgeschirr' },
  wagner: { name: 'Wagner', text: 'Stellmacher: Räder, Karren und Wagen', gruppe: 'holz', ware: 'raeder' },
  schneider: { name: 'Schneider', text: 'Kleider aus Wolle und Leinen; näht auch einfache Gambesons', gruppe: 'stoff', ware: 'kleider' },
  schuster: { name: 'Schuster', text: 'Schuhe und Stiefel', gruppe: 'stoff', ware: 'schuhe' },
  sattler: { name: 'Sattler', text: 'Sättel, Zaumzeug und Lederkoller', gruppe: 'stoff', ware: 'saettel', tage: [0, 0.5, 1] },
  toepfer: { name: 'Töpfer', text: 'Töpfe, Krüge und Kacheln; den Ton gräbt er selbst', gruppe: 'stoff', ware: 'toepferware' },
  goldschmied: { name: 'Goldschmied', text: 'Schmuck, Kelche und Silbergerät', gruppe: 'stoff', ware: 'schmuck' },
};
export const GEWERK_IDS = Object.keys(GEWERKE);
export const GEWERK_STUFE = ['', 'Meister allein', 'Meister mit Gesellen', 'berühmte Werkstatt'];
export const GEWERK_GRUPPE = { waffen: 'Waffen', ruestung: 'Rüstung und Schilde', fern: 'Bogen und Armbrust', eisen: 'Eisen', holz: 'Holz', stoff: 'Leder, Tuch, Ton und Silber' };

// Wer einen Gegenstand macht: das erste ist sein Gewerk; die übrigen machen es nur in schlichter Art (bis Stufe 1).
// 'haus': selbst gemacht (Knüppel, Schleuder) oder im Haus genäht (einfacher Gambeson). Pferde: Pferdezucht (economy.js)
export const ITEM_GEWERK = {
  knueppel: ['haus'], schleuder: ['haus'],
  dolch: ['messerschmied', 'grobschmied'],
  kurzschwert: ['schwertfeger'], langschwert: ['schwertfeger'], falchion: ['schwertfeger'], ritterschwert: ['schwertfeger'],
  speer: ['waffenschmied', 'grobschmied'], wurfspeer: ['waffenschmied', 'grobschmied'], beil: ['waffenschmied', 'grobschmied'],
  lanze: ['waffenschmied'], streitaxt: ['waffenschmied'], daenenaxt: ['waffenschmied'], streitkolben: ['waffenschmied'], kriegshammer: ['waffenschmied'],
  kurzbogen: ['bogner'], langbogen: ['bogner'], eibenbogen: ['bogner'], armbrust: ['armbruster'],
  gambeson: ['wappner', 'schneider', 'haus'], lederwams: ['sattler'],
  kettenhemd: ['sarwuerker'], schuppenpanzer: ['sarwuerker'], kettenruestung: ['sarwuerker'],
  holzschild: ['schilter', 'zimmermann'], rundschild: ['schilter', 'zimmermann'], drachenschild: ['schilter'], wappenschild: ['schilter'], pavese: ['schilter'],
};
// Was ein zweites Handwerk beisteuert: Helm zur Rüstung, Pfeile oder Bolzen zum Bogen, Sattel und Zaumzeug zum Reitpferd.
// Es muss mindestens eine Stufe unter dem Gegenstand arbeiten (Stufe 2 braucht 1, Stufe 3 braucht 2).
export const ITEM_HELFER = {
  kettenhemd: 'helmschmied', schuppenpanzer: 'helmschmied', kettenruestung: 'helmschmied',
  langbogen: 'pfeilschnitzer', eibenbogen: 'pfeilschnitzer', armbrust: 'pfeilschnitzer',
  zelter: 'sattler', renner: 'sattler', schlachtross: 'sattler', kastilier: 'sattler',
};
export const HELFER_WAS = { helmschmied: 'den Helm', pfeilschnitzer: 'Pfeile und Bolzen', sattler: 'Sattel und Zaumzeug' };

// ---------------------------------------------------------------- Wer wo arbeitet
function gwHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// Städte nach Größe (cityR aus data.js: bis 11 klein, 12–14 mittel, ab 15 groß)
function gwStadt(g) {
  return {
    grobschmied: g, nagelschmied: g, zimmermann: g, schreiner: g, boettcher: g, drechsler: g, wagner: g, schneider: g, schuster: g,
    sattler: g, toepfer: g, goldschmied: g - 1, messerschmied: g, schwertfeger: g, waffenschmied: g, schilter: g, wappner: g,
    sarwuerker: g >= 2 ? g : 0, helmschmied: g - 1, armbruster: g >= 2 ? g : 0, bogner: Math.max(1, g - 1), pfeilschnitzer: g,
  };
}
const GW_ART = {
  markt: { grobschmied: 2, nagelschmied: 1, zimmermann: 1, schreiner: 1, boettcher: 1, drechsler: 1, wagner: 1, schneider: 1, schuster: 1, sattler: 2, toepfer: 1,
    messerschmied: 1, schwertfeger: 2, waffenschmied: 2, schilter: 2, wappner: 1, bogner: 1, pfeilschnitzer: 1, sarwuerker: 1, helmschmied: 1 },
  // Die Burgschmiede eines großen Herrn: Waffen, Brünnen und Schilde für sein Aufgebot
  burg: { grobschmied: 2, zimmermann: 1, waffenschmied: 3, schwertfeger: 3, sarwuerker: 3, helmschmied: 2, schilter: 3, wappner: 2, sattler: 2, armbruster: 2, pfeilschnitzer: 2, bogner: 1 },
  // Hallen der Häuptlinge im Norden und Westen: Äxte, Bögen, Rundschilde
  halle: { grobschmied: 2, zimmermann: 1, waffenschmied: 3, bogner: 2, pfeilschnitzer: 2, schilter: 1, wappner: 1, sattler: 1 },
  dorf: { grobschmied: 1, zimmermann: 1, bogner: 1 },
  abtei: { grobschmied: 1, zimmermann: 1, schneider: 1, schuster: 1, sattler: 1, drechsler: 1 },
  // Waldlager: die besten Bogner und Pfeilschnitzer, sonst das Nötigste
  lager: { bogner: 3, pfeilschnitzer: 3, grobschmied: 1, sattler: 1, waffenschmied: 1 },
};
// Mancher Dorf- und Klosterhandwerker ist nur an manchen Orten da (Anteil in Hundertsteln)
const GW_MANCHMAL = {
  dorf: { toepfer: 50, drechsler: 35, wagner: 25, schuster: 25, boettcher: 20, nagelschmied: 15 },
  abtei: { toepfer: 40, boettcher: 50, goldschmied: 25 },
};
// Armbrüste sind um 1194 auf dem Festland, in England und im Süden verbreitet, kaum in Wales, Irland, Schottland, im Norden und Osten
const GW_OHNE_ARMBRUST = new Set(['wa', 'ir', 'sc', 'no', 'se', 'pr', 'pl', 'hu']);
// Berühmte Werkstätten um 1194
const GW_BERUEHMT = {
  koeln: { schwertfeger: 3, goldschmied: 3 },               // Kölner Klingen; der Dreikönigenschrein entsteht gerade
  mailand: { sarwuerker: 3, helmschmied: 3, schwertfeger: 3 },
  genua: { armbruster: 3, pfeilschnitzer: 3 },              // Genueser Armbrustschützen dienen schon im Dritten Kreuzzug
  limoges: { goldschmied: 3 },                             // Grubenschmelz-Email aus Limoges
  london: { goldschmied: 3 }, paris: { goldschmied: 3 },
  cordoba: { schuster: 3, sattler: 3 },                    // Corduanleder
};
const gwCache = new WeakMap();
// { gewerk: Stufe } für einen Ort der Welt (die eigene Burg rechnet economy.js aus Schmiede und Stall)
export function gewerkeAt(s) {
  if (!s) return {};
  let w = gwCache.get(s);
  if (w) return w;
  w = {};
  const basis = s.type === 'stadt' ? gwStadt((s.cityR || 13) >= 15 ? 3 : (s.cityR || 13) >= 12 ? 2 : 1) : GW_ART[s.type] || {};
  for (const [g, n] of Object.entries(basis)) {
    if (n < 1) continue;
    // fester Zufall je Ort und Handwerk: mal ein schwächerer, mal ein besserer Meister (der Handwerker selbst bleibt)
    const r = gwHash(`${s.id}:${g}`) % 100;
    w[g] = Math.max(1, Math.min(3, s.type === 'lager' ? n : n + (r < 22 ? -1 : r >= 88 ? 1 : 0)));
  }
  for (const [g, p] of Object.entries(GW_MANCHMAL[s.type] || {})) if (!w[g] && gwHash(`${s.id}/${g}`) % 100 < p) w[g] = 1;
  if (GW_OHNE_ARMBRUST.has(s.realm)) delete w.armbruster;
  if (s.realm === 'wa' && w.bogner) w.bogner = Math.max(w.bogner, s.type === 'stadt' || s.type === 'burg' ? 3 : 2);
  if (s.realm === 'it' && w.armbruster) w.armbruster = Math.min(3, w.armbruster + 1);
  for (const [g, n] of Object.entries(GW_BERUEHMT[s.id] || {})) w[g] = Math.max(w[g] || 0, n);
  gwCache.set(s, w);
  return w;
}
