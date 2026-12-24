'use strict';
/* Training camp: a coach shows every dribble move and shot on a loop, and you copy it. The coach is a real player on the same floor,
   run by a script that presses the same buttons you would, so what the stick on screen does is exactly what he is doing.
   No page or drawing in here, apart from the coach and the marker on the floor. */

/* which way a move is asked for, with the hoop to the right: x is toward it, y is across the floor */
const WAYS = { hesi: [0, 0], cross: [0, -1], behind: [0, -1], legs: [-0.707, -0.707], step: [-1, 0], spin: [1, 0] };
const ANAME = { hesi: 'a hesitation', cross: 'a crossover', behind: 'behind the back', legs: 'between the legs', step: 'a step-back', spin: 'a spin' };
/* the same sorting the game does when a move is asked for */
const moveOf = (e, x, y, sprint) => {
  const m = hyp(x, y); if (m <= 0.2) return 'hesi'; const ux = HX1 - e.x, uy = 25 - e.y, f = (x * ux + y * uy) / (hyp(ux, uy) || 1) / m;
  return f < -0.85 ? 'step' : f < -0.35 ? 'legs' : f > 0.75 ? 'spin' : sprint ? 'behind' : 'cross';
};
/* the way to push for a move from where somebody stands: one of the eight plain directions, or the exact one if none of them will do */
const plain = (e, k) => { const w = WAYS[k]; if (!w) return true; const q = wayTo(e, k, 1); return Math.abs(q[0] - w[0]) < 0.02 && Math.abs(q[1] - w[1]) < 0.02; };
const wayTo = (e, k, side) => {
  const [a, b0] = WAYS[k], b = b0 * (side < 0 ? -1 : 1), run = k === 'behind'; if (!a && !b) return [0, 0]; if (moveOf(e, a, b, run) === k) return [a, b];
  const ux = HX1 - e.x, uy = 25 - e.y, L = hyp(ux, uy) || 1, x = a * ux / L - b * uy / L, y = a * uy / L + b * ux / L; let best = null, s = 0.7;
  for (let i = 0; i < 8; i++) { const c = Math.round(Math.cos(i * Math.PI / 4) * 1000) / 1000, d = Math.round(Math.sin(i * Math.PI / 4) * 1000) / 1000, q = c * x + d * y; if (q > s && moveOf(e, c, d, run) === k) { s = q; best = [c, d]; } } return best || [x, y];
};

