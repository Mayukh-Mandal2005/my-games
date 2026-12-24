// How the players reach each other. All of the work is in ../shared/net.js.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const net = ROOMS('doodlejack', { ordered: true });
  DJ.net = () => net;
  DJ.inClaude = () => false;   // the copy of this game that runs inside Claude has its own net.js
}
