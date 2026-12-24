// Every sound is made in code, so there is nothing to download.
var DJ = globalThis.DJ || (globalThis.DJ = {});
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
    good: () => [523, 659, 784].forEach((f, i) => note(f, i * .07, .16)),
    mine: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .08, .24, 'triangle', .22)),
    turn: () => { note(392, 0, .14); note(587, .13, .22); },
    prank: () => { note(180, 0, .16, 'sawtooth', .1, 520); note(520, .16, .3, 'sawtooth', .1, 90); },
    faker: () => [311, 294, 277, 261].forEach((f, i) => note(f, i * .16, i === 3 ? .5 : .15, 'triangle', .2)),
    reveal: () => { note(660, 0, .1); note(494, .1, .24); },
    win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => note(f, [0, .12, .24, .36, .5, .66, .78, .92][i], i === 7 ? .7 : .16, 'triangle', .2)),
  };
  let off = false; try { off = localStorage.getItem('dj-mute') === '1'; } catch { /* storage blocked */ }
  DJ.sound = {
    get off() { return off; },
    toggle() { off = !off; try { localStorage.setItem('dj-mute', off ? '1' : '0'); } catch { /* storage blocked */ } if (!off) this.play('pop'); return off; },
    unlock() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ctx.createGain(); out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ } },
    play(k) { if (!off && ctx && out) try { SOUNDS[k](); } catch { /* never let a sound stop the game */ } },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => DJ.sound.unlock(), true);
