'use strict';
/* Instant replay. Every picture the court view draws is remembered for a few seconds: who stood where in which pose,
   and where the ball was. A replay draws those pictures again, slower and closer, so it is exactly what happened. */
const Replay = (() => {
  const KEEP = 9, S = { buf: [], ank: null, rel: null, due: null, last: -99, on: true };
  const lerp1 = (a, b, k) => a + (b - a) * k;
  const reset = () => { S.buf = []; S.ank = S.rel = S.due = null; S.last = -99; S.evs = []; };

  /* called after each live picture */
  function keep(R, m) {
    const B = S.buf, l = B[B.length - 1]; if (l && l.T >= m.time) return; if (m.brk) return;
    const b = m.b; B.push({ T: m.time, ph: m.ph, pos: m.pos, clock: m.clock, evs: S.evs || [], net: R.net.slice(), rim: R.rimT.slice(), b: { x: b.x, y: b.y, z: b.z, k: b.k, h: b.h, id: b.id, shot: b.shot, xy: b.h ? null : R.ballXY(b) }, P: m.P.map(e => ({ e, q: e.q, x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, st: e.st, hot: e.hot })) });
    S.evs = []; while (B.length && B[0].T < m.time - KEEP) B.shift();
  }

  /* what just happened, and is it worth another look? */
  const LATE = m => m.q >= 4 && m.clock < Math.min(120, m.o.qlen * 0.4);
  function note(e, m) {
    if (e.k === 'dunk' || e.k === 'swish' || e.k === 'rim' || e.k === 'bounce') (S.evs = S.evs || []).push(e);
    if (e.k === 'pop' && e.who && (e.text === 'ANKLES!' || e.text === 'SHOOK')) S.ank = { e: e.who, t: m.time };
    else if (e.k === 'shoot' && m.b.shot) S.rel = { e: m.b.shot.by, t: m.time };
    else if (e.k === 'dunk' && m.b.shot) S.rel = { e: m.b.shot.by, t: m.time };
    else if (e.k === 'swish' && !e.ft && S.on) judge(e, m);
  }
  function judge(e, m) {
    const by = e.by, t = m.time, gap = m.T[e.team].score - m.T[1 - e.team].score, was = gap - e.v, rel = S.rel && S.rel.e === by ? S.rel.t : t - 0.9, ank = S.ank && S.ank.e === by && t - S.ank.t < 4.6 ? S.ank.t : 0, rare = t - S.last;
    let say = '', top = 0;
    if (ank && (e.v3 || e.dunk)) { say = e.v3 ? (m.yard ? 'Ankle breaker into the two' : 'Ankle breaker into the three') : 'Ankle breaker into the slam'; top = 3; }
    else if (m.clock <= 0) { say = 'At the buzzer'; top = 3; }
    else if (e.v3 && LATE(m) && was <= 2 && was >= -6) { say = gap > 0 && was <= 0 ? 'Clutch three for the lead' : gap === 0 ? 'Clutch three to tie it' : 'Clutch three'; top = 3; }
    else if (e.dunk && e.poster && rare > 14) { say = 'Poster dunk'; top = 2; }
    else if (e.dunk && e.oop && rare > 14) { say = 'Alley-oop'; top = 2; }
    else if (e.dunk && rare > 60) { say = 'Big dunk'; top = 1; }
    if (!say) return;
    const from = Math.max(t - 6.5, ank ? ank - 0.9 : rel - (e.dunk ? 1.3 : 1.2)), end = t + (e.dunk ? 0.7 : 0.55), cut = [{ a: from, b: end, sp: e.dunk ? 0.5 : 0.6, z: 1.35, on: 'play' }];
    if (ank) cut.push({ a: ank - 0.45, b: ank + 0.95, sp: 0.3, z: 1.9, on: by });
    else if (e.dunk && top > 1) cut.push({ a: rel - 0.6, b: rel + 0.45, sp: 0.26, z: 1.9, on: by });
    else if (top > 2) cut.push({ a: rel - 0.6, b: rel + 0.5, sp: 0.3, z: 1.9, on: by });
    S.due = { at: t + 1, say, by, team: e.team, val: e.v, dunk: !!e.dunk, cut };
  }
  /* a replay is ready to roll */
  function ready(m) { if (!S.due || m.time < S.due.at) return null; const d = S.due; S.due = null; if (!S.buf.length) return null; S.last = m.time; return d; }

  /* ---------- playing it back ---------- */
  function open(R, m, d) {
    const a0 = S.buf[0].T, z0 = S.buf[S.buf.length - 1].T, cut = d.cut.map(c => Object.assign({}, c, { a: Math.max(a0, c.a), b: Math.min(z0, c.b) })).filter(c => c.b - c.a > 0.3);
    if (!cut.length) return null;
    const back = { net: R.net.slice(), rim: R.rimT.slice(), cx: R.cx, cy: R.cy, bo: R.bo, held: R.held, heldBy: R.heldBy, pops: R.pops };
    R.pops = []; R.parts = []; R.bo = null;
    return { d, m, cut, n: 0, T: cut[0].a, i: 0, seen: cut[0].a, fresh: true, back, buf: S.buf.slice(), done: false, get shot() { return cut[Math.min(this.n, cut.length - 1)]; } };
  }
  function step(P, dt) {
    const c = P.shot; if (P.done) return; P.T += dt * c.sp; if (P.T < c.b) return;
    if (P.n + 1 < P.cut.length) { P.n++; P.T = P.seen = P.shot.a; P.i = 0; P.fresh = true; } else { P.T = c.b; P.done = true; }
  }
  /* the match as it was at that moment, in the shape the court view expects */
  function frame(P) {
    const B = P.buf; while (P.i < B.length - 2 && B[P.i + 1].T <= P.T) P.i++;
    const A = B[P.i], C = B[Math.min(P.i + 1, B.length - 1)], k = C.T > A.T ? clamp((P.T - A.T) / (C.T - A.T), 0, 1) : 0, m = Object.create(P.m), near = (a, b, d) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < d;
    m.clip = true; m.U = []; m.brk = null; m.over = false; m.time = P.T; m.ph = A.ph === 'live' || A.ph === 'wait' ? A.ph : 'live'; m.pos = A.pos; m.clock = A.clock;
    m.P = A.P.map(p => { const o = C.P.find(x => x.e === p.e), e = Object.create(p.e), q = Object.assign({}, p.q); Object.assign(e, { x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, st: p.st, hot: p.hot, en: 100, q }); if (o && near(p.q, o.q, 26)) for (const v of ['x', 'y', 'gx', 'gy', 'h']) q[v] = lerp1(p.q[v], o.q[v], k); return e; });
    const b = Object.assign({}, A.b); if (!A.b.h && !C.b.h && A.b.xy && C.b.xy && Math.abs(A.b.x - C.b.x) + Math.abs(A.b.y - C.b.y) + Math.abs(A.b.z - C.b.z) < 9) { for (const v of ['x', 'y', 'z']) b[v] = lerp1(A.b[v], C.b[v], k); b.xy = [lerp1(A.b.xy[0], C.b.xy[0], k), lerp1(A.b.xy[1], C.b.xy[1], k)]; } if (b.h) b.h = m.P.find(e => Object.getPrototypeOf(e) === A.b.h) || b.h; m.b = b;
    m.netNow = A.net.map((v, s) => (C.net[s] >= v ? lerp1(v, C.net[s], k) : v)); m.rimNow = A.rim.map((v, s) => (C.rim[s] >= v ? lerp1(v, C.rim[s], k) : v));
    const evs = []; for (const f of B) if (f.T > P.seen && f.T <= P.T) evs.push(...f.evs); P.seen = P.T; m.now = evs;
    return m;
  }
  /* follow the ball, or stay on one player */
  function aim(P, m) {
    const c = P.shot, R0 = P.R, e = m.P.find(e => Object.getPrototypeOf(e) === P.d.by), b = m.b, pt = c.on === 'play' || !e ? (b.h || b.k === 'dead' && P.d.dunk && e ? [(b.h || e).q ? (b.h || e).q.x : b.x * 6, (b.h || e).q ? (b.h || e).q.y - 24 : b.y * 4] : b.xy || [b.x * 6, b.y * 4]) : [e.q.x, e.q.y - 26];
    R0.look(pt[0] + (c.on === 'play' ? m.dir(P.d.team) * 14 : 0), pt[1], P.fresh); P.fresh = false;
  }
  function draw(R, P, dt) { P.R = R; const m = frame(P); R.net = m.netNow; R.rimT = m.rimNow; aim(P, m); for (const e of m.now) if (e.k === 'dunk') R.event(e, m); R.draw(m, dt * P.shot.sp, false); return m.now; }
  function close(R, P) { const b = P.back; R.net = b.net; R.rimT = b.rim; R.cx = b.cx; R.cy = b.cy; R.bo = b.bo; R.held = b.held; R.heldBy = b.heldBy; R.pops = b.pops; R.parts = []; }
  return { S, reset, keep, note, ready, open, step, draw, close };
})();