/* how to do each one, in the words of whatever you are holding. d: { dev, mv, run, sh } */
const by3 = (d, pad, touch, keys) => (d.dev === 'pad' ? pad : d.dev === 'touch' ? touch : keys);
const LESSONS = [
  { k: 'move', ch: 'move', n: 'Move and sprint', need: 3, say: 'Welcome to camp. Let\'s warm up. Run to the yellow marker.', how: d => by3(d, `Left stick to run. Hold ${d.run} to sprint.`, 'Push the stick to run. Push it all the way to sprint.', 'W A S D to run. Hold Shift to sprint.') },
  { k: 'hesi', ch: 'move', n: 'Hesitation', need: 2, say: 'This is the hesitation. You freeze, the defender freezes, then you go.', how: d => by3(d, `Press ${d.mv}. Leave both sticks alone.`, 'Tap Move. Leave the stick alone.', 'Press K on its own.') },
  { k: 'cross', ch: 'move', n: 'Crossover', need: 3, say: 'The crossover. Switch hands and leave them leaning the wrong way.', how: d => by3(d, 'Flick the right stick up or down.', 'Push the stick halfway up or down, then tap Move.', 'Hold W or S and press K.') },
  { k: 'behind', ch: 'move', n: 'Behind the back', need: 2, say: 'Behind the back is the crossover at full speed. It keeps the ball safe.', how: d => by3(d, `Hold ${d.run} and flick the right stick up or down.`, 'Push the stick all the way up or down, then tap Move.', 'Hold Shift and W or S, then press K.') },
  { k: 'legs', ch: 'move', n: 'Between the legs', need: 2, say: 'Between the legs. You back up and your body stays in front of the ball.', how: d => by3(d, 'Flick the right stick back and to the side.', 'Point the stick back and to the side, then tap Move.', 'Hold A with W or S, then press K.') },
  { k: 'step', ch: 'move', n: 'Step-back', need: 2, say: 'The step-back. One hop away from the hoop and you have room to shoot.', how: d => by3(d, 'Flick the right stick straight back.', 'Point the stick straight back, then tap Move.', 'Hold A and press K.') },
  { k: 'spin', ch: 'move', n: 'Spin', need: 2, say: 'The spin. Go right at them, then roll past.', how: d => by3(d, 'Flick the right stick at the hoop.', 'Point the stick at the hoop, then tap Move.', 'Hold D and press K.') },
  { k: 'combo', ch: 'move', n: 'Combo', need: 2, say: 'One move is good. Two in a row is trouble. Do two different ones, quickly.', how: d => by3(d, 'Flick one way, then another way right after.', 'Do a move, then a different one right after.', 'Do a move, then a different one right after.') },
  { k: 'shake', ch: 'move', n: 'Break my ankles', need: 1, g: 1, say: 'Now I\'m guarding you. Mix two different moves and put me on the floor.', how: d => by3(d, 'Get close. Flick one way, then another.', 'Get close. Mix two different moves.', 'Get close. Mix two different moves.') },
  { k: 'green', ch: 'shot', n: 'The green', need: 3, say: 'Time to shoot. A bar fills up next to you. Let go when it reaches the green at the very end.', how: d => `Hold ${d.sh}. Let go in the green.` },
  { k: 'fake', ch: 'shot', n: 'Pump fake', need: 2, g: 1, say: 'The pump fake. You act like you are shooting. I jump, and you stay down.', how: d => `Tap ${d.sh}. Don't hold it.` },
  { k: 'stepshot', ch: 'shot', n: 'Step-back shot', need: 2, say: 'Put them together. Step back, then shoot before they catch up.', how: d => by3(d, `Flick straight back, then hold ${d.sh} right away.`, 'Step back, then hold Shoot right away.', 'Hold A and press K, then hold Space right away.') },
  { k: 'drive', ch: 'shot', n: 'Finish at the rim', need: 2, say: 'Now get to the rim. Run right at it and go up strong.', how: d => by3(d, `Hold ${d.run} and run at the hoop. Hold ${d.sh}, let go in the green.`, 'Push the stick all the way at the hoop. Hold Shoot, let go in the green.', 'Hold Shift and run at the hoop. Hold Space, let go in the green.') },
  { k: 'final', ch: 'test', n: 'The test', need: 1, g: 1, say: 'Last one. Shake me with two moves, then score before I get up.', how: () => 'Two different moves, then a basket.' }
];

