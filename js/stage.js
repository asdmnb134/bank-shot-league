'use strict';
/* Scenes played out on the court with the lights down: the line-ups before a game and the trophy show after the Finals.
   A scene borrows a match for its arena, teams and benches, and tells every player where to stand and what to do. */
const Show = (() => {
  /* someone on the floor who does what they are told */
  const cast = (p, team, x, y) => ({ p, team, x, y, z: 0, vx: 0, vy: 0, st: 'run', hot: 0, tkT: 0, joy: 0, en: 100, ph: rnd(8), v: { st: '' }, a: 'idle', d: 0, sp: 6, t: rnd(3), q: null, to: null });
  /* walk towards a spot; true once there */
  function go(e, dt, v = 17) { if (!e.to) return true; const dx = e.to[0] - e.x, dy = e.to[1] - e.y, d = hyp(dx, dy); if (d < 0.35) { e.x = e.to[0]; e.y = e.to[1]; e.vx = e.vy = 0; e.to = null; return true; } const s = Math.min(v, d * 6 + 3); e.vx = dx / d * s; e.vy = dy / d * s; e.x += e.vx * dt; e.y += e.vy * dt; e.ph += s * dt; return false; }
  function pose(e, dt) {
    e.t += dt; let a = e.a, f, d = e.d; if (hyp(e.vx, e.vy) > 1) { a = hyp(e.vx, e.vy) > 14 ? 'sprint' : 'run'; f = Math.floor(e.ph * 1.15) & 7; d = dir8(e.vx, e.vy); e.d = d; } else f = e.f != null ? e.f : Math.floor(e.t * e.sp) % Art.actN(a);
    e.q = { a, f, d, fl: !!e.fl, ball: !!e.ball, gx: e.x * SX, gy: e.y * SY, x: e.x * SX + (e.ox || 0), y: e.y * SY - e.z * SZ, h: e.z * SZ, sy: e.sy };
  }
  /* the match object the renderer sees */
  function wrap(m, on) { const s = Object.create(m); s.clip = true; s.P = []; s.U = []; s.ph = 'show'; s.brk = null; s.over = false; s.ft = null; s.pos = null; s.clock = 60; s.sc = 24; s.pt = 9; s.b = { x: 47, y: 25, z: 0, h: { x: 47, y: 25 }, k: 'held' }; s.T = m.T.map(T => Object.assign(Object.create(T), { on: on ? T.on : [] })); return s; }
  const spot = (e, r, c) => ({ x: e.x * SX, y: e.y * SY, r, c });

  /* ---------- line-ups ---------- */
  class Intro {
    constructor(R, m, ui) {
      this.R = R; this.ui = ui; this.src = m; this.m = wrap(m); this.t = 0; this.step = -1; this.n = -1; this.done = false; this.dark = 0; this.gone = [];
      R.show = { dark: 0, spots: [] }; R.look(47 * SX, 20 * SY, true); Mus.play('intro', 0.55); this.next(); }
    five(i) { return this.src.T[i].on; }
    seat(i, k) { const s = this.R.seats[i][i ? k : 6 - k]; return [s[0] / SX, (s[1] + 6) / SY]; }
    call(i, k) { const e = this.five(i)[k], s = this.seat(i, k), c = cast(e.p, i, s[0], Math.max(-1.5, s[1])); this.m.T[i].on.push(e); pose(c, 0); this.m.P.push(c); return c; }
    next() {
      this.n++; this.at = this.t; const T = this.src.T;
      if (this.n === 0) { this.ui.open(T); this.dur = 1.9; }
      else if (this.n === 1) { this.A = [0, 1, 2, 3, 4].map(k => { const c = this.call(1, k); c.to = [60 + (k % 2) * 4, 7 + k * 5.2]; c.a = 'intro'; c.d = 0; return c; }); this.ui.five(1); this.dur = 3; Snd.play('groan'); }
      else if (this.n < 7) { const k = this.n - 2, c = this.call(0, k); this.who = c; c.to = [47 - 9 + (k % 2 ? 0 : -4), 7 + k * 5.2]; c.first = true; this.ui.one(0, this.five(0)[k], k); this.dur = 1.95; Mus.boom(); Snd.play('cheer', { v: 0.6 + k * 0.1 }); this.R.crowd = 0.7 + k * 0.08; }
      else if (this.n === 7) { this.who = null; this.dur = 1.9; this.ui.end(T); Mus.boom(); Snd.play('cheer', { v: 1 }); this.R.crowd = 1; for (const c of this.m.P) if (!c.team) { c.a = pick(['jumpjoy', 'roar', 'flex']); c.sp = 8; } }
      else this.stop();
    }
    skip() { if (this.t > 0.35) this.stop(); }
    stop() { if (this.done) return; this.done = true; this.R.show = null; Mus.stop(); this.ui.close(); }
    tick(dt) {
      if (this.done) return; this.t += dt; const R = this.R, S = R.show, u = this.t - this.at; const want = this.n === 7 ? 0 : 0.74; this.dark += (want - this.dark) * Math.min(1, dt * (want ? 2.6 : 5)); S.dark = this.dark; S.spots = [];
      for (const c of this.m.P) { const at = go(c, dt, c.team ? 19 : 25); if (at && c.first && c === this.who) { if (!c.hit) { c.hit = 1; const C = CELEBS[celOf(c.p)]; c.a = this.n % 2 ? C.a : C.d; c.sp = c.a === 'tired' ? 1.6 : 6; c.d = 0; c.em = 0; for (let i = 0; i < 22; i++) R.part(c.x * SX + (i % 2 ? 16 : -16), c.y * SY, 0, rnd(-9, 9), rnd(-3, 3), rnd(70, 150), rnd(0.4, 0.8), pick(['#ffe14d', '#ffffff', '#ff9a2e']), { g: 210, s: rint(1, 2) }); } } else if (at && c !== this.who && c.first) { c.a = 'clap'; c.sp = 7; c.d = 0; } if (this.n === 7 && !c.team && at) c.d = 0; pose(c, dt); }
      const c1 = R.home.c1, sweep = i => ({ x: (47 + Math.sin(this.t * 0.9 + i * 2.1) * 34) * SX, y: (25 + Math.cos(this.t * 0.7 + i * 1.7) * 17) * SY, r: 26, c: i % 2 ? '#ffffff' : c1, soft: 1 });
      if (this.n === 0) S.spots.push(sweep(0), sweep(1), sweep(2)); else if (this.n === 1) { for (const c of this.A) S.spots.push(spot(c, 20)); } else if (this.who) { S.spots.push(spot(this.who, 25)); for (const c of this.m.P) if (c !== this.who) S.spots.push(Object.assign(spot(c, 15), { soft: 1 })); S.spots.push(sweep(1)); }
      const f = this.who || (this.n === 1 ? { x: 58, y: 22 } : { x: 47, y: 25 }); R.look((f.x * 0.55 + 47 * 0.45) * SX, (f.y * 0.4 + (this.n > 0 && this.n < 7 ? 18 : 10)) * SY); if (u > this.dur) this.next();
    }
  }

  /* ---------- champions ---------- */
  class Trophy {
    /* w: the winning side, mvp: the Finals MVP's player id */
    constructor(R, m, w, mvp, ui) {
      this.R = R; this.ui = ui; this.m = wrap(m); this.t = 0; this.w = w; this.done = false; this.stage = 0; const T = m.T[w], all = T.all.slice(0, 10), star = T.all.find(e => e.p.id === mvp) || all[0], rest = all.filter(e => e !== star).slice(0, 8);
      this.m.T[w].all = []; this.star = cast(star.p, w, 47, 27); this.star.a = 'clap'; this.star.d = 0; this.m.P = [this.star, ...rest.map((e, i) => { const a = (i + 0.5) / rest.length * 3.14159, c = cast(e.p, w, 47 - Math.cos(a) * 15, 23 - Math.sin(a) * 7 + (i % 2) * 1.5); c.a = pick(['clap', 'jumpjoy', 'roar', 'clap']); c.sp = rnd(6, 9); c.d = 0; return c; })]; for (const c of this.m.P) pose(c, 0);
      R.show = { dark: 0, spots: [] }; R.crowd = 1; R.look(47 * SX, 16 * SY, true); this.cols = [T.t.c1, T.t.c2, '#ffffff', '#ffcf3a']; Mus.play('champs', 0.6); this.cup = Art.prop('bigtrophy', 0, { 50: '#f2c14a', 51: '#b07c1c', 52: '#5a3a2a' }); this.small = Art.prop('trophy', 0, { 50: '#f2c14a', 51: '#b07c1c', 52: '#5a3a2a' });
      this.m.deco = (R, S) => { if (this.t < 2.6) S.push([30, () => { const c = this.cup, y = 34 * SY - R.oy - Math.round(Math.min(1, this.t) * 0); R.b.ellipse(47 * SX - R.ox, y, 18, 7, Art.pack(10, 8, 24), 0.45); R.b.blit({ w: c.w, h: c.h, x: -(c.w >> 1), y: -c.h + 2, px: c.px }, 47 * SX - R.ox, y); }]); else S.push([27.1, () => { const c = this.small, q = this.star.q, up = [0, 2, 4, 2][q.f % 4]; R.b.blit({ w: c.w, h: c.h, x: -(c.w >> 1), y: -c.h, px: c.px }, q.x - R.ox, q.y - R.oy - 34 - up); }]); };
      ui.champs();
    }
    skip() { if (this.t > 1.2) this.stop(); }
    stop() { if (this.done) return; this.done = true; this.R.show = null; this.ui.close(); }
    tick(dt) {
      if (this.done) return; this.t += dt; const R = this.R, S = R.show; S.dark += ((this.t < 5.5 ? 0.6 : 0) - S.dark) * Math.min(1, dt * 3); S.spots = [spot(this.star, 32), ...[0, 1, 2, 3].map(i => ({ x: (47 + Math.sin(this.t * 1.1 + i * 1.6) * 26) * SX, y: (22 + Math.cos(this.t * 0.8 + i * 2.2) * 12) * SY, r: 24, c: i % 2 ? '#ffffff' : this.cols[0], soft: 1 }))];
      if (this.t > 2.6 && this.star.a !== 'trophy') { this.star.a = 'trophy'; this.star.sp = 5; Mus.boom(); Snd.play('cheer', { v: 1 }); for (const c of this.m.P) if (c !== this.star) { c.a = pick(['jumpjoy', 'jumpjoy', 'roar', 'fist']); c.sp = rnd(7, 10); } this.ui.mvp(); }
      if ((this.cf = (this.cf || 0) - dt) < 0 && this.t < 16) { this.cf = 0.5; for (let i = 0; i < 26; i++) R.part(rnd(R.ox, R.ox + R.W), rnd(R.oy + 30, R.oy + R.H), rnd(90, 210), rnd(-9, 9), rnd(-3, 3), rnd(-26, -8), rnd(2.4, 4.4), pick(this.cols), { g: 5, s: rint(1, 2), k: 2 }); }
      R.crowd = Math.max(R.crowd, 0.9); for (const c of this.m.P) { c.z = c.a === 'jumpjoy' ? Math.abs(Math.sin(c.t * 6)) * 0.9 : 0; pose(c, dt); } R.look(47 * SX, 16 * SY);
    }
  }
  return { cast, go, pose, wrap, spot, Intro, Trophy };
})();
