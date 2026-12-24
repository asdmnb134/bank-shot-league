'use strict';
/* The live game: 5 on 5, fixed 60 ticks a second, no DOM.
   m.tick(input) advances it. m.ev collects events for sound, popups and commentary. */

const DT = 1 / 60;
const NOIN = { mx: 0, my: 0, sprint: false, shoot: false, shootP: false, passP: false, moveP: false, spP: false, plP: false, passTo: -1, taP: false };

/* Half-court spots as [feet out from the hoop, feet left/right of centre], PG to C */
const SETS = [
  [[27, 0], [19, 18], [19, -18], [1.5, -22.7], [5, 8]],
  [[27, 2], [1.5, 22.7], [20, -17], [16, 9], [4, -8]],
  [[28, 0], [1.5, 22.7], [1.5, -22.7], [18, -9], [17, 8]],
  [[26, -6], [22, 13], [1.5, 22.7], [1.5, -22.7], [6, -7]]
];
/* What a team can run with the ball. Sets use the same spots, handler first and centre last */
const PLAYS = {
  motion: { n: 'Motion', t: 'Everyone moves, cuts and shares the ball.' },
  pnr: { n: 'Pick and roll', t: 'Your big man screens for the ball handler, over and over.', sets: [[[27, 0], [1.5, 22.7], [1.5, -22.7], [21, 17], [18, -5]], [[26, 5], [3, -22.4], [20, -17], [1.5, 22.7], [17, 0]]] },
  iso: { n: 'Isolation', t: 'Clear out and let your best player go one on one.', sets: [[[25, 9], [22, -14], [1.5, -22.7], [12, -20], [4, -9]], [[25, -8], [1.5, 22.7], [22, 14], [12, 20], [4, 9]]] },
  post: { n: 'Post up', t: 'Throw it inside and play around your big man.', sets: [[[26, -5], [1.5, -22.7], [20, -18], [20, 15], [6.5, 8]], [[25, 8], [20, -16], [1.5, 22.7], [15, -13], [6.5, 7]]] },
  five: { n: 'Five out', t: 'All five behind the line, with the lane wide open.', sets: [[[27, 0], [19, 18], [19, -18], [1.5, 22.7], [1.5, -22.7]]] }
};
/* and how it can guard. Zones are five spots around the hoop that slide with the ball */
const DEFS = {
  man: { n: 'Man to man', t: 'Everyone guards their own player.' },
  z23: { n: '2-3 zone', t: 'Packs the paint. Gives up some threes.', spots: [[21, -8], [21, 8], [9, -15], [9, 15], [4.5, 0]] },
  z32: { n: '3-2 zone', t: 'Guards the three-point line. Weaker near the hoop.', spots: [[24, 0], [18, -15], [18, 15], [7, -8], [6, 8]] },
  press: { n: 'Full-court press', t: 'Hounds the ball the whole way up. More steals, more tired legs.' }
};
/* The shot meter fills from empty to the top, and the green is the very end of it. Let go in the green and the shot is good, always.
   MDUR: seconds to fill it for an ordinary jumper (each jump shot has its own, see style.js) and a free throw, share of the leap for a layup and a dunk. IDEAL: where the computer lets go. */
const MDUR = { jump: 0.56, ft: 0.8, lay: 0.72, dunk: 0.88 };
const IDEAL = { jump: 0.9, lay: 0.92, ft: 0.84 };
const LOWG = 15;                                         // crazy mode
const LATEST = 1.16;                                     // held this far past the top, the ball goes anyway

class Match {
  constructor(home, away, o) {
    this.o = Object.assign({ qlen: 120, user: null, user2: null, lock: null, diff: 1, stage: 0, rival: false }, o);
    this.seat(this.o.user, this.o.lock, this.o.user2, this.o.seats); G = this.o.crazy ? LOWG : 32;
    this.ev = [];
    this.T = [home, away].map((t, i) => {
      const all = t.players.map(p => this.ent(p, i));
      const on = all.slice(0, 5); on.forEach((e, s) => (e.slot = s));
      return { t, i, all, on, score: 0, qs: [0], fouls: 0, set: SETS[0], mir: 1, off: 'motion', def: 'man', auto: true, fire: 0, tos: this.o.brk ? this.o.qlen >= 300 ? 5 : this.o.qlen >= 180 ? 4 : this.o.qlen >= 120 ? 3 : 2 : 0, want: false };
    });
    this.q = 1; this.clock = this.o.qlen; this.sc = 24; this.flip = 0; this.time = 0;
    this.pos = null; this.front = false; this.arrow = 0; this.over = false; this.callT = -9;
    this.b = { x: 47, y: 25, z: 5, vx: 0, vy: 0, vz: 0, h: null, k: 'loose', last: 0, dp: 0, id: 0 };
    this.run = { t: -1, p: 0 }; this.lastTO = -99; this.brk = null;
    if (this.o.plan) for (const u of this.U) this.plan(u.team, this.o.plan);
    this.refresh();
    this.startTip();
  }

  ent(p, team) {
    return { p, team, slot: 0, x: 47, y: 25, z: 0, vx: 0, vy: 0, vz: 0, f: team ? -1 : 1, st: 'run', t: 0, en: 100, ph: 0, lag: 0, cool: 0, stcool: 0, jr: 0, ix: 0, iy: 0, spr: false, a: { m: 'spot', t: 0 }, hot: 0, tk: 0, tkT: 0, combo: 0, joy: 0, s: newLine(), cnt: { g: 0, hard: 0, deep: 0, ank: 0, dunk: 0, lay: 0, clu: 0, tko: 0 }, out: false, fm: Style.form(p), sty: Style.of(p), post: null, chase: false };
  }
  refresh() { this.P = [...this.T[0].on, ...this.T[1].on]; }

  /* ---------- who is playing: nobody, or up to four people on one screen. seats: the side each of them is on ---------- */
  seat(user, lock, user2, seats) {
    const S = seats || [user ?? null, user2 ?? null].filter(t => t !== null), n = [0, 0]; this.o.user = S[0] ?? null; this.o.lock = lock || null; this.o.user2 = S[1] ?? null;
    this.U = S.map((team, k) => ({ team, lock: k ? null : this.o.lock, fix: this.o.fixed ? n[team]++ : null, ctl: null, inp: NOIN, buf: null, last: null, tip: 0 }));    // fix: this person is always the same player
  }
  get ctl() { return this.U[0] ? this.U[0].ctl : null; }
  get ctl2() { return this.U[1] ? this.U[1].ctl : null; }
  by(e) { return this.U.find(u => u.ctl === e); }
  duel() { return this.U.some(u => u.team !== this.U[0].team); }
  emit(k, d) { this.ev.push(Object.assign({ k }, d)); }
  pop(text, e, cls) { this.emit('pop', { text, x: e.x, y: e.y, z: (e.z || 0) + 9, cls, who: e.p ? e : null }); }

  /* direction and hoop each team attacks */
  dir(team) { return (team === 0) === (this.flip === 0) ? 1 : -1; }
  hx(team) { return this.dir(team) > 0 ? HOOPX[1] : HOOPX[0]; }
  dh(e, team = e.team) { return hyp(e.x - this.hx(team), e.y - 25); }
  spotXY(team, sp) { const T = this.T[team]; return [this.hx(team) - this.dir(team) * sp[0], 25 + sp[1] * T.mir]; }
  reach(e) { return e.p.ht / 12 * 1.33 + 0.25 + e.z; }
  topSpeed(e) {
    let v = 14.2 + e.p.r.spd * 0.068;
    v *= 0.84 + 0.16 * e.en / 100;
    if (this.b.h === e) v *= 0.88 + 0.08 * e.p.r.han / 99;
    if (this.foe(e)) v *= [0.95, 1.02, 1.05, 1.075][this.o.diff] * (this.o.rival ? 1.015 : 1);
    if (this.T[e.team].fire > 0) v *= 1.03;
    if (this.o.boss === e.p.id) v *= 1.02;
    if (this.o.wet) v *= 1 - this.o.wet * 0.035;
    if (e.tkT > 0) v *= 1.06;
    if (e.post) { const n = this.nearDef(e); return (n.e && n.d < 3.4 ? clamp(5.4 + (this.brawn(e) - this.brawn(n.e, true)) * 0.085, 1.4, 8.5) : 9) / (e.spr ? 1 : 0.7); }
    return v;
  }
  /* who moves whom down low */
  brawn(e, d) { const r = e.p.r; return (d ? r.def * 0.42 + r.reb * 0.2 : r.fin * 0.34 + r.reb * 0.24) + (e.p.ht - 70) * 2.4; }
  human(e) { return this.U.some(u => u.ctl === e); }
  foe(e) { return this.U.length > 0 && !this.isUserTeam(e.team); }   // a computer opponent of the user
  isUserTeam(t) { return this.U.some(u => u.team === t); }

  /* ---------- phases ---------- */
  wait(t, fn) { this.ph = 'wait'; this.pt = 0; this.wt = t; this.fn = fn; }

  /* ---------- breaks: timeouts, and the rest between quarters (only with o.brk set) ---------- */
  rest(k, t, fn, team) { this.ph = 'brk'; this.pt = 0; this.brk = { k, team, t, n: t, fn }; for (const e of this.P) { e.joy = 0; e.st = 'run'; e.z = e.vz = 0; e.lag = 0; } this.b.k = 'dead'; this.b.h = null; this.emit('brk', { b: k, team }); }
  skip() { if (this.brk) this.brk.t = 0; }
  tickBrk() { const b = this.brk; b.t -= DT; if (b.t > 0) return; this.brk = null; const f = b.fn; this.emit('brkend', { b: b.k }); f(); }
  /* the five on the floor gather round their coach */
  aiBrk(e) { const a = (0.12 + e.slot * 0.19) * Math.PI, cx = e.team ? 58.4 : 35.6, d = this.go(e, cx - Math.cos(a) * 5.4, 1 + Math.sin(a) * 4.6, this.pt < 3, 0.3); if (d < 0.6) e.f = Math.sign(cx - e.x) || 1; }
  lateT() { return Math.max(24, this.o.qlen / 6); }
  /* a coach, or the player with T, asks for time: now if they have the ball, or at the next whistle */
  ask(i) { const T = this.T[i]; if (!this.o.brk || T.tos < 1 || this.over || this.brk) return false; T.want = !T.want; return T.want ? 'on' : 'off'; }
  /* a dead ball with `team` to have it next: does anyone want time? */
  calls(team) {
    if (!this.o.brk || this.clock <= 1) return -1;
    for (const i of [team, 1 - team]) if (this.T[i].want && this.T[i].tos > 0) return i;
    const T = this.T[team], late = this.q >= 4 && this.clock < this.lateT(), gap = T.score - this.T[1 - team].score;
    if (this.isUserTeam(team) || T.tos < 1) return -1;                      // you call your own
    if (late) return gap <= 1 && gap >= -6 && this.time - this.lastTO > 5 && Math.random() < 0.6 ? team : -1;
    if (this.time - this.lastTO < 30 || (T.tos < 2 && this.q >= 3)) return -1;       // keep one for the end
    return this.run.t === 1 - team && this.run.p >= 6 && Math.random() < (this.run.p - 4) * 0.25 ? team : -1;
  }
  /* wait for the dead ball, then play on, or stop for a timeout first */
  after(t, team, fn) { this.wait(t, () => { const i = this.calls(team); if (i < 0) fn(); else this.timeout(i, team, fn); }); }
  timeout(i, team, fn) {
    const T = this.T[i], adv = i === team && this.q >= 4 && this.clock < this.lateT(); T.tos--; T.want = false; this.lastTO = this.time; this.cool();
    this.emit('whistle'); this.emit('say', { t: `Timeout, ${T.t.name}. ${T.tos ? T.tos + ' left' : 'That was their last one'}.` });
    this.rest('to', this.o.brk.to, () => {
      for (const S of this.T) for (const e of S.all) e.en = Math.min(100, e.en + (S.on.includes(e) ? 16 : 22));
      this.lastTO = this.time; this.pos = team; const d = this.dir(team);
      if (adv) { this.place(team, this.hx(team) - d * 26, true); this.subs(); this.inbound(team, this.hx(team) - d * 26, -1.4, 0.4); }    // late on, the ball moves up the floor
      else { this.place(team, clamp(this.b.x, 4, 90)); fn(); }
    }, i);
  }
  /* time called with the ball in hand */
  stopPlay() {
    const h = this.b.h; if (!h || h.st !== 'run' || !this.T[h.team].want || this.clock < 0.3) return; const i = h.team, sc = this.sc, x = h.x, y = h.y; this.dropBall();
    const side = () => { this.subs(); this.inbound(i, clamp(x, 6, 88), y < 25 ? -1.4 : 51.4, 0.4); this.sc = sc; };
    this.timeout(i, i, side);
  }
  /* back on the floor after a break, spread out from where play starts */
  place(team, x, up) {
    const d = this.dir(team);
    for (const T of this.T) T.on.forEach((e, i) => { const off = T.i === team; Object.assign(e, { x: clamp(x + d * (up ? [-6, 4, 9, 14, 17][i] : 3 + i * 5) + (off ? 0 : d * (up ? 3 : 10)), 5, 89), y: 8 + i * 8.5 + (off ? 0 : 1.4), vx: 0, vy: 0, vz: 0, z: 0, st: 'run', oob: false, lag: 0, joy: 0 }); });
  }

  startTip() {
    this.ph = 'tip'; this.pt = 0; this.pos = null; for (const u of this.U) u.tip = 0;
    for (const T of this.T) {
      const d = this.dir(T.i);
      const c = T.on.reduce((a, e) => (e.p.ht > a.p.ht ? e : a));
      T.jumper = c;
      const spots = [[-9, 0], [-4, 11], [-4, -11], [3, 13], [3, -13]];
      let i = 0;
      for (const e of T.on) {
        const s = e === c ? [-1.6, 0] : spots[i++];
        e.x = 47 + d * s[0]; e.y = 25 + s[1] * d; e.f = d; e.vx = e.vy = 0; e.st = 'run'; e.z = 0;
      }
    }
    Object.assign(this.b, { x: 47, y: 25, z: 5, vx: 0, vy: 0, vz: 0, h: null, k: 'tip' });
  }

  tickTip() {
    const b = this.b;
    if (this.pt > 0.9 && b.vz === 0 && !this.tossed) { b.vz = this.o.crazy ? 15 : 22; this.tossed = true; this.emit('whistle'); }
    if (this.tossed) {
      b.vz -= G * DT; b.z += b.vz * DT;
      for (const u of this.U) if (u.inp.shootP && !u.tip) {
        u.tip = Math.abs(b.vz + 4) < 6 ? 0.35 : -0.15;
        this.jump(this.T[u.team].jumper, true);
      }
      if (b.vz < -2 && !this.tipJ) { this.tipJ = true; for (const T of this.T) if (T.jumper.st !== 'jump') this.jump(T.jumper, true); }
      if (b.vz < 0 && b.z < 11.6) {
        const [a, c] = this.T.map(T => T.jumper);
        let p = 0.5 + (a.p.ht - c.p.ht) * 0.04 + (a.p.r.reb - c.p.r.reb) * 0.004;
        for (const u of this.U) p += u.team ? -u.tip : u.tip;
        const w = Math.random() < clamp(p, 0.1, 0.9) ? 0 : 1;
        this.arrow = 1 - w;
        const to = this.T[w].on.filter(e => e !== this.T[w].jumper).sort((m, n) => hyp(m.x - 47, m.y - 25) - hyp(n.x - 47, n.y - 25))[0];
        this.ph = 'live'; this.tossed = this.tipJ = false; this.pos = w; this.newPoss(w);
        this.launchPass(b, to, 30, null, true);
        this.emit('say', { t: `${this.T[w].t.name} win the tip.` });
      }
    }
  }

