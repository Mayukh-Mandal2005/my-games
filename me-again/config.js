// Settings you may want to change after you put the game online.
var MA = globalThis.MA || (globalThis.MA = {});
MA.config = {
  // Leave empty to connect players directly to each other (free, nothing to set up).
  // Put the address of your own relay here to route the game through it instead,
  // e.g. 'wss://me-again-relay.your-name.workers.dev'. See server/README.md.
  relay: '',

  // Extra PeerJS options, only used when `relay` is empty. A TURN server helps
  // players behind strict networks: { config: { iceServers: [ ... ] } }
  peer: {},

  maxPlayers: 6,
};
