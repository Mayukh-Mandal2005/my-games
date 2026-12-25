// Every sound is made in code, so there is nothing to download.
var HB = globalThis.HB || (globalThis.HB = {});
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
    tick: () => note(1100, 0, .04, 'square', .04),
    done: () => { note(660, 0, .08); note(880, .07, .14); },
    ask: () => { note(392, 0, .14); note(587, .13, .22); },
    crinkle: () => [0, .04, .07, .12, .15, .2].forEach((t, i) => note(1800 + i % 3 * 700, t, .03, 'sawtooth', .035, 900)),
    humbug: () => { note(311, .22, .16, 'sawtooth', .09, 294); note(233, .4, .42, 'sawtooth', .09, 156); },
    heart: () => { note(70, 0, .12, 'sine', .5, 45); note(62, .2, .14, 'sine', .4, 40); },
    drum: () => { for (let t = 0, gap = .11; t < 1.7; t += gap, gap = Math.max(.045, gap * .95)) note(120, t, .05, 'triangle', .08 + t * .09, 70); },
    slam: () => { note(150, 0, .3, 'square', .2, 40); note(90, 0, .35, 'sine', .5, 35); },
    truth: () => [523, 659, 784, 1047].forEach((f, i) => note(f, .15 + i * .08, i === 3 ? .5 : .2, 'triangle', .22)),
    win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => note(f, [0, .12, .24, .36, .5, .66, .78, .92][i], i === 7 ? .7 : .16, 'triangle', .2)),
  };
  let off = false; try { off = localStorage.getItem('hb-mute') === '1'; } catch { /* storage blocked */ }
  HB.sound = {
    get off() { return off; },
    toggle() { off = !off; try { localStorage.setItem('hb-mute', off ? '1' : '0'); } catch { /* storage blocked */ } if (!off) this.play('pop'); return off; },
    unlock() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ctx.createGain(); out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ } },
    play(k) { if (!off && ctx && out) try { SOUNDS[k](); } catch { /* never let a sound stop the game */ } },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => HB.sound.unlock(), true);
