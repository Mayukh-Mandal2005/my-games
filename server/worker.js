// The one server behind the whole site. The games themselves are plain files, which Cloudflare
// serves without running anything here. This code only runs for the live addresses:
//   /pile-up/live            the shared tower (pile-up/server/tower.js)
//   /rooms/<game>/<CODE>     a room for a multiplayer game (rooms.js)
//   /api/...                 play counts and feedback (stats.js)
import { Tower } from '../pile-up/server/tower.js';
import { Room } from './rooms.js';
import { Stats } from './stats.js';
export { Tower, Room, Stats };

// Only our own pages may use our free allowance. Browsers always say which page is asking.
const ours = (request, env, url) => {
  let from; try { from = new URL(request.headers.get('Origin')).host; } catch { return false; }
  return from === url.host || (env.ALLOWED_ORIGINS ?? '').split(',').includes(from);
};

export default {
  fetch(request, env) {
    const url = new URL(request.url), room = url.pathname.match(/^\/rooms\/([a-z-]{3,24})\/([A-Z]{5})$/), pile = url.pathname === '/pile-up/live';
    if (url.pathname.startsWith('/api/')) {
      // The owner's page proves itself with its key. Everything else must come from our own pages.
      if (!url.pathname.startsWith('/api/owner') && !ours(request, env, url)) return new Response('Not from here', { status: 403 });
      return env.STATS.get(env.STATS.idFromName('main')).fetch(request);
    }
    if (!room && !pile) return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('This address is for the games.', { status: 426 });
    if (!ours(request, env, url)) return new Response('Not from here', { status: 403 });
    // The same name always reaches the same object, wherever in the world the players are.
    return pile ? env.TOWER.get(env.TOWER.idFromName('main')).fetch(request) : env.ROOMS.get(env.ROOMS.idFromName(`${room[1]}/${room[2]}`)).fetch(request);
  },
};
