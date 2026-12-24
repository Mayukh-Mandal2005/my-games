// How the players reach each other. All of the work is in ../shared/net.js.
// ordered: false, because this is a fast game: a late update may be overtaken by a newer one.
var FI = globalThis.FI || (globalThis.FI = {});
{
  const net = ROOMS('four-idiots', { ordered: false });
  FI.net = () => net;
}
