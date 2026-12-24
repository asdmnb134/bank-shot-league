'use strict';
/* All sound is synthesised here, nothing is recorded. Nothing plays until the first click or key.
   Court sounds go through a small echo, so they sit in a big room. */
const Snd = {
  on: true, mus: true, ac: null, last: {}, tense: 0,
  start() {
    if (this.ac || !this.on) { if (this.ac && this.ac.state === 'suspended') this.ac.resume().catch(() => {}); return; }
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const ac = (this.ac = new A()); this.out = ac.createGain(); this.out.gain.value = 0.5;
      const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.attack.value = 0.003; lim.release.value = 0.2; this.out.connect(lim); lim.connect(ac.destination);
      const n = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
      // the room: a second of fading noise used as an echo
      const len = Math.floor(ac.sampleRate * 1.3), ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < len; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 500 ? i / 500 : 1); }
      const cv = ac.createConvolver(), wet = ac.createGain(); cv.buffer = ir; this.wet = wet; wet.gain.value = this.at === 'out' ? 0.07 : this.at === 'gym' ? 0.62 : 0.34; if (this.wx) this.sky(this.wx); this.room = ac.createGain(); this.room.connect(this.out); this.room.connect(cv); cv.connect(wet); wet.connect(this.out);
      this.music = ac.createGain(); this.music.gain.value = 0; this.music.connect(this.out);
      // the crowd: a low murmur, voices in the middle and a bright edge that comes in when it is loud
      this.bed = ac.createGain(); this.bed.gain.value = 0; this.bed.connect(this.out);
      this.beds = [[360, 0.6, 0.9], [780, 0.7, 0.8], [1500, 0.8, 0.14]].map(([f, q, v], i) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = n; s.loop = true; s.playbackRate.value = 0.8 + i * 0.13; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; s.connect(b); b.connect(g); g.connect(this.bed); s.start(0, i * 0.5); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.13 + i * 0.09; lg.gain.value = v * 0.22; l.connect(lg); lg.connect(g.gain); l.start(); return { b, g }; });
    } catch (e) { this.ac = null; }
  },
  set(v) { this.on = v; if (v) this.start(); if (this.out) this.out.gain.value = v ? 0.5 : 0; },
  /* outside there is no echo and only a few people; an empty gym rings */
  place(k) { this.at = k; if (this.wet) this.wet.gain.value = k === 'out' ? 0.07 : k === 'gym' ? 0.62 : 0.34; },
  /* a chain net or a rope one */
  net(k) { this.chain = k === 'chain'; },
  /* weather that goes on as long as you are out in it: rain on asphalt, or wind over snow */
  sky(k) {
    this.wx = k === 'rain' || k === 'snow' ? k : null; if (!this.ac) return; const c = this.ac, t = c.currentTime; if (this.air) { const a = this.air; this.air = null; a.g.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => a.s.forEach(s => { try { s.stop(); } catch (e) { /* already stopped */ } }), 1500); } if (!this.wx) return;
    const g = c.createGain(), s = []; g.gain.value = 0; g.gain.setTargetAtTime(1, t, 0.8); g.connect(this.out);
    for (const [type, f, q, v, r] of this.wx === 'rain' ? [['highpass', 5200, 0.5, 0.05, 1], ['bandpass', 1250, 0.6, 0.045, 0.8], ['bandpass', 420, 0.8, 0.03, 0.6]] : [['bandpass', 420, 1.8, 0.09, 0.5], ['bandpass', 900, 3, 0.03, 0.7]]) {
      const n = c.createBufferSource(), b = c.createBiquadFilter(), h = c.createGain(); n.buffer = this.noise; n.loop = true; n.playbackRate.value = r; b.type = type; b.frequency.value = f; b.Q.value = q; h.gain.value = v; n.connect(b); b.connect(h); h.connect(g); n.start(0, Math.random()); s.push(n);
      if (this.wx === 'snow') { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.07 + f / 9000; lg.gain.value = f * 0.35; l.connect(lg); lg.connect(b.frequency); l.start(); s.push(l); }
    }
    this.air = { g, s };
  },
  /* links of chain knocking together: how hard, and for how long */
  chains(v, n) { const R = this.room; for (let i = 0; i < n; i++) { const f = rnd(2700, 7600), at = 0.008 + i * rnd(0.014, 0.03), k = 1 - i / n * 0.8; this.tone(f, rnd(0.04, 0.12), 'triangle', 0.055 * v * k, f * 0.985, at, R); if (i % 2 === 0) this.tone(f * 0.41, 0.03, 'square', 0.012 * v * k, null, at, R); if (i % 3 === 0) this.hiss(0.03, 6800, 3, 0.17 * v * k, null, at + 0.004, R); } },
  /* how loud the crowd is, and how nervous: a tight finish lifts the pitch of the whole building */
  level(v, tense = 0) { if (!this.ac || !this.on) return; const t = this.ac.currentTime; this.bed.gain.setTargetAtTime(v * (1 + tense * 1.1), t, 0.3); this.beds[1].b.frequency.setTargetAtTime(780 + tense * 420, t, 0.6); this.beds[2].g.gain.setTargetAtTime(0.14 + tense * 0.5 + v * 0.8, t, 0.5); },
  tone(f, t, type = 'sine', v = 0.3, to, at = 0, dest) {
    if (!this.ac || !this.on) return; const c = this.ac, o = c.createOscillator(), g = c.createGain(), n = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t); o.connect(g); g.connect(dest || this.out); o.start(n); o.stop(n + t + 0.02);
  },
  hiss(t, f, q, v, to, at = 0, dest, type = 'bandpass', rise = 0) {
    if (!this.ac || !this.on) return; const c = this.ac, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), n = c.currentTime + at;
    s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, n); if (to) b.frequency.exponentialRampToValueAtTime(to, n + t); b.Q.value = q;
    if (rise) { g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(v, n + rise); } else g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t); s.connect(b); b.connect(g); g.connect(dest || this.out); s.start(n, Math.random()); s.stop(n + t + 0.02);
  },
  /* a sneaker catching the floor: a chirp that jumps up and slides away, with a rattle in it */
  squeak(v = 1) {
    if (!this.ac || !this.on) return; const c = this.ac, n = c.currentTime, o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), g = c.createGain(), b = c.createBiquadFilter(), f = rnd(1500, 2300), t = rnd(0.05, 0.12);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, n); o.frequency.linearRampToValueAtTime(f * rnd(1.2, 1.5), n + t * 0.35); o.frequency.exponentialRampToValueAtTime(f * rnd(0.8, 1.1), n + t); m.frequency.value = rnd(110, 190); mg.gain.value = f * 0.1; m.connect(mg); mg.connect(o.frequency);
    b.type = 'bandpass'; b.frequency.value = f * 1.3; b.Q.value = 4; g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.34 * v, n + 0.008); g.gain.exponentialRampToValueAtTime(0.001, n + t); o.connect(b); b.connect(g); g.connect(this.room); o.start(n); m.start(n); o.stop(n + t + 0.02); m.stop(n + t + 0.02);
  },
  /* thousands of people: noise through the shapes of an open mouth, swelling up and dying away */
  roar(v, t = 1.6) { const k = rnd(0.94, 1.08); this.hiss(t, 620 * k, 1.1, 1.15 * v, 880 * k, 0, this.room, 'bandpass', 0.09); this.hiss(t * 0.9, 1150 * k, 1.6, 0.8 * v, 1500 * k, 0.02, this.room, 'bandpass', 0.12); this.hiss(t * 0.7, 2600, 1.2, 0.3 * v, 3000, 0.03, this.room, 'bandpass', 0.14); if (v > 0.75) for (let i = 0; i < 3; i++) this.tone(rnd(1700, 2500), rnd(0.25, 0.5), 'sine', 0.018, rnd(2400, 3200), rnd(0.1, 0.8), this.room); },
  play(k, d = {}) {
    if (!this.ac || !this.on) return;
    const now = this.ac.currentTime; if (now - (this.last[k] ?? -1) < 0.05) return; this.last[k] = now; const R = this.room;
    switch (k) {
      case 'bounce': { const v = d.v || 0.5, j = rnd(0.93, 1.07); this.tone(128 * j, 0.13, 'sine', 0.5 * v, 54, 0, R); this.tone(255 * j, 0.05, 'triangle', 0.2 * v, 130, 0, R); this.hiss(0.025, 1700, 0.9, 0.2 * v, 900, 0, R); break; }
      case 'swish': {
        if (this.chain) this.chains(d.dunk ? 1.35 : 1.1, d.dunk ? 20 : 15);
        if (d.dunk) { // hands on the rim, then the glass and the springs
          const b = d.big ? 1.35 : 1; this.tone(74, 0.42, 'sine', 0.5 * b, 34, 0, R); this.hiss(0.1, 420, 0.8, 0.5 * b, 180, 0, R); for (const [f, v, t] of [[318, 0.2, 0.7], [742, 0.12, 0.5], [1187, 0.08, 0.4], [1930, 0.05, 0.25]]) this.tone(f * rnd(0.98, 1.02), t * b, 'triangle', v, f * 0.97, 0.01, R); for (let i = 0; i < 4; i++) this.tone(300 - i * 8, 0.08, 'square', 0.035 * b, null, 0.12 + i * 0.075, R); this.hiss(0.2, 2600, 0.7, 0.16, 1200, 0.05, R); break;
        }
        // the net splash: a crisp slap as the ball hits the strings, a rush of cord, and the patter of the net falling back
        const c = (d.sure ? 1.9 : d.clean ? 1.6 : 0.95) * (this.chain ? 0.42 : 1); this.hiss(0.045, 5200, 0.6, 0.55 * c, 3800, 0, R, 'highpass'); this.hiss(0.24, 4300, 0.8, 0.5 * c, 1150, 0.012, R); this.hiss(0.13, 1500, 0.8, 0.24 * c, 600, 0.02, R); this.tone(210, 0.07, 'sine', 0.13 * c, 90, 0.01, R);
        for (let i = 0; i < 5; i++) this.hiss(0.03, rnd(4800, 7200), 1.6, 0.13 * c * (1 - i * 0.16), null, 0.15 + i * rnd(0.03, 0.046), R); if (d.sure) { this.tone(1568, 0.22, 'sine', 0.07, null, 0.02, R); this.tone(2349, 0.3, 'sine', 0.055, null, 0.08, R); } break;
      }
      case 'rim': { if (this.chain) this.chains(0.45 + (d.v || 0.5) * 0.35, 6); const v = 0.35 + (d.v || 0.5) * 0.65, j = rnd(0.95, 1.06); for (const [f, a, t] of [[392, 0.22, 0.34], [886, 0.15, 0.26], [1431, 0.09, 0.17], [2210, 0.05, 0.1]]) this.tone(f * j, t, 'triangle', a * v, f * j * 0.985, 0, R); this.tone(118, 0.09, 'sine', 0.26 * v, 70, 0, R); this.hiss(0.02, 2400, 1, 0.24 * v, null, 0, R); break; }
      case 'board': this.tone(176, 0.15, 'sine', 0.42, 92, 0, R); this.tone(520, 0.08, 'triangle', 0.13, 400, 0, R); this.hiss(0.04, 900, 0.9, 0.26, null, 0, R); break;
      case 'whistle': for (let i = 0; i < 9; i++) this.tone(2380 + (i % 2) * 210, 0.045, 'square', 0.11, null, i * 0.03, R); this.hiss(0.28, 2600, 5, 0.3, null, 0, R); break;
      case 'buzzer': for (const [f, v] of [[196, 0.17], [233, 0.12], [294, 0.08], [98, 0.14]]) this.tone(f, 0.95, 'sawtooth', v, null, 0, R); break;
      case 'squeak': if (Math.random() < 0.6) this.squeak(); break;
      case 'pass': this.hiss(0.09, 1300, 1.2, 0.3, 2100, 0, R); break;
      case 'grab': this.hiss(0.05, 700, 1, 0.24, 300, 0, R); this.tone(150, 0.06, 'sine', 0.2, 90, 0, R); break;
      case 'block': this.tone(140, 0.2, 'sine', 0.5, 55, 0, R); this.hiss(0.07, 1100, 0.8, 0.5, 500, 0, R); break;
      case 'thud': this.tone(96, 0.14, 'sine', 0.36, 48, 0, R); this.hiss(0.05, 500, 0.8, 0.26, 220, 0, R); break;
      case 'dive': this.hiss(0.34, 1500, 0.8, 0.34, 420, 0, R); this.tone(88, 0.18, 'sine', 0.42, 44, 0.03, R); this.hiss(0.06, 480, 0.8, 0.34, 200, 0.03, R); this.squeak(0.7); break;
      case 'taunt': if (this.at === 'gym') break; for (let i = 0; i < 3; i++) { const f = rnd(300, 420); this.hiss(0.42, f * 2, 3.2, 0.16, f * 1.35, i * 0.05, R, 'bandpass', 0.1); } if (!this.at) this.roar(0.3, 0.9); break;
      case 'run': this.hiss(0.6, 380, 0.8, 0.3, 4200, 0, null, 'bandpass', 0.2); [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.16, 'square', 0.08, null, 0.1 + i * 0.07)); this.tone(60, 0.5, 'sine', 0.5, 42, 0.36); break;
      case 'train': this.hiss(7, 90, 0.7, 0.55, 150, 0, R, 'lowpass', 2); this.hiss(2.4, 3300, 9, 0.05, 2500, 1.4, R, 'bandpass', 0.7); for (let i = 0; i < 9; i++) { this.tone(70, 0.07, 'sine', 0.26, 50, 0.2 + i * 0.21 + i * i * 0.012, R); this.tone(66, 0.07, 'sine', 0.2, 48, 0.28 + i * 0.21 + i * i * 0.012, R); } break;
      case 'plan': this.tone(620, 0.06, 'square', 0.06); this.tone(830, 0.09, 'square', 0.06, null, 0.06); break;
      case 'steal': this.hiss(0.08, 2100, 1.4, 0.6, 1200, 0, R); this.squeak(0.8); break;
      case 'groan': if (this.at) { if (this.at === 'out') this.hiss(0.5, 560, 1.6, 0.22, 300, 0, R, 'bandpass', 0.08); break; } this.hiss(0.9, 520, 1.4, 0.95, 250, 0, R, 'bandpass', 0.08); this.hiss(0.7, 900, 1.8, 0.4, 460, 0.02, R, 'bandpass', 0.1); break;
      case 'cheer': { const v = d.v || 0.3; if (this.at === 'gym') break; if (this.at) { this.roar(v * 0.32, 0.5 + v * 0.6); for (let i = 0; i < 5 + v * 9; i++) this.hiss(0.035, rnd(1000, 1900), 1.5, rnd(0.08, 0.2) * v, null, 0.1 + i * rnd(0.05, 0.1), R); break; } this.roar(v, 0.8 + v * 1.7); break; }
      case 'whoosh': this.hiss(0.34, 420, 0.9, 0.6, 2800, 0, null, 'bandpass', 0.06); break;
      case 'word': { const f = [250, 215, 150, 285][d.who || 0] * rnd(0.94, 1.08); this.tone(f, 0.045, 'triangle', 0.11, f * 0.92); break; }
      case 'click': this.tone(520, 0.05, 'square', 0.09, 700); break;
      case 'move': this.tone(360, 0.035, 'square', 0.035, 430); break;
      case 'slam': this.tone(92, 0.32, 'sine', 0.5, 40); this.hiss(0.16, 900, 0.7, 0.28, 240); break;
      case 'tick': this.tone(880, 0.04, 'square', 0.05); break;
      case 'heart': this.tone(62, 0.16, 'sine', 0.8, 42); this.tone(56, 0.18, 'sine', 0.6, 38, 0.17); break;
      case 'takeover': for (let i = 0; i < 6; i++) this.tone(220 * Math.pow(2, [0, 3, 7, 10, 12, 15][i] / 12), 0.3, 'sawtooth', 0.05, null, i * 0.05); this.hiss(0.7, 500, 0.7, 0.28, 5200); this.tone(55, 0.7, 'sine', 0.5, 40, 0.28); break;
      case 'rel': if (d.g) { this.tone(1318, 0.09, 'sine', 0.13); this.tone(1976, 0.2, 'sine', 0.13, null, 0.05); } break;
      case 'tkready': if (d.you) [659, 880, 1109].forEach((f, i) => this.tone(f, 0.14, 'square', 0.09, null, i * 0.07)); break;
      case 'goal': [784, 988, 1319].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.24, null, i * 0.09)); break;
      case 'win': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.28, 'square', 0.14, null, i * 0.13)); break;
    }
  }
};
