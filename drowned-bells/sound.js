/* The Drowned Bells: every sound is synthesised here, no audio files. */
const Sound = (() => {
  let ac = null, out, sea, on = true;
  try { on = localStorage.getItem('bells.sound') !== 'off'; } catch (e) {}
  const NOTES = [130.8, 196, 220, 261.6, 293.7, 329.6, 392];
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    out = ac.createGain(); out.gain.value = on ? .7 : 0; const lim = ac.createDynamicsCompressor(); out.connect(lim); lim.connect(ac.destination);
    const n = ac.createBufferSource(); n.buffer = noiseBuf(4); n.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; sea = ac.createGain(); sea.gain.value = .05;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .11; lg.gain.value = .03; lfo.connect(lg); lg.connect(sea.gain); lfo.start(); n.connect(f); f.connect(sea); sea.connect(out); n.start();
  }
  function noiseBuf(s) { const b = ac.createBuffer(1, ac.sampleRate * s, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function tone(f, len, vol, type = 'sine', to = f, at = 0) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .05); }
  function noise(len, vol, f0, f1, type = 'lowpass', attack = .005) { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime; s.buffer = noiseBuf(len); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f); f.connect(g); g.connect(out); s.start(); }
  // A church bell: hum, prime, minor third, fifth, octave and upper partials, each fading at its own rate.
  function bell(f, vol, len) { [[.5, .5, 1], [1, 1, .8], [1.19, .55, .6], [1.5, .35, .5], [2, .6, .42], [2.52, .25, .3], [3.01, .2, .2], [4.16, .13, .12], [5.4, .08, .08]].forEach(([r, a, l]) => tone(f * r * (1 + Math.random() * .002), len * l, vol * a)); noise(.05, vol * .5, 3000, 900, 'bandpass'); }
  const play = {
    step: k => k === 'boat' ? noise(.4, .12, 700, 300, 'lowpass', .1) : (noise(.07, .16, 900, 300), 0),
    hit: () => { noise(.16, .5, 2600, 300); tone(170, .16, .35, 'triangle', 60); }, throw: () => noise(.22, .2, 900, 3200, 'bandpass', .08),
    boom: () => { tone(110, .55, .7, 'sine', 32); noise(.5, .55, 1400, 90); }, fall: () => tone(240, .4, .22, 'triangle', 70), splash: () => noise(.55, .4, 1900, 260, 'lowpass', .03),
    drag: () => noise(.35, .25, 500, 1400, 'bandpass', .05), bell: i => bell(NOTES[i % 7] * 2, .13, 2.6), toll: i => bell(NOTES[i % 7], .3, 6), take: () => { tone(392, .16, .12, 'triangle'); tone(588, .28, .12, 'triangle', 588, .09); },
    alarm: () => { tone(220, .3, .2, 'sawtooth', 208); tone(220, .4, .2, 'sawtooth', 200, .32); }, rite: () => { tone(98, 1.3, .28, 'sine', 147); tone(147, 1.3, .16, 'sine', 220); noise(1.1, .14, 200, 1200, 'lowpass', .5); },
    tide: () => noise(2.2, .32, 260, 1000, 'lowpass', .9), pick: () => tone(660, .06, .06, 'triangle'), turn: () => tone(294, .22, .1, 'triangle', 330),
    win: () => [0, 2, 3, 6].forEach((n, i) => setTimeout(() => bell(NOTES[n] * 1, .3, 6), i * 420)), lose: () => [3, 1, 0].forEach((n, i) => setTimeout(() => bell(NOTES[n] * .5, .3, 6), i * 700)),
  };
  const fn = (n, a) => { if (ac && on) try { play[n](a); } catch (e) {} };
  fn.wake = wake; fn.isOn = () => on; fn.toggle = () => { on = !on; try { localStorage.setItem('bells.sound', on ? 'on' : 'off'); } catch (e) {} wake(); if (out) out.gain.value = on ? .7 : 0; return on; };
  return fn;
})();
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => Sound.wake(), true);
