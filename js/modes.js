'use strict';
/* Two ways to play with the same bodies, ball and meter as a real game, but no arena.
   Street: one, two or three a side at one hoop, first to 11, ones and twos, take it back past the arc. The house rules (who gets the ball after a score, win by two) are options.
   Gym: one player shooting for as long as they like, with a passer, an optional defender and a shooting drill. No drawing here. */
const HX1 = HOOPX[1];
/* where everyone stands, two and three a side: [feet out, feet across], the ball first and the big one last */
const YSETS = { 1: [[[27, 0]]], 2: [[[26, 7], [3, -20]], [[25, -8], [17, 16]], [[27, 0], [6, 9]], [[26, 5], [1.5, 22.7]]], 3: [[[27, 0], [18, 17], [5, -9]], [[26, 6], [1.5, -22.7], [16, -8]], [[25, -8], [20, 16], [4, 9]], [[27, 0], [1.5, 22.7], [18, -15]]] };
/* o: to, by2 (win by two), keep (whoever scores keeps the ball), first (side with the ball), boss (player id), wet (0 to 1) */
class Street extends Match {
  constructor(a, b, o) { super(a, b, Object.assign({ qlen: 240, to: 11 }, o, { brk: null, plan: null, lock: null })); }
  get n() { return this.T[0].on.length; }
  bigE(e) { return this.n > 1 && e.slot === this.n - 1; }
  sideName(i) { const on = this.T[i].on; return on.length > 1 ? on[0].p.ln + "'s side" : on[0].p.ln; }
  /* who they are playing for on this trip */
  shape(t) { const T = this.T[t], n = this.n; T.set = pick(YSETS[n]); T.mir = pick([1, -1]); T.off = n === 1 ? 'iso' : pick(n === 2 ? ['pnr', 'pnr', 'iso', 'motion'] : ['pnr', 'motion', 'motion', 'iso', 'post']); T.optT = null; }
  /* everything happens at the right-hand hoop */
  dir() { return 1; }
  startTip() {
    this.yard = 'street'; this.to = this.o.to; this.clock = 9999; this.q = 1; this.front = true; this.clear = true; this.sc = 14; for (const T of this.T) { T.auto = false; T.off = 'iso'; T.def = 'man'; }
    const t = this.o.first ?? rint(0, 1); [t, 1 - t].forEach((i, k) => this.T[i].on.forEach((e, j) => Object.assign(e, { x: HX1 - (k ? 21 : 31) + j * 5, y: 25 + (k ? 3 : -3) + (j ? (j === 1 ? 13 : -13) : 0), f: k ? -1 : 1, vx: 0, vy: 0, z: 0, st: 'run' }))); Object.assign(this.b, { x: HX1 - 27, y: 25, z: BR, k: 'dead' }); this.check(t);
  }
  tickTip() {} subs() {} cycle() {} takeTime() {} swap() {} calls() { return -1; } inbound(t) { this.check(t); }
  pickPlay() { return 'iso'; } pickDef() { return 'man'; }
  edge() { return 0; }
  late() { return Math.max(this.T[0].score, this.T[1].score) >= this.to - 2; }
  /* would this score win it? */
  wins(mine, theirs) { return mine >= this.to && (!this.o.by2 || mine - theirs >= 2); }
  tick(inp) { super.tick(inp); this.clock = 9999; if (this.over) return; if (this.chk) this.tickChk(); else if (this.ph === 'live' && this.b.h && !this.clear && isThree(this.b.h.x, this.b.h.y, HX1)) { this.clear = true; this.sc = 13; this.emit('clear', { team: this.pos }); } }
  tickClock() { if (this.b.h) this.sc = Math.max(0.1, this.sc - DT); }

