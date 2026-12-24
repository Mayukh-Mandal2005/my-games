// Every sound is made in code, so there is nothing to download.
var NR = globalThis.NR || (globalThis.NR = {});
{
  let ctx, out, hiss, off = false; const last = {};
  // One tone that slides from one pitch to another and fades out.
  const note = (f, t = 0, len = .12, type = 'triangle', vol = .18, to = f) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .006); g.gain.exponentialRampToValueAtTime(.001, s + len);
    o.connect(g).connect(out); o.start(s); o.stop(s + len + .02);
  };
  // A puff of filtered noise: water, wind, bangs.
  const noise = (from, to, len, vol, t = 0, q = 1) => {
    if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + t; n.buffer = hiss; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, s); f.frequency.exponentialRampToValueAtTime(to, s + len); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.001, s + len);
    n.connect(f).connect(g).connect(out); n.start(s, Math.random() * .4, len);
  };
  const SOUNDS = {
    tap: () => note(420, 0, .07, 'sine', .14, 700),
    shoot: v => { noise(900, 3200, .09, .22 * v); note(520, 0, .07, 'sine', .1 * v, 260); }, empty: () => note(180, 0, .05, 'square', .04),
    splat: v => { noise(1400, 300, .1, .2 * v, 0, .8); note(240 + Math.random() * 80, 0, .08, 'sine', .1 * v, 90); },
    ouch: () => { noise(2200, 300, .2, .4, 0, .7); note(300, 0, .16, 'triangle', .24, 110); }, jump: () => note(260, 0, .11, 'sine', .1, 520), land: () => noise(300, 120, .07, .16),
    puff: () => noise(500, 1500, .3, .16, 0, .6), bang: () => { noise(400, 60, .5, .8, 0, .5); note(130, 0, .4, 'sawtooth', .16, 36); }, warp: () => note(300, 0, .22, 'sine', .14, 1300), pass: () => { note(700, 0, .06, 'square', .07); note(930, .07, .08, 'square', .07); },
    out: () => { noise(2600, 240, .5, .45, 0, .6); note(420, 0, .4, 'triangle', .2, 70); }, heal: () => [523, 784].forEach((f, i) => note(f, i * .06, .12, 'sine', .12)),
    nail: () => { for (let i = 0; i < 3; i++) { note(210, i * .17, .08, 'square', .12, 120); noise(2400, 900, .05, .35, i * .17, 2); } },
    count: () => note(440, 0, .1, 'square', .07), go: () => note(880, 0, .34, 'square', .08),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * .1, i === 5 ? .45 : .13, 'triangle', .2)), lose: () => [392, 349, 311, 262].forEach((f, i) => note(f, i * .13, i === 3 ? .4 : .13, 'triangle', .15)),
  };
  try { off = localStorage.getItem('nr-mute') === '1'; } catch { /* storage blocked */ }
  NR.sound = {
    get off() { return off; },
    toggle() { off = !off; try { localStorage.setItem('nr-mute', off ? '1' : '0'); } catch { /* storage blocked */ } this.play('tap'); return off; },
    // Browsers only allow sound after a click or a key press.
    unlock() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ctx.createGain(); out.gain.value = .8; out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ } },
    play(k, v = 1) { const t = performance.now(); if (off || !ctx || !out || t - (last[k] || 0) < 40) return; last[k] = t; try { SOUNDS[k](v); } catch { /* never let a sound stop the game */ } },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => NR.sound.unlock(), true);
