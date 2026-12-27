// Every sound is made in code, so there is nothing to download.
var PK = globalThis.PK || (globalThis.PK = {});
{
  let ctx, out, hiss; const last = {};
  const note = (f, t = 0, len = .12, type = 'triangle', vol = .18, to = f) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .006); g.gain.exponentialRampToValueAtTime(.001, s + len);
    o.connect(g).connect(out); o.start(s); o.stop(s + len + .02);
  };
  const rip = (len, vol, freq, t = 0) => { // torn paper
    if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + t; b.buffer = hiss; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8;
    g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.001, s + len); b.connect(f).connect(g).connect(out); b.start(s, Math.random() * .2, len);
  };
  const SOUNDS = {
    pop: () => note(420, 0, .07, 'sine', .16, 700), tick: () => note(1100, 0, .04, 'square', .04),
    leap: () => note(210, 0, .16, 'sine', .16, 520), boing: () => { note(170, 0, .28, 'sine', .22, 420); note(340, .05, .2, 'sine', .08, 260); }, land: () => note(120, 0, .08, 'sine', .2, 60),
    hit: n => { rip(.12 + n * .015, .34, 2600); note(200 - n * 8, 0, .16, 'square', .1, 50); note(95, 0, .2, 'sine', .32, 42); }, swish: () => rip(.13, .09, 3800), snip: () => { rip(.05, .3, 5200); rip(.22, .2, 1900, .06); note(700, .05, .3, 'triangle', .1, 160); },
    none: () => {}, kick: () => { note(150, 0, .16, 'sine', .34, 45); rip(.07, .2, 1300); }, shot: () => { note(620, 0, .09, 'sine', .16, 180); rip(.05, .12, 1500); }, cannon: () => { note(300, 0, .28, 'sine', .3, 50); rip(.2, .25, 700); }, splat: n => { rip(.1 + n * .02, .22, 900); note(240, 0, .1, 'sine', .14, 90); },
    spin: () => [0, .16, .32, .48].forEach(t => rip(.16, .14, 2600 + t * 2200, t)), dash: () => { rip(.32, .24, 4200); note(300, 0, .25, 'triangle', .08, 1300); }, charge: () => { note(110, 0, .6, 'sawtooth', .06, 440); note(880, .1, .5, 'sine', .06, 1760); }, thunder: () => { rip(.09, .5, 4200); rip(.48, .5, 420, .03); note(70, .02, .6, 'sawtooth', .16, 30); },
    clang: () => { note(1480, 0, .22, 'square', .05, 1400); note(2210, 0, .3, 'triangle', .1, 2150); }, thud: () => { note(140, 0, .09, 'triangle', .22, 60); rip(.05, .1, 900); },
    eye: () => { note(900, 0, .06, 'sine', .22, 1700); note(500, .07, .3, 'sine', .14, 1100); }, out: () => { rip(.45, .4, 1500); note(420, 0, .5, 'sawtooth', .1, 60); },
    bell: () => [0, .16].forEach(t => { note(1245, t, .5, 'triangle', .16); note(1870, t, .35, 'sine', .07); }), done: () => [523, 659, 784].forEach((f, i) => note(f, i * .07, .16)),
    win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => note(f, [0, .12, .24, .36, .5, .66, .78, .92][i], i === 7 ? .7 : .16, 'triangle', .2)),
  };
  let off = false; try { off = localStorage.getItem('pk-mute') === '1'; } catch { /* storage blocked */ }
  PK.sound = {
    get off() { return off; },
    toggle() { off = !off; try { localStorage.setItem('pk-mute', off ? '1' : '0'); } catch { /* storage blocked */ } if (!off) this.play('pop'); return off; },
    unlock() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ctx.createGain(); out.gain.value = .8; out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ } },
    play(k, n = 1) { const t = performance.now(); if (off || this.hush || !ctx || !out || t - (last[k] || 0) < 45) return; last[k] = t; try { SOUNDS[k](n); } catch { /* never let a sound stop the game */ } },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => PK.sound.unlock(), true);