  /* ---------- checking the ball in at the top ---------- */
  check(team) { this.shape(team); this.ph = 'wait'; this.pt = 0; this.wt = 1e9; this.fn = null; this.pos = team; this.front = true; this.clear = true; this.sc = 14; this.chk = { team, s: 'ball', t: 0 }; this.b.reb = false; if (this.b.h && this.b.h.team !== team) { this.b.h = null; this.b.k = 'dead'; } for (const e of this.P) { e.post = null; e.jr = 0; e.chase = false; } }
  /* after a basket: the side that gave it up, or whoever scored if the winner stays on the ball */
  after(t, team) { this.check(this.o.keep ? 1 - team : team); }
  sideOut(team) { this.dropBall(); this.check(team); }
  tickChk() {
    const c = this.chk, e = this.T[c.team].on[0], g = this.T[1 - c.team].on[0], b = this.b; c.t += DT;
    if (c.s === 'ball') { if (e.st === 'run' && ((hyp(b.x - e.x, b.y - e.y) < 2.6 && b.z < 7) || c.t > 1.7)) { this.emit('grab'); b.h = e; b.k = 'held'; b.last = e.team; b.shot = null; b.reb = false; b.land = null; b.ast = null; c.s = 'up'; c.t = 0; } }
    else if (c.s === 'up') { if (hyp(e.x - (HX1 - 27.6), e.y - 25) < 1.4 || c.t > 3.4) { c.s = 'set'; c.t = 0; } }
    else if (c.t > 0.35 && (hyp(g.x - (HX1 - 22.4), g.y - 25) < 2 || c.t > 1.3)) { this.chk = null; this.newPoss(c.team); this.ph = 'live'; e.a = { m: 'hold', dt: rnd(0.25, 0.7) }; for (const u of this.U) u.buf = null; this.emit('check', { team: c.team }); }
  }
  topSpeed(e) { return super.topSpeed(e) * (this.chk ? 1.16 : 1); }
  newPoss(team) { const T = this.T[team], S = [T.set, T.mir, T.off]; super.newPoss(team); [T.set, T.mir, T.off] = S; if (!YSETS[this.n].includes(T.set) || !this.chk) this.shape(team); this.front = true; this.sc = 14; for (const e of T.on) e.a.t = rnd(0.6, 2.4); }
  gain(e, how) { const was = this.pos; super.gain(e, how); this.front = true; if (was !== e.team || how === 'steal') { this.clear = isThree(e.x, e.y, HX1); this.sc = 14; if (!this.clear) this.emit('back', { team: e.team }); } }
  held(e, user) { if (this.clear) return false; if (user && this.time - (this.told || -9) > 0.7) { this.told = this.time; this.pop('TAKE IT BACK!', e, 'bad'); } return true; }

  user(e, u) { if (this.ph !== 'live') { u.buf = null; if (e.st === 'shot') return super.user(e, u); this.emote(e, u); return !!e.tnt || e.st !== 'run'; } if (this.b.h === e && u.inp.passP && (this.n === 1 || (u.inp.sprint && !u.inp.mx && !u.inp.my))) { const g = this.n === 1 && this.canGlass(e); u.inp = Object.assign({}, u.inp, { passP: this.n > 1 }); if (g) { this.glass(e); return true; } } return super.user(e, u); }
  ai(e) {
    const c = this.chk; if (!c) { if (this.ph === 'live') super.ai(e); return; }
    if (e.slot) {                                         // everyone but the two at the top finds their spot, or their man
      if (e.team === c.team) { const [x, y] = this.spotXY(e.team, this.T[e.team].set[e.slot]); this.go(e, x, y, true, 0.6); }
      else { const m = this.T[c.team].on[e.slot], L = this.dh(m) || 1, k = Math.min(L * 0.4, 3.6); this.go(e, m.x + (HX1 - m.x) / L * k, m.y + (25 - m.y) / L * k, true, 0.5); }
      return;
    }
    if (e.team === c.team) { if (c.s === 'ball') this.go(e, this.b.x, this.b.y, true, 0.4); else this.go(e, HX1 - 27.6, 25, c.s === 'up', 0.5); } else this.go(e, HX1 - 22.4, 25, true, 0.5);
  }
  /* the nearest way back past the arc */
  aiHandler(e) {
    if (this.clear) return super.aiHandler(e); const a = e.a;
    // somebody already out there and open? let the ball do the running
    if (this.n > 1 && (a.kt = (a.kt || 0) + DT) > 0.35) { a.kt = 0; const o = this.T[e.team].on.find(o => o !== e && o.st === 'run' && isThree(o.x, o.y, HX1) && this.nearDef(o).d > 4 && this.passSafe(e, o) > 0.8); if (o && Math.random() < 0.7) { this.launchPass(e, o); return; } } a.m = 'hold'; a.pd = 1; let best = null, bd = 1e9; for (let q = -1.15; q <= 1.16; q += 0.23) { const x = HX1 - Math.cos(q) * 26.4, y = clamp(25 + Math.sin(q) * 26.4, 1.6, 48.4), g = this.nearDef(e).e, d = hyp(x - e.x, y - e.y) + (g ? Math.max(0, 9 - hyp(x - g.x, y - g.y)) * 0.7 : 0); if (d < bd) { bd = d; best = [x, y]; } } this.go(e, best[0], best[1], true, 0.3);
  }
  aiLoose(e) { if (this.n > 1) { super.aiLoose(e); return; } const b = this.b, L = b.k === 'loose' && b.z < 9 && b.vz < 2 ? { x: b.x + b.vx * 0.15, y: b.y + b.vy * 0.15 } : b.land || b, n = (99 - e.p.r.reb) * 0.024; if (e.a.nb !== b.id) { e.a.nb = b.id; e.a.ox = rnd(-n, n); e.a.oy = rnd(-n, n); } this.go(e, clamp(L.x + e.a.ox, 0.5, 93.5), clamp(L.y + e.a.oy, 0.5, 49.5), true, 0.25); if (b.k === 'loose' && b.reb && b.vz < 3 && hyp(b.x - e.x, b.y - e.y) < 2.6 && b.z > this.reach(e) && b.z < this.reach(e) + 3 && Math.random() < 0.03 + e.p.r.reb * 0.0013) this.jump(e); }