/* ---------- the coach, showing something over and over ---------- */
class CoachSim extends Gym {
  constructor(p, o) { super(p, o); this.home = o.home || [HX1 - 26, 18]; this.io = {}; this.rep = 0; this.side = 1; this.gap = o.gap || 0.9; this.g0 = null; Object.assign(this.e, { x: this.home[0], y: this.home[1] }); }
  show(k) { this.k = k; this.rep = 0; this.side = 1; this.g0 = this.script(k); }
  tryBlock() { return false; } cycle() {} special() {} canPost() { return false; }
  tick() { const r = this.g0 ? this.g0.next().value || NOIN : NOIN; this.io = r.io || {}; super.tick(r); }
  *hold(s, i) { for (let t = 0; t < s; t += DT) yield i || NOIN; }
  *ready() { for (let t = 0; t < 4 && (this.b.h !== this.e || this.e.st !== 'run'); t += DT) yield NOIN; }
  *walk(x = this.home[0], y = this.home[1], spr) { const e = this.e; for (let t = 0; t < 5; t += DT) { const dx = x - e.x, dy = y - e.y, d = hyp(dx, dy); if (d < 0.7) break; const v = spr ? 1 : Math.min(0.75, 0.25 + d * 0.12); yield Object.assign({}, NOIN, { mx: dx / d * v, my: dy / d * v, sprint: !!spr, io: spr ? { x: dx / d, y: dy / d, run: 1, l: 1 } : this.k === 'move' ? { x: dx / d * 0.7, y: dy / d * 0.7, l: 1 } : {} }); } }
  *flick(k, side = this.side) {
    const [x, y] = wayTo(this.e, k, side), run = k === 'behind', io = { x, y, run, mv: 1, k }; yield* this.hold(0.14, Object.assign({}, NOIN, { io: { x: x * 0.5, y: y * 0.5, run } }));
    yield Object.assign({}, NOIN, { mx: x, my: y, sprint: run, moveP: true, io }); yield* this.hold(0.3, Object.assign({}, NOIN, { io }));
  }
  *shoot() {
    const e = this.e, io = { sh: 1 }, on = Object.assign({}, NOIN, { shoot: true, io }); yield Object.assign({}, on, { shootP: true });
    for (let t = 0; t < 1.6; t += DT) { if (e.st !== 'shot' || !e.sh || e.sh.m >= 1 - this.green(e) * 0.55) break; yield on; } yield* this.hold(0.5); yield* this.ready();
  }
  *script(k) {
    for (;;) {
      yield* this.hold(this.gap); yield* this.ready(); const e = this.e;
      if (k === 'move') { yield* this.walk(this.home[0] + 11, this.home[1]); yield* this.hold(0.3); yield* this.walk(this.home[0], this.home[1], true); }
      else if (WAYS[k]) yield* this.flick(k);
      else if (k === 'combo' || k === 'shake') { const q = [['cross', 'legs'], ['hesi', 'cross'], ['behind', 'spin']][this.rep % 3]; yield* this.flick(q[0]); yield* this.flick(q[1], -this.side); }
      else if (k === 'green') yield* this.shoot();
      else if (k === 'fake') { const i = Object.assign({}, NOIN, { shoot: true, io: { sh: 1 } }); yield Object.assign({}, i, { shootP: true }); yield* this.hold(0.08, i); yield* this.hold(0.5); }
      else if (k === 'stepshot') { yield* this.flick('step'); yield* this.shoot(); }
      else if (k === 'drive' || k === 'final') {
        if (k === 'final') { yield* this.flick('cross'); yield* this.flick('legs', -this.side); }
        for (let t = 0; t < 2.4 && this.dh(e) > 9.5; t += DT) { const d = this.dh(e), x = (HX1 - e.x) / d, y = (25 - e.y) / d; yield Object.assign({}, NOIN, { mx: x, my: y, sprint: true, io: { x, y, run: 1, l: 1 } }); }
        yield* this.shoot();
      }
      yield* this.hold(0.45); if (k !== 'move') yield* this.walk(); this.rep++; this.side = -this.side;
    }
  }
}

/* ---------- the lesson itself ---------- */
class Camp extends Gym {
  /* o: { teams, diff, coach: the coach as a player, D: button names, look: how the coach is dressed } */
  constructor(p, o) {
    super(p, Object.assign({}, o, { mate: o.coach })); this.camp = true; this.cp = o.coach; this.suit = o.look; this.D = o.D || { dev: 'keys', mv: 'K', run: 'Shift', sh: 'Space' };
    this.cm = new CoachSim(o.coach, { teams: o.teams, diff: o.diff, home: [HX1 - 25, 17], gap: 1.1 }); Object.assign(this.e, { x: HX1 - 25, y: 31 }); this.i = -1; this.ln = 0; this.fin = false; this.last = []; this.guardOn(false);
  }
  get L() { return LESSONS[Math.max(0, this.i)]; }
  /* what the coach says. The page types it out; mood is good, bad or plain */
  talk(t, mood = '') { this.line = { t, mood, id: ++this.ln }; }
  start(i) {
    const was = this.i < 0 ? null : this.L, c = this.cm.e; if (i >= LESSONS.length) { this.i = LESSONS.length - 1; this.fin = true; this.guardOn(false); return; }
    this.i = i; const L = this.L; this.got = 0; this.bad = 0; this.tries = 0; this.phase = 'go'; this.pt2 = 0; this.last = []; this.stepAt = this.openAt = -9; this.help = false; this.spot = 0; this.pts = L.k === 'move' ? [[HX1 - 13, 36], [HX1 - 13, 12], [HX1 - 28, 28]] : null;
    // the coach walks out of his own demonstration to guard you, and back again
    if (L.g) { if (!this.g) { this.guardOn(true); Object.assign(this.g, { x: c.x, y: c.y }); } } else if (this.g) { Object.assign(c, { x: this.g.x, y: this.g.y, z: 0, vx: 0, vy: 0, st: 'run' }); this.guardOn(false); } else if (!was) { this.guardOn(false); }
    this.cm.show(L.k); this.talk(L.say);
  }
  again() { this.cm.show(this.L.k); this.cm.gap = 0.4; this.talk('Watch me.'); }
  cycle() {} special() {} canPost() { return false; } tryBlock() { return false; }
  /* he picks you up wherever you are */
  aiDef(g) { const e = this.e, d = this.dh(e); if (d > 30) this.go(g, e.x + (HX1 - e.x) / d * 3.6, e.y + (25 - e.y) / d * 3.6, true, 0.8); else super.aiDef(g); }

