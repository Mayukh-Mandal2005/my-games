// Every sound is made in code, so there is nothing to download.
var FI = globalThis.FI || (globalThis.FI = {});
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
  const horn = (a, b, len) => { note(a, 0, len, 'square', .05); note(b, 0, len, 'square', .05); };
  const tune = [440, 440, 523, 440, 392, 440, 349, 392]; // the wedding band knows one tune
  const SOUNDS = {
    tap: () => note(420, 0, .07, 'sine', .14, 700),
    step: i => { note(i === 2 ? 150 : 185, 0, .09, 'triangle', .3, 70); noise(700, 300, .04, .12); }, lift: i => note([520, 620, 300, 360][i], 0, .08, 'sine', .07, [780, 930, 450, 540][i]),
    grab: () => { note(260, 0, .05, 'square', .06, 180); noise(2400, 1200, .04, .15); },
    fall: () => { note(500, 0, .4, 'sawtooth', .07, 90); }, thud: () => { noise(300, 80, .3, .7, 0, .6); note(95, 0, .22, 'triangle', .5, 42); },
    smash: () => { for (let i = 0; i < 4; i++) { noise(4200 - i * 500, 2600, .09, .3, i * .045, 3); note(1900 + Math.random() * 1500, i * .04, .1, 'triangle', .05); } },
    meow: () => { note(620, 0, .16, 'sawtooth', .08, 980); note(980, .15, .3, 'sawtooth', .08, 430); }, woof: () => { note(260, 0, .1, 'sawtooth', .16, 120); note(280, .16, .12, 'sawtooth', .16, 110); },
    horn: k => ({ 1: () => horn(620, 660, .14), 2: () => { horn(392, 494, .12); note(494, .16, .14, 'square', .05); }, 3: () => horn(440, 554, .24), 4: () => horn(175, 220, .5), 5: () => { note(150, 0, .6, 'sawtooth', .13, 205); note(205, .5, .35, 'sawtooth', .1, 140); } })[k]?.(),
    brake: () => note(1500, 0, .3, 'sawtooth', .03, 900), slap: () => { noise(1600, 500, .08, .6); note(1250, 0, .3, 'triangle', .14, 1200); }, ring: () => { for (let i = 0; i < 6; i++) note(i % 2 ? 1500 : 1750, i * .045, .04, 'square', .018); },
    buzz: () => note(610 + Math.random() * 90, 0, .16, 'sawtooth', .022, 640), bite: () => { note(700, 0, .12, 'square', .07, 1300); note(1300, .12, .2, 'square', .05, 500); }, gup: () => { note(300, 0, .07, 'sine', .3, 760); noise(900, 500, .05, .2, .06); },
    hot: () => { note(300, 0, .07, 'sine', .3, 760); noise(3000, 6000, .7, .22, .08); note(500, .1, .5, 'sawtooth', .05, 1300); }, phone: () => { for (const t of [0, .2]) for (let i = 0; i < 4; i++) note(i % 2 ? 1180 : 940, t + i * .04, .04, 'square', .05); },
    hello: () => { note(420, 0, .1, 'triangle', .14, 520); note(560, .12, .18, 'triangle', .14, 430); }, whoosh: () => noise(500, 2600, .6, .3), tickle: () => { note(330, 0, .25, 'triangle', .1, 390); note(390, .35, .3, 'triangle', .11, 480); },
    sneeze: () => { noise(1200, 4200, .1, .3); noise(3600, 700, .35, .7, .1); note(420, .08, .3, 'sawtooth', .1, 120); },
    crack: () => { noise(900, 200, .2, .5); note(130, 0, .15, 'square', .08, 60); }, pose: n => { const f = 330 + n * 55; note(f, 0, .12, 'triangle', .16); note(f * 1.5, .07, .18, 'triangle', .16); },
    dhol: n => { note(n % 4 === 0 ? 88 : 120, 0, .17, 'sine', .55, 48); if (n % 2) noise(2600, 1700, .05, .2); noise(1900, 1500, .03, .12, .25); note(tune[n % 8], 0, .2, 'sawtooth', .035); note(tune[(n * 3 + 1) % 8] * 1.5, .25, .14, 'sawtooth', .022); },
    kick: () => { note(140, 0, .14, 'triangle', .5, 55); noise(900, 250, .09, .4); }, bounce: () => note(210, 0, .09, 'sine', .22, 110), block: () => { note(330, 0, .1, 'triangle', .35, 130); noise(1500, 500, .06, .35); }, slide: () => noise(3200, 1700, .3, .1),
    goal: () => { noise(700, 1500, 1.3, .35, 0, .5); noise(1100, 900, 1.2, .25, .1, .6); [523, 659, 784].forEach((f, i) => note(f, i * .09, .22, 'triangle', .18)); }, ticket: () => { noise(2800, 1500, .07, .3); note(880, .06, .12, 'triangle', .14, 990); },
    four: () => { note(260, 0, .12, 'triangle', .5, 90); noise(2200, 700, .08, .5); noise(800, 1300, .7, .16, .1, .5); }, six: () => { note(200, 0, .16, 'triangle', .6, 60); noise(2600, 500, .1, .7); note(500, .05, .6, 'sine', .08, 1700); noise(700, 1500, 1.4, .34, .12, .5); [523, 659, 784, 1047].forEach((f, i) => note(f, .16 + i * .08, .2, 'triangle', .16)); }, smack2: () => { note(150, 0, .25, 'triangle', .6, 45); noise(700, 160, .2, .7); },
    gas: () => note(60, 0, .8, 'sawtooth', .14, 150), quake: () => { for (let i = 0; i < 5; i++) noise(120 + i * 12, 55, .9, .7, i * .6, .7); }, wind: () => { noise(400, 1300, 1.6, .22, 0, 2); noise(1300, 500, 2.4, .25, 1.4, 2); }, dark: () => note(420, 0, .7, 'sawtooth', .08, 40), mix: () => { note(300, 0, .22, 'triangle', .18, 900); note(900, .2, .22, 'triangle', .18, 300); },
    count: () => note(440, 0, .1, 'square', .06), go: () => note(880, 0, .3, 'square', .07), say: i => { note(300 + i * 70, 0, .08, 'triangle', .14, 420 + i * 70); note(380 + i * 70, .09, .1, 'triangle', .14, 300 + i * 70); },
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * .1, i === 5 ? .45 : .13, 'triangle', .2)), lose: () => [392, 349, 311, 262].forEach((f, i) => note(f, i * .16, i === 3 ? .5 : .16, 'triangle', .16)),
  };
  try { off = localStorage.getItem('fi-mute') === '1'; } catch { /* storage blocked */ }
  FI.sound = {
    get off() { return off; },
    toggle() { off = !off; try { localStorage.setItem('fi-mute', off ? '1' : '0'); } catch { /* storage blocked */ } this.play('tap'); return off; },
    unlock() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ctx.createGain(); out.gain.value = .8; out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ } },
    play(k, p) { const t = performance.now(); if (off || !ctx || !out || t - (last[k] || 0) < 45) return; last[k] = t; try { SOUNDS[k](p); } catch { /* never let a sound stop the game */ } },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => FI.sound.unlock(), true);
