// The band. Drums, tune and effects are all made in code, so there is nothing to download.
var WY = globalThis.WY || (globalThis.WY = {});
{
  let ctx, out, music, noise, timer, step = 0, at = 0, mode = 'soft';
  const note = (f, t = 0, len = .12, type = 'triangle', vol = .16, to = f, dest = out) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = Math.max(ctx.currentTime, t > 5 ? t : ctx.currentTime + t);
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .008); g.gain.exponentialRampToValueAtTime(.001, s + len);
    o.connect(g).connect(dest); o.start(s); o.stop(s + len + .02);
  };
  const hiss = (s, len, vol, hz, dest = music) => { const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = noise; f.type = 'bandpass'; f.frequency.value = hz; g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.001, s + len); b.connect(f).connect(g).connect(dest); b.start(s, Math.random() * .5, len + .02); };
  // One bar is 16 steps. D: deep drum, t: high drum, c: clap.
  const BEAT = { D: 'x..x..x.x..x..x.', t: '..x..x.x..x..xxx', c: '....x.......x...' }, TUNE = [0, 2, 4, 5, 4, 2, 0, -3, 0, 4, 7, 5, 4, 2, 4, 0], SCALE = 293.7;
  const beat = () => { // looks a little ahead so the rhythm never stumbles
    if (at < ctx.currentTime) at = ctx.currentTime + .05;
    while (at < ctx.currentTime + .35) {
      const i = step % 16, bar = Math.floor(step / 16), loud = mode === 'dance', still = mode === 'photo' || mode === 'dark', bad = mode === 'bad';
      if (!still) {
        if (BEAT.D[i] === 'x') note(loud ? 120 : 105, at, .2, 'sine', loud ? .5 : .26, 52, music);
        if (BEAT.t[i] === 'x') { note(330, at, .07, 'triangle', loud ? .16 : .07, 240, music); hiss(at, .04, loud ? .12 : .05, 2400); }
        if (loud && BEAT.c[i] === 'x') hiss(at, .12, .4, 1300);
        if (loud || bad ? i % 2 === 0 : i % 4 === 0 && bar % 2 === 0) { const n = bad ? Math.floor(Math.random() * 13) - 3 : TUNE[(i / 2 + (bar % 2) * 8) % 16]; note(SCALE * 2 ** (n / 12) * (loud ? 2 : 1), at, loud ? .17 : .3, loud || bad ? 'sawtooth' : 'triangle', loud ? .045 : .05, undefined, music); }
      } else if (mode === 'photo' && i % 8 === 0) note(1400, at, .03, 'square', .03, 1400, music);
      at += loud ? .125 : .15; step++;
    }
  };
  const S = {
    pop: () => note(420, 0, .07, 'sine', .16, 700), tick: () => note(1100, 0, .04, 'square', .04),
    prank: () => { note(280, 0, .12, 'square', .06, 620); note(620, .12, .2, 'square', .06, 240); }, mine: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .07, .22, 'triangle', .2)),
    caught: () => { [392, 370, 349, 262].forEach((f, i) => note(f, i * .15, i === 3 ? .6 : .16, 'sawtooth', .09)); }, wrong: () => { note(196, 0, .3, 'sawtooth', .12, 130); note(147, .22, .45, 'sawtooth', .12, 90); },
    away: () => [784, 988, 1175].forEach((f, i) => note(f, i * .09, .2, 'triangle', .14)), point: () => { note(880, 0, .08, 'square', .06); note(1175, .09, .1, 'square', .06); },
    dance: () => [523, 587, 659, 784].forEach((f, i) => note(f, i * .06, .14, 'sawtooth', .08)), photo: () => { note(1568, 0, .5, 'sine', .14); note(1047, .12, .5, 'sine', .1); }, dark: () => note(420, 0, .9, 'sawtooth', .12, 40), snap: () => hiss(ctx.currentTime, .15, .8, 3000, out),
    start: () => [392, 523, 659, 784, 1047].forEach((f, i) => note(f, i * .08, .2, 'triangle', .16)), win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => note(f, [0, .12, .24, .36, .5, .66, .78, .92][i], i === 7 ? .7 : .16, 'triangle', .2)),
  };
  let off = false; try { off = localStorage.getItem('wiy-mute') === '1'; } catch { /* storage blocked */ }
  const vol = () => { if (out) out.gain.value = off || document.hidden ? 0 : 1; };
  WY.sound = {
    get off() { return off; }, mode(m) { mode = m; },
    toggle() { off = !off; try { localStorage.setItem('wiy-mute', off ? '1' : '0'); } catch { /* storage blocked */ } vol(); return off; },
    unlock() {
      try {
        if (!ctx) {
          ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.connect(ctx.destination); music = ctx.createGain(); music.gain.value = .55; music.connect(out);
          noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; vol(); document.addEventListener('visibilitychange', vol);
        }
        if (ctx.state === 'suspended') ctx.resume();
      } catch { /* no audio here */ }
    },
    band(on) { if (!on) { clearInterval(timer); timer = null; } else if (ctx && !timer) timer = setInterval(() => { try { beat(); } catch { /* skip a beat */ } }, 90); },
    play(k) { if (!off && ctx && out) try { S[k](); } catch { /* never let a sound stop the game */ } },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => WY.sound.unlock(), true);
