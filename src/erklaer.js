// Erklärungen: ein Lexikon der Spielbegriffe und eine gemeinsame Sprechblase für alles, was etwas erklärt.
// Quellen der Blase: data-tip="<Begriff>" (aus dem Lexikon, manche mit den Zahlen von jetzt), data-tipt/data-tipx
// (Überschrift und Text direkt am Element) oder ein gewöhnliches title-Attribut, das beim Überfahren übernommen wird,
// damit alle Hinweise gleich aussehen und schneller erscheinen.
// Maus: nach kurzer Pause, weg beim Verlassen oder Klicken. Tastatur: beim Fokus (nur sichtbarer Fokus). Finger:
// Tippen auf einen erklärten Begriff (.begriff) oder einen Wert der Kopfleiste schaltet die Blase ein und aus.
import { G, homeName } from './state.js';
import { sym } from './symbole.js';
import { spTausend } from './sprache.js';
import { dailyBalance, partyCap, cargoCap, foodNeed, foodStock } from './castle.js';
import { partyMembers } from './units.js';
import { cargoUsed } from './economy.js';
import { ALLY_AT, HOSTILE_AT } from './politics.js';
import { SIEGE_RENOWN } from './holdings.js';
import { DAY_LEN } from './data.js';
import { MEN_PER_RATION } from './reliquien.js';