  hit(t) {
    const L = this.L; if (this.phase !== 'go') return; this.got++; this.bad = 0; this.help = false; this.good = this.time; const left = L.need - this.got;
    if (left > 0) this.talk(t || `${pick(['Good.', 'That\'s it.', 'Nice.', 'Just like that.'])} ${['', 'One', 'Two', 'Three'][left]} more.`, 'good');
    else { this.phase = 'done'; this.pt2 = 0; this.talk(t && L.need === 1 ? t : pick(['You\'ve got it. Next one.', 'That\'s the way. Next one.', 'Looks good. Let\'s move on.']), 'win'); }
  }
  slip(t) { if (this.phase !== 'go') return; this.bad++; this.badT = this.time; this.tries++; if (this.L.ch !== 'move' && this.bad >= 3 && !this.help && this.L.k !== 'fake') { this.help = true; t += ' I\'ll slow it down for you.'; } this.talk(t, 'bad'); }

  /* what to press right now, for the stick on screen. dirs: ways to push, any of them will do */
  cue() {
    const e = this.e, L = this.L, c = { stick: 'L', dirs: [], run: false, mv: false, sh: false }; if (this.phase !== 'go') return c;
    const at = (x, y) => { const d = hyp(x - e.x, y - e.y) || 1; return [(x - e.x) / d, (y - e.y) / d]; }, mv = k => { c.stick = 'R'; c.mv = true; c.k = k; c.run = k === 'behind'; c.dirs = k === 'hesi' ? [] : k === 'step' || k === 'spin' ? [wayTo(e, k, 1)] : [wayTo(e, k, 1), wayTo(e, k, -1)]; if (this.D.dev === 'keys' && c.dirs.length > 1) { const f = c.dirs.filter(d => d.some(v => Math.abs(v) < 0.01 || Math.abs(Math.abs(v) - 0.707) < 0.001)); if (f.length) c.dirs = f; } };
    if (L.k === 'move') { const p = this.pts[this.got]; if (p) c.dirs = [at(p[0], p[1])]; c.run = this.got === 2; }
    else if (WAYS[L.k]) mv(L.k);
    else if (L.k === 'combo' || L.k === 'shake' || (L.k === 'final' && !(this.g && this.g.st === 'fall') && this.time - this.openAt > 5)) { const p = this.last[this.last.length - 1]; mv(p && this.time - p.t < 1.5 && p.k === 'cross' ? 'legs' : 'cross'); }
    else if (L.k === 'green' || L.k === 'fake') c.sh = true;
    else if (L.k === 'stepshot') { if (this.time - this.stepAt < 1.1 || e.st === 'shot') c.sh = true; else mv('step'); }
    else { c.dirs = [at(HX1, 25)]; c.run = true; c.sh = this.dh(e) < 11; }
    return c;
  }

