'use strict';
/* Original music, made of nothing but oscillators and noise: beats for the menus, a build-up for the line-ups,
   and what you hear in an arena: organ riffs, claps and the crowd chanting. */
const Mus = (() => {
  const S = { now: null, step: 0, at: 0, tm: 0, vol: 0.5, want: null }, F = n => 440 * Math.pow(2, (n - 69) / 12), ok = () => Snd.ac && Snd.on;
  /* ---------- instruments ---------- */
  const env = (g, n, a, v, t) => { g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(0.0006, n + t); };
  function osc(type, f, n, t, v, o = {}) {
    const c = Snd.ac, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, n); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, n + (o.tt || t)); if (o.det) s.detune.value = o.det; env(g, n, o.a || 0.004, v, t); let p = g;
    if (o.lp) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = o.q || 0.8; b.frequency.setValueAtTime(o.lp, n); if (o.lpt) b.frequency.exponentialRampToValueAtTime(o.lpt, n + t); s.connect(b); b.connect(g); } else s.connect(g); p.connect(o.out || Snd.music); s.start(n); s.stop(n + t + 0.03);
  }
  function nz(type, f, n, t, v, o = {}) { const c = Snd.ac, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = Snd.noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, n); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, n + t); b.Q.value = o.q || 0.7; env(g, n, o.a || 0.002, v, t); s.connect(b); b.connect(g); g.connect(o.out || Snd.music); s.start(n, Math.random()); s.stop(n + t + 0.03); }
  const I = {
    kick(n, v = 1) { osc('sine', 132, n, 0.32, 0.85 * v, { to: 42, tt: 0.12 }); nz('lowpass', 900, n, 0.02, 0.22 * v); },
    snare(n, v = 1) { nz('bandpass', 1900, n, 0.17, 0.42 * v, { q: 0.6 }); osc('triangle', 205, n, 0.1, 0.24 * v, { to: 150 }); },
    clap(n, v = 1) { for (const d of [0, 0.011, 0.023]) nz('bandpass', 1450, n + d, 0.05, 0.28 * v, { q: 1.2 }); nz('bandpass', 1300, n + 0.03, 0.16, 0.24 * v, { q: 0.9 }); },
    hat(n, v = 1) { nz('highpass', 7800, n, 0.035, 0.13 * v); }, open(n, v = 1) { nz('highpass', 7000, n, 0.2, 0.1 * v); },
    bass(n, k, t, v = 1) { osc('triangle', F(k), n, t, 0.42 * v, { a: 0.008 }); osc('sawtooth', F(k), n, t * 0.8, 0.12 * v, { lp: 480, lpt: 180 }); },
    keys(n, k, t, v = 1) { osc('triangle', F(k), n, t, 0.09 * v, { a: 0.006 }); osc('sine', F(k + 12), n, t * 0.45, 0.035 * v); osc('triangle', F(k), n, t, 0.06 * v, { det: 9 }); },
    brass(n, k, t, v = 1) { for (const d of [-9, 0, 8]) osc('sawtooth', F(k), n, t, 0.055 * v, { det: d, lp: 700, lpt: 2300, a: 0.022, q: 1.1 }); },
    pluck(n, k, t, v = 1) { osc('square', F(k), n, t, 0.055 * v, { lp: 2600, lpt: 500 }); osc('square', F(k), n + 0.19, t * 0.7, 0.018 * v, { lp: 1500, lpt: 400 }); },
    pad(n, k, t, v = 1) { for (const d of [-7, 6]) osc('sawtooth', F(k), n, t, 0.028 * v, { det: d, lp: 900, a: t * 0.3 }); },
    tom(n, k, v = 1) { osc('sine', F(k), n, 0.4, 0.6 * v, { to: F(k - 9), tt: 0.25 }); nz('lowpass', 600, n, 0.05, 0.2 * v); }
  };
  /* ---------- tunes: bpm, bars long, and what happens on each sixteenth ---------- */
  const hit = (p, i) => p[i % p.length] !== '.', num = (p, i) => (p[i % p.length] === '.' ? null : parseInt(p[i % p.length], 36));
  const T = {
    /* laid back, for the menus */
    menu: { bpm: 92, sw: 0.18, bars: 16, f(b, i, n, L) {
      const C = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [55, 59, 62, 65]][b % 4], R = [33, 29, 36, 31][b % 4], full = b >= 2 && b !== 11, top = b >= 8;
      if (full) { if (hit('x..x..x...x.....', i)) I.kick(n); if (i === 4 || i === 12) I.snare(n); if (i % 2 === 0) I.hat(n, i % 4 ? 0.7 : 1); if (b % 4 === 3 && i > 12) I.hat(n, 0.8); if (b % 2 && i === 14) I.open(n); }
      if (b >= 1 && hit('x..x..x..x..x...', i)) I.bass(n, R + (i === 9 ? 12 : i === 12 ? 7 : 0), L * 2.6); if (i === 0 || i === 7) C.forEach((k, q) => I.keys(n + q * 0.012, k, i ? L * 6 : L * 7, i ? 0.75 : 1));
      if (top) { const m = num(['c..e..g.e...c...', '9..c..e.c..9....', 'g...e...g..j.g..', 'e..d..b...d.....'][b % 4], i); if (m) I.pluck(n, 60 + m - 12 + (b > 11 ? 12 : 0), L * 3); } if (b >= 4 && b % 4 === 3 && i === 10) [67, 71, 74].forEach(k => I.brass(n, k, L * 2.4, 0.7)); } },
    /* a dusty beat from somebody's speaker, for the street court */
    street: { bpm: 88, sw: 0.24, bars: 16, f(b, i, n, L) {
      const C = [[50, 57, 60, 64], [55, 59, 65, 69], [48, 55, 59, 62], [57, 61, 64, 67]][b % 4], R = [38, 43, 36, 33][b % 4], brk = b % 8 === 7; if (hit(b % 2 ? 'x..x..x...x..x..' : 'x.....x..xx.....', i)) I.kick(n, 1.1); if (i === 4 || i === 12 || (brk && i > 13)) { I.snare(n); I.clap(n, 0.35); } if (i % 2 === 0 && !(brk && i > 11)) I.hat(n, i % 4 ? 1 : 0.7); if (i === 15 && b % 2) I.hat(n, 0.5); if (i === 10 && b % 4 === 1) I.open(n, 0.9);
      if (hit('x.....x.x..x....', i)) I.bass(n, R + (i === 11 ? 7 : i === 8 ? 12 : 0), L * 2.8, 1.05); if (i === 0 || i === 6) C.forEach((k, q) => I.keys(n + q * 0.014, k + 12, L * (i ? 4 : 5), 0.95)); if (b >= 8) { const m = num(['e...c.9...7.9...', 'b...9.7.....5...', 'c.b.7...4...7...', '9...d...c...9...'][b % 4], i); if (m) I.pluck(n, 60 + m, L * 2.4, 0.8); } if (b >= 4 && b % 4 === 3 && i === 14) I.tom(n, 43, 0.4); } },
    /* bright and busy, for All-Star weekend */
    star: { bpm: 112, sw: 0.1, bars: 8, f(b, i, n, L) {
      const R = [40, 40, 45, 47][b % 4], C = [[64, 67, 71, 74], [64, 67, 71, 74], [64, 69, 72, 76], [66, 71, 74, 78]][b % 4]; if (i % 4 === 0) I.kick(n); if (i === 4 || i === 12) I.clap(n); if (i % 4 === 2) I.open(n, 0.8); if (i % 2) I.hat(n, 0.55);
      if (hit('x.xx..x.x.xx.x..', i)) I.bass(n, R + (i === 6 || i === 11 ? 12 : i === 13 ? 10 : 0), L * 1.5); if (hit('...x..x......x..', i)) C.forEach(k => I.brass(n, k, L * 1.4, 0.8)); const m = b > 3 ? num(['c.e.g.c.j...g...', 'e...c...e.g.j...', 'c.e.h...e.c.....', 'b.e.h.b.j...h...'][b % 4], i) : null; if (m) I.pluck(n, 64 + m - 12, L * 2.2); } },
    /* the lights go down */
    intro: { bpm: 126, sw: 0, bars: 8, f(b, i, n, L) {
      if (i % 4 === 0) I.kick(n, 1.1); if (i === 4 || i === 12) I.clap(n, 0.9); if (i % 4 === 2) I.hat(n, 1.2); if (b % 2 && i > 11) I.tom(n, 45 - (i - 12) * 3, 0.5); const R = [38, 38, 34, 36][b % 4]; if (i % 2 === 0 || i === 7) I.bass(n, R, L * 1.2, 0.9);
      if (i === 0) [R + 24, R + 31, R + 36].forEach(k => I.pad(n, k, L * 15)); if (hit(b % 2 ? 'x..x..x.x.......' : 'x..x..x.........', i)) [R + 36, R + 43].forEach(k => I.brass(n, k, L * 1.6)); const m = num('0.7.c.7.f.c.7.c.', i); if (m !== null && b > 1) I.pluck(n, R + 36 + m, L * 1.4, 0.8); } },
    /* waiting for a name to be called */
    draft: { bpm: 80, sw: 0, bars: 4, f(b, i, n, L) { const C = [[50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 58, 62], [45, 52, 57, 61]][b % 4]; if (i === 0) C.forEach(k => I.pad(n, k, L * 16, 1.5)); if (i % 4 === 0) I.kick(n, 0.4); if (i % 2 === 0) I.hat(n, 0.4); if (i % 4 === 0) I.keys(n, C[(i / 4 + 1) % 4] + 12, L * 5); if (b % 4 === 3 && i > 7) I.snare(n, 0.1 + (i - 8) * 0.04); } },
    /* champions */
    champs: { bpm: 104, sw: 0, bars: 8, f(b, i, n, L) {
      const R = [48, 53, 57, 55][b % 4], C = [[60, 64, 67, 72], [60, 65, 69, 72], [60, 64, 69, 76], [62, 67, 71, 74]][b % 4]; if (i === 0 || i === 8 || i === 10) I.kick(n); if (i === 4 || i === 12) { I.snare(n, 0.9); I.clap(n, 0.5); } if (i % 2 === 0) I.hat(n); if (i % 4 === 0) I.bass(n, R - 12, L * 3.4);
      if (i === 0 || i === 6) C.forEach(k => I.brass(n, k, i ? L * 8 : L * 5, 0.9)); const m = num(['c...e.g.j.......', 'h...j.h.g.......', 'c.e.g.j.l...j...', 'j...i.j.........'][b % 4], i); if (m) I.pluck(n, 60 + m, L * 4, 1.4); } }
  };
  /* ---------- keeping time ---------- */
  function tick() {
    if (!S.now || !ok()) return; const t = T[S.now], c = Snd.ac, L = 60 / t.bpm / 4; if (S.at < c.currentTime - 0.3) S.at = c.currentTime + 0.06;
    while (S.at < c.currentTime + 0.3) { const i = S.step % 16, b = Math.floor(S.step / 16) % t.bars; t.f(b, i, S.at + (i % 2 ? L * t.sw : 0), L); S.at += L; S.step++; }
  }
  function play(k, v = 0.5) {
    S.want = k; S.vol = v; if (!Snd.mus || !ok()) { return; } if (S.now === k) { Snd.music.gain.setTargetAtTime(v, Snd.ac.currentTime, 0.2); return; }
    const go = () => { S.now = k; S.step = 0; S.at = Snd.ac.currentTime + 0.08; Snd.music.gain.cancelScheduledValues(0); Snd.music.gain.setTargetAtTime(v, Snd.ac.currentTime, 0.05); if (!S.tm) S.tm = setInterval(tick, 90); tick(); };
    if (S.now) { Snd.music.gain.setTargetAtTime(0.0001, Snd.ac.currentTime, 0.08); S.now = null; setTimeout(() => { if (S.want === k) go(); }, 260); } else go();
  }
  function stop() { S.want = null; if (!S.now || !Snd.ac) { S.now = null; return; } S.now = null; Snd.music.gain.setTargetAtTime(0.0001, Snd.ac.currentTime, 0.18); }
  /* sound came on after the tune was asked for */
  const wake = () => { if (S.want && !S.now && ok() && Snd.mus) play(S.want, S.vol); };
  const set = v => { Snd.mus = v; if (!v) { const w = S.want; stop(); S.want = w; } else wake(); };

  /* ---------- in the arena ---------- */
  function organ(notes, bpm = 150, v = 1) {
    if (!ok()) return 0; const L = 60 / bpm, n0 = Snd.ac.currentTime + 0.05; let t = 0;
    for (const [ks, d] of notes) { for (const k of [].concat(ks)) if (k) for (const [m, a, type] of [[1, 0.085, 'sine'], [2, 0.062, 'sine'], [3, 0.03, 'sine'], [4, 0.032, 'triangle'], [0.5, 0.05, 'sine']]) osc(type, F(k) * m, n0 + t * L, Math.max(0.09, d * L * 0.96), a * v, { a: 0.012, out: Snd.room, det: rnd(-4, 4) }); t += d; } return t * L;
  }
  const RIFF = [
    [[[60, 64], 0.5], [[62, 65], 0.5], [[64, 67], 0.5], [[67, 71], 1], [0, 0.25], [[64, 67], 0.5], [[67, 72], 1.6]],
    [[[57, 60], 0.75], [[57, 60], 0.25], [[60, 64], 0.5], [[62, 65], 0.5], [[64, 69], 0.75], [[62, 65], 0.25], [[64, 69], 1.5]],
    [[[55, 59, 62], 0.5], [0, 0.5], [[55, 59, 62], 0.5], [0, 0.5], [[57, 60, 64], 0.5], [[59, 62, 65], 0.5], [[60, 64, 67], 2]],
    [[60, 0.33], [64, 0.33], [67, 0.34], [72, 0.5], [67, 0.5], [[69, 72, 76], 0.5], [[71, 74, 79], 1.5]]
  ];
  const riff = () => organ(pick(RIFF), rint(138, 164));
  const stomp = (n, v) => { osc('sine', 88, n, 0.2, 0.5 * v, { to: 44, tt: 0.1, out: Snd.room }); nz('lowpass', 500, n, 0.06, 0.3 * v, { out: Snd.room }); };
  const claps = (n, v) => { for (let i = 0; i < 5; i++) nz('bandpass', rnd(1100, 1900), n + rnd(0, 0.035), 0.06, 0.42 * v, { q: 1.4, out: Snd.room }); };
  /* a few hundred people on one note: many voices, slightly apart, through the shape of a vowel */
  function voices(n, t, f0, vowel, v) { const c = Snd.ac, g = c.createGain(); g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(v, n + 0.05); g.gain.setValueAtTime(v, n + t * 0.7); g.gain.exponentialRampToValueAtTime(0.0006, n + t); g.connect(Snd.room);
    const F3 = vowel.map(([f, q, a]) => { const b = c.createBiquadFilter(), k = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; k.gain.value = a; b.connect(k); k.connect(g); return b; });
    for (let i = 0; i < 9; i++) { const o = c.createOscillator(); o.type = 'sawtooth'; const f = f0 * (i % 3 === 2 ? 1.5 : i % 3 ? 1 : 0.75) * rnd(0.965, 1.035); o.frequency.setValueAtTime(f * 1.03, n); o.frequency.linearRampToValueAtTime(f * 0.97, n + t); const k = c.createGain(); k.gain.value = 0.07; o.connect(k); for (const b of F3) k.connect(b); o.start(n + rnd(0, 0.03)); o.stop(n + t + 0.05); }
    const s = c.createBufferSource(), k = c.createGain(); s.buffer = Snd.noise; s.loop = true; k.gain.value = 0.16; s.connect(k); for (const b of F3) k.connect(b); s.start(n, Math.random()); s.stop(n + t + 0.05); }
  const EE = [[330, 5, 1], [2150, 7, 0.5], [2900, 8, 0.25]], EH = [[560, 4, 1], [1750, 6, 0.55], [2500, 7, 0.25]];
  /* DE-FENSE, stomp stomp */
  function chant(times = 3, v = 1) { if (!ok()) return 0; const n0 = Snd.ac.currentTime + 0.05, b = 0.43; for (let i = 0; i < times; i++) { const n = n0 + i * b * 4, k = v * (0.7 + i * 0.15); voices(n, 0.3, 178, EE, 0.55 * k); voices(n + b, 0.34, 158, EH, 0.6 * k); nz('highpass', 5200, n + b + 0.28, 0.16, 0.07 * k, { out: Snd.room, a: 0.03 }); stomp(n + b * 2, k); claps(n + b * 2, k); stomp(n + b * 3, k); claps(n + b * 3, k); } return times * b * 4; }
  /* clap, clap, clap-clap-clap */
  function beat(times = 2, v = 1) { if (!ok()) return 0; const n0 = Snd.ac.currentTime + 0.05, b = 0.44; for (let i = 0; i < times; i++) for (const q of [0, 1, 2, 2.5, 3]) { stomp(n0 + (i * 4 + q) * b, v * 0.7); claps(n0 + (i * 4 + q) * b, v); } return times * b * 4; }
  const drum = (t = 1.6) => { if (!ok()) return; const n0 = Snd.ac.currentTime; for (let q = 0; q < t; q += 0.045) nz('bandpass', 1700, n0 + q, 0.05, 0.12 + 0.4 * q / t, { q: 0.7, out: Snd.room }); };
  const boom = () => { if (!ok()) return; const n = Snd.ac.currentTime; const R = { out: Snd.room }; osc('sine', 120, n, 0.6, 0.9, { to: 36, tt: 0.2, ...R }); nz('lowpass', 1800, n, 0.9, 0.7, { to: 120, ...R }); for (const k of [50, 57, 62]) for (const d of [-9, 0, 8]) osc('sawtooth', F(k), n, 1.1, 0.09, { det: d, lp: 800, lpt: 2300, a: 0.02, ...R }); };
  return { S, T, play, stop, wake, set, organ, riff, chant, beat, drum, boom };
})();