const tipFmt = (n) => spTausend(n);
const tipPlus = (n) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${tipFmt(Math.abs(n))}`;
const escT = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Tagesbilanz als kleine Liste (Gold in der Kopfleiste, Lexikon)
function tipBilanz() {
  let b;
  try { b = dailyBalance(); } catch (e) { return ''; }
  if (!b) return '';
  const inc = b.income.reduce((a, [, v]) => a + v, 0);
  const out = b.costs.reduce((a, [, v]) => a + v, 0) + (b.taxDay || 0) + (b.food && b.food.short ? b.food.short * 3 : 0);
  const rows = [...b.income.filter(([, v]) => v).map(([l, v]) => `<li><span>${escT(l)}</span><b class="pos">+${tipFmt(v)}</b></li>`),
    ...b.costs.filter(([, v]) => v).map(([l, v]) => `<li><span>${escT(l)}</span><b class="neg">−${tipFmt(v)}</b></li>`)];
  if (b.taxDay) rows.push(`<li><span>Abgabe an den Vogt</span><b class="neg">−${tipFmt(b.taxDay)}</b></li>`);
  if (b.food && b.food.short) rows.push(`<li><span>Zugekaufte Rationen</span><b class="neg">−${tipFmt(b.food.short * 3)}</b></li>`);
  return `<p class="tip-sum">Jeden Tag: <b class="${inc - out >= 0 ? 'pos' : 'neg'}">${tipPlus(inc - out)} Gold</b></p>${rows.length ? `<ul class="tip-list">${rows.join('')}</ul>` : ''}`;
}

// Das Lexikon: t = Überschrift, s = Symbol, x = Erklärung (Text oder Funktion für Zahlen von jetzt)
export const LEX = {
  gold: { t: 'Gold', s: 'gold', x: () => `<p>Dein Geld. Du verdienst es mit Aufträgen, Handel, Beute und den Abgaben deiner Burg und Grafschaften. Sold, Bauten und Zukäufe kosten es.</p>${G.s ? tipBilanz() : ''}` },
  ruhm: { t: 'Ruhm', s: 'ruhm', x: () => `<p>Wie bekannt dein Name ist. Aufträge, Siege, Turniere und große Taten bringen Ruhm. Ab ${SIEGE_RENOWN} Ruhm folgen dir Söldner vor eine Burgmauer (Aufgebot), und die höheren Burgstufen verlangen Ruhm.</p>` },
  leben: { t: 'Lebenskraft (LP)', s: 'leben', x: () => `<p>Deine Lebenspunkte, jetzt und höchstens. Sinken sie auf null, bringen dich Bauern nach Hause: Du verlierst ein Fünftel deines Goldes und die Hälfte der Ladung.</p><p>Heilen: außerhalb des Kampfes von selbst, mit einem Hospiz in deiner Burg rasch (es schickt auch einen Feldscher mit), und eine Nacht im Gasthaus heilt ganz. Höhere Stufe und bessere Rüstung helfen.</p>` },
  gefolge: { t: 'Gefolge im Feld', s: 'gefolge', x: () => {
    const n = G.s ? partyMembers().length : 0, cap = G.s ? partyCap() : 2;
    return `<p>Gefährten, die mit dir ziehen: ${n} von ${cap} Plätzen. Mehr Plätze bringen die <b>Kaserne</b> (+2 je Stufe) und die <b>Festung</b> (+2). Wer keinen Platz hat, wartet in der Garnison.</p><p>Gefährten findest du im Rittersaal, im Waldlager und als Söldner in Orten.</p>`;
  } },
  ladung: { t: 'Ladung', s: 'ladung', x: () => {
    const u = G.s ? cargoUsed() : 0, cap = G.s ? cargoCap() : 20;
    return `<p>Waren, die du mitträgst: ${u} von ${cap}. Tragkraft: 20, der <b>Stall</b> +20 je Stufe, jeder Gefährte im Feld +4, je drei Mann Truppen +1 (Tross), ein eigener <b>Karren</b> +30 und ein <b>Planwagen</b> +70 (beim Stellmacher auf dem Markt; sie machen den Zug langsamer und kosten Futter).</p><p>In deiner Burg lädst du ins Burglager um, auf dem Markt kaufst und verkaufst du.</p>`;
  } },
  datum: { t: 'Tag und Jahreszeit', s: 'sonne', x: `<p>Ein Spieltag dauert ${DAY_LEN / 60} Minuten. Die Jahreszeit bestimmt Ernte, Preise und Wetter: Getreide wird im Herbst geerntet, im Winter ruht vieles. Mit dem <b>Zeitraffer</b> (T) vergeht die Zeit auf Reisen viermal so schnell.</p>` },
  uhr: { t: 'Uhrzeit', s: 'uhr', x: '<p>Die Stunde des Tages. Nachts ist es dunkel, und die Leute sind in ihren Häusern.</p>' },
  ausgeruht: { t: 'Ausgeruht', s: 'sonne', x: '<p>Nach einer Nacht im Gasthaus bis zum Abend: +10 % Angriff und Abwehr, +15 % Erfahrung für dich und dein Gefolge.</p>' },
  ansehen: { t: 'Ansehen', s: 'politik', x: `<p>Wie eine Partei (Sachsen, Normannen, Kirche, Gilde, Waldleute …) über dich denkt, von −100 bis +100. Aufträge und Hilfe heben es, Angriffe auf ihre Leute senken es; wer einer Partei hilft, verärgert oft ihre Rivalen.</p><p>Ab <b>+${ALLY_AT}</b> verbündet: Hilfe im Kampf und Vorteile. Ab <b>${HOSTILE_AT}</b> feindlich: Ihre Leute greifen dich an, ihre Burgen ziehen gegen dich.</p>` },
  verbuendet: { t: 'Verbündet', s: 'haken', x: `<p>Ansehen ab +${ALLY_AT}. Ihre Trupps kommen dir im Kampf zu Hilfe, und die Partei gewährt dir Vorteile, etwa Handelsanteile der Gilde.</p>` },
  freundlich: { t: 'Freundlich', s: 'haken', x: '<p>Ansehen ab +20. Man begegnet dir offen und gibt dir gern Aufträge.</p>' },
  neutral: { t: 'Neutral', s: 'minus', x: '<p>Ansehen um null: Man kennt dich kaum. Aufträge heben es.</p>' },
  misstrauisch: { t: 'Misstrauisch', s: 'warnung', x: `<p>Ansehen unter −5. Noch kein Feind, aber ab ${HOSTILE_AT} wird die Partei feindlich.</p>` },
  feindlich: { t: 'Feindlich', s: 'angriff', x: `<p>Ansehen ${HOSTILE_AT} oder schlechter. Ihre Leute greifen dich an, schließen sich deinen Gegnern an und ziehen gegen deine Burg. Aufträge ihrer Rivalen und Geschenke bessern das langsam.</p>` },
  stufe: { t: 'Stufe', s: 'stufe', x: '<p>Wie erfahren jemand ist, von 1 bis 12. Jede Stufe hebt Lebenskraft und Angriff um 8 % und die Abwehr um 5 % des Grundwerts. Stufen gewinnt man mit Erfahrung (EP).</p>' },
  ep: { t: 'Erfahrung (EP)', s: 'erfahrung', x: '<p>Erfahrungspunkte aus Kämpfen und Aufträgen. Sind genug beisammen (40 + 30 je Stufe), steigt die Stufe. Ausgeruht gibt es 15 % mehr.</p>' },
  angriff: { t: 'Angriff', s: 'schwert', x: '<p>Wie hart ein Schlag oder Schuss trifft: Grundwert der Klasse, mit der Stufe wachsend, plus die Waffe. Gegen gute Rüstung hilft eine Waffe mit Durchschlag („gegen Rüstung“).</p>' },
  schutz: { t: 'Schutz', s: 'schild', x: '<p>Wie viel Schaden abgefangen wird: Grundwert der Klasse plus Rüstung und Schild. Ein Schild fängt Treffer von vorn manchmal ganz ab; schwere Rüstung macht langsamer.</p>' },
  reichweite: { t: 'Reichweite', s: 'bogen', x: '<p>Wie weit eine Waffe reicht, in Feldern. Bögen und Armbrüste schießen von fern; Spieße und Lanzen reichen weiter als ein Schwert.</p>' },
  tempo: { t: 'Tempo', s: 'stiefel', x: '<p>Wie schnell jemand geht. Pferde machen schneller, schwere Rüstung und große Schilde langsamer.</p>' },
  sold: { t: 'Sold', s: 'gold', x: '<p>Was Gefährten und Truppen jeden Tag kosten. Er wird jeden Morgen vom Gold abgezogen; fehlt das Gold, laufen Truppen davon.</p>' },
  ration: { t: 'Ration', s: 'getreide', x: () => `<p>Essen für einen Tag: Brot, Fleisch, Hering oder Stockfisch. Auf der Burg isst jeder Kopf eine Ration am Tag aus dem Burglager${G.s ? ` (jetzt ${foodNeed()} am Tag, ${foodStock()} im Lager)` : ''}. Im Feld essen je ${MEN_PER_RATION} Mann Truppen eine Ration aus deiner Ladung.</p><p>Fehlt etwas, wird für 3 Gold je Ration zugekauft; im Feld droht Hunger.</p>` },
  burglager: { t: 'Burglager', s: 'fass', x: '<p>Die Vorräte deiner Burg: Holz und Stein für den Bau, Getreide und Fleisch für die Küche, Waren zum Verkaufen. Felder, Holzfäller, Steinbruch und Schafzucht füllen es jeden Tag.</p>' },
  tagesbilanz: { t: 'Tagesbilanz', s: 'tafel', x: () => `<p>Was jeden Morgen hereinkommt und hinausgeht.</p>${G.s ? tipBilanz() : ''}` },
  verteidigung: { t: 'Verteidigung', s: 'turm', x: '<p>Wie gut eine Burg einem Angriff standhält: Mauern, Türme, Tor, Graben und Besatzung zählen. Ein geschlossenes Tor gibt +10, kostet aber das Marktgeld.</p>' },
  garnison: { t: 'Garnison', s: 'burg', x: '<p>Die Besatzung deiner Burg. Gefährten in der Garnison ziehen nicht mit, verteidigen aber die Burg, und du kannst sie auf Reisen schicken. Ins Gefolge holst du sie in der Burg.</p>' },
  kastellan: { t: 'Kastellan', s: 'schluessel', x: '<p>Ein Gefährte, der eine eroberte Burg für dich führt. Du gibst ihm eine Vorgabe (ausgewogen, ausbauen, Holz, Verteidigung). Ohne Kastellan führt ein gedungener Burgvogt, schlechter und gegen Lohn.</p>' },
  grafschaft: { t: 'Grafschaft', s: 'ort', x: '<p>Ein Landstrich mit einer Burg als Sitz. Wer die Burg hält, bekommt die Abgaben der Orte. Grafschaften wechseln den Herrn, wenn ihre Burg fällt.</p>' },
  strassen: { t: 'Straßen ausbauen', s: 'ort', x: '<p>In deinen eigenen Grafschaften baust du die Straßen in drei Stufen aus (Karte → Grafschaften): ausgebesserte Wege, Kieswege mit Gräben, Steinstraßen mit Brücken. Das kostet Gold und Holz und Stein aus dem Burglager.</p><p>Danach kommen deine Leute auf den Straßen dort 10, 20 oder 35 % schneller voran, Wegelagerer finden seltener Gelegenheit, und Reisende zahlen Wegegeld. Der Unterhalt geht täglich ab; ohne ihn verfallen die Straßen.</p><p>Jede fertige Ausbaustufe legt auch neue Verbindungen an: Die Orte mit den wenigsten Straßen bekommen eine zum nächsten Nachbarn, in dessen Richtung noch keine führt.</p><p>Je Ort (Reiter „Wege“ in der Ortstafel und auf deiner Burg) baust du selbst neue Straßen zu Nachbarorten und richtest die Wege rund um den Ort her. Den Belag sieht man dort: Kies, dann Steinpflaster.</p>' },
  handwerker: { t: 'Handwerker', s: 'ort', x: '<p>Um 1194 arbeitet in den Städten jedes Handwerk für sich. Schwerter macht der <b>Schwertfeger</b>, Speere, Äxte und Kolben der <b>Speer- und Axtschmied</b>, Kettenhemden der <b>Sarwürker</b> (Brünnenmacher; Plattenharnische gibt es noch nicht), den Helm dazu der <b>Helmschmied</b>, Schilde der <b>Schilter</b>, Gambesons der <b>Gambesonnäher</b>; Bögen der <b>Bogner</b>, Pfeile und Bolzen der <b>Pfeilschnitzer</b>, Armbrüste der <b>Armbruster</b>, Sättel der <b>Sattler</b>.</p><p>Jeder arbeitet als Meister allein (★), mit Gesellen (★★) oder als berühmte Werkstatt (★★★). Ein Stück braucht sein Handwerk auf seiner Stufe; Rüstung mit Helm braucht dazu den Helmschmied, gute Bögen und Armbrüste den Pfeilschnitzer, ein Reitpferd ab dem Zelter den Sattler. Auf dem Dorf macht der Grob- und Hufschmied Messer, Speer und Beil. Berühmt sind Kölner Klingen, Mailänder Brünnen, Genueser Armbrüste und das Goldschmiedewerk aus Limoges.</p><p>Andere Handwerker machen Ware für den Markt: Werkzeug und Hufeisen, Nägel, Bauholz, Truhen, Fässer, Schüsseln, Räder, Kleider, Schuhe, Sättel, Töpferware und Schmuck. Du kannst sie auch als eigenen Betrieb führen.</p>' },
  stimmung: { t: 'Stimmung deiner Leute', s: 'ort', x: '<p>Wie zufrieden die Bauern, Pächter und Bürger deiner Burg und deiner Grafschaften sind (0 bis 100, Reiter „Leute“ der Burg). Sie strebt Tag für Tag einem Wert zu, der von deinen Lasten abhängt: <b>Abgaben</b> (mild, üblich, hart, drückend) bringen Gold, der <b>Frondienst</b> auf dem Herrenland bringt Korn, Holz und Waren. Hunger, Überfälle und ein Herr, der sich nie blicken lässt, drücken die Stimmung; Schutz durch eine Burg, Besuche, Feste, Stiftungen und ein beliebter Kastellan heben sie. Wer ihre Dörfer plündert oder Bewohner erschlägt, weckt Groll, der lange nachwirkt.</p><p><b>Fleiß:</b> Zufriedene Leute arbeiten bis zu einem Fünftel mehr, aufgebrachte fast ein Drittel weniger, auch für die Märkte ihrer Orte. Bleibt die Stimmung mehrere Tage unter 20, kommt es zum <b>Aufstand</b>: Abgaben und Frondienst bleiben aus, ein Bauernhaufen zieht bewaffnet um sein Dorf. Du kannst ihn niederschlagen (Ruhe für eine Weile, Groll bleibt), nachgeben (milde Lasten) oder die Leute mit Korn und Silber beschwichtigen.</p>' },
  betrieb: { t: 'Eigener Betrieb', s: 'ort', x: '<p>Eine Werkstatt in einer Stadt oder auf einem Markt, in der ein Meister für dich arbeitet (Reiter „Betriebe“): Bäcker, Brauer, Gerber, Weber und was der Ort sonst kann. Er kauft die Rohstoffe auf dem Markt oder nimmt, was du anlieferst, auch aus dem Burglager, und verkauft seine Ware am Ort, solange sie dort genug bringt.</p><p>Billige Rohstoffe vom eigenen Land machen den meisten Gewinn. Mit Gesellen macht er mehr Ware aus denselben Rohstoffen. Lohn geht täglich ab, sonntags schickt er seine Rechnung.</p>' },
  banner: { t: 'Banner', s: 'banner', x: '<p>Eine Truppe unter einem Bannerführer, bis zu zehn Banner. In der Feldschlacht befiehlst du jedem Banner Formation und Verhalten. Speere und Lanzen halten Reiter auf, ein Ansturm in Flanke oder Rücken trifft hart, Schützen brauchen Deckung.</p>' },
  moral: { t: 'Moral', s: 'banner', x: '<p>Der Mut einer Truppe. Verluste, Hunger, fehlender Sold und ein gefallener Herr senken sie, Siege, Kaplan und Reliquien heben sie. Bricht die Moral, flieht das Banner.</p>' },
  befehl: { t: 'Befehl an das Gefolge', s: 'folgen', x: '<p><b>Folgen</b>: Die Gefährten gehen mit dir und schützen dich: Sie kämpfen gegen den, der dir zu nahe kommt, den du selbst angreifst oder der sie angreift; Schützen schießen von ihrem Platz aus. Weiter entfernten Feinden setzen sie nicht nach. <b>Halten</b>: Sie bleiben, wo sie stehen. <b>Angriff</b>: Sie schwärmen aus und greifen jeden Feind in der Nähe an. <b>Rückzug</b>: Sie greifen niemanden an und wehren sich nur; ist deine Burg nah, ziehen sie sich in ihren Hof zurück (bei geschlossenem Tor durch die Pforte). Umschalten mit F oder direkt mit 1, 2, 3, 9. Ein Rechtsklick ins Feld schickt Gefolge und Truppen dorthin, wo sie den Platz halten.</p>' },
  zeitraffer: { t: 'Zeitraffer', s: 'zeitraffer', x: '<p>Die Zeit vergeht viermal so schnell, praktisch auf langen Wegen. Im Kampf geht es nicht; im Mehrspieler bestimmt der Gastgeber.</p>' },
  treueid: { t: 'Treueid', s: 'krone', x: '<p>Du schwörst einer Kriegspartei die Treue. Deine Grafschaften zählen dann für sie, ihre Feinde ziehen auch gegen dich, und du kannst ihr Heerfolge leisten.</p>' },
  heerfolge: { t: 'Heerfolge', s: 'truppen', x: '<p>Wer einem Herrscher den Treueid schwört, schuldet ihm Heerfolge. Ruft er den <b>Heerbann</b>, schicken seine Vasallen einen Teil ihrer Hausmacht für 40 Tage zu seinen Heerführern. Auch du bekommst dann eine Ladung: Tritt mit genug Männern bei seinem Heerführer an oder zahle Schildgeld. Wer dreimal ausbleibt, verliert die Huld seines Herrn.</p><p>Bist du selbst Lehnsherr, kannst du deine Vasallen aufbieten: Ihre Männer stehen 40 Tage ohne Sold in deinen Bannern. Freiwillig kannst du deiner Seite auch Söldner und Gold schicken (Politik).</p>' },
  fehde: { t: 'Fehde', s: 'angriff', x: '<p>Ein erklärter Streit mit einem Herrn oder Mitspieler. In der Fehde darf man einander überfallen und belagern, ohne den Frieden zu brechen, solange kein Landfrieden gilt.</p>' },
  kronkasse: { t: 'Kronkasse', s: 'gold', x: '<p>Der Schatz eines Herrschers. Hinein fließen die Abgaben seines Kronguts (die Orte, die er selbst hält), der <b>Lehnszins</b> seiner Vasallen (ein Achtel ihres Einkommens) und Zölle. Hinaus geht der Sold für die Leute seiner drei Heerführer und das Handgeld für neue. Ist die Kasse leer, wirbt niemand mehr, und Unbezahlte laufen fort.</p>' },
  haeuser: { t: 'Häuser der Herren', s: 'krone', x: '<p>Die Herren treiben ihre eigene Politik. In einer <b>Fehde</b> ziehen sie mit einem Teil ihrer Hausmacht gegen Burgen und Orte des Gegners; Verwandte, Verbündete und Vasallen ziehen mit. Wer siegt, nimmt den Ort samt Burgbezirk; fällt der Sitz, beugt der Unterlegene das Knie und wird Vasall des Siegers (<b>Afterlehen</b>: er zahlt ihm Zins statt dem König).</p><p>Stirbt ein Vasall oder sein Lehnsherr, muss der Erbe neu <b>huldigen</b>; ein starker oder grollender Erbe verweigert es und hält sein Land fortan frei. Häuser verbinden sich durch <b>Heiraten</b>: Die ersten Jahre einer Ehe bringen sicheren Frieden zwischen den Häusern, später kann auch unter Schwägern ein Erbstreit ausbrechen. Stirbt ein Herr ohne Erben, fällt sein Land an ein verschwägertes Haus, an seinen Lehnsherrn oder heim an die Krone, die es neu vergibt. Bist du mit dem Haus verschwägert, kannst du selbst erben; hast du deinem Herrscher treu Heerfolge geleistet, belehnt er dich vielleicht mit einem heimgefallenen Lehen.</p><p>Wer seinem Herrscher oft die Heerfolge verweigert, erhebt sich vielleicht in einem <b>Aufstand</b>, besonders wenn die Kronkasse leer ist. Der Herrscher ruft den Heerbann gegen ihn. Siegt der Rebell, huldigt er dem Gegenkönig, und sein Land wechselt die Seite. Nimmt ein Heer der Gegenseite den Sitz eines Grafen, ist er <b>vertrieben</b>: Holt seine Partei die Burg zurück, bekommt er sie wieder; sonst unterwirft er sich mit der Zeit den neuen Herren und empfängt sie als Lehen.</p><p><b>Rat der Herren:</b> Jeder Graf wägt alle paar Tage ab, wie es um ihn steht: eigene Macht, Freunde, feindliche Nachbarn, Schatz. Danach rüstet er, verstärkt seine Mauern, sucht Verbündete oder Schutz, sagt eine Fehde an, wo sie sich lohnt, oder schließt Frieden; der Unterlegene zahlt Sühne oder tritt einen Ort ab. Was er vorhat, steht bei seinem Haus. Wer in Not ist und dir nicht grollt, schickt dir vielleicht einen Boten und bittet um <b>Beistand</b> gegen Gold (Herren und Lehen).</p>' },
  hausmacht: { t: 'Hausmacht', s: 'truppen', x: '<p>Die Bewaffneten, die ein Herr aus seinem eigenen Land besoldet. Wie viele es sind, hängt an seinem Einkommen: Ein kleiner Herr hält ein paar Dutzend Mann, ein großer Graf mehr. Auf einem Heerzug kostet jeder Mann zusätzlich Verpflegung, unterwegs bleiben Leute zurück (im Winter mehr), und wer einen Schatz hat, nimmt Söldner dazu. Mehr Land, Heirat und Bündnisse machen einen Herrn stärker.</p>' },
  landfrieden: { t: 'Landfrieden', s: 'kirche', x: '<p>Ein König verbietet für 40 bis 80 Tage jede Fehde in seinem Land. Wer trotzdem angreift oder belagert, verliert Ansehen beim König; nach drei Brüchen erklärt er den Krieg.</p>' },
  aufgebot: { t: 'Aufgebot', s: 'truppen', x: `<p>Söldner, die du vor einer feindlichen Burg zusammenrufst (ab ${SIEGE_RENOWN} Ruhm): 12, 20 oder 30 Mann mit Trebuchet, dazu dein Gefolge. Fällt die Burg, gehört dir die Grafschaft.</p>` },
  bresche: { t: 'Bresche', s: 'hammer', x: '<p>Ein Loch in der Mauer, von Blide oder Ramme geschlagen. Durch die Bresche stürmen die Angreifer; die Verteidiger versuchen sie zu halten.</p>' },
  vorrat: { t: 'Vorrat', s: 'fass', x: '<p>Wie viel der Ort davon hat. Ist wenig da, steigt der Preis; viel davon macht es billig.</p>' },
  kauf: { t: 'Kaufpreis', s: 'gold', x: '<p>So viel zahlst du für ein Stück. Was ein Ort selbst erzeugt, ist hier billig.</p>' },
  verkauf: { t: 'Verkaufspreis', s: 'gold', x: '<p>So viel bekommst du für ein Stück. Wo eine Ware gefragt ist (Zeichen „gefragt“), zahlt man mehr.</p>' },
  wert: { t: 'Wert', s: 'gold', x: '<p>Was die Ware zum gewöhnlichen Preis wert ist (Grundpreis mal Menge). Auf dem Markt bekommst du je nach Angebot und Nachfrage mehr oder weniger.</p>' },
  ladungSp: { t: 'In deiner Ladung', s: 'ladung', x: '<p>Wie viel du davon mitträgst. Die Tragkraft steht oben in der Kopfleiste.</p>' },
  lagerSp: { t: 'Im Burglager', s: 'fass', x: '<p>Wie viel davon in deinem Burglager liegt. Von hier aus kannst du es direkt verkaufen; was die Burg selbst braucht, bleibt zurück.</p>' },
};

// Ein erklärter Begriff im Fließtext: punktiert unterstrichen, Blase beim Überfahren oder Antippen
export function begriff(text, key) {
  return `<span class="begriff" data-tip="${key}" tabindex="0">${text}</span>`;
}
// Nur die Attribute, für Knöpfe, Zellen und Chips
export function tipAttr(key) { return ` data-tip="${key}"`; }
export function tipText(title, text) { return ` data-tipt="${escT(title)}" data-tipx="${escT(text)}"`; }

let tipEl = null, tipCur = null, tipTimer = 0, tipPinned = false;

function tipContent(el) {
  const html = tipInhalt(el);
  // W37: Gesperrt in der Lehrzeit (ui.js fokusLeisten): der Grund unter der Erklärung
  return html && el.dataset.sperre ? `${html}<p class="tip-sperre">${escT(el.dataset.sperre)}</p>` : html;
}
function tipInhalt(el) {
  const key = el.dataset.tip;
  if (key && LEX[key]) {
    const e = LEX[key];
    const x = typeof e.x === 'function' ? e.x() : e.x;
    return `<header>${e.s ? sym(e.s) : ''}<b>${escT(e.t)}</b>${el.dataset.tipk ? `<kbd>${escT(el.dataset.tipk)}</kbd>` : ''}</header>${x}`;
  }
  const t = el.dataset.tipt || '', x = el.dataset.tipx || '';
  if (!t && !x) return '';
  const s = el.dataset.tips;
  return `${t ? `<header>${s ? sym(s) : ''}<b>${escT(t)}</b>${el.dataset.tipk ? `<kbd>${escT(el.dataset.tipk)}</kbd>` : ''}</header>` : ''}${x ? `<p>${escT(x)}</p>` : ''}`;
}

// Ein natives title wird übernommen (sonst erscheinen zwei Blasen); ohne Text am Element bleibt es als Name erhalten
function tipAdopt(el) {
  const t = el.getAttribute('title');
  if (!t) return;
  el.removeAttribute('title');
  if (!el.dataset.tipx && !el.dataset.tipt && !el.dataset.tip) el.dataset.tipx = t;
  if (!el.getAttribute('aria-label') && !(el.textContent || '').trim()) el.setAttribute('aria-label', t);
}

function tipTarget(node) {
  if (!node || !node.closest) return null;
  const el = node.closest('[data-tip], [data-tipt], [data-tipx], [title]');
  if (!el || el.id === 'tip' || el.closest('#tip')) return null;
  return el;
}

function tipPlace(el) {
  const r = el.getBoundingClientRect();
  const W = window.innerWidth, H = window.innerHeight;
  tipEl.style.left = '0px'; tipEl.style.top = '0px';
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = r.left + r.width / 2 - w / 2;
  x = Math.max(8, Math.min(W - w - 8, x));
  // Unten in der Befehlsleiste nach oben, sonst bevorzugt unterhalb
  let y = r.bottom + 8;
  if (y + h > H - 8 || r.top > H * 0.6) y = r.top - h - 8;
  if (y < 8) y = Math.min(H - h - 8, r.bottom + 8);
  tipEl.style.left = `${Math.round(x)}px`; tipEl.style.top = `${Math.round(y)}px`;
}

export function showTip(el) {
  if (!tipEl) return;
  const html = tipContent(el);
  if (!html) { hideTip(); return; }
  tipCur = el;
  tipEl.innerHTML = html;
  tipEl.hidden = false;
  tipEl.classList.toggle('rich', !!el.dataset.tip);
  tipPlace(el);
}
export function hideTip() {
  clearTimeout(tipTimer);
  tipCur = null; tipPinned = false;
  if (tipEl) tipEl.hidden = true;
}

export function initTips() {
  if (typeof document === 'undefined' || document.getElementById('tip')) return;
  tipEl = document.createElement('div');
  tipEl.id = 'tip'; tipEl.hidden = true; tipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(tipEl);
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = tipTarget(e.target);
    if (el) tipAdopt(el);
    if (el === tipCur) return;
    clearTimeout(tipTimer);
    if (!el) { if (!tipPinned) hideTip(); return; }
    if (!tipPinned && tipCur) hideTip();
    tipTimer = setTimeout(() => { if (!tipPinned) showTip(el); }, tipCur ? 60 : 320);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'touch' || tipPinned) return;
    const to = tipTarget(e.relatedTarget);
    if (to && to === tipCur) return;
    if (!to) { clearTimeout(tipTimer); if (tipCur) hideTip(); }
  });
  document.addEventListener('pointerdown', (e) => {
    const el = tipTarget(e.target);
    // Tippen auf einen Begriff oder einen Wert der Kopfleiste: Blase ein und aus
    if (el && (el.classList.contains('begriff') || el.closest('#hud'))) {
      tipAdopt(el);
      if (tipCur === el && tipPinned) { hideTip(); return; }
      clearTimeout(tipTimer); showTip(el); tipPinned = true;
      return;
    }
    hideTip();
  }, true);
  document.addEventListener('focusin', (e) => {
    const el = tipTarget(e.target);
    if (!el) return;
    let vis = false;
    try { vis = e.target.matches(':focus-visible'); } catch (err) { vis = false; }
    if (!vis) return;
    tipAdopt(el);
    clearTimeout(tipTimer); showTip(el);
  });
  document.addEventListener('focusout', () => { if (!tipPinned) hideTip(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tipCur) hideTip(); }, true);
  window.addEventListener('scroll', () => { if (tipCur) hideTip(); }, true);
  window.addEventListener('resize', () => { if (tipCur) hideTip(); });
}

// Wird eine Tafel neu gezeichnet, verschwindet das Element unter der Blase: dann auch die Blase
export function tipCheck() {
  if (tipCur && !tipCur.isConnected) hideTip();
}
