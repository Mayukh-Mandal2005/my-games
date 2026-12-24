// Every sound is made in code, so there is nothing to download.
var DK = globalThis.DK || (globalThis.DK = {});
{
  let ctx, out, hiss, off = false, last = {};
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
    bonk: p => { const v = Math.min(1, .25 + p / 700); note(190 + Math.random() * 60, 0, .16, 'triangle', .34 * v, 62); note(620 + Math.random() * 300, 0, .06, 'square', .05 * v, 240); noise(1800, 500, .06, .2 * v); },
    ram: () => { note(150, 0, .26, 'sawtooth', .08, 520); noise(500, 2400, .24, .13); },
    splash: () => { noise(2600, 260, .55, .45, .1, .6); note(330, 0, .3, 'sine', .22, 70); note(200, .38, .12, 'sine', .14, 460); note(260, .5, .1, 'sine', .1, 620); },
    crunch: () => { for (let i = 0; i < 4; i++) noise(1500 - i * 240, 600, .07, .4, i * .055, 1.4); },
    get: () => [523, 784, 1047].forEach((f, i) => note(f, i * .055, .14, 'triangle', .15)),
    save: () => note(220, 0, .35, 'sine', .25, 880), flick: () => note(900, 0, .08, 'triangle', .1, 1500),
    blast: () => { noise(300, 60, .5, .7, 0, .5); note(120, 0, .4, 'sawtooth', .16, 36); },
    count: () => note(440, 0, .1, 'square', .07), go: () => note(880, 0, .34, 'square', .08),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * .1, i === 5 ? .45 : .13, 'triangle', .2)), lose: () => [392, 349, 311, 262].forEach((f, i) => note(f, i * .13, i === 3 ? .4 : .13, 'triangle', .15)),
  };
  try { off = localStorage.getItem('dk-mute') === '1'; } catch { /* storage blocked */ }
  DK.sound = {
    get off() { return off; },
    toggle() { off = !off; try { localStorage.setItem('dk-mute', off ? '1' : '0'); } catch { /* storage blocked */ } this.play('tap'); return off; },
    unlock() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ctx.createGain(); out.gain.value = .8; out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ } },
    play(k, p) { const t = performance.now(); if (off || !ctx || !out || t - (last[k] || 0) < 45) return; last[k] = t; try { SOUNDS[k](p); } catch { /* never let a sound stop the game */ } },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => DK.sound.unlock(), true);
