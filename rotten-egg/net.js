// How the players reach each other. All of the work is in ../shared/net.js.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  const net = ROOMS('rotten-egg', { ordered: true });
  EGG.net = () => net;
  EGG.inClaude = () => false;   // the copy of this game that runs inside Claude has its own net.js
}