  /* ---------- the whistle: there is none, so a foul is just the ball back ---------- */
  foul(d, o, type) { d.s.pf++; if (type === 'and1') { this.after(0, 1 - o.team); return; } this.pop('FOUL', d, 'bad'); this.emit('foul'); this.emit('say', { t: `${o.p.ln} calls the foul. Check it up.` }); if (this.b.h === o && o.st === 'shot') o.st = 'land'; this.dropBall(); this.check(o.team); }
  outOfBounds() { const t = 1 - this.b.last; this.emit('say', { t: this.n > 1 ? `Out. Ball to ${this.sideName(t)}.` : `Out. ${this.T[t].on[0].p.ln}'s ball.` }); this.dropBall(); this.check(t); }
  release(e) { const n = this.ev.length; super.release(e); const s = this.b.shot; if (s && s.by === e && !s.done) { s.win = this.wins(this.T[e.team].score + (s.val === 3 ? 2 : 1), this.T[1 - e.team].score); for (const v of this.ev.slice(n)) if (v.k === 'shoot') v.win = s.win; } }
  tally(i, v) { super.tally(i, v === 3 ? 2 : 1); }
  /* ones and twos */
  score(s, touched) {
    const n = this.ev.length, v = s.val === 3 ? 2 : 1, T = this.T[s.team], e = s.by; super.score(s, touched); const k = s.val - v; T.score -= k; T.qs[0] -= k; e.s.pts -= k; for (const o of this.P) o.s.pm += o.team === s.team ? -k : k;
    for (const q of this.ev.slice(n)) { if (q.k === 'pop' && q.cls === 'score') q.text = '+' + v; else if (q.k === 'swish') { q.v = v; q.v3 = v === 2; } }
    const big = s.kind === 'dunk' || v === 2 || s.hard > 0.6; if (!this.human(e) && Math.random() < (e.p.id === this.o.boss ? 0.65 : big ? 0.38 : 0.1)) e.wantT = rnd(0.25, 0.5);
    if (!this.wins(T.score, this.T[1 - s.team].score)) { if (this.o.by2 && T.score >= this.to) this.emit('say', { t: 'Win by two. Keep playing.' }); return; } this.chk = null; this.ph = 'wait'; this.pt = 0; this.wt = 1.5; this.fn = () => { this.over = true; this.emit('over'); }; for (const o of T.on) { o.joy = 9; o.jt = s.kind === 'dunk' ? 'dunk' : 3; o.wantT = 0; o.tnt = null; } this.win = s.team; this.emit('cheer', { v: 1 });
  }
  call(s, e, ast, touched) { const t = super.call(s, e, this.n > 1 ? ast : null, touched); return s.val === 3 && s.kind !== 'dunk' ? pick([`${e.p.ln} from deep. That's two!`, `${e.p.ln} pulls up from ${Math.round(s.d)} feet. Good!`, touched ? `${e.p.ln} gets the roll from outside.` : `${e.p.ln}, nothing but chain.`]) : t; }
}