  /* every dribble move comes through here */
  dribbleMove(e, mx, my, sprint) {
    const ok = e.st === 'run' && !(e.cool > 0); super.dribbleMove(e, mx, my, sprint); if (!ok || e !== this.e || this.i < 0) return; const k = e.dk, L = this.L, q = this.last, prev = q[q.length - 1], two = !!prev && prev.k !== k && this.time - prev.t < 1.5; q.push({ k, t: this.time }); if (q.length > 4) q.shift();
    if (k === 'step' || k === 'legs') this.stepAt = this.time; if (this.phase !== 'go') return; const D = this.D;
    if (L.k === 'combo') { if (two) { this.last = []; this.hit(); } else this.talk('Good. Now a different one, right away.'); return; }
    if (L.k === 'shake' || L.k === 'final') {
      const g = this.g, d = g ? hyp(g.x - e.x, g.y - e.y) : 99; if (g && g.st === 'fall') { if (L.k === 'shake') this.hit('You got me! That\'s how you do it.'); else if (this.time - this.openAt > 3) this.fell(); return; }
      if (!two) { this.talk('Good. Now a different one.'); return; } if (d > 9) { this.talk('Too far away. Do it right in front of me.', 'bad'); return; }
      g.st = 'fall'; g.t = 0; g.vx *= 0.3; g.vy *= 0.3; this.pop('ANKLES!', e, 'good'); this.last = []; if (L.k === 'shake') this.hit('You got me! That\'s how you do it.'); else this.fell(); return;
    }
    if (L.ch !== 'move' || L.k === 'move') return;
    if (k === L.k) this.hit();
    else this.slip(`That was ${ANAME[k]}. ${L.k === 'cross' && k === 'behind' ? by3(D, `Let go of ${D.run}.`, 'Push the stick only halfway.', 'Let go of Shift.') : L.k === 'behind' && k === 'cross' ? by3(D, `Hold ${D.run} while you flick.`, 'Push the stick all the way.', 'Hold Shift too.') : L.k === 'hesi' ? 'Don\'t point anywhere.' : k === 'hesi' ? by3(D, 'Use the right stick this time.', 'Point the stick first.', 'Hold a direction key too.') : by3(D, 'Watch the arrow.', 'Watch the arrow.', 'Watch the gold keys.')}`);
  }
  fell() { this.openAt = this.time; this.talk('I\'m down! Go score!', 'good'); }

  userRelease(e) { const was = e.st; super.userRelease(e); if (e !== this.e || was !== 'shot' || e.st !== 'fake' || this.i < 0) return; const g = this.g; if (g && g.st === 'run') g.jr = 0.06; if (this.L.k === 'fake') this.hit(); else if (this.L.ch === 'shot') this.slip(`That was a pump fake. Keep holding ${this.D.sh}.`); }
  startShot(e, user, aim) { const was = e.st; super.startShot(e, user, aim); if (e === this.e && was === 'run' && e.st === 'shot') { if (this.help) e.sh.dur *= 1.5; this.off = this.time - this.stepAt < 1.1; this.tried = this.time - this.openAt < 6; } }
  note(m, w) { super.note(m, w); this.relT = this.time; }
  end(s, ok) {
    super.end(s, ok); if (this.i < 0 || this.phase !== 'go') return; const L = this.L, g = this.log[this.log.length - 1], w = g ? g.w : 0.1, m = g ? g.m : 1, rim = s.kind === 'dunk' || s.kind === 'rim' || this.e.sk === 'lay' || s.d < 6;
    const why = s.sure ? '' : m > 1.004 ? 'Too late. Let go sooner.' : 1 - w - m > 0.18 ? 'Too early. Wait for the green.' : 'Just a bit early. Hold it a little longer.';
    if (L.k === 'green') { if (s.sure) this.hit(this.got === 0 ? 'Green! Green always goes in. Two more.' : ''); else this.slip(why); }
    else if (L.k === 'fake') this.slip('That was a real shot. Just tap it.');
    else if (L.k === 'stepshot') { if (!this.off) this.slip('Step back first, then shoot right away.'); else if (ok) this.hit(); else this.slip(why); }
    else if (L.k === 'drive') { if (!rim) this.slip('Get all the way to the rim first.'); else if (ok) this.hit(s.kind === 'dunk' && this.got + 1 < L.need ? 'What a dunk! One more.' : ''); else this.slip(why); }
    else if (L.k === 'final') { if (ok && this.tried) this.hit('That\'s it! You\'re ready.'); else if (ok) this.slip('Nice shot, but shake me first.'); else this.slip(why); }
  }

