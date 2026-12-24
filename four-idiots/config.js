// Settings you may want to change after you put the game online.
var FI = globalThis.FI || (globalThis.FI = {});
FI.config = {
  // Leave empty to connect players directly to each other (free, nothing to set up).
  // Put the address of your own relay here to route the game through it instead,
  // e.g. 'wss://games-relay.your-name.workers.dev'. The relay in ../dunkem/server works as it is.
  relay: '',

  // Extra PeerJS options, only used when `relay` is empty. A TURN server helps
  // players behind strict networks: { config: { iceServers: [ ... ] } }
  peer: {},

  maxPlayers: 8, // from the fifth player on, two people share a limb
};
