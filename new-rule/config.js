// Settings you may want to change after you put the game online.
var NR = globalThis.NR || (globalThis.NR = {});
NR.config = {
  // Leave empty to connect players directly to each other (free, nothing to set up).
  // Put the address of your own relay here to route the game through it instead,
  // e.g. 'wss://new-rule-relay.your-name.workers.dev'. See server/README.md.
  relay: '',

  // Extra PeerJS options, only used when `relay` is empty. A TURN server helps
  // players behind strict networks: { config: { iceServers: [ ... ] } }
  peer: {},

  maxPlayers: 8,
};
