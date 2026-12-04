// Mehrspieler-Lobby im Startmenü: Partie eröffnen oder beitreten. In der Lobby stellt jeder seinen Ritter ein (Name,
// Figur, Wappen mit eigener Farbe) und wählt die Grafschaft, über die er herrscht; der Gastgeber stellt die
// Schwierigkeit ein und startet, sobald alle bereit sind. Chat für alle. Die Regeln dahinter stehen in mp.js; hier nur
// die Oberfläche. main.js reicht über initLobby die Dinge herein, die zum Spielstart gehören (Profil aus dem Startmenü
// als Vorschlag, Welt erschaffen, als Gast einsteigen, Ladetafel).

import { G } from './state.js';
import { byId, esc } from './ui.js';
import { CHARGES, CHARGE_IDS, armsSVG, chargeSVG } from './heraldry.js';
import { mpLobbyHost, mpLobbyJoin, mpLobbyChoose, mpLobbyStart, mpLobbyLeave, mpLobbySaved, mpChat, lobbyView, LOBBY_BARONS } from './mp.js';
import { drawLobbyMap, lobbyMapPick, lobbyMapSeatPos } from './shiremap.js';
import { START_CASTLES, START_IDS } from './castle.js';

let lbHooks = null, lbStep = 'wahl', lbStatus = '', lbProfile = null, lbSig = '', lbSigArms = '', lbNameT = null, lbHover = null, lbMapReq = 0, lbLanOn = false, lbLanGames = [];
const LOBBY_DIFF = [['leicht', 'Leicht'], ['mittel', 'Mittel'], ['schwer', 'Schwer']];
function baronNote(n) { return n ? `${n === 1 ? 'Ein Baron sitzt' : `${n} Barone sitzen`} zu Beginn auf zufälligen freien Grafschaftsburgen, über die ganze Karte verteilt.` : 'Keine Barone: Nur ihr und die großen Parteien teilt euch das Land.'; }
const isDesktop = () => !!(window.ritterDesktop && window.ritterDesktop.relay);

export function initLobby(h) {
  lbHooks = h;
  byId('btn-mp').addEventListener('click', openLobby);
  const box = byId('lobby');
  box.addEventListener('click', onLobbyClick);
  box.addEventListener('change', onLobbyChange);
  box.addEventListener('keydown', onLobbyKey);
  box.addEventListener('input', onLobbyInput);
  box.addEventListener('pointermove', onMapMove);
  box.addEventListener('pointerleave', () => { if (lbHover) { lbHover = null; mapSoon(); } }, true);
  window.addEventListener('resize', () => { if (!byId('lobby').hidden) mapSoon(); });
  setInterval(lanTick, 1000);
}

// Heimnetz (nur Desktop-App): Wer mit eigenem Relais Gastgeber ist, ruft seine Partie aus; wer die Auswahl offen hat,
// sieht die Partien der anderen und tritt mit einem Klick bei
const desktopLan = () => (window.ritterDesktop && window.ritterDesktop.lan) || null;
function lanTick() {
  const L = desktopLan();
  if (!L) return;
  const mp = G.mp;
  if (mp && mp.role === 'host' && G.mpLan && (mp.phase === 'lobby' || mp.phase === 'game')) {
    const v = mp.phase === 'lobby' ? lobbyView() : null;
    const players = v && v.players ? v.players.length : 1 + mp.peers.size;
    const host = G.s && G.started ? G.s.player.name : (mp.profile && mp.profile.name) || '';
    L.announce({ room: mp.room, host, players, phase: mp.phase, port: 8765, build: window.__aktBuild || 'dev', version: window.__aktVersion || '' });
    lbLanOn = true;
  } else if (lbLanOn) { L.stop(); lbLanOn = false; }
  if (lbStep === 'wahl' && !byId('lobby').hidden) {
    const err = L.search();
    lbLanGames = L.list();
    renderLan(err);
  }
}
function renderLan(err) {
  const el = byId('lb-lan');
  if (!el) return;
  const build = window.__aktBuild || 'dev';
  const html = lbLanGames.length ? lbLanGames.map((g, i) => {
    const same = !g.build || g.build === build;
    return `<div class="lb-lanrow"><div><b>„${esc(g.room)}“</b> bei ${esc(g.host || '?')}<span class="lb-sub">${g.players} Spieler · ${g.phase === 'game' ? 'läuft schon' : 'in der Lobby'} · ${g.local ? 'auf diesem PC' : esc(g.from)}${same ? '' : ` · andere Spielversion${g.version ? ` (${esc(g.version)})` : ''}`}</span></div>
      <button type="button" class="btn sm primary" data-lb="lanjoin" data-i="${i}" ${same ? '' : 'disabled'}>Beitreten</button></div>`;
  }).join('') : `<p class="lb-sub">${err ? `Die Suche im Heimnetz geht gerade nicht (${esc(err)}).` : 'Suche nach Partien im Heimnetz …'}</p>`;
  if (el.innerHTML !== html) el.innerHTML = html;
}

