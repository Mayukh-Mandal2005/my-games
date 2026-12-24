// Settings you may want to change after you put the game online.
var PU = globalThis.PU || (globalThis.PU = {});
PU.config = {
  // Leave empty when the whole site runs on Cloudflare: the game finds the shared pile by itself.
  // If the page is hosted somewhere else (GitHub Pages, say), put the Cloudflare address here,
  // e.g. 'wss://peakgames.mandalbuilds.workers.dev/pile-up/live'.
  server: '',
};
