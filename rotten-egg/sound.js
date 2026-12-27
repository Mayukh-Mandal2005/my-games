// Every sound is made in code, so there is nothing to download.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  let ctx, out;
  const note = (f, t = 0, len = .12, type = 'triangle', vol = .18, to = f) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .008); g.gain.exponentialRampToValueAtTime(.001, s + len);
    o.connect(g).connect(out); o.start(s); o.stop(s + len + .02);
  };
  const SOUNDS = {
    pop: () => note(420, 0, .07, 'sine', .16, 700),
    tap: () => note(210 + Math.random() * 60, 0, .05, 'square', .07, 120),
    peck: n => note(330 * 2 ** (n / 12), 0, .08, 'triangle', .16),
    tick: () => note(700, 0, .06, 'square', .06),
    go: () => note(1050, 0, .28, 'square', .07),
    jump: () => note(300, 0, .16, 'triangle', .2, 1100),
    bell: () => { note(1320, 0, .5, 'sine', .16); note(1980, 0, .3, 'sine', .07); },
    good: () => [523, 659, 784].forEach((f, i) => note(f, i * .06, .14)),
    best: () => [659, 784, 988, 1319].forEach((f, i) => note(f, .12 + i * .07, .16, 'square', .07)),
    bad: () => note(190, 0, .22, 'sawtooth', .1, 90),
    chop: () => note(900, 0, .07, 'square', .08, 200),
    fox: () => note(90, 0, .35, 'sawtooth', .13, 70),
    drum: () => { for (let i = 0; i < 14; i++) note(110 + i * 4, i * .07, .06, 'triangle', .08 + i * .008); },
    crack: () => { note(1500, 0, .04, 'square', .12, 300); note(900, .05, .05, 'square', .12, 160); note(240, .1, .25, 'triangle', .2, 70); },
    splat: () => note(500, 0, .22, 'sine', .22, 60),
    hatch: () => [392, 523, 659, 784, 1047].forEach((f, i) => note(f, i * .09, .18)),
    win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => note(f, [0, .12, .24, .36, .5, .66, .78, .92][i], i === 7 ? .7 : .16, 'triangle', .2)),
  };
  let off = false; try { off = localStorage.getItem('re-mute') === '1'; } catch { /* storage blocked */ }
  EGG.sound = {
    get off() { return off; },
    toggle() { off = !off; try { localStorage.setItem('re-mute', off ? '1' : '0'); } catch { /* storage blocked */ } if (!off) this.play('pop'); return off; },
    unlock() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ctx.createGain(); out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ } },
    play(k, n) { if (!off && ctx && out) try { SOUNDS[k](n); } catch { /* never let a sound stop the game */ } },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => EGG.sound.unlock(), true);
