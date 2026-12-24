// Every sound is made in code, so there is nothing to download.
var PU = globalThis.PU || (globalThis.PU = {});
{
  let ctx, out, hiss, off = false; const last = {};
  const note = (f, t = 0, len = .12, type = 'triangle', vol = .18, to = f) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .006); g.gain.exponentialRampToValueAtTime(.001, s + len);
    o.connect(g).connect(out); o.start(s); o.stop(s + len + .02);
  };
  const noise = (from, to, len, vol, t = 0, q = 1) => {
    if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + t; n.buffer = hiss; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, s); f.frequency.exponentialRampToValueAtTime(to, s + len); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.001, s + len);
    n.connect(f).connect(g).connect(out); n.start(s, Math.random() * .4, len);
  };
  const SOUNDS = {
    tap: () => note(420, 0, .07, 'sine', .14, 700),
    jump: () => note(260, 0, .13, 'triangle', .13, 560),
    land: () => note(150, 0, .07, 'sine', .16, 80),
    body: () => { note(210 + Math.random() * 50, 0, .11, 'sine', .22, 95); noise(700, 300, .06, .07); },   // landing on someone
    spike: () => { noise(2400, 400, .13, .3); note(240, .02, .28, 'sawtooth', .09, 60); note(520, .05, .3, 'sine', .14, 130); },
    saw: () => { noise(3400, 1800, .28, .3, 0, 3); note(180, 0, .3, 'sawtooth', .1, 60); },
    beam: () => { for (let i = 0; i < 6; i++) note(900 + Math.random() * 1200, i * .04, .05, 'square', .05, 200); note(110, 0, .4, 'sawtooth', .1, 50); },
    stomp: () => { note(90, 0, .3, 'sine', .5, 34); noise(500, 90, .22, .5, 0, .6); },
    thud: v => { note(75, 0, .16, 'sine', .22 * v, 36); },
    camp: () => [392, 523, 659, 784].forEach((f, i) => note(f, i * .09, .2, 'triangle', .17)),
    top: () => [523, 659, 784, 1047, 880, 1047, 1319].forEach((f, i) => note(f, i * .12, i === 6 ? .7 : .16, 'triangle', .2)),
    thanks: () => [660, 880].forEach((f, i) => note(f, i * .08, .12, 'sine', .12)),
  };
  try { off = localStorage.getItem('pu-mute') === '1'; } catch { /* storage blocked */ }
  PU.sound = {
    get off() { return off; },
    toggle() { off = !off; try { localStorage.setItem('pu-mute', off ? '1' : '0'); } catch { /* storage blocked */ } this.play('tap'); return off; },
    unlock() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ctx.createGain(); out.gain.value = .8; out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ } },
    play(k, p) { const t = performance.now(); if (off || !ctx || !out || t - (last[k] || 0) < 45) return; last[k] = t; try { SOUNDS[k](p); } catch { /* never let a sound stop the game */ } },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => PU.sound.unlock(), true);
