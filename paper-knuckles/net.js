// How the players reach each other. All of the work is in ../shared/net.js.
var PK = globalThis.PK || (globalThis.PK = {});
{
  const net = ROOMS('paper-knuckles', { ordered: true });
  PK.net = () => net;
  PK.inClaude = () => false;   // the copy of this game that runs inside Claude has its own net.js
}
