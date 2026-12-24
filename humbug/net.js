// How the players reach each other. All of the work is in ../shared/net.js.
var HB = globalThis.HB || (globalThis.HB = {});
{
  const net = ROOMS('humbug', { ordered: true });
  HB.net = () => net;
  HB.inClaude = () => false;   // the copy of this game that runs inside Claude has its own net.js
}