export function openLobby() {
  lbStep = G.mp && G.mp.phase === 'lobby' ? 'lobby' : 'wahl';
  byId('lobby').hidden = false;
  renderLobby();
}
function closeLobby() { byId('lobby').hidden = true; }

// Adresse wie „192.168.1.20“ oder „192.168.1.20:8765“ oder „ws://…“ zu einer WebSocket-Adresse
function normAddr(a) {
  a = String(a || '').trim();
  if (!a) return '';
  if (!/^wss?:\/\//.test(a)) a = `ws://${a}`;
  if (!/:\d+(\/|$)/.test(a.replace(/^wss?:\/\//, ''))) a += ':8765';
  return a;
}
const roomName = (v) => (String(v || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32)) || 'burg';

const lobbyEvents = {
  onLobby: () => { if (lbStep === 'lobby' && !byId('lobby').hidden) renderLobbyParts(); },
  onStart: () => { closeLobby(); lbHooks.showLoading('Der Gastgeber erschafft die Welt …'); },
  onWelcome: (d, err) => {
    if (!d) { lbHooks.hideLoading(); lbStep = 'wahl'; lbStatus = err || 'Beitreten fehlgeschlagen.'; byId('lobby').hidden = false; renderLobby(); return; }
    closeLobby();
    lbHooks.showLoading('Die Welt wird erschaffen …');
    const prof = { ...lbProfile, ...((G.mp && G.mp.profile) || {}) };
    setTimeout(() => lbHooks.startGuest(d, prof), 30);
  },
  onClosed: (msg) => { lbHooks.hideLoading(); lbStep = 'wahl'; lbStatus = msg; byId('lobby').hidden = false; renderLobby(); },
  onFail: (msg) => { lbStep = 'wahl'; lbStatus = msg; renderLobby(); },
};

// Gespeicherte Mehrspieler-Partie (nur der Gastgeber hat sie): fortsetzen unter demselben Namen der Partie
function savedBox() {
  const i = lbHooks.mpSave && lbHooks.mpSave();
  if (!i) return '';
  return `<div class="lb-saved"><h3>Gespeicherte Partie</h3>
    <p class="lb-sub">„${esc(i.room)}“ · Tag ${i.day} · ${esc(i.players.join(', '))} · gespeichert ${esc(i.when)}</p>
    <button type="button" class="btn" data-lb="hostload">Fortsetzen</button></div>`;
}

function renderLobby() {
  const card = byId('lobby-card');
  lbSig = ''; lbSigArms = '';
  if (lbStep === 'wahl') {
    const hint = isDesktop()
      ? 'Wer eröffnet, ist Gastgeber. Partien im Heimnetz erscheinen von selbst in der Liste: ein Klick auf „Beitreten“ genügt. Von Hand geht es mit dem Namen der Partie und der Adresse, die der Gastgeber in seiner Lobby sieht; auf demselben PC (zweites Fenster) bleibt das Adressfeld leer.'
      : 'In dieser Browser-Fassung spielen zwei Fenster im selben Browser miteinander; das Adressfeld bleibt dann leer. Mit Freunden im Netz spielt ihr über die Desktop-App.';
    card.innerHTML = `
      <h2>Mehrspieler</h2>
      <p class="lb-note">Im Mehrspieler gibt es keine Heimburg: Jeder herrscht von Anfang an über eine Grafschaft. Ritter, Wappen und Grafschaft wählst du gleich in der Lobby.</p>
      <div class="lb-cols">
        <div class="lb-col">
          <h3>Partie eröffnen</h3>
          <label class="lb-field">Name der Partie<input id="lb-room-host" value="burg" maxlength="32" autocomplete="off"></label>
          <button type="button" class="btn primary" data-lb="host">Eröffnen</button>
          ${savedBox()}
        </div>
        <div class="lb-col">
          <h3>Partie beitreten</h3>
          ${isDesktop() ? '<div class="lb-field">Im Heimnetz gefunden<div class="lb-lan" id="lb-lan" aria-live="polite"><p class="lb-sub">Suche nach Partien im Heimnetz …</p></div></div><p class="lb-sub">Oder von Hand:</p>' : ''}
          <label class="lb-field">Name der Partie<input id="lb-room-join" value="burg" maxlength="32" autocomplete="off"></label>
          <label class="lb-field">Adresse des Gastgebers<input id="lb-addr" placeholder="${isDesktop() ? 'z. B. 192.168.1.20 – leer: dieser PC' : 'leer lassen'}" autocomplete="off"></label>
          <button type="button" class="btn primary" data-lb="join">Beitreten</button>
        </div>
      </div>
      <p class="lb-hint">${esc(hint)}</p>
      ${lbStatus ? `<p class="lb-status">${esc(lbStatus)}</p>` : ''}
      <div class="row"><button type="button" class="btn" data-lb="back">Zurück</button></div>`;
    return;
  }
  card.innerHTML = `
    <h2 id="lb-title">Partie</h2>
    <p class="lb-note" id="lb-info"></p>
    <div class="lb-cols">
      <section class="lb-col" aria-label="Dein Ritter">
        <h3>Dein Ritter</h3>
        <div class="lb-hero">
          <div class="lb-arms" id="lb-arms"></div>
          <div class="lb-hero-fields">
            <label class="lb-field">Name<input id="lb-name" maxlength="24" autocomplete="off"></label>
            <div class="lb-field">Figur<div class="seg" id="lb-fig"></div></div>
          </div>
        </div>
        <div class="lb-field">Wappenfarbe <span class="lb-sub" id="lb-colorname"></span><div class="lb-swatches" id="lb-colors"></div></div>
        <div class="lb-field">Metall<div class="seg" id="lb-metal"></div></div>
        <div class="lb-field">Wappenbild <span class="lb-sub" id="lb-chargename"></span><div class="lb-charges" id="lb-charges"></div></div>
      </section>
      <section class="lb-col" aria-label="Deine Grafschaft">
        <h3>Deine Grafschaft</h3>
        <div class="lb-map"><canvas id="lb-map" role="img" aria-label="Karte der Grafschaften: Klick wählt eine freie Grafschaft"></canvas></div>
        <p class="lb-maptip" id="lb-maptip">Klick auf die Karte wählt eine freie Grafschaft.</p>
        <label class="lb-field">Hier beginnst du als Herr<select id="lb-seat"></select></label>
        <div class="lb-seatinfo" id="lb-seatinfo"></div>
        <div id="lb-diff"></div>
      </section>
    </div>
    <table class="lb-players"><thead><tr><th>Spieler</th><th>Grafschaft</th><th>Bereit</th></tr></thead><tbody id="lb-players"></tbody></table>
    <div class="lb-chat"><div class="lb-chatlog" id="lb-chatlog" aria-live="polite"></div>
      <input id="lb-chat" maxlength="200" placeholder="Nachricht an alle … (Enter schickt)" autocomplete="off"></div>
    <div class="row" id="lb-actions"></div>`;
  renderLobbyParts();
}

function renderLobbyParts() {
  const v = lobbyView();
  if (!v || lbStep !== 'lobby') return;
  const set = (id, html) => { const el = byId(id); if (el && el.innerHTML !== html) el.innerHTML = html; };
  set('lb-title', `Partie „${esc(v.room)}“`);
  if (v.waiting) {
    set('lb-info', 'Verbinde mit dem Gastgeber …');
    set('lb-actions', '<button type="button" class="btn" data-lb="leave">Abbrechen</button>');
    return;
  }
  const me = v.me, arms = me.arms || { field: me.color, metal: 'gold', charge: 'loewe' };
  let info = v.role === 'host'
    ? (v.lan && v.lan.length ? `Du bist Gastgeber. Mitspieler tragen ein: Partie <b>${esc(v.room)}</b>, Adresse <b>${esc(v.lan.map((a) => a.replace(/^ws:\/\//, '').replace(/:8765$/, '')).join(' oder '))}</b>.`
      : `Du bist Gastgeber. Mitspieler treten der Partie <b>${esc(v.room)}</b> bei.`)
    : 'Stell deinen Ritter ein, wähl deine Grafschaft und melde dich bereit. Der Gastgeber startet das Spiel.';
  // Gespeicherte Partie: Wer unter seinem alten Namen kommt, bekommt seinen Ritter zurück
  if (v.saved) {
    const back = (v.back || []).length ? ` Zurück erwartet: ${esc(v.back.join(', '))}.` : '';
    info += `<br>Gespeicherte Partie vom Tag ${v.saved.day}. Wer unter seinem alten Namen beitritt, bekommt Ritter, Gefolge, Burg und Grafschaft zurück; Neue wählen eine Grafschaft, die noch niemandem gehört.${back}`;
    if (me.fixed) info += ' <b>Dein Ritter kommt aus dem Spielstand.</b>';
  }
  set('lb-info', info);
  // Dein Ritter: Wappen, Name, Figur, Farbe, Metall, Bild
  set('lb-arms', armsSVG(arms, 64, 'Dein Wappen'));
  const nameEl = byId('lb-name');
  if (nameEl && document.activeElement !== nameEl && nameEl.value !== me.name) nameEl.value = me.name || '';
  set('lb-fig', [['m', 'Ritter'], ['f', 'Ritterin']].map(([k, n]) => `<button type="button" class="btn sm${(k === 'f') === !!me.female ? ' primary' : ''}" data-lb="fig" data-v="${k}" aria-pressed="${(k === 'f') === !!me.female}">${n}</button>`).join(''));
  const cur = v.colors.find((c) => c.color === me.color);
  set('lb-colorname', cur ? esc(cur.name) : '');
  set('lb-colors', v.colors.map((c) => {
    const sel = c.color === me.color, by = c.by;
    return `<button type="button" class="lb-swatch${sel ? ' sel' : ''}" style="--c:${esc(c.color)}" data-lb="color" data-v="${esc(c.color)}" ${by ? 'disabled' : ''} aria-pressed="${sel}" title="${esc(c.name)}${by ? ` · trägt schon ${esc(by)}` : ''}" aria-label="${esc(c.name)}${by ? `, trägt schon ${esc(by)}` : ''}"></button>`;
  }).join(''));
  set('lb-metal', [['gold', 'Gold'], ['silber', 'Silber']].map(([k, n]) => `<button type="button" class="btn sm${arms.metal === k ? ' primary' : ''}" data-lb="metal" data-v="${k}" aria-pressed="${arms.metal === k}">${n}</button>`).join(''));
  set('lb-chargename', CHARGES[arms.charge] ? esc(CHARGES[arms.charge].name) : '');
  const sa = JSON.stringify(arms);
  if (sa !== lbSigArms) {
    lbSigArms = sa;
    set('lb-charges', CHARGE_IDS.map((id) => `<button type="button" class="lb-charge${arms.charge === id ? ' sel' : ''}" data-lb="charge" data-v="${id}" title="${esc(CHARGES[id].name)}" aria-label="${esc(CHARGES[id].name)}" aria-pressed="${arms.charge === id}">${chargeSVG(id, arms, 30)}</button>`).join(''));
  }
  // Grafschaft: nach Reichen, vergebene gesperrt; nur neu zeichnen, wenn sich etwas ändert (sonst klappt das Menü zu)
  const sel = byId('lb-seat'), s2 = JSON.stringify([me.seat, v.seats.map((x) => x.by)]);
  if (sel && s2 !== lbSig && document.activeElement !== sel) {
    lbSig = s2;
    const realms = [...new Set(v.seats.map((x) => x.realm))];
    sel.innerHTML = realms.map((r) => `<optgroup label="${esc(r)}">${v.seats.filter((x) => x.realm === r).map((x) => `<option value="${esc(x.id)}"${x.id === me.seat ? ' selected' : ''}${x.by ? ' disabled' : ''}>${esc(x.name)} · Burg ${esc(x.castle)}${x.by ? ` (${esc(x.by)})` : ''}</option>`).join('')}</optgroup>`).join('');
  }
  drawLobbyMapNow(v);
  const seat = v.seats.find((x) => x.id === me.seat);
  const sc = START_CASTLES[v.start] || START_CASTLES.holzburg;
  set('lb-seatinfo', seat ? `<p><b>${esc(seat.name)}</b>, Sitz auf der Burg ${esc(seat.castle)} (${esc(seat.realm)}).</p><p>${esc(seat.text)}</p><p class="lb-sub">Bisher halten ${esc(seat.lord)} die Burg. Du beginnst als ihr Herr, die Abgaben der Grafschaft gehören dir. Die Burg ist zu Beginn eine ${esc(sc.name)}, und du baust sie aus wie eine eigene.</p>` : '');
  const diffName = (LOBBY_DIFF.find((d) => d[0] === v.difficulty) || LOBBY_DIFF[0])[1];
  // Schwierigkeit und Anfangsburg stellt der Gastgeber für alle ein
  set('lb-diff', v.role === 'host' && !v.saved
    ? `<div class="lb-field">Schwierigkeit der Barone <div class="seg">${LOBBY_DIFF.map(([k, n]) => `<button type="button" class="btn sm${v.difficulty === k ? ' primary' : ''}" data-lb="diff" data-v="${k}">${n}</button>`).join('')}</div></div>
      <div class="lb-field">Burg zu Beginn <div class="seg">${START_IDS.map((k) => `<button type="button" class="btn sm${v.start === k ? ' primary' : ''}" data-lb="burgstart" data-v="${k}">${esc(START_CASTLES[k].name)}</button>`).join('')}</div><p class="lb-sub">${esc(sc.text)}</p></div>
      <div class="lb-field">Barone <div class="seg">${LOBBY_BARONS.map((n) => `<button type="button" class="btn sm${v.barone === n ? ' primary' : ''}" data-lb="barone" data-v="${n}">${n ? n : 'keine'}</button>`).join('')}</div><p class="lb-sub">${esc(baronNote(v.barone))}</p></div>`
    : `<p class="lb-note">Schwierigkeit der Barone: <b>${esc(diffName)}</b> · Burg zu Beginn: <b>${esc(sc.name)}</b> · Barone: <b>${v.barone ? v.barone : 'keine'}</b></p><p class="lb-sub">${esc(sc.text)} ${esc(baronNote(v.barone))}</p>`);
  // Spieler
  set('lb-players', v.players.map((p) => {
    const st = v.seats.find((x) => x.id === p.seat);
    return `<tr${p.id === me.id ? ' class="me"' : ''}>
      <td><span class="lb-mini">${armsSVG(p.arms || { field: p.color || '#888', metal: 'gold', charge: 'loewe' }, 20, esc(p.name))}</span>${esc(p.name)}${p.host ? ' <span class="lb-tag">Gastgeber</span>' : ''}${p.id === me.id ? ' <span class="lb-tag">du</span>' : ''}</td>
      <td>${st ? `${esc(st.name)} <span class="lb-sub">(${esc(st.castle)})</span>` : '–'}</td>
      <td>${p.ready ? '✔' : '…'}</td></tr>`;
  }).join(''));
  // Ritter und Grafschaft aus dem Spielstand stehen fest
  for (const id of ['lb-name', 'lb-seat']) { const el = byId(id); if (el) el.disabled = !!me.fixed; }
  for (const el of document.querySelectorAll('#lb-fig button, #lb-colors button, #lb-metal button, #lb-charges button')) if (me.fixed) el.disabled = true;
  set('lb-chatlog', v.chat.map((c) => `<div><b>${esc(c.name)}:</b> ${esc(c.text)}</div>`).join('') || '<div class="muted">Noch keine Nachrichten.</div>');
  const log = byId('lb-chatlog'); if (log) log.scrollTop = log.scrollHeight;
  const guests = v.players.filter((p) => !p.host);
  set('lb-actions', v.role === 'host'
    ? `<button type="button" class="btn primary" data-lb="start"${v.allReady ? '' : ' disabled'}>Spiel starten</button>
       <button type="button" class="btn" data-lb="leave">Partie schließen</button>
       <span class="lb-hint">${guests.length ? (v.allReady ? 'Alle sind bereit.' : 'Warte, bis alle bereit sind.') : 'Du kannst auch allein starten; Mitspieler können später noch beitreten.'}</span>`
    : `<button type="button" class="btn primary" data-lb="ready">${me.ready ? 'Doch nicht bereit' : 'Bereit'}</button>
       <button type="button" class="btn" data-lb="leave">Verlassen</button>`);
}

// Karte: vergebene Grafschaften mit Farbe und Wappen ihres Spielers, deine golden, die unter dem Zeiger hell
function drawLobbyMapNow(v) {
  const cv = byId('lb-map');
  if (!cv || !v || v.waiting) return;
  const seats = v.players.filter((p) => p.seat).map((p) => ({ id: p.seat, by: p.id === v.me.id ? null : p.name, color: p.color, arms: p.arms }));
  drawLobbyMap(cv, { seats, mine: v.me.seat, hover: lbHover });
  const tip = byId('lb-maptip'), h = lbHover && v.seats.find((x) => x.id === lbHover);
  if (tip) tip.textContent = h ? `${h.name} · Burg ${h.castle} (${h.realm})${h.id === v.me.seat ? ' · deine Wahl' : h.by ? ` · gewählt von ${h.by}` : ' · frei, Klick wählt'}` : 'Klick auf die Karte wählt eine freie Grafschaft.';
}
function mapSoon() {
  if (lbMapReq) return;
  lbMapReq = requestAnimationFrame(() => { lbMapReq = 0; if (lbStep === 'lobby' && !byId('lobby').hidden) drawLobbyMapNow(lobbyView()); });
}
window.__lobbyMapPos = (id) => { const cv = byId('lb-map'); return cv ? lobbyMapSeatPos(cv, id) : null; };
function mapPoint(e) { const cv = byId('lb-map'), r = cv.getBoundingClientRect(); return lobbyMapPick(cv, e.clientX - r.left, e.clientY - r.top); }
function onMapMove(e) {
  if (e.target.id !== 'lb-map') { if (lbHover) { lbHover = null; mapSoon(); } return; }
  const id = mapPoint(e);
  e.target.style.cursor = id ? 'pointer' : 'default';
  if (id !== lbHover) { lbHover = id; mapSoon(); }
}

function onLobbyClick(e) {
  if (e.target.id === 'lb-map') {
    const id = mapPoint(e), v = lobbyView(), s = id && v && v.seats.find((x) => x.id === id);
    if (s && !v.me.fixed && (s.free || id === v.me.seat)) mpLobbyChoose({ seat: id });
    return;
  }
  const b = e.target.closest('[data-lb]');
  if (!b) return;
  const act = b.dataset.lb;
  if (act === 'host') {
    lbProfile = lbHooks.profile();
    const url = isDesktop() ? lbHooks.desktopRelay() : '';
    mpLobbyHost({ room: roomName(byId('lb-room-host').value), kind: url ? 'relais' : 'kanal', url, lan: G.mpLan || null }, lbProfile, lobbyEvents);
    lbStep = 'lobby'; lbStatus = ''; renderLobby();
    lanTick();
  } else if (act === 'hostload') {
    const data = lbHooks.readMpSave && lbHooks.readMpSave();
    if (!data) { lbStatus = 'Der Spielstand lässt sich nicht lesen.'; renderLobby(); return; }
    lbProfile = { ...lbHooks.profile(), name: data.s.player.name, color: data.s.color, arms: data.s.arms, female: !!data.s.player.female };
    const url = isDesktop() ? lbHooks.desktopRelay() : '';
    mpLobbyHost({ room: roomName(data.mp.room), kind: url ? 'relais' : 'kanal', url, lan: G.mpLan || null }, lbProfile, lobbyEvents, data);
    lbStep = 'lobby'; lbStatus = ''; renderLobby();
    lanTick();
  } else if (act === 'join') {
    lbProfile = lbHooks.profile();
    let url = normAddr(byId('lb-addr').value);
    if (!url && isDesktop()) url = 'ws://127.0.0.1:8765';
    mpLobbyJoin({ room: roomName(byId('lb-room-join').value), kind: url ? 'relais' : 'kanal', url }, lbProfile, lobbyEvents);
    lbStep = 'lobby'; lbStatus = ''; renderLobby();
  } else if (act === 'lanjoin') {
    const g = lbLanGames[Number(b.dataset.i)];
    if (!g) return;
    lbProfile = lbHooks.profile();
    mpLobbyJoin({ room: g.room, kind: 'relais', url: `ws://${g.local ? '127.0.0.1' : g.from}:${g.port}` }, lbProfile, lobbyEvents);
    lbStep = 'lobby'; lbStatus = ''; renderLobby();
  } else if (act === 'ready') { const v = lobbyView(); mpLobbyChoose({ ready: !(v && v.me && v.me.ready) }); }
  else if (act === 'fig') mpLobbyChoose({ profile: { female: b.dataset.v === 'f' } });
  else if (act === 'color') mpLobbyChoose({ profile: { color: b.dataset.v } });
  else if (act === 'metal') mpLobbyChoose({ profile: { arms: { metal: b.dataset.v } } });
  else if (act === 'charge') mpLobbyChoose({ profile: { arms: { charge: b.dataset.v } } });
  else if (act === 'diff') mpLobbyChoose({ difficulty: b.dataset.v });
  else if (act === 'burgstart') mpLobbyChoose({ start: b.dataset.v });
  else if (act === 'barone') mpLobbyChoose({ barone: Number(b.dataset.v) });
  else if (act === 'start') {
    const saved = mpLobbySaved();
    const r = mpLobbyStart();
    if (!r) return;
    closeLobby();
    if (saved) { lbHooks.startHostSaved(saved); return; }
    lbHooks.startHost({ ...lbProfile, ...r.profile, difficulty: r.difficulty, start: r.start, barone: r.barone, seat: r.seat });
  } else if (act === 'leave') { mpLobbyLeave(); lbStep = 'wahl'; lbStatus = ''; renderLobby(); }
  else if (act === 'back') { if (G.mp && G.mp.phase === 'lobby') mpLobbyLeave(); closeLobby(); }
}

function onLobbyChange(e) {
  // Neu zeichnen lassen: Ist die Grafschaft schon vergeben, springt die Auswahl auf die eigene zurück
  if (e.target.id === 'lb-seat') { mpLobbyChoose({ seat: e.target.value }); e.target.blur(); lbSig = ''; }
  if (e.target.id === 'lb-name') sendName(e.target.value);
}
// Name: kurz nach dem Tippen an alle
function onLobbyInput(e) {
  if (e.target.id !== 'lb-name') return;
  clearTimeout(lbNameT);
  const v = e.target.value;
  lbNameT = setTimeout(() => sendName(v), 450);
}
function sendName(v) { const n = String(v || '').trim(); if (n) mpLobbyChoose({ profile: { name: n } }); }

function onLobbyKey(e) {
  if (e.target.id === 'lb-chat' && e.key === 'Enter') { e.preventDefault(); mpChat(e.target.value); e.target.value = ''; }
  if (e.key === 'Escape') { e.stopPropagation(); }
}
