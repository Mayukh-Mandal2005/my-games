// Every sound is made in code, so there is nothing to download. A round lasts ten seconds, which is
// exactly five bars at 120 beats a minute, so each round plays one tune. Every new round adds a part to it,
// just as it adds a past self to the street.
var MA = globalThis.MA || (globalThis.MA = {});
{
  let ctx, out, hiss, rain, music, off = false; const last = {};
  try { off = localStorage.getItem('ma-mute') === '1'; } catch { /* storage blocked */ }
  const note = (f, t = 0, len = .12, type = 'triangle', vol = .18, to = f, bus = out) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .006); g.gain.exponentialRampToValueAtTime(.001, s + len);
    o.connect(g).connect(bus); o.start(s); o.stop(s + len + .02);
  };
  const noise = (from, to, len, vol, t = 0, q = 1, bus = out) => {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + t; n.buffer = hiss; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, s); f.frequency.exponentialRampToValueAtTime(to, s + len); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.001, s + len);
    n.connect(f).connect(g).connect(bus); n.start(s, Math.random() * .4, len);
  };
  const hz = n => 440 * 2 ** ((n - 69) / 12), BASS = [33, 33, 29, 31, 33], CHORD = [[57, 60, 64], [57, 60, 64], [57, 60, 65], [55, 59, 62], [57, 60, 64]];
  // Each part gets the bar (0 to 4), the time it starts, and where to play. A beat is half a second.
  const PARTS = [
    (b, t, m) => { for (let i = 0; i < 4; i++) note(120, t + i * .5, .16, 'sine', .34, 42, m); for (const i of [0, 3, 6]) note(hz(BASS[b] + 12), t + i * .25, .22, 'sawtooth', .07, hz(BASS[b] + 12), m); },
    (b, t, m) => { for (let i = 0; i < 8; i++) noise(8200, 7000, i % 2 ? .07 : .03, .16, t + i * .25, 2, m); },
    (b, t, m) => { for (let i = 0; i < 8; i++) note(hz(CHORD[b][i % 3] + 12), t + i * .25, .12, 'square', .022, hz(CHORD[b][i % 3] + 12), m); },
    (b, t, m) => { for (const i of [1, 3]) noise(1900, 900, .14, .3, t + i * .5, .7, m); },
    (b, t, m) => { for (const n of CHORD[b]) note(hz(n), t, 1.9, 'triangle', .035, hz(n), m); },
    (b, t, m) => { const tune = [76, 74, 72, 74, 76, 79, 76, 72]; for (let i = 0; i < 4; i++) note(hz(tune[(b * 3 + i) % 8]), t + i * .5 + .25, .3, 'triangle', .07, hz(tune[(b * 3 + i) % 8]), m); },
  ];
  const SOUNDS = {
    tap: () => note(520, 0, .06, 'sine', .14, 760),
    shot: loud => { note(980, 0, .11, 'square', .05 * loud, 210); noise(3400, 900, .06, .12 * loud); },
    spark: () => note(1900, 0, .05, 'triangle', .04, 900),
    dash: () => noise(700, 3200, .2, .22),
    hit: () => { note(300, 0, .2, 'triangle', .24, 70); noise(2400, 300, .26, .3, 0, .7); },
    hurt: () => { note(440, 0, .5, 'sawtooth', .12, 55); noise(1500, 120, .5, .4, 0, .6); },
    lamp: () => { noise(5200, 2600, .22, .3, 0, 3); [1568, 2093].forEach((f, i) => note(f, i * .05, .2, 'triangle', .12)); },
    count: () => note(440, 0, .1, 'square', .06), go: () => note(880, 0, .3, 'square', .07), tick: () => note(1320, 0, .05, 'square', .05),
    point: n => note(523 * 2 ** (min12(n) / 12), 0, .14, 'triangle', .16),
    rewind: () => { for (let i = 0; i < 16; i++) note(300 + i * 90 + Math.random() * 200, i * .085, .07, 'square', .03, 900 + i * 120); noise(500, 5200, 1.4, .2, 0, 1.6); },
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * .1, i === 5 ? .45 : .13, 'triangle', .2)), lose: () => [392, 349, 311, 262].forEach((f, i) => note(f, i * .13, i === 3 ? .4 : .13, 'triangle', .15)),
  };
  const min12 = n => [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, n)];
  MA.sound = {
    get off() { return off; },
    toggle() { off = !off; try { localStorage.setItem('ma-mute', off ? '1' : '0'); } catch { /* storage blocked */ } if (out) out.gain.value = off ? 0 : .8; this.play('tap'); return off; },
    unlock() {
      try {
        ctx ??= new (window.AudioContext || window.webkitAudioContext)();
        if (!out) {
          out = ctx.createGain(); out.gain.value = off ? 0 : .8; const soft = ctx.createDynamicsCompressor(); out.connect(soft).connect(ctx.destination);
          hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          rain = ctx.createBufferSource(); rain.buffer = hiss; rain.loop = true; const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = .035; rain.connect(f).connect(g).connect(out); rain.start();
        }
        if (ctx.state === 'suspended') ctx.resume();
      } catch { /* no audio here */ }
    },
    play(k, p) { const t = performance.now(); if (off || !ctx || !out || t - (last[k] || 0) < 40) return; last[k] = t; try { SOUNDS[k](p); } catch { /* never let a sound stop the game */ } },
    // `late` is how many seconds of the round have already gone by.
    tune(round, late = 0) {
      this.hush(); if (!ctx || !out) return;
      try { music = ctx.createGain(); music.gain.value = .75; music.connect(out); for (let b = 0; b < 5; b++) if (b * 2 >= late - .05) for (const part of PARTS.slice(0, Math.min(PARTS.length, round))) part(b, Math.max(0, b * 2 - late), music); } catch { /* no music then */ }
    },
    hush() { if (!music) return; const m = music; music = null; try { m.gain.setTargetAtTime(0, ctx.currentTime, .05); } catch { /* already gone */ } setTimeout(() => m.disconnect(), 400); },
  };
}
// iPhone and iPad only let sound start once a tap has finished, so ask again after each one.
if (typeof addEventListener === 'function') for (const t of ['pointerup', 'click']) addEventListener(t, () => MA.sound.unlock(), true);