  /* set up a throw-in for `team` at x,y */
  inbound(team, x, y, delay = 0.2) {
    this.ph = 'inb'; this.pt = 0; this.newPoss(team);
    const T = this.T[team], base = y > 2 && y < 48;
    const handler = T.on.slice().sort((a, b) => (b.p.r.han + b.p.r.pas * 0.5 - b.slot * 6) - (a.p.r.han + a.p.r.pas * 0.5 - a.slot * 6))[0];
    let e = T.on.filter(o => o !== handler).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y))[0];
    const d = this.dir(team);
    let tx, ty;
    if (base) { tx = clamp(x + d * rnd(13, 17), 6, 88); ty = clamp(y + pick([-1, 1]) * rnd(4, 8), 6, 44); }
    else { ty = y < 25 ? rnd(11, 15) : rnd(35, 39); tx = clamp(x - d * rnd(0, 6), 4, 90); }
    this.in = { team, x, y, e, to: handler, tx, ty, t: -delay, held: false };
    Object.assign(this.b, { h: null, vx: 0, vy: 0, vz: 0, k: 'dead', z: BR });
    if (!base) { this.b.x = x; this.b.y = y; }
    this.b.last = team;
    // already past half court when thrown in there
    this.front = !base && (x - 47) * d > 2;
  }

  tickInb() {
    const n = this.in, e = n.e;
    n.t += DT;
    e.oob = true;
    const d = hyp(n.x - e.x, n.y - e.y);
    if (!n.held) {
      const s = 26 * DT;
      if (d < s || n.t > 2) { e.x = n.x; e.y = n.y; n.held = true; n.t = 0; this.b.h = e; this.b.k = 'held'; e.vx = e.vy = 0; }
      else { e.vx = (n.x - e.x) / d * 22; e.vy = (n.y - e.y) / d * 22; e.x += e.vx * DT; e.y += e.vy * DT; }
    } else {
      e.x = n.x; e.y = n.y; e.f = Math.sign(n.to.x - e.x) || e.f;
      const near = hyp(n.to.x - n.tx, n.to.y - n.ty) < 4;
      if ((n.t > 0.35 && near) || n.t > 2.2) {
        this.ph = 'live';
        this.launchPass(e, n.to, 36, null, true);
        e.a = { m: 'spot', t: rnd(1, 2) };
        this.in = null;
      }
    }
  }

  newPoss(team) {
    if (this.pos !== team || this.ph !== 'live') this.sc = 24;
    this.pos = team; this.front = false;
    const T = this.T[team];
    if (T.auto) T.off = this.pickPlay(team);
    const D = this.T[1 - team]; if (D.auto && Math.random() < 0.35) { const k = this.pickDef(1 - team); if (k !== D.def) { D.def = k; if (k !== 'man' || Math.random() < 0.4) this.emit('say', { t: `${D.t.name} go to ${{ man: 'man to man', z23: 'a 2-3 zone', z32: 'a 3-2 zone', press: 'a full-court press' }[k]}.` }); } }
    T.set = pick(PLAYS[T.off].sets || SETS); T.optT = null; D.zb = null;
    T.mir = pick([1, -1]);
    for (const e of T.on) { e.a = { m: 'spot', t: T.off === 'pnr' && this.bigE(e) ? rnd(0.2, 0.8) : rnd(1.2, 3.5) }; e.post = null; }
  }

  /* ---------- plays and defences: a person's team does what it is told, a computer coach looks at who is on the floor ---------- */
  plan(team, p) { const T = this.T[team], mine = this.pos === team; T.auto = false; if (p.off && PLAYS[p.off] && p.off !== T.off) { T.off = p.off; if (mine) { T.set = pick(PLAYS[p.off].sets || SETS); T.optT = null; for (const e of T.on) if (e !== this.b.h) e.a = { m: 'spot', t: p.off === 'pnr' && this.bigE(e) ? 0.1 : rnd(0.4, 1.6) }; } } if (p.def && DEFS[p.def]) { T.def = p.def; T.zb = null; } }
  cycle(u) { const T = this.T[u.team], off = this.pos === null || this.pos === u.team, L = Object.keys(off ? PLAYS : DEFS), k = off ? 'off' : 'def'; this.plan(u.team, { [k]: L[(L.indexOf(T[k]) + 1) % L.length] }); this.emit('plan', { team: u.team, off, p: T[k] }); }
  pickPlay(team) {
    const on = this.T[team].on, v = o => (o.ov ??= ovr(o.p)), h = on.slice().sort((a, b) => b.p.r.han + b.p.r.pas - a.p.r.han - a.p.r.pas)[0], s = on.slice().sort((a, b) => v(b) - v(a))[0], mean = on.reduce((t, o) => t + v(o), 0) / on.length, po = Math.max(...on.map(o => o.sty.post)), bigs = on.filter(o => o.slot > 2);
    return weighted(Object.keys(PLAYS), k => (k === 'motion' ? 1.6 : k === 'pnr' ? 0.9 + Math.max(0, h.p.r.han + h.p.r.pas - 160) * 0.025 : k === 'iso' ? Math.max(0, v(s) - mean - 4) * 0.08 + Math.max(0, s.sty.iso) * 0.6 : k === 'post' ? Math.max(0, po - 0.2) * 1.3 : bigs.length && bigs.every(o => o.p.r.tre > 70) ? 0.9 : 0.1));
  }
  pickDef(team) {
    const o = this.T[1 - team].on, t = o.reduce((s, e) => s + e.p.r.tre, 0) / o.length, gap = this.T[team].score - this.T[1 - team].score, late = this.q >= 4 && this.clock < this.lateT() * 1.6;
    return weighted(Object.keys(DEFS), k => (k === 'man' ? 5 : k === 'z23' ? (t < 72 ? 1.3 : t < 77 ? 0.6 : 0.2) : k === 'z32' ? (t > 78 ? 0.7 : 0.25) : late && gap <= -5 ? 4 : 0.12));
  }
  /* who sets the screens and plays inside */
  bigE(e) { return e.slot > 2; }
  zone(T) { return this.pos === 1 - T.i ? DEFS[T.def].spots : null; }
  /* who has the ball handler: their own man, or in a zone whoever they have come closest to */
  guardOf(h) { const T = this.T[1 - h.team]; return this.zone(T) ? T.zb : T.on[h.slot]; }

  /* ---------- main tick ---------- */
  tick(inp) {
    this.inp = Array.isArray(inp) ? inp[0] || NOIN : inp || NOIN; this.U.forEach((u, k) => (u.inp = (Array.isArray(inp) ? inp[k] : k ? null : inp) || NOIN));
    this.time += DT; this.pt += DT; G = this.o.crazy ? LOWG : 32;
    if (this.over) return;
    this.updCtl();
    for (const u of this.U) if (u.inp.plP) this.cycle(u);
    if (this.ph === 'tip') { this.tickTip(); this.move(); return; }
    if (this.ph === 'brk') { this.think(); for (const e of this.P) this.tickSt(e); this.move(); this.tickBrk(); return; }
    if (this.o.brk && this.ph === 'live' && this.b.h) { this.stopPlay(); if (this.ph === 'brk') return; }
    this.think();
    for (const e of this.P) this.tickSt(e);
    this.move();
    if (this.ph === 'inb') this.tickInb();
    if (this.ph === 'ft') this.tickFT();
    this.tickBall();
    if (this.ph === 'live') { this.tickClock(); for (const T of this.T) if (T.fire > 0) T.fire -= DT; }
    if (this.ph === 'wait' && this.pt >= this.wt) { const f = this.fn; this.fn = null; f(); }
    for (const T of this.T) for (const e of T.all) this.tickEnergy(e, T.on.includes(e));
  }

  tickEnergy(e, on) {
    const k = 120 / this.o.qlen;
    if (this.ph !== 'live') { if (!on || this.ph === 'ft') e.en = Math.min(100, e.en + 1.2 * k * DT); return; }
    if (!on) { e.en = Math.min(100, e.en + 2.2 * k * DT); return; }
    const sp = hyp(e.vx, e.vy); if (this.T[e.team].def === 'press' && this.pos === 1 - e.team && !this.front) e.en = Math.max(0, e.en - 0.9 * k * DT);
    if (e.tkT > 0) { e.tkT -= DT; e.tk = clamp(e.tkT / this.tkLen(), 0, 1) * 100; if (e.tkT <= 0) { e.tkT = 0; e.tk = 0; this.emit('tkend', { e }); } }
    else e.en = clamp(e.en + (sp > 15 ? -1.15 : sp > 6 ? -0.35 : 0.35) * k * DT, 0, 100);
    e.s.min += DT;
  }

  tickClock() {
    const b = this.b;
    this.clock -= DT;
    if (b.h || b.k === 'pass') this.sc -= DT;
    if (this.clock <= 0) {
      this.clock = 0;
      if (b.k === 'shot') return;                       // let the buzzer shot land
      if (!this.buzzed) { this.buzzed = true; this.endQuarter(); }
      return;
    }
    if (this.sc <= 0 && b.h && b.h.st !== 'shot') {
      this.sc = 0;
      const e = b.h; e.s.to++;
      this.emit('buzzer'); this.pop('SHOT CLOCK', e, 'bad');
      this.emit('say', { t: `Shot clock violation on the ${this.T[e.team].t.name}.` });
      this.sideOut(1 - e.team, e.x, e.y);
    }
  }

  sideOut(team, x, y, t = 1, sc = 0) {
    this.dropBall();
    const sy = y < 25 ? -1.4 : 51.4, sx = clamp(x, 6, 88);
    this.after(t, team, () => { this.subs(); this.inbound(team, sx, sy); if (sc) this.sc = sc; });
    this.pos = team;
  }
  dropBall() { const b = this.b; b.h = null; b.k = 'dead'; for (const e of this.P) if (e.st === 'shot') { e.st = 'land'; } }

  endQuarter() {
    this.emit('buzzer');
    const [a, c] = this.T;
    this.dropBall();
    if (this.q >= 4 && a.score !== c.score) {
      this.wait(1.6, () => { this.over = true; for (const e of this.P) e.vx = e.vy = 0; this.emit('over'); });
      const w = a.score > c.score ? a : c;
      w.on.forEach(e => (e.joy = 9));
      this.emit('cheer', { v: w.i === 0 ? 1 : 0.3 });
      this.emit('say', { t: `Final: ${w.t.name} win ${Math.max(a.score, c.score)}-${Math.min(a.score, c.score)}.` });
      return;
    }
    this.emit('qend', { q: this.q });
    const go = () => {
      this.q++;
      for (const T of this.T) { T.fouls = 0; T.qs.push(0); T.all.forEach(e => (e.en = Math.min(100, e.en + (this.q === 3 ? 40 : 18)))); }
      if (this.q === 3) this.flip = 1;
      this.clock = this.q > 4 ? Math.max(40, this.o.qlen * 0.4) : this.o.qlen;
      this.buzzed = false;
      const t = this.arrow; this.arrow = 1 - t;
      this.subs();
      this.pos = t;
      for (const T of this.T) T.on.forEach((e, i) => {
        const d = this.dir(t), off = T.i === t;
        e.x = 47 + d * (off ? -4 + i * 3 : 8 + i * 2); e.y = 8 + i * 8.5; e.vx = e.vy = e.z = 0; e.st = 'run'; e.oob = false;
      });
      this.emit('qstart', { q: this.q });
      this.inbound(t, 47, 51.4, 0.5);
    }, B = this.o.brk, half = this.q === 2;
    this.cool(); for (const T of this.T) T.want = false;
    this.wait(B ? 2.6 : 2.8, B ? () => this.rest(half ? 'half' : 'q', half ? B.half : B.q, go) : go);
  }

  subs() {
    for (const T of this.T) {
      for (let s = 0; s < 5; s++) {
        const e = T.on[s];
        const bench = T.all.filter(b => !T.on.includes(b) && !b.out);
        if (!bench.length) break;
        const must = e.out;
        if (!must && this.o.lock === e.p.id) continue;
        if (!must && (T.manual || (this.clock < 25 && this.q >= 4))) continue;
        const fit = b => ovr(b.p) - Math.abs(POS.indexOf(b.p.pos) - s) * 6 + (b.en - 100) * 0.35;
        const best = bench.sort((a, b) => fit(b) - fit(a))[0];
        if (must || (fit(best) > fit(e) + 2)) this.swap(T, e, best);
      }
    }
    this.refresh();
    this.updCtl();
  }
  swap(T, a, b) {
    const s = T.on.indexOf(a); if (s < 0) return;
    T.on[s] = b; b.slot = s;
    Object.assign(b, { x: a.x, y: a.y, z: 0, vx: 0, vy: 0, vz: 0, f: a.f, st: 'run', t: 0, oob: false, a: { m: 'spot', t: 1 } });
    const u = this.by(a); if (u) u.ctl = null;
    this.refresh();
  }

  /* ---------- who the user controls ---------- */
  updCtl() {
    for (const u of this.U) {
      const on = this.T[u.team].on;
      if (u.lock) { u.ctl = on.find(e => e.p.id === u.lock) || null; continue; }
      if (u.fix !== null) { u.ctl = on[u.fix] || null; continue; }
      const b = this.b, mates = this.U.filter(o => o !== u && o.team === u.team), free = e => !mates.some(o => o.ctl === e);
      if (u.ctl && !on.includes(u.ctl)) u.ctl = null;
      // the ball picks the player; with more people on a side, the others keep their own
      const w = b.h && b.h.team === u.team && this.ph !== 'inb' ? b.h : b.k === 'pass' && b.to && b.to.team === u.team ? b.to : this.ph === 'inb' && this.in && this.in.team === u.team ? this.in.to : null;
      if (w && free(w) && (w === u.ctl || u.had || !mates.some(o => o.had))) { u.ctl = w; for (const o of mates) o.had = false; u.had = true; continue; }
      if (u.last !== this.pos) { u.last = this.pos; if (this.pos === 1 - u.team) u.ctl = null; }
      if (!u.ctl) {
        const t = b.h || b;
        let c = on.filter(free);
        if (this.pos === 1 - u.team && this.in) { const g = c.filter(e => e.slot === this.in.to.slot); if (g.length) c = g; }
        u.ctl = c.sort((m, n) => hyp(m.x - t.x, m.y - t.y) - hyp(n.x - t.x, n.y - t.y))[0];
      }
    }
  }
  switchCtl(u = this.U[0]) {
    if (!u || u.lock || u.fix !== null) return;
    const b = this.b, t = b.land && !b.h ? b.land : b.h || b;
    const c = this.T[u.team].on.filter(e => !this.human(e)).sort((m, n) => hyp(m.x - t.x, m.y - t.y) - hyp(n.x - t.x, n.y - t.y));
    if (c[0]) u.ctl = c[0];
  }

  /* ---------- intents ---------- */
  think() {
    const ph = this.ph;
    for (const e of this.P) {
      e.ix = e.iy = 0; e.spr = false;
      if (e.cool > 0) e.cool -= DT;
      if (e.stcool > 0) e.stcool -= DT;
      if (e.lag > 0) e.lag -= DT;
      if (e.joy > 0) e.joy -= DT;
      if (e.tnt && ((e.tnt.t += DT) > e.tnt.d || e.st !== 'run' || this.b.h === e)) e.tnt = null;
      if (e.wantT > 0 && (e.wantT -= DT) <= 0 && !this.human(e)) this.taunt(e, pick([{ mx: 0, my: 1 }, { mx: 0, my: -1 }, { mx: 1, my: 0 }, { mx: -1, my: 0 }, { mx: 0, my: 0 }]));
      if (e.post) { if (this.b.h !== e || ph !== 'live' || this.dh(e) > 21 || (e.st !== 'run' && e.st !== 'fake')) e.post = null; else e.post.t += DT; }
      if (e.jr > 0) { e.jr -= DT; if (e.jr <= 0 && e.st === 'run' && !this.human(e)) this.jump(e); }
    }
    this.findHelp(); if (ph === 'live') this.screens();
    for (const e of this.P) {
      if (ph === 'ft') { this.aiFT(e); continue; }
      if (ph === 'brk') { this.aiBrk(e); continue; }
      if (ph === 'inb' && this.in && this.in.e === e) continue;
      const u = this.by(e); if (u && this.user(e, u)) continue;
      if (ph === 'wait' && e.joy > 0.55 && e.st === 'run' && !e.oob) continue;                // enjoy it for a moment
      if (e.st !== 'run' || (e.tnt && (ph !== 'live' || e.tnt.t < 0.5))) continue;
      this.ai(e);
    }
  }

  user(e, u) {
    let i = u.inp; const m = hyp(i.mx, i.my), b = this.b;
    if (i.tkP) this.takeover(e);
    this.emote(e, u);
    if (e.tnt) { if ((m > 0.15 && e.tnt.t > 0.35) || i.shootP || i.passP || i.moveP) e.tnt = null; else return true; }
    // remember a press for a moment, so one made mid-move or while a pass is coming still counts
    if (i.shootP || i.passP || i.moveP || i.spP || i.passTo >= 0) u.buf = { mx: i.mx, my: i.my, sprint: i.sprint, shootP: i.shootP, passP: i.passP, moveP: i.moveP, spP: i.spP, passTo: i.passTo, t: this.time };
    if (e.st === 'shot') u.buf = null;
    if (e.st === 'shot') { if (!i.shoot && e.sh && e.sh.user) this.userRelease(e); return true; }
    if (e.st !== 'run') return true;
    const moving = m > 0.15;
    if (moving) { const k = m > 1 ? 1 / m : 1; e.ix = i.mx * k; e.iy = i.my * k; e.spr = i.sprint; }
    if (this.ph !== 'live') { if (this.ph === 'inb' && this.in.to === e && !moving) return false; return moving; }
    const keep = u.buf;
    if (keep) { if (this.time - keep.t < 0.3) i = Object.assign({}, i, keep.moveP ? keep : { shootP: keep.shootP, passP: keep.passP, moveP: keep.moveP, spP: keep.spP, passTo: keep.passTo }); u.buf = null; }
    if (b.h === e) {
      if (i.moveP && e.cool > 0 && keep && !i.shootP && !i.passP) u.buf = keep;
      if (i.shootP) this.startShot(e, true, i);
      else if (i.moveP) { if (e.post) this.postSpin(e, i.mx, i.my); else this.dribbleMove(e, i.mx, i.my, i.sprint); }
      else if (i.spP) this.special(e, i);
      else if (i.passTo >= 0) { const t = this.T[e.team].on[i.passTo]; if (t && t !== e) this.launchPass(e, t); }
      else if (i.passP) { const t = this.pickTarget(e, i.mx, i.my); if (t) this.launchPass(e, t); }
      return true;
    }
    if (b.k === 'pass' && b.to === e) { if (keep) u.buf = keep; return false; }          // run to the catch
    if (this.pos === e.team && b.h) {                     // locked player off the ball
      if (i.passP) { this.callT = this.time; this.caller = e; this.pop('HERE!', e, 'info'); }
      if (i.shootP) this.jump(e);
      if (i.spP && this.front && this.b.h) { e.a = { m: 'scr', t: 3, pr: 1, side: i.my ? Math.sign(i.my) : 0 }; e.auto = this.time + 3; this.pop('SCREEN!', e, 'info'); }
      return moving;
    }
    if (i.shootP) this.jump(e);
    else if (i.moveP) { if (!this.tryDive(e, true)) this.steal(e); }
    else if (i.passP) { this.switchCtl(u); return false; }
    return moving;                                        // no input: the AI keeps guarding
  }

  go(e, x, y, spr, stop = 0.5) {
    const dx = x - e.x, dy = y - e.y, d = hyp(dx, dy);
    if (d < stop) return d;
    const k = Math.min(1, d / 2.2) / d;
    e.ix = dx * k; e.iy = dy * k; e.spr = !!spr && d > 1.5;
    return d;
  }

  ai(e) {
    const b = this.b;
    if (this.ph === 'live') {
      if (b.h === e) return this.aiHandler(e);
      if (b.k === 'pass' && b.to === e) { this.go(e, b.tx, b.ty, true, 0.2); return; }
      if (b.k === 'shot' || b.k === 'loose') return this.tryDive(e) || this.aiLoose(e);
    }
    if (this.ph === 'inb' && this.in && this.in.to === e) { this.go(e, this.in.tx, this.in.ty, true); return; }
    if (this.pos === null) return;
    if (e.team === this.pos) this.aiOff(e); else this.aiDef(e);
  }

  /* ---------- offence without the ball ---------- */
  spotOf(e) {
    const T = this.T[e.team], h = this.b.h;
    let i = e.slot;
    if (h && h.team === e.team && h.slot !== 0 && e.slot === 0) i = h.slot;
    return this.spotXY(e.team, T.set[i]);
  }
  aiOff(e) {
    const a = e.a, [sx, sy] = this.spotOf(e), h = this.b.h, d = this.dir(e.team), hx = this.hx(e.team);
    a.t -= DT;
    if (!this.front) {
      const ahead = this.ph === 'live' && h && (h.x - 47) * d > -25;
      this.go(e, sx, sy, ahead || (sx - e.x) * d > 30);
      return;
    }
    if (a.t <= 0) {
      const r = Math.random();
      const u = this.star(e), pl = this.T[e.team].off, opt = this.T[e.team].opt === e;
      if (pl === 'iso' && h && h !== e && this.sc > 5 && a.m === 'spot') { a.t = rnd(1.5, 3); a.jx = rnd(-1, 1); a.jy = rnd(-1, 1); }
      else if (pl === 'pnr' && a.m === 'spot' && h && h !== e && this.bigE(e) && this.dh(h) > 16 && this.sc > 5 && this.screener(h) === e) { a.m = 'scr'; a.t = 3; a.pr = 1; a.side = 0; a.set = false; }
      else if (a.m === 'spot' && pl !== 'five' && u > -0.03 && e.p.r.fin > 72 && this.bigE(e) && h && h !== e && r < (pl === 'post' && opt ? 0.92 : opt ? 0.7 : 0.15 + Math.max(0, e.sty.post) * 0.12)) { a.m = 'post'; a.t = rnd(2, 3.2); a.side = e.y > 25 ? 1 : -1; }
      else if (a.m !== 'spot') { a.m = 'spot'; a.t = rnd(1.5, 3.5); a.jx = rnd(-2, 2); a.jy = rnd(-2, 2); }
      else if (h && this.bigE(e) && pl !== 'five' && r < 0.45 && this.dh(h) > 17 && this.sc > 6) { a.m = 'scr'; a.t = 1.9; a.pr = 0; }
      else if (r < 0.42 && this.dh(e) > 13) { a.m = 'cut'; a.t = 1.7; a.side = pick([-1, 1]); }
      else { a.t = rnd(1.2, 3); a.jx = rnd(-3, 3); a.jy = rnd(-3, 3); }
    }
    if (a.m === 'cut' || a.m === 'roll') {
      const r = this.go(e, hx - d * 3.2, 25 + (a.side || 1) * 3, true);
      if (r < 1.5) { a.m = 'spot'; a.t = 1.5; }
    } else if (a.m === 'pop') {
      const x = e.x - hx, y = e.y - 25, L = hyp(x, y) || 1, r = this.go(e, clamp(hx + x / L * 25, 2, 92), clamp(25 + y / L * 25, 2.6, 47.4), true, 0.6);
      if (r < 0.7) { e.f = Math.sign(hx - e.x) || e.f; }
    } else if (a.m === 'post') {
      this.go(e, hx - d * 6, 25 + (a.side || 1) * 5, true, 0.8);
    } else if (a.m === 'scr' && h) {
      const g = this.nearDef(h).e;
      if (!g) { a.m = 'spot'; return; }
      a.side = a.side || (h.y > 25 ? -1 : 1);
      const r = this.go(e, g.x + d * 0.4, g.y + a.side * 1.9, true, 0.8);
      if (r < 1 && !a.set) { a.set = true; a.t = a.pr ? 1.7 : 0.9; this.emit('squeak'); }
      if (a.set && a.pr && a.t > 0.1 && ((h.x - e.x) * d > 0.8 || hyp(h.x - e.x, h.y - e.y) > 10)) a.t = 0.1;                  // used: get out of it and be useful
      if (a.t < 0.05) { a.set = false; if (a.pr && e.p.r.tre > 73 && Math.random() < 0.4 + e.sty.three * 0.5) { a.m = 'pop'; a.t = 2.4; } else { a.m = a.pr ? 'roll' : 'cut'; a.t = 1.8; if (a.pr) a.side = Math.sign(h.y - e.y) * -1 || a.side; } }
    } else {
      this.go(e, clamp(sx + (a.jx || 0), 1.5, 92.5), clamp(sy + (a.jy || 0), 1.5, 48.5), hyp(sx - e.x, sy - e.y) > 14);
    }
  }

  /* ---------- screens ---------- */
  /* the best one to send: a big man who is not far off */
  screener(h) {
    let best = null, bv = -99; for (const o of this.T[h.team].on) { if (o === h || this.human(o) || o.st !== 'run' || o.post) continue; const v = (this.bigE(o) ? 6 : 0) + (o.p.ht - 76) * 0.4 + o.p.r.fin * 0.03 - hyp(o.x - h.x, o.y - h.y) * 0.22; if (v > bv) { bv = v; best = o; } }
    return best;
  }
  /* what the extra button does with the ball: far out it brings a screen, close in it backs somebody down */
  special(e, i) {
    if (e.post) { e.post = null; return; } if (!this.front) return;
    if (this.canGlass(e)) { this.glass(e); return; }
    if (this.canPost(e)) { this.postUp(e); return; }
    const s = this.screener(e); if (!s) return; const y = Math.abs(i.my) > 0.3 ? Math.sign(i.my) : 0;
    s.a = { m: 'scr', t: 3.2, pr: 1, side: y, set: false }; this.pop('SCREEN!', e, 'info'); this.emit('screen', { e: s });
  }
  canPost(e) { return this.front && this.b.h === e && this.dh(e) < 17.5; }
  postUp(e) { if (e.st !== 'run' || !this.canPost(e)) return false; e.post = { t: 0 }; e.vx *= 0.4; e.vy *= 0.4; return true; }
  /* running into one that is set takes the legs out of a defender for a moment */
  screens() {
    const h = this.b.h; if (!h || !this.front) return;
    for (const s of this.T[h.team].on) {
      if (s.a.m !== 'scr' || !s.a.set || s.st !== 'run') continue;
      for (const g of this.T[1 - h.team].on) {
        if (g.st !== 'run' || g.lag > 0 || this.time - (g.scr || -9) < 1.4 || hyp(g.x - s.x, g.y - s.y) > 2.75 || hyp(g.x - h.x, g.y - h.y) > 8 || hyp(h.vx, h.vy) < 7) continue;
        g.scr = this.time; g.lag = this.human(g) ? 0.22 : clamp(rnd(0.3, 0.62) - (g.p.r.def - 70) * 0.004, 0.16, 0.6); this.emit('thud');
      }
    }
  }

  nearDef(e) {
    let best = null, bd = 99;
    for (const o of this.T[1 - e.team].on) { const d = hyp(o.x - e.x, o.y - e.y); if (d < bd) { bd = d; best = o; } }
    return { e: best, d: bd };
  }

  /* how much the offence runs through someone: about 0.2 for a star, below 0 for a role player */
  /* every trip has a first option, usually one of the best players on the floor */
  option(team) {
    const T = this.T[team];
    if (T.optT == null || this.pos !== T.optP || this.sc > T.optS + 4 || !T.on.includes(T.opt)) { T.opt = weighted(T.on, o => Math.exp((o.ov ??= ovr(o.p)) * (T.off === 'iso' ? 0.22 : 0.17) - 12) * (T.off === 'post' ? Math.pow(1.02 + o.sty.post, 5) * (o.slot > 1 ? 1 : 0.2) : 1)); T.optT = 1; }
    T.optP = this.pos; T.optS = this.sc; return T.opt;
  }
  /* what someone can make of the ball by going at the rim: worth having even without an open shot */
  attack(e) { return 0.87 + (e.p.r.fin * 0.62 + e.p.r.spd * 0.19 + e.p.r.han * 0.19 - 74) * 0.015; }
  /* the better five gets slightly better looks, never more than 8% */
  edge(team) { const m = t => this.T[t].on.reduce((s, o) => s + (o.ov ??= ovr(o.p)), 0) / this.T[t].on.length; return clamp((m(team) - m(1 - team)) * 0.012, -0.08, 0.08); }
  star(e) {
    const v = o => (o.ov ??= ovr(o.p)), on = this.T[e.team].on; let s = 0; for (const o of on) s += v(o);
    return clamp((v(e) - s / on.length) * 0.026, -0.1, 0.26);
  }

  /* how much a shot from here is worth right now */
  shotEV(e) {
    const d = this.dh(e), hx = this.hx(e.team), three = isThree(e.x, e.y, hx);
    const kind = d < 7.5 ? 'rim' : three ? 'tre' : 'mid';
    let c = this.contest(e).v; if (kind !== 'rim') { c = Math.min(1, c * 1.1 + 0.14) * e.fm.c; if (this.time - (e.stepT || -9) < 0.5) c *= 0.6; }
    let v = makeP(e.p, kind, d, c, e.en) * (three ? 3 : 2);
    if (kind === 'mid') v += (e.p.r.mid > 74 ? 0.07 : 0) + e.sty.mid * 0.13 - Math.max(0, e.sty.drive) * 0.09;
    if (d > 28 + Math.max(0, e.sty.deep) * 3.5) v -= 0.5;
    if (three) v += e.sty.three * 0.1 + 0.02;
    if (three && e.p.r.tre < 72) v -= 0.12;
    return v;
  }

  aiHandler(e) {
    if (e.tk >= 100 && !e.tkT) this.takeover(e);
    const a = e.a, d = this.dir(e.team), hx = this.hx(e.team), dh = this.dh(e), n = this.nearDef(e);
    const opp = this.T[1 - e.team].on, mates = this.T[e.team].on.filter(o => o !== e);
    const ahead = opp.filter(o => (hx - o.x) * d < (hx - e.x) * d + 1 && o.st !== 'fall').length;
    if (a.m !== 'hold' && a.m !== 'drive' && a.m !== 'back') { a.m = 'hold'; a.dt = rnd(0.1, 0.35); a.x = null; a.stuck = 0; a.way = null; }
    if (a.m === 'back') { if (e.post) { this.aiPost(e, a, dh, n, mates); return; } a.m = 'hold'; a.x = null; }

    // locked user calling for it
    const cl = this.caller; if (this.time - this.callT < 0.6 && cl && cl.team === e.team && cl !== e && this.passSafe(e, cl) > 0.3) { this.callT = -9; this.launchPass(e, cl); return; }
    if (ahead <= (this.yard ? 0 : 1) && dh < 62 && (ahead === 0 || mates.some(o => (o.x - e.x) * d > -8)) && dh > 6) a.m = 'drive', a.t = 0.8;

    a.dt -= DT;
    if (a.dt <= 0) {
      a.dt = rnd(0.12, 0.26);
      if (this.decide(e, a, dh, n, mates, ahead)) return;
    }

    if (a.m === 'drive') {
      a.t -= DT;
      let ty = 25, tx = hx - d * 2.5;
      if (a.way && a.way.a.set && hyp(a.way.x - e.x, a.way.y - e.y) < 12 && (a.way.x - e.x) * d > -0.5) { tx = a.way.x + d * 1.5; ty = a.way.y + (a.way.a.side || 1) * 2.9; }   // off the screen, shoulder to shoulder
      // slide around a body in the way
      else if (n.d < 5 && (n.e.x - e.x) * d > -0.5 && dh > 5) ty = e.y + (e.y > n.e.y ? 1 : -1) * 9, tx = e.x + d * 9;
      this.go(e, tx, ty, true, 0.3);
      if (hyp(e.vx, e.vy) < 5) a.stuck = (a.stuck || 0) + DT; else a.stuck = 0;
      if (a.t <= 0 || a.stuck > 0.6) { a.m = 'hold'; a.x = null; a.stuck = 0; }
      return;
    }
    if (!this.front) {
      const ty = n.d < 5 && (n.e.x - e.x) * d > 0 ? e.y + (e.y > n.e.y ? 6 : -6) : lerp(e.y, 25, 0.2);
      this.go(e, hx - d * 27, clamp(ty, 5, 45), n.d < 8 || this.sc < 19 || this.clock < 12);
      return;
    }
    if (a.x == null || Math.random() < 0.006) {
      const [sx, sy] = this.spotXY(e.team, this.T[e.team].set[0]);
      a.x = sx + rnd(-3, 3) - d * Math.max(0, e.sty.deep) * 2.6; a.y = sy + (this.T[e.team].off === 'iso' ? rnd(-3, 3) : rnd(-9, 9));
      if (dh < 20) { a.x = e.x - d * rnd(3, 8); a.y = clamp(e.y + rnd(-5, 5), 4, 46); }
    }
    this.go(e, a.x, a.y, false, 1);
  }

  decide(e, a, dh, n, mates, ahead) {
    const sc = Math.min(this.sc, this.clock + 0.5), hot = this.clock < 24 && this.q >= 4;
    if (!this.front && sc > 2 && a.m !== 'drive') return false;
    const opt = this.option(e.team), ev = this.shotEV(e), me = this.star(e);
    // on the catch near the hoop: turn around and back them down, if that is the game
    const S = e.sty, pl = this.T[e.team].off; if (!a.pd && a.m === 'hold' && this.front && dh < 17) { a.pd = 1; if (dh > 3.5 && n.d < 5.5 && sc > 4 && S.post > 0 && Math.random() < S.post * 0.62 + (pl === 'post' && e === opt ? 0.4 : 0) + clamp((this.brawn(e) - this.brawn(n.e, true)) * 0.006, -0.15, 0.18) && this.postUp(e)) { a.m = 'back'; a.t = rnd(0.7, 1.9); a.dt = 0.3; return true; } }
    let need = sc > 17 ? 1.14 : sc > 11 ? 1.02 : sc > 6 ? 0.88 : sc > 2.5 ? 0.62 : 0.05;
    if (hot && this.T[e.team].score > this.T[1 - e.team].score && sc > 5) need += 0.4;
    need -= me * 0.55;
    // nobody home: throw it off the glass and go and get it
    if (a.m === 'drive' && !a.gl && this.canGlass(e)) { a.gl = 1; if (n.d > 4.2 && Math.random() < 0.16 + (e.p.r.fin - 80) * 0.008) { this.glass(e); return true; } }
    // a floater over the big man waiting at the rim
    if (a.m === 'drive' && dh > 6 && dh < 11.5 && sc > 1.4 && n.d > 1.6) { const w = this.wall(e); if (w && Math.random() < (S.fin === 'floater' ? 0.7 : 0.22) && 2 * this.odds(e, 'mid', dh, this.contest(e).v * 0.7, 'floater') + me * 0.4 > need - 0.16) { this.startShot(e, false, { k: 'floater' }); return true; } }
    if (a.m === 'drive' && dh > 5.5 && dh < 10 && n.d < 5 && sc > 1 && Math.random() < (S.fin === 'euro' ? 0.4 : e.p.r.han > 74 ? 0.07 : 0.01)) { this.startShot(e, false, { k: 'euro' }); return true; }
    // come off the screen
    if (a.m === 'hold' && dh > 15 && sc > 3) { const s = mates.find(o => o.a.m === 'scr' && o.a.set && hyp(o.x - e.x, o.y - e.y) < 11); if (s && Math.random() < 0.55) { a.m = 'drive'; a.t = rnd(1.5, 2.3); a.way = s; return false; } }
    if (dh < 30 && ev >= need && !(dh > 7.5 && a.m === 'drive' && (dh < 12 || (dh < 21 && sc > 4 && e.p.r.fin > e.p.r.mid - 2 && (a.stuck || 0) < 0.3)))) {
      if (S.mv === 'step' && dh > 16 && dh < 26.5 && n.d < 6 && sc > 1.5 && e.cool <= 0 && !a.sb && Math.random() < 0.6) { a.sb = 1; const L = dh || 1, s = pick([-0.35, 0.35]), ux = (e.x - this.hx(e.team)) / L, uy = (e.y - 25) / L; this.dribbleMove(e, ux - uy * s, uy + ux * s); a.dt = 0.02; return true; }    // step back first
      this.startShot(e, false); return true;
    }
    if (sc < 1.4) { this.startShot(e, false); return true; }
    if (this.o.crazy && a.m === 'drive' && dh < 17 && dh > 3.5 && Math.random() < 0.4) { this.startShot(e, false); return true; }      // take off from anywhere
    if (a.m === 'drive' && dh < 6.5 && ev > 0.72) { this.startShot(e, false); return true; }

    // look for a better teammate
    let best = null, bv = Math.max(ev, a.m === 'drive' ? 0.85 : need - 0.12, sc > 5 && dh < 30 && (a.stuck || 0) < 0.3 ? this.attack(e) + me * 0.6 + (e === opt ? 0.22 : 0) - 0.06 : 0) + 0.08;
    for (const o of mates) {
      if (o.st !== 'run') continue;
      if (this.front && (o.x - 47) * this.dir(e.team) < 1) continue;
      const od = this.dh(o); if (od > 34 && ahead > 1) continue;
      const cutting = (o.a.m === 'cut' || o.a.m === 'roll') && od < 13 && this.canDunk(o) && this.nearDef(o).d > 3;
      const v = (Math.max(this.shotEV(o), sc > 5 && this.front ? this.attack(o) : 0) + (cutting ? 0.35 : 0) + (o.hot >= 3 ? 0.12 : 0) + (this.o.story && o.p.id === this.o.story.id ? 0.04 + this.o.story.tr * 0.14 : 0) + this.star(o) * 0.6 + (o === opt && sc > 4 ? (pl === 'iso' || pl === 'post' ? 0.36 : 0.22) : 0) + (o.a.m === 'post' && od < 10 ? (pl === 'post' ? 0.36 : 0.24) : 0) + ((o.a.m === 'roll' || o.a.m === 'pop') && this.nearDef(o).d > 3.5 ? 0.12 : 0)) * this.passSafe(e, o);
      if (v > bv) { bv = v; best = o; }
    }
    if (best && Math.random() < 0.5 + e.p.r.pas / 200 + S.pass * 0.12) { this.launchPass(e, best); return true; }
    if (!best && mates.length && a.m === 'hold' && n.d < 5 && Math.random() < 0.035 * (1 + S.pass * 0.6)) {     // swing it
      const o = weighted(mates, x => 0.25 + Math.max(0, this.star(x)) * 5); if (this.passSafe(e, o) > 0.85 && this.dh(o) < 30) { this.launchPass(e, o); return true; }
    }

    if (a.m === 'hold' && dh < 31) {
      const drv = 0.15 + (e.p.r.spd + e.p.r.han + e.p.r.fin - 190) * 0.0011 + Math.max(0, e.p.r.fin - e.p.r.tre) * 0.002 + (n.d > 5 ? 0.12 : 0) + (sc < 9 ? 0.08 : 0) + me * 0.5 + (e === opt ? 0.12 : 0) + S.drive * 0.09 + (this.o.crazy ? 0.2 : 0);
      if (Math.random() < drv) { a.m = 'drive'; a.t = rnd(1.4, 2.4); }
    }
    if (n.d < 4.5 && e.cool <= 0 && Math.random() < (a.m === 'drive' ? 0.09 : 0.035 + (pl === 'iso' && e === opt ? 0.03 : 0) + (S.mv === 'step' && dh > 18 && dh < 27 ? 0.03 : 0)) * (e.p.r.han / 70) * (1 + S.iso * 1.3)) {
      const s = pick([-1, 1]), d = this.dir(e.team);
      if (Math.random() < 0.6 && (a.m === 'hold' ? S.mv !== 'spin' : S.mv !== 'step' && S.mv !== 'legs') && (S.mv !== 'step' || dh < 28)) { const [x, y, r] = { step: [-1, 0.3], legs: [-0.62, 0.8], hesi: [0, 0], cross: [0.25, 1], behind: [0.25, 1, 1], spin: [1, 0.25] }[S.mv]; this.dribbleMove(e, d * x, s * y, !!r); }
      else if (a.m === 'drive') this.dribbleMove(e, d * 0.6, s * 0.8, Math.random() < 0.5);
      else if (Math.random() < 0.4 && dh < 26) this.dribbleMove(e, -d, Math.random() < 0.4 ? s * 0.8 : 0);
      else this.dribbleMove(e, d * 0.2, s);
      return true;
    }
    return false;
  }

  /* a shot blocker between the ball and the rim */
  wall(e) { const hx = this.hx(e.team), d = this.dh(e); return this.T[1 - e.team].on.find(o => o.st !== 'fall' && o.p.r.blk + (o.p.ht - 78) * 3 > 76 && hyp(o.x - hx, o.y - 25) < d - 0.5 && hyp(o.x - e.x, o.y - e.y) < 9); }

  /* ---------- low post ---------- */
  /* the computer with its back to the basket: work closer, then hook, fade or step through, or find the open man when help comes */
  aiPost(e, a, dh, n, mates) {
    const d = this.dir(e.team), hx = this.hx(e.team), sc = Math.min(this.sc, this.clock + 0.5); a.t -= DT; a.dt -= DT;
    this.go(e, hx - d * 1.5, 25 + clamp(e.y - 25, -3, 3), false, 0.3);
    if (a.t > 0 && dh > 4.6 && sc > 1.6 && a.dt > 0) return;
    const c = this.contest(e).v, S = e.sty, V = [['drop', dh < 9 ? 2 * this.odds(e, 'rim', 2, c * 0.85) - 0.1 : -1], ['hook', dh < 13 ? 2 * this.odds(e, 'mid', dh, c * 0.72, 'hook') + (S.fin === 'hook' ? 0.1 : 0) : -1], ['fade', 2 * makeP(e.p, 'mid', dh, c * 0.5, e.en) - 0.06 + S.mid * 0.08]].sort((x, y) => y[1] - x[1]);
    if (a.t > 0 && dh > 4.6 && sc > 1.6) { // keep looking on the way
      a.dt = 0.28; const o = mates.filter(o => o.st === 'run' && this.dh(o) < 32).map(o => [o, (this.shotEV(o) + (this.nearDef(o).d > 7 ? 0.14 : 0)) * this.passSafe(e, o)]).sort((x, y) => y[1] - x[1])[0];
      if (o && o[1] > V[0][1] + 0.2 - S.pass * 0.08 && Math.random() < 0.6) { e.post = null; a.m = 'hold'; this.launchPass(e, o[0]); } else if (Math.random() < 0.08) this.postSpin(e, 0, pick([-1, 1])); return;
    }
    if (V[0][1] < 0.78 && sc > 6 && mates.length) { e.post = null; a.m = 'hold'; a.dt = 0; a.x = null; return; }
    this.startShot(e, false, { k: Math.random() < 0.78 ? V[0][0] : V[1][1] > 0 ? V[1][0] : V[0][0] });
  }
  /* spinning off the shoulder of whoever is leaning on you */
  postSpin(e, mx, my) {
    if (e.st !== 'run' || e.cool > 0) return; const hx = this.hx(e.team), L = this.dh(e) || 1, ux = (hx - e.x) / L, uy = (25 - e.y) / L, s = Math.sign(-uy * mx + ux * my) || pick([-1, 1]), n = this.nearDef(e), v = 17 + e.p.r.han * 0.04;
    e.post = null; e.st = 'dm'; e.t = 0; e.dk = 'spin'; e.cool = 0.5; e.vx = (ux * 0.8 - uy * s * 0.6) * v; e.vy = (uy * 0.8 + ux * s * 0.6) * v; e.burst = this.time + 0.2; this.emit('squeak'); if (e.a.m === 'back') { e.a.m = 'drive'; e.a.t = 1.2; e.a.way = null; }
    if (!n.e || n.d > 4 || n.e.st !== 'run') return; const g = n.e;
    if (Math.random() < clamp(0.16 + (e.p.r.han * 0.35 + e.p.r.fin * 0.65 - g.p.r.def) * 0.005 + (this.human(e) ? 0.05 : 0), 0.05, 0.4)) { g.st = 'stun'; g.t = 0; g.vx *= 0.3; g.vy *= 0.3; this.pop('SPIN MOVE!', e, 'good'); this.emit('cheer', { v: 0.5 }); } else g.lag = Math.max(g.lag, rnd(0.12, 0.34));
    if (Math.random() < clamp(0.03 + (g.p.r.stl - e.p.r.han) * 0.001, 0.005, 0.09)) { e.s.to++; g.s.stl++; this.heat(e, -12); this.loose(e.x, e.y, 2.5, rnd(-9, 9), rnd(-9, 9), 5); this.b.last = e.team; this.pop('LOST IT', e, 'bad'); }
  }

  passSafe(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = hyp(dx, dy) || 1; let s = 1;
    for (const o of this.T[1 - a.team].on) {
      const t = clamp(((o.x - a.x) * dx + (o.y - a.y) * dy) / (L * L), 0, 1);
      if (t < 0.12) continue;
      const d = hyp(a.x + dx * t - o.x, a.y + dy * t - o.y);
      if (d < 3.4) s *= 0.3 + d * 0.2;
    }
    return s * (L > 34 ? 0.75 : 1);
  }
  pickTarget(e, mx, my) {
    const has = hyp(mx, my) > 0.3; let best = null, bv = -99;
    for (const o of this.T[e.team].on) {
      if (o === e) continue;
      const dx = o.x - e.x, dy = o.y - e.y, L = hyp(dx, dy) || 1;
      const v = has ? (dx * mx + dy * my) / L / hyp(mx, my) * 2 - L * 0.012 : this.nearDef(o).d * 0.12 + this.shotEV(o) - L * 0.02;
      if (v > bv) { bv = v; best = o; }
    }
    return best;
  }

  /* ---------- defence ---------- */
  findHelp() {
    this.helper = null;
    const h = this.b.h; if (!h || this.ph !== 'live') return; const Z = this.T[1 - h.team], z = this.zone(Z);
    if (z) { const f = (this.hx(h.team) - h.x) * this.dir(h.team), y = h.y - 25; let bd = 99, best = null; Z.on.forEach((o, i) => { if (o.st === 'fall') return; const q = hyp((this.hx(h.team) - o.x) * this.dir(h.team) - f, o.y - 25 - y) + hyp(z[i][0] - f, z[i][1] - y) * 0.45 - (Z.zb === o ? 2.2 : 0); if (q < bd) { bd = q; best = o; } }); Z.zb = this.dh(h) < 38 ? best : null; }
    const hx = this.hx(h.team), dh = this.dh(h); if (dh > 24) return;
    const T = this.T[1 - h.team], man = this.guardOf(h);
    if (!man) return;
    const early = this.foe(man) ? [0.8, -0.6, -1.4, -2][this.o.diff] : 0.8;
    const beat = hyp(man.x - hx, man.y - 25) > dh + early || hyp(man.x - h.x, man.y - h.y) > 6 || man.st === 'fall';
    if (!beat) return;
    const px = lerp(h.x, hx, 0.45), py = lerp(h.y, 25, 0.45);
    this.helper = T.on.filter(e => e !== man && !this.human(e)).sort((a, b) => hyp(a.x - px, a.y - py) - hyp(b.x - px, b.y - py))[0];
  }
  aiDef(e) {
    const off = this.T[1 - e.team], me = this.T[e.team], h = this.b.h, hx = this.hx(1 - e.team), d = this.dir(1 - e.team), z = this.zone(me), press = me.def === 'press' && !this.front; let m = off.on[e.slot];
    const ball = h || this.b;
    let tx, ty, spr = false;
    if (z && e !== this.helper) { if (h && me.zb === e) m = h; else { this.aiZone(e, z, off, ball, hx, d); return; } }
    if (!m) return;
    const mh = hyp(m.x - hx, m.y - 25);
    if (e === this.helper && h) {
      const k = clamp(3.4 / this.dh(h), 0, 0.8);
      tx = lerp(h.x, hx, Math.max(k, 0.3)); ty = lerp(h.y, 25, Math.max(k, 0.3)); spr = true;
    } else {
      const ux = (hx - m.x) / (mh || 1), uy = (25 - m.y) / (mh || 1);
      let gap;
      if (m === h) {
        const shoot = isThree(m.x, m.y, hx) ? m.p.r.tre : m.p.r.mid;
        gap = clamp(4.6 - shoot * 0.024 + (m.p.r.spd - e.p.r.spd) * 0.02, 2.2, 5);
        if (mh > 33) gap = press ? 3.4 : Math.min(mh - 28, 12);
        if (m.post) gap = 2.1;
        const lead = 0.1 + e.p.r.def * 0.0016;
        tx = m.x + m.vx * lead + ux * gap; ty = m.y + m.vy * lead + uy * gap;
        spr = hyp(tx - e.x, ty - e.y) > 1.6;
        // reach for it
        if (this.ph === 'live' && e.stcool <= 0 && hyp(m.x - e.x, m.y - e.y) < 3.2 && Math.random() < (0.0022 + e.p.r.stl * 0.00003) * (press ? 1.45 : m.post ? 0.5 : 1)) this.steal(e);
      } else {
        const bd = hyp(m.x - ball.x, m.y - ball.y);
        gap = Math.min(mh * 0.45, press ? 2.2 + bd * 0.06 : 2.6 + bd * 0.13);
        tx = m.x + ux * gap; ty = m.y + uy * gap;
        const s = clamp(bd * 0.006, 0, 0.18) * (off.off === 'iso' ? 1.9 : 1); tx = lerp(tx, ball.x, s); ty = lerp(ty, ball.y, s);
        spr = hyp(tx - e.x, ty - e.y) > 4;
      }
      // stay between the man and the hoop while getting back
      if ((e.x - m.x) * d < -2 && mh > 12) { tx = lerp(m.x, hx, 0.4); ty = lerp(m.y, 25, 0.4); spr = true; }
    }
    this.go(e, clamp(tx, 1, 93), clamp(ty, 1, 49), spr, 0.4);
  }

  /* in a zone: hold your part of the floor, lean to the ball, and step up on whoever comes into it */
  aiZone(e, z, off, ball, hx, d) {
    const s = z[e.slot], bf = (hx - ball.x) * d, bs = ball.y - 25; if (!s) return;
    let fo = s[0] + clamp(bf - 20, -12, 8) * 0.16, si = s[1] + clamp(bs, -22, 22) * (Math.abs(s[1]) < 3 ? 0.2 : 0.34); const X = hx - d * fo, Y = 25 + si; let tx = X, ty = Y, spr = hyp(X - e.x, Y - e.y) > 7;
    if (bf < 34) {
      let best = null, bd = 12.5; for (const o of off.on) { if (o === this.b.h) continue; const q = hyp(o.x - X, o.y - Y); if (q >= bd) continue; let mine = true; for (let k = 0; k < z.length; k++) { const t = z[k]; if (k !== e.slot && this.T[e.team].on[k] !== this.T[e.team].zb && hyp(hx - d * (t[0] + clamp(bf - 20, -12, 8) * 0.16) - o.x, 25 + t[1] + clamp(bs, -22, 22) * (Math.abs(t[1]) < 3 ? 0.2 : 0.34) - o.y) < q - 0.5) { mine = false; break; } } if (mine) { bd = q; best = o; } }
      if (best) { const coming = this.b.k === 'pass' && this.b.to === best, L = hyp(hx - best.x, 25 - best.y) || 1, q = hyp(best.x - ball.x, best.y - ball.y), gap = coming ? 2.6 : Math.min(L * 0.42, 2.6 + q * 0.11), k = coming ? 0.97 : L < 9 ? 0.85 : 0.68; tx = lerp(X, best.x + (hx - best.x) / L * gap, k); ty = lerp(Y, best.y + (25 - best.y) / L * gap, k); spr = coming || hyp(tx - e.x, ty - e.y) > 5; }
    }
    this.go(e, clamp(tx, 1, 93), clamp(ty, 1, 49), spr, 0.5);
  }

  aiLoose(e) {
    const b = this.b, L = b.land || b, me = this.T[e.team].on;
    const rank = me.slice().sort((x, y) => hyp(x.x - L.x, x.y - L.y) - hyp(y.x - L.x, y.y - L.y)).indexOf(e);
    const off = b.k === 'shot' && b.shot ? b.shot.by.team === e.team : this.pos === e.team;
    const chase = b.k === 'loose' && !b.reb ? rank < 2 : off ? rank < 2 && e.slot > 0 : rank < 3;
    if (chase) {
      const n = (99 - e.p.r.reb) * 0.022;
      if (e.a.nb !== b.id) { e.a.nb = b.id; e.a.ox = rnd(-n, n); e.a.oy = rnd(-n, n); }
      const live = b.k === 'loose' && b.z < 9 && b.vz < 2;
      this.go(e, clamp((live ? b.x + b.vx * 0.15 : L.x + e.a.ox), 0.5, 93.5), clamp(live ? b.y + b.vy * 0.15 : L.y + e.a.oy, 0.5, 49.5), true, 0.25);
      if (b.k === 'loose' && b.reb && b.vz < 3 && hyp(b.x - e.x, b.y - e.y) < 2.6 && b.z > this.reach(e) && b.z < this.reach(e) + 3 && Math.random() < 0.03 + e.p.r.reb * 0.0013) this.jump(e);
      return;
    }
    if (this.pos === null) return;
    if (e.team === this.pos) { const [x, y] = this.spotOf(e); this.go(e, x, y, false); } else this.aiDef(e);
  }

  /* ---------- player states ---------- */
  jump(e, tip) {
    if (e.st !== 'run' || e.z > 0) return; const h = this.b.h; e.chase = false; e.post = null;
    if (!tip && h && h.team !== e.team && h.st === 'shot' && (h.sk === 'lay' || h.sk === 'dunk') && this.trailing(e, h)) { // running somebody down from behind
      const s = h.sh, left = Math.max(0.13, s.dur * (h.sk === 'lay' ? 0.68 : 0.94) - h.t), dx = lerp(h.x, s.tx, 0.7) - e.x, dy = lerp(h.y, s.ty, 0.7) - e.y, L = hyp(dx, dy) || 1, v = clamp(L / left, 7, 24); Object.assign(e, { st: 'jump', t: 0, vz: 14.4, jid: {}, chase: true, vx: dx / L * v, vy: dy / L * v }); return;
    }
    e.st = 'jump'; e.t = 0; e.vz = tip ? 14 : 13.2 + e.p.r.spd * 0.01; e.jid = {};
    e.vx *= 0.75; e.vy *= 0.75;
  }

  /* ---------- on the floor ---------- */
  /* a ball running free and low: a computer player sometimes hits the deck for it, a person does it with the steal button */
  tryDive(e, you) {
    const b = this.b; if (b.k !== 'loose' || this.ph !== 'live' || e.st !== 'run' || e.z > 0 || b.z > (you ? 4.4 : 2.7) || b.vz > 7) return false;
    const x = b.x + b.vx * 0.3, y = b.y + b.vy * 0.3, d = hyp(x - e.x, y - e.y); if (d < 2.3 || d > (you ? 12 : 8.4)) return false;
    if (!you) {
      if (e.diveId === b.id || this.P.some(o => o !== e && o.team === e.team && o.st === 'dive')) return false; e.diveId = b.id;
      let near = 99; for (const o of this.T[1 - e.team].on) near = Math.min(near, hyp(o.x - b.x, o.y - b.y)); if (near > d + 4) return false;                 // no need, nobody else is close
      if (Math.random() > 0.42 + (e.p.r.def - 60) * 0.004 + (this.late() ? 0.22 : 0)) return false;
    }
    const v = clamp(d / 0.32, 13, 28); Object.assign(e, { st: 'dive', t: 0, vx: (x - e.x) / d * v, vy: (y - e.y) / d * v, post: null, tnt: null, got: false }); e.f = Math.sign(e.vx) || e.f; e.en = Math.max(0, e.en - 2); this.emit('dive', { e }); return true;
  }
  tickDive(e) {
    const b = this.b, L = hyp(e.vx, e.vy) || 1;
    if (e.t > 0.05 && e.t < 0.66 && b.k === 'loose' && this.ph === 'live' && b.z < 4.6 && hyp(e.x + e.vx / L * 1.3 - b.x, e.y + e.vy / L * 1.3 - b.y) < 2.7 && Math.random() < 0.3) {
      e.got = true; e.cnt.dive = (e.cnt.dive || 0) + 1; this.gain(e, 'loose'); this.heat(e, 8); this.pop('DIVES ON IT!', e, 'good'); this.emit('cheer', { v: e.team === 0 ? 0.6 : 0.35 }); this.emit('say', { t: pick([`${e.p.ln} hits the floor and comes up with it!`, `${e.p.ln} dives on the loose ball!`]) });
    }
    if (e.t > 0.32) { const k = this.o.wet ? 0.95 : 0.9; e.vx *= k; e.vy *= k; } if (e.t > (e.got ? 0.82 : 1)) e.st = 'run';
  }

  /* ---------- talking back ---------- */
  /* right after a basket it is your own celebration; otherwise the stick picks one: up for the crowd, down for too small, left to hush them, right to wave goodbye */
  /* a press made while coming down from the rim still counts */
  emote(e, u) {
    const i = u.inp; if (i.taP) u.tb = { e, mx: i.mx, my: i.my, t: 1.3 }; const q = u.tb; if (!q) return;
    if (q.e !== e || this.b.h === e || this.taunt(e, q) || (q.t -= DT) <= 0) u.tb = null;
  }
  taunt(e, i) {
    if (this.ph === 'tip' || this.ph === 'ft' || this.ph === 'brk' || this.b.h === e || e.st !== 'run' || e.tnt || e.oob || this.over) return false;
    const m = hyp(i.mx || 0, i.my || 0), fresh = this.time - (e.madeT || -9) < 3.5, k = m < 0.35 ? (fresh ? 'mine' : pick(['shrug', 'wrist'])) : Math.abs(i.mx) > Math.abs(i.my) ? (i.mx < 0 ? 'shush' : 'wave') : i.my < 0 ? 'hype' : 'small';
    e.tnt = { k, t: 0, d: 1.45 }; e.joy = 0; e.vx *= 0.2; e.vy *= 0.2; e.post = null; if (this.time - (e.tauT || -99) > 8) { e.tauT = this.time; if (fresh) this.heat(e, 5); this.emit('taunt', { e, t: k }); } return true;
  }

  trailing(e, h) { const hx = this.hx(h.team); return hyp(e.x - hx, e.y - 25) > this.dh(h) + 0.4 && hyp(e.x - h.x, e.y - h.y) < 9 && hyp(e.vx, e.vy) > 10.5; }

  steal(e) {
    if (e.st !== 'run' || e.stcool > 0) return;
    e.st = 'steal'; e.t = 0; e.stcool = 0.75;
    const h = this.b.h; if (!h || h.team === e.team) return;
    const d = hyp(h.x - e.x, h.y - e.y);
    e.f = Math.sign(h.x - e.x) || e.f;
    if (d > 3.7 || h.st === 'shot') { e.lag = 0.3; return; }
    const you = this.human(e);
    let p = 0.13 + (e.p.r.stl - h.p.r.han) * 0.0032 + (h.st === 'dm' ? 0.13 : 0) + (you ? 0.06 : 0) + (e.tkT > 0 ? 0.05 : 0) - (h.tkT > 0 ? 0.05 : 0) + this.bdg(e, 'pick') * 0.03 - (d - 2) * 0.03;
    p = clamp(p, 0.03, 0.45);
    const r = Math.random();
    if (r < p) {
      h.s.to++; e.s.stl++; this.heat(e, 16); this.heat(h, -12);
      this.pop('STEAL', e, 'good'); this.emit('steal'); this.emit('cheer', { v: e.team === 0 ? 0.7 : 0.2 });
      this.emit('say', { t: `${e.p.ln} picks ${h.p.ln}'s pocket.` });
      h.lag = 0.5; this.gain(e, 'steal');
    } else if (r > 1 - (you ? 0.1 : 0.12)) this.foul(e, h, 'reach');
    else e.lag = 0.32;
  }

  /* no direction: hesitation. Sideways: crossover, or behind the back at a sprint. Back: step-back. Back and to the side: between the legs. At the rim: spin.
     Different moves run together into a combo, and each one more is harder to stay with */
  dribbleMove(e, mx, my, sprint) {
    if (e.st !== 'run' || e.cool > 0) return;
    const d = this.dir(e.team), m = hyp(mx, my);
    const ux = (this.hx(e.team) - e.x), uy = 25 - e.y, L = hyp(ux, uy) || 1;
    const fwd = m > 0.2 ? (mx * ux + my * uy) / L / m : 0;
    const was = e.dk, chain = this.time - (e.lastDm || -9) < 1.3;
    e.st = 'dm'; e.t = 0; e.en = Math.max(0, e.en - 1);
    const v = 19 + e.p.r.han * 0.05;
    if (m <= 0.2) { e.dk = 'hesi'; e.vx *= 0.1; e.vy *= 0.1; }
    else if (fwd < -0.85) { e.dk = 'step'; e.vx = mx / m * v * 0.95; e.vy = my / m * v * 0.95; e.f = d; }
    else if (fwd < -0.35) { e.dk = 'legs'; e.vx = mx / m * v * 0.92; e.vy = my / m * v * 0.92; e.f = d; }
    else if (fwd > 0.75) { e.dk = 'spin'; e.vx = mx / m * v * 0.95; e.vy = my / m * v * 0.95; }
    else if (sprint) { e.dk = 'behind'; e.vx = e.vx * 0.35 + mx / m * v * 0.86; e.vy = e.vy * 0.35 + my / m * v * 0.86; }
    else { e.dk = 'cross'; e.vx = mx / m * v; e.vy = my / m * v; }
    e.combo = chain && was !== e.dk ? Math.min(3, e.combo + 1) : chain ? e.combo : 0; e.cool = was === e.dk ? 0.5 : 0.36;
    this.emit('squeak');
    if (this.o.wet && m > 0.2 && Math.random() < 0.045 * this.o.wet * (sprint ? 1.6 : 1)) { e.st = 'stun'; e.t = 0.1; this.pop('SLIPPED!', e, 'bad'); return; }            // a wet floor
    const n = this.nearDef(e);
    if (!n.e || n.d > 6.5 || n.e.st !== 'run') return;
    const g = n.e, you = this.human(e);
    const recent = chain ? 0.035 + e.combo * 0.02 : 0; e.lastDm = this.time;
    let p = 0.05 + (e.p.r.han - g.p.r.def) * 0.0045 + recent + (hyp(g.vx, g.vy) > 9 ? 0.06 : 0) + (you ? 0.03 : 0) + (e.tkT > 0 ? 0.08 : 0) + this.bdg(e, 'ankle') * 0.045;
    p = clamp(p, 0.015, 0.4);
    if (Math.random() < p) {
      const down = Math.random() < 0.45;
      g.st = down ? 'fall' : 'stun'; g.t = 0; g.vx *= 0.3; g.vy *= 0.3;
      e.cnt.ank++; this.pop(down ? 'ANKLES!' : 'SHOOK', e, 'good'); this.emit('cheer', { v: down ? 0.9 : 0.5 });
      if (down) this.emit('say', { t: `${e.p.ln} drops ${g.p.ln} with the ${{ hesi: 'hesitation', step: 'step-back', spin: 'spin', cross: 'crossover', behind: 'behind the back', legs: 'between the legs' }[e.dk]}!` });
      if (you && e.combo > 1) this.emit('say', { t: `A ${e.combo + 1}-move combo from ${e.p.ln}!` });
    } else g.lag = Math.max(g.lag, rnd(0.1, 0.2 + e.p.r.han * 0.0024));
    // sloppy under pressure
    if (n.d < 3 && Math.random() < clamp(0.035 + (g.p.r.stl - e.p.r.han) * 0.0012 + recent, 0.004, 0.12)) {
      e.s.to++; g.s.stl++; this.heat(e, -12);
      this.loose(e.x, e.y, 2.5, rnd(-9, 9), rnd(-9, 9), 5); this.b.last = e.team;
      this.pop('LOST IT', e, 'bad'); this.emit('say', { t: `${e.p.ln} loses the handle.` });
    }
  }

  canDunk(e) { if (this.o.crazy) return e.p.ht > 71; return (e.p.ht - 74) * 3.2 + e.p.r.fin * 0.7 + e.p.r.spd * 0.25 > (e.tkT > 0 ? 66 : 72) - this.bdg(e, 'poster') * 2; }

  /* ---------- off the glass: throw it at the board on the way in, go and get it, and slam it (outside, and in crazy mode) ---------- */
  canGlass(e) {
    if ((this.yard !== 'street' && !this.o.crazy) || this.b.h !== e || e.st !== 'run' || e.post || !this.front || this.clear === false) return false;
    const d = this.dh(e), hx = this.hx(e.team); return d > 6.5 && d < 18 && (hx - e.x) * this.dir(e.team) > 4 && (e.vx * (hx - e.x) + e.vy * (25 - e.y)) / d > 8 && this.canDunk(e);
  }
  glass(e) {
    const b = this.b, hx = this.hx(e.team), dr = this.dir(e.team), d = this.dh(e), dur = clamp(d / 17 + 0.24, 0.6, 1.2);
    e.st = 'oop'; e.t = 0; e.f = dr; e.post = null; e.sh = { x0: e.x, y0: e.y, tx: hx - dr * 1.4, ty: 25 + clamp((e.y - 25) * 0.1, -0.8, 0.8), dur, run: Math.max(0.12, dur - 0.5), h: Math.max(1.6, 10.9 - this.reach(e)), user: false, glass: true };
    b.h = null; b.k = 'glass'; b.from = null; b.to = e; b.last = e.team; b.reb = false; b.oop = false; b.shot = null; b.ast = null; b.id = (b.id || 0) + 1; b.gl = { t: 0, T: dur, x: e.x + dr, y: e.y, z: 5.4, bx: hx + dr * 0.85, by: 25 + clamp((e.y - 25) * 0.12, -1.6, 1.6), hit: false }; this.emit('pass');
    for (const o of this.T[1 - e.team].on) if (!this.human(o) && o.st === 'run' && hyp(o.x - hx, o.y - 25) < 8 && Math.random() < 0.3 + o.p.r.blk * 0.003) o.jr = Math.max(0.05, dur - rnd(0.24, 0.42));
  }
  tickGlass(b) {
    const g = b.gl, k = 0.44, u = clamp((g.t += DT) / g.T, 0, 1), hop = (a, c, q, up) => a + (c - a) * q + up * 4 * q * (1 - q);
    if (u < k) { const q = u / k; b.x = lerp(g.x, g.bx, q); b.y = lerp(g.y, g.by, q); b.z = hop(g.z, 12.1, q, 1.6); }
    else { if (!g.hit) { g.hit = true; this.emit('board'); } const q = (u - k) / (1 - k), e = b.to; b.x = lerp(g.bx, e.sh ? e.sh.tx + this.dir(e.team) * 0.5 : e.x, q); b.y = lerp(g.by, 25, q); b.z = hop(12.1, 10.7, q, 1.5); }
    if (g.t > g.T + 0.2) this.loose(b.x, b.y, b.z, rnd(-6, 6), rnd(-6, 6), 0);
  }

  /* ---------- takeover: play well and the bar fills; full, it is a short spell of playing out of your mind ---------- */
  tkLen() { return 14 + this.o.qlen / 20; }
  heat(e, v) {
    if (!e || e.tkT > 0 || this.U === undefined) return; const was = e.tk; e.tk = clamp(e.tk + v * (v > 0 && this.o.boss === e.p.id ? 1.5 : 1) * (v > 0 ? 1 + this.bdg(e, 'heat') * 0.2 : 1), 0, 100);
    if (e.tk >= 100 && was < 100) this.emit('tkready', { e, you: this.isUserTeam(e.team) });
  }
  takeover(e) {
    if (e.tk < 100 || e.tkT > 0) return false; e.tkT = this.tkLen(); e.en = Math.min(100, e.en + 30);
    e.cnt.tko++; this.pop('TAKEOVER!', e, 'hot'); this.emit('takeover', { e }); this.emit('cheer', { v: e.team === 0 ? 1 : 0.4 }); this.emit('say', { t: `${e.p.ln} is taking over!` }); return true;
  }
  /* skill badges: 0 for none, up to 3 for gold. Only the people playing get the good of them */
  bdg(e, k) { return typeof EX !== 'undefined' && this.human(e) ? EX.lv(e.p, k) : 0; }
  late() { return this.q >= 4 && this.clock < Math.max(30, this.o.qlen * 0.35) && Math.abs(this.T[0].score - this.T[1].score) <= 6; }

  /* aim: where the stick points when the button goes down (or, from the computer, k: the move it wants).
     On a drive: sideways is a euro step, letting go of the stick is a floater, and along the baseline is a reverse.
     Out of the post: at the hoop is a drop step, sideways or nothing a hook, and away a fadeaway */
  startShot(e, user, aim) {
    if (this.b.h !== e || e.st !== 'run' || (this.held && this.held(e, user))) return;
    const hx = this.hx(e.team), d = this.dh(e), dr = this.dir(e.team), px = (hx - e.x) / (d || 1), py = (25 - e.y) / (d || 1);
    const toward = d > 0.1 ? e.vx * px + e.vy * py : 0;
    const back = (hx - e.x) * dr < -0.6, A = aim || {}, am = hyp(A.mx || 0, A.my || 0), fwd = am > 0.25 ? (A.mx * px + A.my * py) / am : 0, sd = am > 0.25 ? (A.my * px - A.mx * py) / am : 0;
    e.sh = { user, d, three: isThree(e.x, e.y, hx), m: 0, x0: e.x, y0: e.y, dur: e.fm.dur, up: e.fm.up, mv: '' };
    const c = this.contest(e), foe = this.nearDef(e), near = foe.e && foe.d < 8, S = e.sty, slam = this.canDunk(e) && !back && d > 0.8 && (toward > 6 || (e.p.ht > 81 && d < 5)) && (c.v < (user ? [0.66, 0.5, 0.42, 0.36][this.o.diff] + this.bdg(e, 'poster') * 0.08 + (e.tkT > 0 ? 0.12 : 0) : 0.62) || Math.random() < 0.25);
    let sk = 'jump', mv = '';
    if (e.post) {
      mv = A.k || (am <= 0.25 ? (d < 12 ? 'hook' : 'fade') : fwd > 0.55 && d < 10.5 ? 'drop' : fwd < -0.45 || d > 13.5 ? 'fade' : 'hook'); e.post = null;
      if (mv === 'drop') { sk = this.canDunk(e) && !back && d > 0.8 && d < 8.5 && (c.v < (user ? 0.72 : 0.66) || Math.random() < 0.2) ? 'dunk' : 'lay'; if (foe.e && foe.d < 4 && foe.e.st === 'run' && Math.random() < clamp(0.35 + (e.p.r.fin - foe.e.p.r.def) * 0.006, 0.1, 0.65)) foe.e.lag = 0.4; }
      else if (mv === 'fade') { const o = foe.e && foe.d < 6 ? foe.e : null; e.vx = o ? (e.x - o.x) / (foe.d || 1) * 7.5 : -px * 7.5; e.vy = o ? (e.y - o.y) / (foe.d || 1) * 7.5 : -py * 7.5; e.stepT = this.time; }
    } else if (d < 6 || (d < (this.o.crazy ? 19 : 12.5) && toward > 7)) {
      sk = 'lay'; const base = (hx - e.x) * dr < 2.8 && Math.abs(e.y - 25) > 2.6 && toward > 4;
      if (user) mv = near && am > 0.25 && Math.abs(sd) > 0.72 && toward > 5 && d > 3.5 ? 'euro' : base && !(slam && fwd > 0.5) ? 'reverse' : am <= 0.25 && d > 5.5 && toward > 7 ? 'floater' : '';
      else mv = A.k || (slam && !(S.fin === 'euro' && near && d > 5 && Math.random() < 0.3) ? '' : base ? (Math.random() < 0.7 ? 'reverse' : '') : d > 6.3 && this.wall(e) && Math.random() < (S.fin === 'floater' ? 0.75 : 0.3) ? 'floater' : near && d > 4 && toward > 6 && Math.random() < (S.fin === 'euro' ? 0.7 : e.p.r.han > 72 ? 0.22 : 0.04) ? 'euro' : '');
      if (mv === 'floater') sk = 'jump'; else if (!mv) { if (slam) sk = 'dunk'; else if (near && Math.random() < (S.fin === 'scoop' ? 0.65 : 0.25)) mv = 'scoop'; }
    }
    if (mv === 'floater') { e.sh.dur = 0.5; e.sh.up = 10.4; e.sh.three = false; } else if (mv === 'hook') { e.sh.dur = 0.58; e.sh.up = 9.8; e.sh.three = false; e.vx *= 0.4; e.vy *= 0.4; }
    e.sh.mv = mv; e.st = 'shot'; e.sk = sk; e.t = 0; e.up = false; e.f = Math.sign(hx - e.x) || e.f;
    if (sk === 'lay' && mv === 'reverse') { // under the rim and up on the other side, with the hoop in the way of the block
      e.sh.tx = hx - dr * 0.4; e.sh.ty = 25 - Math.sign(e.y - 25) * 2.3; e.sh.dur = clamp(0.5 + d * 0.016, 0.52, 0.7);
    } else if (sk === 'lay') {
      let ax = e.x - hx, ay = e.y - 25; const L = hyp(ax, ay) || 1; ax /= L; ay /= L;
      if (ax * dr > 0.1) { ax = -dr * 0.35; ay = Math.sign(ay || 1) * 0.94; }
      e.sh.tx = hx + ax * 2.5; e.sh.ty = 25 + ay * 2.5;
      e.sh.dur = clamp(0.42 + d * 0.014, 0.44, 0.6);
      if (mv === 'euro') { // one long step to one side, then across to the other
        const q = am > 0.25 && sd ? Math.sign(sd) : foe.e ? Math.sign((foe.e.x - e.x) * py - (foe.e.y - e.y) * px) || 1 : pick([-1, 1]), t = Math.atan2(ay, ax) - q * 0.62; if (Math.cos(t) * dr < 0.1) { ax = Math.cos(t); ay = Math.sin(t); } e.sh.tx = hx + ax * 2.6; e.sh.ty = 25 + ay * 2.6;
        e.sh.px = -py * -q * 2.3; e.sh.py = px * -q * 2.3; e.sh.dur = clamp(0.62 + d * 0.012, 0.66, 0.78);
        if (foe.e && foe.d < 6 && foe.e.st === 'run' && Math.random() < clamp(0.4 + (e.p.r.han * 0.5 + e.p.r.fin * 0.5 - foe.e.p.r.def) * 0.006, 0.12, 0.7)) foe.e.lag = Math.max(foe.e.lag, 0.38);
      }
    } else if (sk === 'dunk') {
      let ay = clamp((e.y - 25) / (d || 1), -0.8, 0.8);
      e.sh.tx = hx - dr * 1.25; e.sh.ty = 25 + ay * 0.8; e.sh.dur = 0.34 + d * 0.026;
    }
    // defenders react
    for (const o of this.T[1 - e.team].on) {
      if (this.human(o) || o.st !== 'run') continue;
      const od = hyp(o.x - e.x, o.y - e.y);
      if (sk !== 'jump' && this.trailing(o, e)) { if (Math.random() < 0.02 + o.p.r.blk * 0.0042 + o.p.r.spd * 0.0014) o.jr = rnd(0.05, 0.16); continue; }
      const near = sk === 'jump' ? od < 6 : od < 6.5 && hyp(o.x - hx, o.y - 25) < d + 2.5;
      if (!near) continue;
      const p = (sk === 'jump' ? 0.72 : 0.25 + o.p.r.blk * 0.0055) + (this.foe(o) ? [-0.1, 0.06, 0.14, 0.2][this.o.diff] : 0);
      if (Math.random() < p) o.jr = sk === 'jump' ? rnd(0.16, 0.42) : rnd(0.08, 0.3);
    }
    this.emit('squeak');
  }

  /* 0..1, how bothered a shot is, and by whom */
  contest(e) {
    const hx = this.hx(e.team), L = this.dh(e) || 1; let v = 0, by = null;
    for (const o of this.T[1 - e.team].on) {
      if (o.st === 'fall' || o.st === 'stun') continue;
      const dx = o.x - e.x, dy = o.y - e.y, d = hyp(dx, dy); if (d > 6.5) continue;
      const front = (dx * (hx - e.x) + dy * (25 - e.y)) / (d || 1) / L;
      let c = Math.pow(1 - d / 6.8, 0.8) * (front > 0.2 ? 1 : front > -0.4 ? 0.75 : 0.5);
      c *= (o.st === 'jump' ? 1 : 0.68) * (0.62 + o.p.r.def * 0.0045) + (o.p.ht - e.p.ht) * 0.012;
      if (c > v) { v = c; by = o; }
    }
    if (this.isUserTeam(e.team) && !this.duel()) v *= [0.85, 1.18, 1.34, 1.46][this.o.diff];
    return { v: clamp(v, 0, 1), by };
  }

  /* the same, with the room a step-back buys */
  guard(e) {
    const c = this.contest(e), mv = e.sh ? e.sh.mv : '';
    if (e.sk === 'lay') c.v *= { euro: 0.68, reverse: 0.72, scoop: 0.9, drop: 0.86 }[mv] || 1; else if (mv === 'floater') c.v *= 0.7; else if (mv === 'hook') c.v *= 0.72;
    else if (e.sk === 'jump') { c.v *= e.fm.c; if (this.time - (e.stepT || -9) < 0.75 + e.fm.dur) c.v *= 0.55; } return c;
  }
  /* the chance a shot goes in, with the runners and hooks that live between a layup and a jumper */
  odds(e, kind, d, c, mv) {
    const r = e.p.r, en = 0.88 + 0.12 * e.en / 100;
    if (mv === 'floater') return clamp((0.17 + r.fin / 99 * 0.24 + r.mid / 99 * 0.13 - c * 0.15 - Math.max(0, d - 9) * 0.014) * en, 0.05, 0.9);
    if (mv === 'hook') return clamp((0.19 + r.fin / 99 * 0.34 + (e.sty.fin === 'hook' ? 0.03 : 0) - c * 0.17 - Math.max(0, d - 7) * 0.022) * en, 0.05, 0.9);
    return makeP(e.p, kind, d, c, e.en);
  }

  /* how much of the bar is green for this shot right now, from 0 to 1. Better shooters get more; defenders, tired legs, distance and the harder levels take it away */
  green(e, c = this.guard(e).v) {
    const s = e.sh, r = e.p.r, sk = e.sk, run = s.mv === 'floater' || s.mv === 'hook', k = run ? r.fin * 0.7 + r.mid * 0.3 : sk === 'jump' ? (s.three ? r.tre : r.mid) : r.fin, D = [1.7, 1, 0.58, 0.4][this.o.diff];
    if (sk === 'jump') c *= 1 - this.bdg(e, 'dead') * 0.13; else c *= 1 - this.bdg(e, sk === 'dunk' ? 'poster' : 'acro') * 0.13;
    let w = 0.02 + Math.max(0, k - 40) * 0.0024;
    w *= 1 - 0.62 * c;
    if (sk === 'lay') w *= 1.9; else if (sk === 'dunk') w *= 2; else if (run) w *= 1.35; else if (s.d > 25) w *= Math.max(0.3, 1 - (s.d - 25) * (0.07 - this.bdg(e, 'range') * 0.016));
    w *= 0.72 + 0.28 * e.en / 100;
    if (e.tkT > 0) w *= 1.5; if (this.T[e.team].fire > 0) w *= 1.15;
    if (this.late()) w *= 1 + this.bdg(e, 'clutch') * 0.12;
    if (this.b.ast && this.b.ast.to === e && this.time - this.b.ast.t < 2) w *= 1.08;
    if (sk === 'jump' && !run) w *= Math.pow(MDUR.jump / s.dur, 0.6);                  // a fast meter gets a little more of itself, so every jump shot asks for about the same timing
    const one = DT / (sk === 'jump' ? s.dur : s.dur * MDUR[sk]) * 1.15;      // never less than one frame
    return clamp(w * D, one, 0.42);
  }

  userRelease(e) {
    const s = e.sh; if (s.done) return;
    if (e.sk === 'oop') return;
    if (e.sk === 'dunk') {                                // the slam has its own timing, and the leap goes on
      if (s.tim) return; const w = this.green(e), g = s.m >= 1 - w; s.w = w; s.tim = g ? 'green' : 'early'; s.off = Math.max(0, 1 - w - s.m);
      this.pop(g ? 'PERFECT' : s.off < 0.12 ? 'Slightly early' : 'Early', e, g ? 'good' : 'info'); this.emit('rel', { e, g }); return;
    }
    if ((s.mv === 'floater' || s.mv === 'hook') && s.m < 0.5) return;
    if (e.sk === 'jump' && !e.up) {                       // quick tap: pump fake
      e.st = 'fake'; e.t = 0; this.b.h = e;
      for (const o of this.T[1 - e.team].on) if (o.jr > 0) { if (Math.random() < 0.45) o.jr = 0.05; else o.jr = 0; }
      return;
    }
    if (e.sk === 'lay' && s.m < 0.55) return;             // too low to let go yet
    this.release(e);
  }

  tickSt(e) {
    e.t += DT;
    const b = this.b;
    switch (e.st) {
      case 'dm': if (e.t > 0.24) { e.st = 'run'; if (e.dk === 'step' || e.dk === 'legs') e.stepT = this.time; if (e.dk === 'hesi' || e.dk === 'behind') e.burst = this.time; } break;
      case 'steal': if (e.t > 0.28) e.st = 'run'; break;
      case 'pass': if (e.t > 0.2) e.st = 'run'; break;
      case 'fake': if (e.t > 0.3) e.st = 'run'; break;
      case 'stun': if (e.t > 0.65) e.st = 'run'; break;
      case 'fall': if (e.t > 1.35) e.st = 'run'; break;
      case 'dive': this.tickDive(e); break;
      case 'jump': if (e.t > 0.1 && e.z <= 0) { e.st = 'run'; e.lag = 0.12; } break;
      case 'land': if (e.z <= 0) e.st = 'run'; break;
      case 'hang': e.vz = 0; e.vx = e.vy = 0; if (e.t > (e.big ? 0.8 : 0.55)) e.st = 'land'; break;
      case 'shot': this.tickShot(e); break;
      case 'oop': {
        const s = e.sh, u = clamp(e.t / s.dur, 0, 1);
        e.x = lerp(s.x0, s.tx, u); e.y = lerp(s.y0, s.ty, u); e.z = s.h * Math.sin((s.run ? clamp((e.t - s.run) / (s.dur - s.run), 0, 1) : u) * 1.57); e.vz = 0;
        if (b.k !== 'pass' && b.k !== 'oop' && b.k !== 'glass') { e.st = 'land'; break; }
        if (u >= 1) {
          const c = this.contest(e);
          if (Math.random() < 0.9 - c.v * 0.45) { b.h = e; e.st = 'shot'; e.sk = 'oop'; this.finishDunk(e, true); }
          else { this.loose(b.x, b.y, b.z, rnd(-8, 8), rnd(-8, 8), 2); e.st = 'land'; }
        }
        break;
      }
    }
  }

  tickShot(e) {
    const s = e.sh;
    if (e.sk === 'jump') {
      s.m = e.t / s.dur; const f = s.mv === 'floater' ? 0.978 : s.mv === 'fade' ? 0.955 : 0.9;
      if (e.t >= s.dur * 0.268 && !e.up) { e.up = true; e.vz = s.up; }
      e.vx *= f; e.vy *= f;
      if (!s.user && s.m >= IDEAL.jump) this.release(e);
      else if (s.m >= LATEST) this.release(e);
    } else if (e.sk === 'lay') {
      const u = clamp(e.t / s.dur, 0, 1); s.m = u / MDUR.lay;
      e.x = lerp(s.x0, s.tx, Math.min(1, u * 1.15)); e.y = lerp(s.y0, s.ty, Math.min(1, u * 1.15));
      e.vx = (s.tx - s.x0) / s.dur * 0.4; e.vy = (s.ty - s.y0) / s.dur * 0.4;
      if (s.mv === 'euro') { const k = Math.sin(Math.min(1, u / 0.62) * 3.1416); e.x += s.px * k; e.y += s.py * k; e.z = 2.7 * Math.sin(clamp((u - 0.38) / 0.36, 0, 1) * 1.57); }
      else if (s.z0) e.z = lerp(s.z0, Math.max(s.z0, 2.7), Math.min(1, u * 1.4)); else e.z = 2.7 * Math.sin(Math.min(1, u * 1.1) * 1.57); e.vz = 0;
      if (!s.user && s.m >= IDEAL.lay) this.release(e);
      else if (s.m >= LATEST) this.release(e);
    } else if (e.sk === 'dunk') {
      const u = clamp(e.t / s.dur, 0, 1);
      const top = Math.max(1.6, 10.9 - (this.reach(e) - e.z));
      e.x = lerp(s.x0, s.tx, u); e.y = lerp(s.y0, s.ty, u); e.z = lerp(s.z0 || 0, top, Math.sin(Math.min(1, u * 1.05) * 1.57)); e.vz = 0;
      if (!s.tim) { s.m = u / MDUR.dunk; if (s.user && s.m > 1.02) { s.tim = 'late'; s.w = this.green(e); s.off = 0.1; this.pop('Late', e, 'info'); this.emit('rel', { e, g: false }); } }
      if (u >= 1) this.finishDunk(e);
    }
  }

  finishDunk(e, oop) {
    const hx = this.hx(e.team), b = this.b;
    let foul = null;
    e.s.fga++; e.sh = Object.assign({ d: 1, three: false }, e.sh);
    let poster = null; const tim = oop ? null : e.sh.tim, sure = tim === 'green';
    for (const o of this.T[1 - e.team].on) {
      const d = hyp(o.x - e.x, o.y - e.y); if (d > 3.4) continue;
      if (o.st === 'jump') {
        const p = clamp(0.1 + (o.p.r.blk - e.p.r.fin * 0.7) * 0.007 + (o.p.ht - e.p.ht) * 0.015 + (this.human(o) ? 0.12 : 0) + (o.chase ? 0.16 : 0) - (e.tkT > 0 ? 0.08 : 0), 0.03, 0.6);
        if (!sure && Math.random() < p) { this.blocked(e, o); return; }
        if (Math.random() < 0.3 && !foul) foul = o;
        poster = o;
      } else if (o.st === 'run' && Math.random() < 0.08) foul = o;
    }
    b.h = null;
    const make = sure || Math.random() < (tim ? [0.93, 0.84, 0.74, 0.66][this.o.diff] - Math.min(0.12, e.sh.off * 0.2) : 0.965) - (poster ? 0.08 : 0);
    b.shot = { by: e, team: e.team, val: 2, make, kind: 'dunk', pb: !!e.sh.pb, mv: e.sh.mv || '', d: 1, foul, t: 0, seen: new Set(), oop, glass: !!e.sh.glass, poster, q: sure ? 'PERFECT' : '', big: sure || !!poster || !!oop || !!e.sh.pb, hard: poster ? 1 : 0 };
    b.id = (b.id || 0) + 1; b.k = 'shot'; b.reb = false; b.last = e.team; b.hit = false;
    if (make) Object.assign(b, { x: hx, y: 25, z: 10.5, vx: 0, vy: 0, vz: -15 });
    else { const a = aimShot(hx - this.dir(e.team) * 1.1, 25, 10.7, hx, false, 0.5); Object.assign(b, { x: hx - this.dir(e.team) * 1.1, y: 25, z: 10.7, vx: a.vx, vy: a.vy, vz: a.vz }); b.land = a.f; }
    if (make && poster && (sure || Math.random() < 0.6)) { poster.st = 'fall'; poster.t = 0; poster.vx = this.dir(e.team) * 5; }
    e.st = 'hang'; e.t = 0; e.big = sure; this.emit('dunk', { e, make, big: b.shot.big, side: hx > 47 ? 1 : 0 });
  }

  release(e) {
    const s = e.sh, b = this.b, hx = this.hx(e.team); if (s.done) return; s.done = true;
    const lay = e.sk === 'lay', kind = lay ? 'rim' : s.three ? 'tre' : 'mid';
    const c = this.guard(e);
    let p = this.odds(e, kind, s.d, c.v, s.mv) * (1 + this.edge(e.team)) * (this.o.story && e.team === this.o.story.team && e.p.id !== this.o.story.id ? 1 + this.o.story.ch * 0.035 : 1), q = '', err = 0; if (s.mv === 'tip') p *= 0.84; else if (s.mv === 'fade') p -= 0.02;
    if (e.hot >= 3) p += 0.05;
    if (e.tkT > 0) p += 0.07; if (this.T[e.team].fire > 0) p += 0.03; if (this.o.boss === e.p.id) p += 0.02; if (this.o.wet) p -= this.o.wet * 0.03;
    const w = s.w = this.green(e, c.v), sure = s.user && s.m >= 1 - w - 1e-6 && s.m <= 1.004;
    if (s.user) {
      const sgn = s.m - 1; err = sure ? 0 : sgn < 0 ? 1 - w - s.m : sgn;
      if (sure) q = 'PERFECT';
      else if (err < 0.09) { q = sgn < 0 ? 'Slightly early' : 'Slightly late'; p *= [1, 0.88, 0.82, 0.74][this.o.diff]; }
      else { q = sgn < 0 ? 'Early' : 'Late'; p *= clamp(1 - err * (lay ? 1.1 : 1.9), lay ? 0.35 : 0.08, 0.86); }
    } else if (this.foe(e)) p += [-0.05, 0, 0.045, 0.08][this.o.diff] + (this.o.rival ? 0.012 : 0);
    p = clamp(p, 0.01, 0.98);

    // body contact
    let foul = null;
    for (const o of this.T[1 - e.team].on) {
      const d = hyp(o.x - e.x, o.y - e.y);
      if (foul || o.st === 'fall') continue;
      if (lay) { if (d < 2.6 && Math.random() < (o.st === 'jump' ? 0.21 : 0.1)) foul = o; }
      else if (d < 2.1 && o.st === 'jump' && Math.random() < 0.22) foul = o;
    }
    if (foul) p *= 0.6;
    e.s.fga++; if (s.three) e.s.tpa++;
    const make = sure || Math.random() < p, z0 = Math.max(e.p.ht / 12 * 1.27 + e.z, lay ? 9.5 : s.mv === 'floater' || s.mv === 'hook' ? 9.2 : 7);
    e.st = 'land'; if (lay) e.vz = -2;
    b.shot = { by: e, team: e.team, val: s.three ? 3 : 2, make, kind, mv: s.mv, pb: !!s.pb, d: s.d, foul, t: 0, seen: new Set(), q, sure, hard: c.v };
    { const gap = this.T[e.team].score - this.T[1 - e.team].score, v = s.three ? 3 : 2; b.shot.win = this.q >= 4 && this.clock < 2.4 && gap <= 0 && gap + v >= 0; }
    b.h = null; b.k = 'shot'; b.reb = false; b.hit = false; b.last = e.team; b.id = (b.id || 0) + 1;
    b.x = e.x + (lay ? 0 : e.f * 0.3); b.y = e.y; b.z = z0;
    if (s.user) this.emit('rel', { e, g: sure });
    if (this.tryBlock(b.shot)) return;
    let a = aimShot(b.x, b.y, b.z, hx, make, make ? (sure ? 0.08 : 0.34) : lay ? 0.5 : 0.58 + err * 0.8);
    if (sure && !a.f.made) { b.x = lerp(b.x, hx, 0.8); b.y = lerp(b.y, 25, 0.8); b.z = 11; a = aimShot(b.x, b.y, b.z, hx, true, 0); }       // boxed in under the glass: it rolls in off the top
    b.vx = a.vx; b.vy = a.vy; b.vz = a.vz; b.land = a.f;
    if (q) this.pop(q, e, sure ? 'good' : 'info');
    this.emit('shoot', { win: b.shot.win });
    if (this.clock <= 0.01) this.emit('cheer', { v: 0.4 });
  }

  tryBlock(s) {
    const b = this.b, e = s.by; if (s.sure) return false;               // green is good, whoever is in the way
    for (const o of this.T[1 - s.team].on) {
      if (o.st !== 'jump' || s.seen.has(o)) continue;
      const d = hyp(o.x - b.x, o.y - b.y);
      if (d > 3 || this.reach(o) < b.z - 0.9) continue;
      s.seen.add(o);
      const p = clamp((s.kind === 'rim' ? 0.03 : -0.13) + (o.chase ? 0.17 : 0) - (s.mv === 'reverse' ? 0.05 : 0) + o.p.r.blk * 0.0036 + (o.p.ht - e.p.ht) * 0.014 + (this.human(o) ? 0.14 : 0) + this.bdg(o, 'wall') * 0.05 - (d - 1) * 0.05, 0.02, 0.6);
      if (Math.random() < p) { this.blocked(e, o); return true; }
    }
    return false;
  }
  blocked(e, o) {
    o.s.blk++; e.hot = 0; o.swat = this.time; this.heat(o, 18); this.heat(e, -6);
    const d = this.dir(e.team);
    const run = o.chase, glass = !run && e.sk === 'lay' && Math.random() < 0.4; o.cnt.blk = (o.cnt.blk || 0) + 1; if (run) o.cnt.chase = (o.cnt.chase || 0) + 1;
    this.pop(run ? 'CHASE-DOWN!' : 'BLOCKED!', o, 'good'); this.emit('block', { e: o, chase: run }); this.emit('cheer', { v: o.team === 0 ? 1 : run ? 0.6 : 0.4 }); if (glass) this.emit('board');
    this.emit('say', { t: run ? pick([`${o.p.ln} chases ${e.p.ln} down and swats it!`, `Chase-down block by ${o.p.ln}!`]) : glass ? `${o.p.ln} pins it on the glass!` : pick([`${o.p.ln} sends it back!`, `Rejected by ${o.p.ln}!`, `${o.p.ln} says no to ${e.p.ln}.`]) });
    this.loose(e.x, e.y, Math.max(8, this.b.z), -d * rnd(6, 15), rnd(-10, 10), rnd(1, 6)); this.b.last = o.team; this.b.reb = true; this.b.blk = true;
    if (e.st === 'shot') e.st = 'land';
  }

  loose(x, y, z, vx, vy, vz) {
    const b = this.b;
    Object.assign(b, { h: null, x, y, z, vx, vy, vz, k: 'loose', reb: false, land: null, shot: null, blk: false });
    b.id = (b.id || 0) + 1;
  }

  /* ---------- passing ---------- */
  launchPass(from, to, speed = 42, _, safe) {
    const b = this.b, e = from.p ? from : null;
    const sx = from.x, sy = from.y, sz = e ? 4.6 : from.z;
    let d = hyp(to.x - sx, to.y - sy), T = Math.max(0.16, d / speed);
    if (e) { e.st = 'pass'; e.t = 0; e.f = Math.sign(to.x - e.x) || e.f; }
    b.h = null; b.k = 'pass'; b.from = e; b.to = to; b.safe = !!safe; b.seen = new Set(); b.pt = 0; b.last = to.team; b.reb = false; b.id = (b.id || 0) + 1;
    b.x = sx; b.y = sy; b.z = sz;
    // alley-oop to a cutter
    const hx = this.hx(to.team), td = this.dh(to), dr = this.dir(to.team);
    const toward = (to.vx * (hx - to.x) + to.vy * (25 - to.y)) / (td || 1);
    if (e && !safe && td < 15 && td > 3 && toward > 8 && this.canDunk(to) && d > 8 && (this.human(e) || Math.random() < 0.5) && (hx - to.x) * dr > 1 && to.st === 'run') {
      const dur = clamp(td / 17 + 0.25, 0.5, 0.85);
      to.st = 'oop'; to.t = 0; to.f = dr;
      to.sh = { x0: to.x, y0: to.y, tx: hx - dr * 1.4, ty: 25 + clamp((to.y - 25) * 0.1, -0.8, 0.8), dur, h: Math.max(1.6, 10.9 - this.reach(to)), user: false };
      b.vx = (hx - dr * 0.9 - sx) / dur; b.vy = (25 - sy) / dur; b.vz = (10.8 - sz) / dur + G * dur / 2; b.tx = hx; b.ty = 25; b.T = dur; b.oop = true;
      this.emit('pass');
      return;
    }
    b.oop = false;
    let tx = to.x, ty = to.y;
    for (let i = 0; i < 2; i++) {
      tx = clamp(to.x + to.vx * T * 0.85, 1, 93); ty = clamp(to.y + to.vy * T * 0.85, 1, 49);
      T = Math.max(0.16, hyp(tx - sx, ty - sy) / speed);
    }
    b.tx = tx; b.ty = ty; b.T = T;
    b.vx = (tx - sx) / T; b.vy = (ty - sy) / T; b.vz = (4.4 - sz) / T + G * T / 2;
    this.emit('pass');
  }

  tickPass() {
    const b = this.b, to = b.to; b.pt += DT;
    if (!b.safe) for (const o of this.T[1 - to.team].on) {
      if (b.seen.has(o) || (o.st !== 'run' && o.st !== 'jump' && o.st !== 'steal') || b.pt < 0.06) continue;
      if (hyp(o.x - b.x, o.y - b.y) > 1.9 || b.z > this.reach(o)) continue;
      b.seen.add(o);
      const pr = b.from ? b.from.p.r.pas : 70, you = this.human(o);
      if (Math.random() < clamp(0.09 + (o.p.r.stl - pr) * 0.004 + (you ? 0.16 : 0), 0.02, 0.45)) {
        if (b.from) { b.from.s.to++; this.heat(b.from, -10); } o.s.stl++; this.heat(o, 16);
        if (to.st === 'oop') to.st = 'land';
        this.pop('PICKED OFF', o, 'good'); this.emit('steal'); this.emit('cheer', { v: o.team === 0 ? 0.7 : 0.2 });
        this.emit('say', { t: `${o.p.ln} jumps the passing lane.` });
        if (Math.random() < 0.7) this.gain(o, 'steal');
        else { this.loose(b.x, b.y, b.z, b.vx * 0.3 + rnd(-5, 5), b.vy * 0.3 + rnd(-5, 5), 4); b.last = o.team; }
        return;
      }
    }
    if (b.oop) { if (b.pt > b.T + 0.15) this.loose(b.x, b.y, b.z, b.vx * 0.5, b.vy * 0.5, b.vz); return; }
    if (hyp(to.x - b.x, to.y - b.y) < 2.4 && b.z < this.reach(to) + 0.5 && b.pt > b.T * 0.55 && (to.st === 'run' || to.st === 'land')) {
      this.gain(to, 'catch'); return;
    }
    if (b.pt > b.T + 0.7) { const f = b.from; this.loose(b.x, b.y, b.z, b.vx, b.vy, b.vz); b.last = to.team; if (f) b.toBy = f; }
  }

  gain(e, how) {
    { const T = this.T[e.team], gap = T.score - this.T[1 - e.team].score; if (this.o.brk && how !== 'catch' && this.pos !== null && !this.isUserTeam(e.team) && T.tos > 0 && this.q >= 4 && this.clock < 14 && this.clock > 1 && gap < 1 && gap > -4 && this.time - this.lastTO > 5 && Math.random() < 0.6) T.want = true; }
    const b = this.b, was = this.pos, prev = b.last;
    const reb = b.reb && how === 'loose' && !b.noreb;
    b.h = e; b.k = 'held'; b.last = e.team; b.shot = null; b.land = null; b.reb = false; b.oop = false;
    if (e.st === 'steal') e.st = 'run';
    e.lag = 0;
    if (how === 'catch') { b.ast = b.from && b.from !== e ? { from: b.from, to: e, t: this.time } : null; if (was !== e.team) this.newPoss(e.team); e.a = { m: 'hold', dt: rnd(0.05, 0.25) }; return; }
    b.ast = null;
    if (reb) {
      e.s.reb++; this.heat(e, 6); if (this.shotTeam === e.team) { e.s.orb++; if (this.sc < 14) this.sc = 14; }
      this.emit('grab');
    }
    if (was !== e.team) { this.newPoss(e.team); this.sc = 24; }
    e.a = { m: 'hold', dt: rnd(0.1, 0.3) };
    if (reb && this.shotTeam === e.team) this.putback(e);
  }

  /* a teammate's miss, caught by the rim, can go straight back up: hold shoot as you grab it. The computer has a mind of its own */
  putback(e) {
    const hx = this.hx(e.team), dr = this.dir(e.team), d = this.dh(e), u = this.by(e); if (this.ph !== 'live' || d > 6.5 || (hx - e.x) * dr < -1.2 || (this.held && this.held(e, !!u)) || (e.st !== 'run' && e.st !== 'jump' && e.st !== 'land')) return;
    if (u ? !u.inp.shoot : Math.random() > (e.st === 'jump' ? 0.6 : 0.22) + (e.p.r.fin - 75) * 0.004) return;
    const c = this.contest(e).v, slam = this.canDunk(e) && (hx - e.x) * dr > -0.3 && d > 0.6 && (c < 0.6 || Math.random() < 0.3), L = d || 1; let ax = (e.x - hx) / L, ay = (e.y - 25) / L; if (ax * dr > 0.1) { ax = -dr * 0.35; ay = Math.sign(ay || 1) * 0.94; }
    if (u) u.buf = null; e.sh = { user: false, pb: true, mv: slam ? '' : 'tip', d: Math.max(1, d), three: false, m: 0, x0: e.x, y0: e.y, z0: Math.max(0.01, e.z), up: 0, dur: slam ? 0.24 + d * 0.022 : 0.26, tx: slam ? hx - dr * 1.25 : hx + ax * 2, ty: slam ? 25 + clamp((e.y - 25) / L, -0.8, 0.8) * 0.8 : 25 + ay * 2 };
    e.st = 'shot'; e.sk = slam ? 'dunk' : 'lay'; e.t = 0; e.up = true; e.f = Math.sign(hx - e.x) || e.f;
  }

  /* ---------- ball ---------- */
  tickBall() {
    const b = this.b;
    if (b.h) {
      const h = b.h, sp = hyp(h.vx, h.vy);
      if (!this.front && this.pos === h.team && (h.x - 47) * this.dir(h.team) > 1) this.front = true;
      if (h.st === 'run' || h.st === 'dm') {
        const o = b.dp; b.dp += DT * (1.55 + sp * 0.05);
        if (Math.floor(o + 0.5) !== Math.floor(b.dp + 0.5)) this.emit('bounce', { v: 0.5, x: h.x });
      }
      b.x = h.x + h.f * 1.1; b.y = h.y + 0.1; b.z = 3; b.vx = h.vx; b.vy = h.vy; b.vz = 0;
      return;
    }
    if (b.k === 'dead' && this.ph === 'inb') return;
    if (b.k === 'glass') { this.tickGlass(b); return; }
    const ev = {};
    for (let i = 0; i < 4; i++) {
      stepBall(b, 1 / 240, ev);
      if (ev.score && b.k === 'shot') break;
    }
    if (ev.floor) this.emit('bounce', { v: Math.min(1, ev.floor / 20), x: b.x });
    if (ev.rim) this.emit('rim', { v: Math.min(1, ev.rim / 14) });
    if (ev.board) this.emit('board');

    if (b.k === 'shot') {
      const s = b.shot; s.t += DT;
      if (ev.rim || ev.board) b.hit = true;
      if (s.t < 0.17 && s.kind !== 'dunk' && s.kind !== 'ft' && this.tryBlock(s)) return;
      if (ev.score) { this.score(s, ev.rim || b.hit); return; }
      if ((!s.make && ((b.hit && s.t > 0.2) || b.z < 8.6 && b.vz < 0)) || s.t > 5) this.miss(s);
    } else if (b.k === 'pass') this.tickPass();
    else if (b.k === 'loose' && this.ph === 'live') this.tickLoose();

    if (this.ph === 'live' && !b.h && b.k !== 'dead' && (b.x < -0.3 || b.x > 94.3 || b.y < -0.3 || b.y > 50.3) && (b.k !== 'shot' || !b.shot.make) && !(b.k === 'pass' && b.safe)) this.outOfBounds();
  }

  outOfBounds() {
    const b = this.b, t = 1 - b.last;
    if (b.toBy) { b.toBy.s.to++; b.toBy = null; }
    this.emit('whistle');
    this.emit('say', { t: `Out of bounds. ${this.T[t].t.name} ball.` });
    const x = b.x, y = b.y;
    this.sideOut(t, x, y, 0.9);
  }

  miss(s) {
    const b = this.b, e = s.by;
    if (s.done) return; s.done = true;
    if (s.kind === 'ft') { this.ftMiss(); return; }
    e.hot = 0; this.shotTeam = s.team; if (!s.foul) this.heat(e, -8);
    if (s.kind === 'dunk') { this.pop('MISSED IT!', b, 'bad'); this.emit('groan'); }
    if (s.foul) {
      e.s.fga--; if (s.val === 3) e.s.tpa--;
      this.foul(s.foul, e, 'shoot', s.val); return;
    }
    if (!b.hit && s.kind !== 'rim' && s.kind !== 'dunk') { this.pop('AIR BALL', b, 'bad'); this.emit('groan'); }
    b.k = 'loose'; b.reb = true; b.noreb = false; b.shot = null;
    this.pos = s.team;
    if (s.kind === 'dunk') this.emit('say', { t: `${e.p.ln} misses the dunk!` });
    else if (Math.random() < 0.25) this.emit('say', { t: s.d < 5 ? `${e.p.ln} misses at the rim.` : `${e.p.ln} misses from ${Math.round(s.d)} feet.` });
  }

  score(s, touched) {
    const b = this.b, e = s.by, T = this.T[s.team];
    if (s.kind === 'ft') { this.ftMake(); return; }
    T.score += s.val; T.qs[T.qs.length - 1] += s.val;
    { const x = e.cnt; if (s.sure) x.g++; if (s.kind === 'dunk') x.dunk++; else if (s.kind === 'rim' || s.mv === 'floater') x.lay++; else if (s.hard > 0.45) x.hard++; if (s.val === 3 && s.d > 25.5) x.deep++; if (this.late()) x.clu++; }
    e.s.pts += s.val; e.s.fgm++; if (s.val === 3) e.s.tpm++;
    for (const o of this.P) o.s.pm += o.team === s.team ? s.val : -s.val;
    this.tally(s.team, s.val);
    e.madeT = this.time; e.hot++; e.joy = s.foul ? 2.2 : 1.4; e.jt = s.foul ? 'and1' : s.kind === 'dunk' ? 'dunk' : s.val === 3 ? 3 : s.hard > 0.62 ? 'tough' : 2;
    this.heat(e, (s.val === 3 ? 24 : s.kind === 'dunk' ? 22 : 16) + (s.sure ? 8 : 0));
    for (const o of this.T[1 - s.team].on) if (e.hot >= 3) o.hot = 0;
    let ast = null;
    if (b.ast && b.ast.to === e && this.time - b.ast.t < 3.6) { ast = b.ast.from; ast.s.ast++; this.heat(ast, 12); }
    if (s.oop && b.from) { ast = b.from; ast.s.ast++; this.heat(ast, 14); }
    b.ast = null;
    const home = s.team === 0, big = s.val === 3 || s.kind === 'dunk';
    this.emit('swish', { clean: !touched, side: this.hx(s.team) > 47 ? 1 : 0, dunk: s.kind === 'dunk', v3: s.val === 3, by: e, team: s.team, v: s.val, poster: !!s.poster, oop: !!s.oop, big: !!s.big, sure: !!s.sure, hard: s.hard || 0, d: s.d, and1: !!s.foul, win: !!s.win, ast });
    this.emit('cheer', { v: (home ? 0.65 : 0.2) + (big ? 0.35 : 0) });
    this.emit('pop', { text: '+' + s.val, x: this.hx(s.team), y: 25, z: 13.5, cls: 'score', team: s.team });
    if (s.pb) e.cnt.pb = (e.cnt.pb || 0) + 1; if (s.mv === 'hook' || s.mv === 'fade' || s.mv === 'drop') e.cnt.post = (e.cnt.post || 0) + 1;
    if (s.poster) this.pop('POSTER!', e, 'good');
    else if (s.pb && s.kind === 'dunk') this.pop('PUTBACK!', e, 'good');
    else if (s.glass) this.pop('OFF THE GLASS!', e, 'good');
    else if (s.oop) this.pop('ALLEY-OOP!', e, 'good');
    else if (e.hot === 3) { this.pop('ON FIRE', e, 'hot'); }
    this.emit('say', { t: this.call(s, e, ast, touched) });
    this.shotTeam = null;
    b.k = 'dead'; b.shot = null;
    const end = this.clock <= 0;
    if (s.foul && !end) { this.pop('AND ONE!', e, 'good'); this.emit('and1', { e }); this.foul(s.foul, e, 'and1', 1); return; }
    const other = 1 - s.team, bx = this.dir(s.team) > 0 ? 95.4 : -1.4;
    this.pos = other; this.front = false;
    if (end) { this.buzzed = true; this.endQuarter(); return; }
    this.after(0.85, other, () => { this.subs(); this.inbound(other, bx, 25 + pick([-7, 7]), 0); });
  }
  /* unanswered points. Enough of them (o.runAt) and the whole team plays with its tail up until the other side scores, or stops the game */
  tally(i, v) {
    const r = this.run, was = r.t === i ? r.p : 0, n = this.yard ? 5 : 8, T = this.T[i]; if (r.t === i) r.p += v; else { this.run = { t: i, p: v }; this.T[1 - i].fire = 0; }
    const p = was + v; if (p < n) return; T.fire = 26; if (was < n || Math.floor((p - n) / 6) > Math.floor((was - n) / 6)) { this.emit('run', { team: i, n: p }); this.emit('say', { t: `That's ${p} straight for ${this.sideName(i)}!` }); this.emit('cheer', { v: i === 0 || this.yard ? 1 : 0.3 }); }
  }
  cool() { this.run = { t: -1, p: 0 }; for (const T of this.T) T.fire = 0; }
  sideName(i) { return 'the ' + this.T[i].t.name; }
  call(s, e, ast, touched) {
    const n = e.p.ln, a = ast ? ` ${ast.p.ln} with the assist.` : '';
    if (s.poster) return `${n} dunks all over ${s.poster.p.ln}!`;
    if (s.glass) return pick([`${n} throws it off the glass and slams it!`, `${n}, off the backboard, all alone!`]);
    if (s.pb) return s.kind === 'dunk' ? pick([`${n} slams home the miss!`, `Putback slam by ${n}!`]) : `${n} tips it back in.`;
    const M = { euro: [`${n} euro steps and finishes.`, `Euro step from ${n}, good!`], reverse: [`${n} with the reverse.`, `${n} goes under and lays it in the other side.`], floater: [`${n} floats it in.`, `The floater drops for ${n}.`], scoop: [`${n} scoops it in.`], hook: [`${n} hooks it in.`, `Hook shot by ${n}, good.`], fade: [`${n} fades away and hits.`, `Fadeaway by ${n}. Good!`], drop: [`${n} drop steps and scores.`] }[s.mv]; if (M && s.kind !== 'dunk') return pick(M) + a;
    if (s.oop) return `Alley-oop, ${ast ? ast.p.ln + ' to ' : ''}${n}!`;
    if (s.kind === 'dunk') return pick([`${n} throws it down.`, `Big slam by ${n}.`, `${n} attacks and flushes it.`]) + a;
    if (s.kind === 'rim') return pick([`${n} lays it in.`, `${n} finishes at the rim.`, `Easy two for ${n}.`]) + a;
    if (s.val === 3) return (s.d > 28 ? pick([`${n} from way downtown!`, `${n} pulls up from ${Math.round(s.d)} feet and hits.`]) : pick([`${n} drains the three.`, `${n} for three. Good!`, touched ? `${n}'s three rattles in.` : `Nothing but net for ${n}.`])) + a;
    return pick([`${n} knocks down the jumper.`, `${n} hits from ${Math.round(s.d)}.`, `Midrange is good for ${n}.`]) + a;
  }

  tickLoose() {
    const b = this.b, c = [];
    const hoop = Math.min(hyp(b.x - HOOPX[0], b.y - 25), hyp(b.x - HOOPX[1], b.y - 25));
    if (b.reb && b.z > 9.6 && hoop < 1.1) return;
    for (const e of this.P) {
      if (e.st !== 'run' && e.st !== 'jump' && e.st !== 'land') continue;
      if (hyp(e.x - b.x, e.y - b.y) < 2 && b.z < this.reach(e) + 0.2) c.push(e);
    }
    if (!c.length) return;
    const w = e => Math.pow(0.3 + e.p.r.reb / 99, 2) * (this.human(e) ? 1.5 : 1) * (e.st === 'jump' ? 1.5 : 1);
    let s = 0; for (const e of c) s += w(e);
    if (Math.random() < Math.min(0.5, s * 0.1)) this.gain(weighted(c, w), 'loose');
  }

  /* ---------- fouls and free throws ---------- */
  foul(d, o, type, n) {
    const D = this.T[d.team];
    d.s.pf++; D.fouls++;
    this.emit('whistle');
    if (type !== 'and1') this.pop('FOUL', d, 'bad');
    if (d.s.pf >= 6) { d.out = true; this.emit('say', { t: `${d.p.ln} has fouled out.` }); }
    else this.emit('say', { t: `Foul on ${d.p.ln}, ${d.s.pf} personal.` });
    if (this.b.h === o && o.st === 'shot') o.st = 'land';
    if (type === 'reach') {
      if (D.fouls >= 5) n = 2; else { if (this.sc < 14) this.sc = 14; this.sideOut(o.team, o.x, o.y, 1, this.sc); return; }
    }
    this.dropBall(); this.b.reb = false;
    this.pos = o.team;
    this.wait(1, () => { this.subs(); this.startFT(o, n); });
  }

  startFT(e, n) {
    if (!this.T[e.team].on.includes(e)) e = this.T[e.team].on[0];
    this.ph = 'ft'; this.pt = 0; this.pos = e.team;
    this.ft = { e, n, i: 0, t: 0, st: 'walk', m: 0 };
    Object.assign(this.b, { h: null, k: 'dead', vx: 0, vy: 0, vz: 0, z: BR });
  }
  ftSpot(e) {
    const f = this.ft, t = f.e.team, d = this.dir(t), hx = this.hx(t);
    if (e === f.e) return [hx - d * 13.75, 25];
    const mine = this.T[e.team].on.filter(o => o !== f.e).sort((a, b) => b.p.ht - a.p.ht), i = mine.indexOf(e);
    if (e.team === t) return [[hx - d * 5, 33.3], [hx - d * 5, 16.7], [hx - d * 27, 33], [hx - d * 27, 17]][i] || [hx - d * 30, 25];
    return [[hx - d * 1.7, 33.3], [hx - d * 1.7, 16.7], [hx - d * 8.4, 33.3], [hx - d * 8.4, 16.7], [hx - d * 25, 25]][i];
  }
  aiFT(e) {
    if (e.st !== 'run') return;
    const [x, y] = this.ftSpot(e), d = this.go(e, x, y, this.ft.st === 'walk', 0.3);
    if (d < 0.5) e.f = Math.sign(this.hx(this.ft.e.team) - e.x) || 1;
  }
  tickFT() {
    const f = this.ft, e = f.e, b = this.b, side = this.U.filter(u => u.team === e.team && (!u.lock || u.lock === e.p.id)), i = (side.find(u => u.ctl === e) || side[0] || { inp: NOIN }).inp; f.t += DT;
    const you = f.you = side.length > 0;
    if (f.st === 'walk') {
      const [x, y] = this.ftSpot(e);
      if ((hyp(e.x - x, e.y - y) < 0.6 && f.t > 0.8) || f.t > 2.2) {
        for (const o of this.P) { const s = this.ftSpot(o); if (hyp(o.x - s[0], o.y - s[1]) > 2) { o.x = s[0]; o.y = s[1]; } o.vx = o.vy = 0; if (o.st !== 'run') { o.st = 'run'; o.z = 0; } }
        f.st = 'aim'; f.t = 0; f.m = 0; b.h = e; b.k = 'held'; e.f = this.dir(e.team);
      }
    } else if (f.st === 'aim') {
      if (you) {
        if (i.shootP && !f.go) f.go = true;
        if (f.go) { if (!i.shoot || f.m >= LATEST) this.ftShoot(true); else f.m += DT / MDUR.ft; }
      } else if (f.t > 0.35) { f.m += DT / MDUR.ft; if (f.m >= IDEAL.ft) this.ftShoot(false); }
    }
  }
  ftW(e) { return clamp((0.03 + Math.max(0, e.p.r.mid - 40) * 0.0026) * [1.7, 1, 0.58, 0.4][this.o.diff] * (e.tkT > 0 ? 1.3 : 1), 0.03, 0.4); }
  ftShoot(you) {
    const f = this.ft, e = f.e, b = this.b; f.st = 'fly'; f.go = false; f.i++;
    let p = makeP(e.p, 'ft'); const w = f.w = this.ftW(e), sgn = f.m - 1, sure = you && f.m >= 1 - w - 1e-6 && f.m <= 1.004; let q = '';
    if (you) {
      const err = sgn < 0 ? 1 - w - f.m : sgn;
      if (sure) { p = 1; q = 'PERFECT'; } else if (err < 0.09) { p *= 0.93; q = sgn < 0 ? 'Slightly early' : 'Slightly late'; }
      else { p *= clamp(1 - err * 1.7, 0.12, 0.85); q = sgn < 0 ? 'Early' : 'Late'; }
      this.pop(q, e, sure ? 'good' : 'info'); this.emit('rel', { e, g: sure, ft: true });
    }
    e.s.fta++; const make = sure || Math.random() < p, hx = this.hx(e.team);
    b.h = null; b.k = 'shot'; b.hit = false; b.reb = false; b.last = e.team; b.id = (b.id || 0) + 1;
    b.x = e.x + e.f * 0.4; b.y = e.y; b.z = e.p.ht / 12 * 1.25;
    b.shot = { by: e, team: e.team, val: 1, make, kind: 'ft', d: 13.75, t: 0, seen: new Set() };
    const a = aimShot(b.x, b.y, b.z, hx, make, make ? (sure ? 0.1 : 0.25) : 0.7);
    b.vx = a.vx; b.vy = a.vy; b.vz = a.vz; b.land = a.f; e.shT = this.time; this.emit('shoot');
  }
  ftNext() { const f = this.ft; f.st = 'walk'; f.t = 0.3; this.b.k = 'dead'; this.b.shot = null; }
  ftMake() {
    const f = this.ft, e = f.e, T = this.T[e.team];
    T.score++; T.qs[T.qs.length - 1]++; e.s.pts++; e.s.ftm++; this.tally(e.team, 1);
    this.emit('swish', { clean: true, side: this.hx(e.team) > 47 ? 1 : 0, by: e, team: e.team, v: 1, ft: true }); this.emit('cheer', { v: e.team === 0 ? 0.35 : 0.1 });
    this.emit('pop', { text: '+1', x: this.hx(e.team), y: 25, z: 13.5, cls: 'score', team: e.team });
    if (f.i < f.n) { this.ftNext(); return; }
    this.emit('say', { t: `${e.p.ln} makes the free throw.` });
    const other = 1 - e.team, bx = this.dir(e.team) > 0 ? 95.4 : -1.4;
    this.b.k = 'dead'; this.b.shot = null; this.pos = other;
    if (this.clock <= 0) { this.buzzed = true; this.endQuarter(); return; }
    this.after(0.7, other, () => { this.subs(); this.inbound(other, bx, 25 + pick([-7, 7]), 0); });
  }
  ftMiss() {
    const f = this.ft; this.emit('groan');
    if (f.i < f.n) { this.b.k = 'loose'; f.st = 'miss'; const g = f; const w = this.time; this.missT = w; f.st = 'walk'; f.t = -0.4; this.b.k = 'dead'; this.b.shot = null; return g; }
    if (this.clock <= 0) { this.buzzed = true; this.endQuarter(); return null; }
    this.shotTeam = f.e.team; this.ph = 'live'; this.pos = f.e.team; this.front = true; this.sc = 24;
    this.b.k = 'loose'; this.b.reb = true; this.b.noreb = false; this.b.shot = null;
    return null;
  }

  /* ---------- movement ---------- */
  move() {
    for (const e of this.P) {
      if (e.st === 'run' || e.st === 'steal' || e.st === 'pass' || e.st === 'fake' || e.st === 'stun') {
        let v = this.topSpeed(e) * (e.spr ? 1 : 0.7);
        if (e.st !== 'run') v *= 0.3;
        if (e.lag > 0) v *= 0.25;
        if (this.time - (e.burst || -9) < 0.5 && this.human(e)) v *= 1.12;
        const tx = e.ix * v, ty = e.iy * v, a = (e.lag > 0 ? 40 : 62) * DT * (1 - (this.o.wet || 0) * 0.4);
        const dx = tx - e.vx, dy = ty - e.vy, m = hyp(dx, dy);
        if (m <= a) { e.vx = tx; e.vy = ty; } else { e.vx += dx / m * a; e.vy += dy / m * a; }
        if (Math.abs(e.vx) > 1.6 && !(this.ph === 'live' && e.team !== this.pos && hyp(e.vx, e.vy) < 9)) e.f = Math.sign(e.vx);
        else if (e.team !== this.pos && this.pos !== null && this.ph !== 'ft') { const t = this.b.h || this.b; if (Math.abs(t.x - e.x) > 1) e.f = Math.sign(t.x - e.x); }
      } else if (e.st === 'fall' || e.st === 'land') { e.vx *= 0.9; e.vy *= 0.9; }
      const posed = (e.st === 'shot' && e.sk !== 'jump') || e.st === 'oop' || e.st === 'hang';
      if (!posed && !(this.in && this.in.e === e && this.ph === 'inb')) { e.x += e.vx * DT; e.y += e.vy * DT; }
      if (!posed && (e.z > 0 || e.vz > 0)) { e.vz -= G * DT; e.z += e.vz * DT; if (e.z <= 0) { e.z = 0; e.vz = 0; } }
      e.ph += hyp(e.vx, e.vy) * DT * 0.95;
      const inb = this.in && this.in.e === e;
      if (e.oob && !inb && e.x > 0.5 && e.x < 93.5 && e.y > 0.5 && e.y < 49.5) e.oob = false;
      if (!inb) {
        const m = e.oob ? -3 : 0.4;
        e.x = clamp(e.x, m, CL - m); e.y = clamp(e.y, m, CW - m);
      }
      // the half-court line is a wall once the ball is over it
      if (this.b.h === e && this.front && this.ph === 'live' && this.pos === e.team) {
        const d = this.dir(e.team); if ((e.x - 47) * d < 0.8) { e.x = 47 + d * 0.8; if (e.vx * d < 0) e.vx = 0; }
      }
    }
    if (this.ph === 'ft' || this.ph === 'tip') return;
    // bodies
    const P = this.P, N = P.length;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = P[i], b = P[j];
      if (!a || !b || a.z > 1.2 || b.z > 1.2 || a.st === 'fall' || b.st === 'fall' || a.st === 'dive' || b.st === 'dive' || a.oob || b.oob) continue;
      if (this.ph === 'brk' && a.team !== b.team) continue;       // walking to the benches: nobody gets boxed in by the other huddle
      const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy), R = 2.15;
      if (d >= R || d < 1e-4) continue;
      const w = this.weight(a), v = this.weight(b), k = v / (w + v), o = R - d, ux = dx / d, uy = dy / d;
      a.x -= ux * o * k; a.y -= uy * o * k; b.x += ux * o * (1 - k); b.y += uy * o * (1 - k);
      if (a.team !== b.team) {                            // contact takes the speed out of it
        const av = a.vx * ux + a.vy * uy, bv = b.vx * ux + b.vy * uy;
        if (av > 0) { a.vx -= ux * av * 0.5 * k; a.vy -= uy * av * 0.5 * k; }
        if (bv < 0) { b.vx -= ux * bv * 0.5 * (1 - k); b.vy -= uy * bv * 0.5 * (1 - k); }
      }
    }
  }
  weight(e) {
    let w = 0.6 + (e.p.ht - 70) * 0.05;
    if (this.b.h === e) w *= e.post ? 1.7 : 0.8; else if (e.a.m === 'scr' && e.a.set) w *= 3;
    else if (e.team !== this.pos && e.lag <= 0) w *= 1.25;
    if (e.lag > 0 || e.st === 'stun') w *= 0.5;
    return w;
  }
}
