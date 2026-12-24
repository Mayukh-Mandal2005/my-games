// How the players reach each other. All of the work is in ../shared/net.js.
var WY = globalThis.WY || (globalThis.WY = {});
{
  const net = ROOMS('who-invited-you', { ordered: true });
  WY.net = () => net;
  WY.inClaude = () => false;   // the copy of this game that runs inside Claude has its own net.js
}
