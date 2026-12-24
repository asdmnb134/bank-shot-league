'use strict';
/* All-Star weekend: the dunk contest and the three-point contest, played with the same body, ball, meter and net as a real game. */
const Stars = (() => {
  const HX = HOOPX[1];
  /* one player alone on the floor. Two All-Star teams sit on the benches */
  class Solo extends Match {
    constructor(p, o) {
      super(o.teams[0], o.teams[1], { qlen: 9999, user: null, diff: o.diff }); this.solo = true; this.you = !!o.you; this.ev = [];
      const e = (this.e = this.ent(p, 0)); for (const T of this.T) { T.all = T.all.filter(x => x.p.id !== p.id); T.on = []; } this.T[0].on = [e]; this.P = [e]; this.ph = 'solo'; this.pos = 0; this.front = true; this.b = this.newBall();
      this.U = this.you ? [{ team: 0, lock: null, ctl: e, inp: NOIN, buf: null, last: null, tip: 0 }] : []; this.balls = [];
    }
    newBall() { return { x: this.e.x, y: this.e.y, z: 3, vx: 0, vy: 0, vz: 0, h: this.e, k: 'held', last: 0, dp: 0, id: (this.bid = (this.bid || 0) + 1) * 100 }; }
    human(e) { return this.you && e === this.e; }
    isUserTeam(t) { return this.you && t === 0; }
    late() { return false; } heat() {} tally() {} tryBlock() { return false; } edge() { return 0; }
    tick(inp) {
      const i = (Array.isArray(inp) ? inp[0] : inp) || NOIN; this.time += DT; this.pt += DT; if (this.U[0]) this.U[0].inp = i; if (this.press) this.press(i); const e = this.e; e.ix = e.iy = 0; e.spr = false; if (e.joy > 0) e.joy -= DT;
      this.play(i); for (const q of this.P) this.tickSt(q); this.move(); this.tickBall();
      for (const q of this.balls) { const s = this.b; this.b = q; this.tickBall(); this.b = s; q.age = (q.age || 0) + DT; } this.balls = this.balls.filter(q => q.age < 3 && !(q.k === 'dead' && q.dead > 0 && q.age - q.dead > 0.9));
    }
  }

  /* ---------- three-point contest: five racks of five, the last ball of each is worth two, and so is all of the last rack ---------- */
  const at = (a, r) => [HX - Math.cos(a) * r, 25 + Math.sin(a) * r], RACKS = [[HX - 1.2, 2.3], at(-0.82, 24.7), [HX - 24.7, 25], at(0.82, 24.7), [HX - 1.2, 47.7]], RACKP = [[HX - 5.6, 1.7], at(-0.98, 26.4), [HX - 26.2, 20.4], at(0.65, 26.6), [HX - 5.6, 48.2]], CLOCK = 40;
  const gold = i => i % 5 === 4 || i >= 20;
  class Threes extends Solo {
    constructor(p, o) { super(p, o); this.n = 0; this.log = Array(25).fill(null); this.pts = 0; this.left = CLOCK; this.on = false; this.done = false; this.s = 'go'; this.eye = null; const [x, y] = RACKS[0]; Object.assign(this.e, { x, y, f: 1 }); this.b.h = null; this.b.k = 'dead'; this.b.z = 1; this.b.x = -20; this.gt = 0.4; this.s = 'grab'; }
    play(i) {
      const e = this.e; if (i.shootP) this.want = this.time; if (!this.on || this.done) { if (this.s === 'shot' && e.st === 'shot' && !i.shoot && this.you) this.userRelease(e); if (this.done && (this.gt -= DT) < 0) this.over2 = true; return; }
      this.left -= DT; if (this.left <= 0) { this.left = 0; this.emit('buzzer'); this.done = true; this.gt = 2.1; if (this.b.h && e.st !== 'shot') { this.b.h = null; this.b.k = 'loose'; } return; }
      if (this.left < 5 && Math.ceil(this.left) !== this.tk) { this.tk = Math.ceil(this.left); this.emit('tick'); }
      const r = Math.floor(this.n / 5);
      if (this.s === 'go') { if (this.go(e, RACKS[r][0], RACKS[r][1], true, 0.6) < 0.6 || this.near) { this.near = 0; e.vx = e.vy = 0; this.s = 'grab'; this.gt = 0.2; } }
      else if (this.s === 'grab') { if ((this.gt -= DT) <= 0) { if (this.b.x > -10 && this.b.k !== 'held') { this.b.age = 0; this.balls.push(this.b); } this.b = this.newBall(); this.b.i = this.n; this.b.money = gold(this.n); this.s = 'aim'; this.gt = rnd(0.16, 0.34); this.emit('grab'); } }
      else if (this.s === 'aim') { if (this.you ? i.shootP || (i.shoot && this.time - (this.want ?? -9) < 0.5) : (this.gt -= DT) <= 0) { this.startShot(e, this.you); this.want = -9; this.s = 'shot'; } }
      else if (this.s === 'shot') { if (e.st === 'shot') { if (this.you && !i.shoot) this.userRelease(e); } else if (e.st === 'run') { if (this.b.h === e) this.s = 'aim'; else { this.n++; if (this.n >= 25) { this.done = true; this.gt = 1.5; } else if (this.n % 5 === 0) this.s = 'go'; else { this.s = 'grab'; this.gt = 0.1; } } } }
    }
    score(s, touched) { const b = this.b, v = b.money ? 2 : 1; this.log[b.i] = v; this.pts += v; this.e.hot++; this.emit('swish', { clean: !touched, side: 1, dunk: false, v3: true, by: this.e, team: 0, v, sure: !!s.sure, hard: 0, d: s.d }); this.emit('cheer', { v: 0.45 + Math.min(0.5, this.e.hot * 0.08) + (v > 1 ? 0.15 : 0) }); this.emit('pop', { text: '+' + v, x: HX, y: 25, z: 13.5, cls: 'score', team: 0 }); if (this.e.hot === 4) this.pop('ON FIRE', this.e, 'hot'); b.k = 'dead'; b.shot = null; b.dead = b.age || 0.01; b.age = b.age || 0; }
    miss(s) { const b = this.b; if (s.done) return; s.done = true; this.log[b.i] = 0; this.e.hot = 0; b.k = 'dead'; b.shot = null; b.dead = b.age || 0.01; b.age = b.age || 0; }
    /* the racks */
    deco(R, S) {
      RACKP.forEach(([x, y], r) => S.push([y - 0.4, () => {
        const B = R.b, X = Math.round(x * SX - R.ox), Y = Math.round(y * SY - R.oy), k = Art.INK, c = Art.hex('#8f97b4'), d = Art.hex('#565d78'); B.ellipse(X, Y, 19, 4, Art.pack(18, 8, 30), 0.4);
        for (const q of [-15, 13]) { B.rect(X + q - 1, Y - 15, 4, 16, k); B.rect(X + q, Y - 14, 2, 14, c); } B.rect(X - 18, Y - 14, 37, 5, k); B.rect(X - 17, Y - 13, 35, 2, c); B.rect(X - 17, Y - 11, 35, 1, d);
        for (let i = 0; i < 5; i++) { const n = r * 5 + i; if (n < this.n || (n === this.n && (this.s === 'aim' || this.s === 'shot'))) continue; const L = gold(n) ? R.mballs || (R.mballs = Art.prop('ball', 1, { 50: '#ffd23a', 51: '#c81e2c' })) : R.balls[1]; B.blit(L, X - 14 + i * 7, Y - 14); }
      }]));
    }
  }
  /* what a contestant would score without being watched */
  function simThrees(p, low = 0) { const k = clamp(0.4 + (p.r.tre - 70) * 0.0105 - low * 0.025, 0.22, 0.7); let s = 0, h = 0; for (let i = 0; i < 25; i++) { const m = Math.random() < k + h; h = m ? Math.min(0.08, h + 0.03) : 0; if (m) s += gold(i) ? 2 : 1; } return s; }

  /* ---------- dunk contest ---------- */
  const DUNKS = [
    { k: 'two', n: 'Two-hand slam', d: 1, a: 'dunk2', from: 9 }, { k: 'tom', n: 'Tomahawk', d: 2, a: 'dunk1', from: 11 }, { k: 'rev', n: 'Reverse', d: 3, a: 'dunk2', from: 10, spin: 0.5 }, { k: 'mill', n: 'Windmill', d: 3, a: 'windmill', from: 11 },
    { k: '360', n: '360', d: 4, a: 'dunk1', from: 11, spin: 1 }, { k: 'line', n: 'From the line', d: 4, a: 'dunk1', from: 14.6 }, { k: '360m', n: '360 windmill', d: 5, a: 'windmill', from: 12, spin: 1 }, { k: 'over', n: 'Over a teammate', d: 5, a: 'dunk2', from: 12.5 }
  ];
  class Dunks extends Solo {
    constructor(p, o) { super(p, o); this.mate = o.mate; this.reset(); }
    reset() { const e = this.e; Object.assign(e, { x: HX - 44, y: 25 + rnd(-5, 5), z: 0, vx: 0, vy: 0, vz: 0, st: 'run', joy: 0, f: 1 }); this.b = this.newBall(); this.balls = []; this.ph = 'live'; this.s = 'wait'; this.res = null; this.def = null; e.dkf = null; e.spin = 0; }
    start(def) { this.def = def; this.e.dkf = def.a; this.e.spin = def.spin || 0; this.s = 'run'; this.tap = false; }
    green(e, c) { return super.green(e, 0) * [1.25, 1.1, 0.95, 0.8, 0.68][(this.def ? this.def.d : 1) - 1]; }
    contest() { return { v: 0, by: null }; }
    play(i) {
      const e = this.e, D = this.def;
      if (this.s === 'run') {
        this.go(e, HX - 1, 25, true, 0.3); const d = this.dh(e);
        if (this.you ? i.shootP && d < D.from + 9 : d <= D.from + 0.2) this.leap(d); else if (d < 5.2) { this.s = 'balk'; this.res = { make: false, balk: true }; this.ph = 'wait'; this.pop('TOO CLOSE', e, 'bad'); this.emit('groan'); }
      } else if (this.s === 'air' && e.st === 'shot') { const s = e.sh; if (this.you && !s.tim) { if (!i.shoot && s.m < 0.5) this.tap = true; if (this.tap ? i.shootP && s.m > 0.3 : !i.shoot) this.userRelease(e); } }
      else if (this.s === 'balk') { this.go(e, HX - 9, 25, false); }
    }
    leap(d) {
      const e = this.e, D = this.def, dr = 1; this.take = clamp(1 - Math.abs(d - D.from) / 3.2, 0, 1); this.s = 'air'; e.st = 'shot'; e.sk = 'dunk'; e.t = 0; e.up = false; e.f = 1; this.e.joy = 0;
      e.sh = { user: this.you, d, three: false, m: 0, x0: e.x, y0: e.y, tx: HX - dr * 1.25, ty: 25 + clamp((e.y - 25) / (d || 1), -0.8, 0.8) * 0.8, dur: 0.4 + d * 0.027 }; this.emit('squeak'); this.emit('whoosh');
      if (this.you) this.pop(this.take > 0.72 ? 'GREAT JUMP' : d > D.from ? 'Jumped early' : 'Jumped late', e, this.take > 0.72 ? 'good' : 'info');
      else { this.take = rnd(0.6, 1); const p = [0.98, 0.95, 0.9, 0.84, 0.77][D.d - 1] + (e.p.r.fin - 88) * 0.006; e.sh.tim = Math.random() < p ? 'green' : 'early'; e.sh.off = 0.2; e.sh.w = 0.1; }
    }
    finishDunk(e, oop) { if (this.you && this.take < 0.12 && e.sh.tim !== 'green') e.sh.off = 0.6; super.finishDunk(e, oop); this.sure = e.sh.tim === 'green'; }
    score(s) { const e = this.e; this.ph = 'wait'; this.res = { make: true, sure: this.sure, take: this.take }; e.joy = 3; e.jt = 'dunk'; this.emit('swish', { clean: false, side: 1, dunk: true, v3: false, by: e, team: 0, v: 0, big: !!s.big, sure: !!s.sure, hard: 0, d: 1 }); this.emit('cheer', { v: 0.6 + this.def.d * 0.08 }); this.b.k = 'dead'; this.b.shot = null; this.s = 'done'; }
    miss(s) { if (s.done) return; s.done = true; this.ph = 'wait'; this.res = { make: false }; this.pop('MISSED IT', this.b, 'bad'); this.emit('groan'); this.b.k = 'loose'; this.b.shot = null; this.s = 'done'; }
    /* the take-off mark on the floor, and the teammate to jump over */
    deco(R, S) {
      if (this.def && this.s === 'run' && this.you) { const x = Math.round((HX - this.def.from) * SX - R.ox), y = Math.round(25 * SY - R.oy), w = 11, c = Art.hex('#2fc95c'), h = Art.hex('#8dffab'), on = Math.abs(this.dh(this.e) - this.def.from) < 2; for (let j = -26; j <= 26; j++) for (let i = -w; i <= w; i++) { const e = Math.abs(i) === w || Math.abs(j) === 26; if (e || on || ((i + j) & 3) === 0) R.b.blend(x + i, y + j, e ? h : c, e ? 0.95 : 0.5); } }
      if (this.def && this.def.k === 'over' && this.mate) { const a = R.actor({ p: this.mate, team: 1 }), x = (HX - 5.4) * SX - R.ox, y = 25.6 * SY - R.oy; S.push([24.4, () => { R.b.ellipse(x, y, 9, 4, Art.pack(18, 8, 30), 0.45); R.b.blit(R.chair[0], x, y); R.b.blit(a.frame(this.s === 'done' ? 'sitcheer' : 'sit', this.s === 'done' ? Math.floor(R.t * 7) % 2 : 0, 0), x, y); }]); }
    }
  }
  /* five judges, ten points each. Hard dunks start higher; clean timing, a good take-off and something new add to it */
  function judge(def, res, seen, low = 0) {
    let t = res.make ? [35, 37.5, 40, 42.5, 44.5][def.d - 1] + (res.sure ? 3.6 : 0) + res.take * 2.4 + rnd(-1.2, 1.2) - (seen ? 5 : 0) - low : 25 + def.d * 0.8; t = Math.round(clamp(t, 25, 50)); const c = Array.from({ length: 5 }, (_, i) => Math.floor(t / 5) + (i < t % 5 ? 1 : 0)); for (let i = 0; i < 3; i++) { const a = rint(0, 4), b = rint(0, 4); if (a !== b && c[a] < 10 && c[b] > 5 && Math.abs(c[a] + 1 - (c[b] - 1)) < 3) { c[a]++; c[b]--; } } return { c: c.sort(() => Math.random() - 0.5), t };
  }
  const aiDunk = (p, used) => { const pool = DUNKS.filter(d => d.d >= 3 && !used.includes(d.k)); return weighted(pool.length ? pool : DUNKS, d => d.d * (p.r.fin > 88 ? d.d : 2)); };
  function simDunk(p, used, low) { const d = aiDunk(p, used), ok = Math.random() < [0.98, 0.95, 0.9, 0.84, 0.77][d.d - 1]; return { d, r: judge(d, { make: ok || Math.random() < 0.9, sure: ok, take: rnd(0.6, 1) }, used.includes(d.k), low) }; }
  return { Solo, Threes, Dunks, DUNKS, gold, CLOCK, simThrees, judge, aiDunk, simDunk };
})();
