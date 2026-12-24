// How the players reach each other. All of the work is in ../shared/net.js.
// ordered: false, because this is a fast game: a late update may be overtaken by a newer one.
var NR = globalThis.NR || (globalThis.NR = {});
{
  const net = ROOMS('new-rule', { ordered: false });
  NR.net = () => net;
}
