/* Ring and Run: every sound is made here with the Web Audio API. There are no audio files. */
const Sound = (() => {
  let ac = null, out, roar, music, on = true, playing = false, nextBeat = 0, beat = 0;
  try { on = localStorage.getItem('ring.sound') !== 'off'; } catch (e) {}
  const VOLUME = .7;

  function wake() {                                          // browsers only allow sound after a tap or key press
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    out = ac.createGain(); out.gain.value = on ? VOLUME : 0;
    const limit = ac.createDynamicsCompressor(); out.connect(limit); limit.connect(ac.destination);
    music = ac.createGain(); music.gain.value = .5; music.connect(out);
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(); n.buffer = noiseBuffer(3); n.loop = true;
    f.type = 'lowpass'; f.frequency.value = 480; roar = ac.createGain(); roar.gain.value = .04;
    n.connect(f); f.connect(roar); roar.connect(out); n.start();
  }
  function noiseBuffer(sec) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  let hiss = null;
  function tone(f, len, vol, type = 'sine', to = f, at = 0, dest = out) {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + .05);
  }
  function noise(len, vol, f0, f1, type = 'lowpass', attack = .005, at = 0, dest = out) {
    const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime + at;
    s.buffer = hiss || (hiss = noiseBuffer(2)); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + len + .05);
  }
  // A bell is several tones at once that fade at different speeds.
  function bell(f, vol, len, at = 0) { [[.5, .4, 1], [1, 1, .8], [1.19, .4, .5], [1.5, .3, .45], [2, .6, .4], [3.01, .2, .2], [4.16, .1, .1]].forEach(([r, a, l]) => tone(f * r, len * l, vol * a, 'sine', f * r, at)); }

  // Bells rung in a row climb through this tune. The notes all fit the chords underneath.
  const TUNE = [0, 2, 4, 2, 4, 5, 7, 5, 4, 5, 7, 9, 7, 5, 7, 9], SCALE = [0, 2, 3, 5, 7, 9, 10];
  const note = n => 293.66 * 2 ** ((SCALE[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7)) / 12);
  const BASS = [0, 0, -2, -4], BPM = 132;
  function tick(danger) {                                    // called every frame; schedules music a little ahead
    if (!ac) return;
    roar.gain.setTargetAtTime(playing ? .04 + danger * .3 : .05, ac.currentTime, .15);
    if (!playing || ac.state !== 'running') return;
    if (nextBeat < ac.currentTime) nextBeat = ac.currentTime + .05;
    while (nextBeat < ac.currentTime + .15) {
      const at = nextBeat - ac.currentTime, e = beat % 8, bar = Math.floor(beat / 8), root = BASS[bar % 4];
      if (e === 0 || e === 3 || e === 6) tone(note(root - 14), .3, .3, 'triangle', note(root - 14), at, music);
      tone(note(root + [0, 2, 4, 7, 4, 2, 4, 2][e] - 7), .22, bar % 8 < 2 ? .05 : .09, 'triangle', note(root + [0, 2, 4, 7, 4, 2, 4, 2][e] - 7), at, music);
      if (e % 4 === 0) tone(120, .14, .34, 'sine', 45, at, music);
      if (e % 4 === 2) noise(.06, .12, 5000, 2500, 'bandpass', .003, at, music);
      nextBeat += 60 / BPM / 2; beat++;
    }
  }
  const play = {
    bell: i => bell(note(TUNE[i % TUNE.length] + 7), .12, 1.3), great: () => { bell(110, .5, 6); bell(146.8, .3, 6, .5); bell(220, .3, 6, 1); },
    jump: () => tone(260, .16, .14, 'triangle', 520), launch: () => { tone(220, .35, .2, 'triangle', 880); noise(.3, .15, 700, 3000, 'bandpass', .05); },
    land: () => noise(.08, .2, 700, 250), hit: () => { noise(.18, .5, 2200, 250); tone(160, .2, .35, 'triangle', 55); },
    smash: () => { noise(.22, .4, 2600, 400); tone(200, .12, .2, 'triangle', 90); }, bounce: () => tone(300, .2, .2, 'square', 760),
    splash: () => noise(.5, .4, 1900, 300, 'lowpass', .03), pony: () => [0, 2, 4, 7].forEach((n, i) => tone(note(n + 7), .2, .16, 'triangle', note(n + 7), i * .07)),
    caught: () => { noise(1.9, .9, 1800, 120, 'lowpass', .12); tone(180, 1.1, .2, 'triangle', 50); }, press: () => tone(440, .1, .12, 'triangle', 660),
  };
  const api = (name, arg) => { if (ac && on) try { play[name](arg); } catch (e) { console.error(e); } };
  return Object.assign(api, {
    wake, tick, isOn: () => on, music: v => { playing = v; if (v) beat = 0; },
    hush: v => { if (ac) v ? ac.suspend() : ac.resume(); },
    toggle: () => { on = !on; try { localStorage.setItem('ring.sound', on ? 'on' : 'off'); } catch (e) {} wake(); if (out) out.gain.value = on ? VOLUME : 0; return on; },
  });
})();
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => Sound.wake(), true);
