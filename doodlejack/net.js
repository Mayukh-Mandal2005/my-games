// How the players reach each other. All of the work is in ../shared/net.js.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const net = ROOMS('doodlejack', { ordered: true }), strangers = ROOMS('doodlejack', { ordered: true, relay: true });
  // Public rooms have codes that no private room can get, because those are made of consonants only.
  DJ.PUBLIC = ['PUBAA', 'PUBAB', 'PUBAC', 'PUBAD', 'PUBAE', 'PUBAF', 'PUBAG', 'PUBAH'];
  DJ.isPublic = code => /^PUB/.test(code || '');
  DJ.net = code => DJ.isPublic(code) ? strangers : net;
}