  tick(inp) {
    super.tick(inp); if (this.i < 0) return; const e = this.e, L = this.L; this.pt2 += DT;
    if (this.pts && this.phase === 'go') {
      const p = this.pts[this.got]; if (p && hyp(e.x - p[0], e.y - p[1]) < 2.4) {
        if (this.got < 2 || e.spr) this.hit(this.got === 0 ? 'Good. Now the next one.' : this.got === 1 ? `Now sprint back. ${by3(this.D, `Hold ${this.D.run}.`, 'Push the stick all the way.', 'Hold Shift.')}` : ''); else if (this.pt2 > 1.5) { this.pt2 = 0; this.pts[2] = this.pts[2][0] < HX1 - 20 ? [HX1 - 12, 28] : [HX1 - 28, 28]; this.slip(`That was a jog. ${by3(this.D, `Hold ${this.D.run} and run.`, 'Push the stick all the way.', 'Hold Shift and run.')}`); }
      }
    }
    if (this.phase === 'done' && this.pt2 > (L.k === 'final' ? 2.6 : 1.9) && (e.st === 'run' || this.pt2 > 4)) { const d = this.i; this.passed = L.k; this.start(d + 1); return; }
    // his demonstration, on the same floor. He gives you room if you are standing where he works
    const c = this.cm; c.o.diff = this.o.diff; if (!L.g) c.home[1] = hyp(e.x - (HX1 - 25), e.y - c.home[1]) < 6 ? (e.y > 25 ? 15 : 35) : c.home[1]; c.gap = this.got ? 2 : 1.1; c.tick();
    for (const q of c.ev) if (!L.g) { if (q.k === 'swish' || q.k === 'rim' || q.k === 'board') this.ev.push(Object.assign({}, q, { hard: 0, team: 9, by: c.e, v: q.v === undefined ? undefined : q.v * 0.6 })); else if (q.k === 'pop' && q.text === 'PERFECT') this.ev.push(q); else if (q.k === 'bounce') this.ev.push(Object.assign({}, q, { v: (q.v || 0.5) * 0.35 })); } c.ev.length = 0;
  }

  deco(R, S, dt) {
    const B = R.b, p = this.pts && this.phase === 'go' && this.pts[this.got];
    if (p) { const X = Math.round(p[0] * SX - R.ox), Y = Math.round(p[1] * SY - R.oy), c = Art.hex('#ffcf3a'), k = 1 + Math.sin(R.t * 6) * 0.08; for (let j = -9; j <= 9; j++) for (let i = -14; i <= 14; i++) { const d = hyp(i / 14, j / 8.2) / k; if (d < 1) B.blend(X + i, Y + j, c, d > 0.8 ? 1 : 0.36); } S.push([p[1] - 9, () => R.tri(X, Y - 24 + Math.round(Math.sin(R.t * 5) * 2), c)]); }
    if (!R.act.has(this.cp.id)) R.act.set(this.cp.id, new Art.Actor(this.suit)); if (this.L.g) { const g = this.g; if (g && g.q) S.push([98, () => R.label('COACH', g.q.x - R.ox, Math.round(g.q.y - R.oy - 47), Art.hex('#ffcf3a'))]); return; }
    const m = this.cm, c = m.e, q = (c.q = R.pose(m, c, dt)), top = 47;
    S.push([q.sy ?? c.y, () => { const h = [R.held, R.heldId, R.heldBy]; R.player(m, c, q, false); [R.held, R.heldId, R.heldBy] = h; }, c, q]);
    for (const b of [m.b, ...m.balls]) { if (b.h) continue; if (hyp(b.x - HX1, b.y - 25) < 1.3 && b.z < 10.7 && b.z > 6.6 && (b.k === 'dead' || (b.shot && b.shot.make))) { R.nb = b; continue; } S.push([b.z > 9.4 && Math.abs(b.x - HX1) < 5 ? Math.max(b.y, 25.2) : b.y, () => { const w = R.ballXY(b, 1), k = clamp(1 - b.z / 26, 0.4, 1); B.ellipse(b.x * SX - R.ox, b.y * SY - R.oy, 4 * k, 2.2 * k, Art.pack(18, 8, 30), 0.5 * k + 0.05); B.blit(R.balls[Math.floor(R.t * 15) & 7], w[0] - R.ox, w[1] - R.oy + 3); }]); }
    S.push([98, () => { if (c.st === 'shot') R.hudOf(m, c, 1); else R.label('COACH', q.x - R.ox, Math.round(q.y - R.oy - top), Art.hex('#ffcf3a')); }]);
  }
}
if (typeof module !== 'undefined') module.exports = { LESSONS, WAYS, Camp, CoachSim, wayTo, moveOf, plain };
