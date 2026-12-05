// Mehrspieler: Turniere für alle gleich (tournament.js). Der Gastgeber führt die Liste und den Ablauf und meldet jede
// Wendung ('turnier'); ein Spieler meldet sich bei ihm an (turnierMelden) und schickt, wie gut seine Lanze kam ('lanze').
import { G } from './state.js';
import { mpOn, mpAddCommand, mpSeatOf } from './mp.js';
import { tourneyNet, tourneyLance, tourneyEnlist, tourneyHost } from './tournament.js';

mpOn('turnier', (mp, from, d) => { if (mp.role === 'guest' && from === mp.hostId) tourneyNet(d); });
mpOn('lanze', (mp, from, d) => { if (mp.role === 'host') tourneyLance(mpSeatOf(from), d); });
mpAddCommand('turnierMelden', (mp, from, a) => tourneyEnlist(mpSeatOf(from), a || {}));
mpAddCommand('turnierAusrichten', (mp, from, a) => tourneyHost(mpSeatOf(from), a || {}));
// Feste (feste.js): Ein Gast lädt die Herren der Gegend zu seinem Fest; die Herren rechnet der Gastgeber (herren.js)
mpAddCommand('festEinladen', (mp, from, a) => {
  if (!a || !Array.isArray(a.ids) || typeof a.site !== 'string' || !Number.isFinite(a.day)) return { ok: false };
  if (G.herrenEinladen) G.herrenEinladen(a.ids.slice(0, 10).map(String), a.site, a.day);
  return { ok: true };
});