/* ---------- the practice gym ---------- */
const SPOTS7 = [[1.6, -22.2], [15, -20], [24.4, -10.5], [26, 0], [24.4, 10.5], [15, 20], [1.6, 22.2]].map(([a, b]) => [HX1 - a, 25 + b]);
const ZONES6 = { rim: 'At the rim', mid: 'Mid-range', left: 'Left three', top: 'Top three', right: 'Right three', deep: 'Way out' };
class Gym extends Stars.Solo {
  constructor(p, o) {
    super(p, { teams: o.teams, diff: o.diff, you: true }); this.yard = 'gym'; this.ph = 'live'; this.pos = 0; this.sc = 24; this.clock = 9999; this.mate = o.mate || null; this.wipe(); Object.assign(this.e, { x: HX1 - 25, y: 25, f: 1 }); this.T[0].off = 'iso'; this.T[1].def = 'man'; for (const T of this.T) T.auto = false; this.feed = null;
  }
  wipe() { this.n = 0; this.made = 0; this.greens = 0; this.streak = 0; this.top = 0; this.log = []; this.z = {}; for (const k in ZONES6) this.z[k] = [0, 0]; }
  cycle() { this.wantG = 1; } foul() {} steal(e) { e.st = 'steal'; e.t = 0; e.stcool = 1.6; } trailing() { return false; } takeover() {} outOfBounds() { this.back(0.2); } loose() { this.b.h = null; this.b.k = 'loose'; this.b.shot = null; this.back(0.5); }
  tryBlock(s) { return this.P.length > 1 ? Match.prototype.tryBlock.call(this, s) : false; }
  gain() {} putback() {} tickLoose() {}
  /* someone to shoot over */
  guardOn(on) { if (on && this.mate) { const g = (this.g = this.ent(this.mate, 1)); Object.assign(g, { x: HX1 - 18, y: 25, f: -1 }); this.T[1].on = [g]; this.P = [this.e, g]; } else { this.g = null; this.T[1].on = []; this.P = [this.e]; } }
  drill(on) { this.dr = on ? { i: 0, n: 0, t: 0, done: false } : null; }
  /* the ball comes back by itself */
  back(t) { if (this.ret == null && !this.feed) this.ret = t; }
  play(i) {
    const e = this.e; this.sc = 24; this.ph = 'live'; if (this.U[0].inp && this.U[0].inp.plP) this.cycle();
    for (const q of this.P) { if (q.cool > 0) q.cool -= DT; if (q.stcool > 0) q.stcool -= DT; if (q.lag > 0) q.lag -= DT; q.ix = q.iy = 0; q.spr = false; if (q !== e && q.joy > 0) q.joy -= DT; q.en = 100; if (q.jr > 0) { q.jr -= DT; if (q.jr <= 0 && q.st === 'run') this.jump(q); } }
    if (e.post) { if (this.b.h !== e || this.dh(e) > 21 || (e.st !== 'run' && e.st !== 'fake')) e.post = null; else e.post.t += DT; }
    this.user(e, this.U[0]); if (this.g && this.g.st === 'run') this.aiDef(this.g);
    if (this.ret != null && (this.ret -= DT) <= 0) { this.ret = null; if (this.b.k !== 'held') { this.b.age = 1.9; this.b.dead = this.b.dead || 1; if (this.b.k !== 'dead') this.b.k = 'dead'; this.b.shot = null; this.balls.push(this.b); } this.b = this.newBall(); Object.assign(this.b, { h: null, k: 'feed', x: HX1 - 2.5, y: 21, z: 5, last: 0 }); this.feed = { t: 0, d: clamp(hyp(e.x - HX1 + 2.5, e.y - 21) / 46, 0.24, 0.72), x: HX1 - 2.5, y: 21 }; this.emit('pass'); }
    { const s = this.b.shot; if (this.b.k === 'shot' && s && s.t > 2.4) { if (s.make) this.score(s, true); else this.miss(s); } }        // no waiting for one that dances on the rim
    if (this.dr && !this.dr.done && this.dr.n) this.dr.t += DT;
  }
  /* the way back is a straight chest pass that follows the player */
  tickBall() { const f = this.feed, b = this.b, e = this.e; if (!f || b.k !== 'feed') { super.tickBall(); return; } f.t += DT; const k = Math.min(1, f.t / f.d); b.x = lerp(f.x, e.x, k); b.y = lerp(f.y, e.y, k); b.z = 4.6 + Math.sin(k * 3.14) * 1.6; if (k >= 1 && e.st !== 'hang') { this.feed = null; b.h = e; b.k = 'held'; if (e.st === 'land') e.st = 'run'; this.emit('grab'); } }
  held(e) { const D = this.dr; if (!D || D.done) return false; const s = SPOTS7[D.i]; if (hyp(e.x - s[0], e.y - s[1]) < 3) return false; if (this.time - (this.told || -9) > 0.7) { this.told = this.time; this.pop('Get to the marker', e, 'info'); } return true; }
  zoneOf(s) { const e = this.e, x = this.sx ?? e.x, y = this.sy ?? e.y; return s.kind === 'dunk' || s.d < 7 ? 'rim' : s.val !== 3 ? 'mid' : s.d > 28 ? 'deep' : y < 25 - 11 ? 'left' : y > 25 + 11 ? 'right' : 'top'; }
  startShot(e, user, aim) { if (e === this.e) { this.sx = e.x; this.sy = e.y; } super.startShot(e, user, aim); }
  release(e) { super.release(e); const s = e.sh; if (s && s.user) this.note(s.m, s.w); }
  note(m, w) { this.log.push({ m, w, g: m >= 1 - w - 1e-6 && m <= 1.004 }); if (this.log.length > 12) this.log.shift(); }
  end(s, ok) {
    this.n++; const z = this.z[this.zoneOf(s)]; z[1]++; if (ok) { this.made++; z[0]++; } if (s.kind === 'dunk' && this.e.sh) this.note(this.e.sh.tim === 'green' ? 1 : Math.max(0, 1 - (this.e.sh.w || 0.1) - (this.e.sh.off || 0.1)), this.e.sh.w || 0.1);
    if (s.sure) { this.greens++; this.streak++; if (this.streak > this.top) this.top = this.streak; if (this.streak >= 3) this.pop(this.streak + ' GREENS IN A ROW', this.e, 'hot'); } else this.streak = 0;
    const D = this.dr; if (D && !D.done) { D.n++; if (ok) { D.i++; this.emit('goal'); if (D.i >= 7) { D.done = true; this.emit('drill', { n: D.n }); } } }
    this.emit('shotend', { ok }); this.back(ok ? 0.55 : 0.45);
  }
  score(s, touched) { this.e.hot = 0; this.emit('swish', { clean: !touched, side: 1, dunk: s.kind === 'dunk', v3: s.val === 3, by: this.e, team: 0, v: s.val, big: !!s.big, sure: !!s.sure, hard: s.hard || 0, d: s.d }); this.b.k = 'dead'; this.b.shot = null; this.end(s, true); }
  miss(s) { if (s.done) return; s.done = true; this.b.k = 'loose'; this.b.shot = null; this.end(s, false); }
  /* the seven marks of the drill, drawn on the floor */
  deco(R) {
    const D = this.dr; if (!D) return; const B = R.b; SPOTS7.forEach(([x, y], i) => { const X = Math.round(x * SX - R.ox), Y = Math.round(y * SY - R.oy), now = i === D.i && !D.done, done = i < D.i, c = Art.hex(done ? '#2fc95c' : now ? '#ffcf3a' : '#ffffff'), p = now ? 1 + Math.sin(R.t * 6) * 0.08 : 1; for (let j = -8; j <= 8; j++) for (let k = -13; k <= 13; k++) { const d = hyp(k / 13, j / 7.6) / p; if (d < 1) B.blend(X + k, Y + j, d > 0.82 ? c : done || now ? c : Art.INK, d > 0.82 ? 1 : now ? 0.38 : 0.22); } B.text(String(i + 1), X - 2, Y - 3, c, { bold: 1 }); });
  }
}
