// How the players reach each other. All of the work is in ../shared/net.js.
// ordered: false, because this is a fast game: a late update may be overtaken by a newer one.
var DK = globalThis.DK || (globalThis.DK = {});
{
  const net = ROOMS('dunkem', { ordered: false });
  DK.net = () => net;
  DK.inClaude = () => false;   // the copy of this game that runs inside Claude has its own net.js
}
