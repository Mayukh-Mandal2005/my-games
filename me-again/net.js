// How the players reach each other. All of the work is in ../shared/net.js.
// ordered: false, because this is a fast game: a late update may be overtaken by a newer one.
var MA = globalThis.MA || (globalThis.MA = {});
{
  const net = ROOMS('me-again', { ordered: false });
  MA.net = () => net;
}
