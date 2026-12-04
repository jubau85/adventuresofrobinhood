// Mehrspieler: Turniere für alle gleich (tournament.js). Der Gastgeber führt die Liste und den Ablauf und meldet jede
// Wendung ('turnier'); ein Spieler meldet sich bei ihm an (turnierMelden) und schickt, wie gut seine Lanze kam ('lanze').
import { mpOn, mpAddCommand, mpSeatOf } from './mp.js';
import { tourneyNet, tourneyLance, tourneyEnlist } from './tournament.js';

mpOn('turnier', (mp, from, d) => { if (mp.role === 'guest' && from === mp.hostId) tourneyNet(d); });
mpOn('lanze', (mp, from, d) => { if (mp.role === 'host') tourneyLance(mpSeatOf(from), d); });
mpAddCommand('turnierMelden', (mp, from, a) => tourneyEnlist(mpSeatOf(from), a || {}));
