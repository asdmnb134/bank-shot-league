'use strict';
/* Seasons: schedule, quick simulation, playoffs, training, trades, draft and ageing.
   A league is plain JSON, so it can be saved as it is. */

/* Everything that depends on the size of the league. Saves from the old 12-team league still play by its own rules. */
const RULES = {
  old: { max: 12, min: 8, keep: [10, 11], conf: ['Coastal', 'Highland'], seeds: 4, rounds: ['First round', 'Conference final', 'Grand final'], cls: 24, fa: [14, 24], year: y => 'Season ' + y },
  nba: { max: 18, min: 10, keep: [14, 16], conf: ['Eastern Conference', 'Western Conference'], seeds: 8, rounds: ['First round', 'Conference semifinals', 'Conference finals', 'NBA Finals'], cls: 60, fa: [20, 40], year: y => `${2025 + y}-${String(26 + y).slice(-2)}` }
};
const rules = L => (L.teams.length > 12 ? RULES.nba : RULES.old);
const HOME = { 2: [1, 0, 1], 3: [1, 1, 0, 0, 1], 4: [1, 1, 0, 0, 1, 0, 1] };   // where each game of a series is played, by wins needed

const STORY = L => L.mode === 'career' && typeof Story !== 'undefined';   // the talks in Career mode; the tests can run without them

const LG = {
  /* ---------- setup ---------- */
  create(mode, my, me, games = 29) {
    const L = { v: 1, scale: 2, mode, year: 1, day: 0, phase: 'regular', my, me: null, tp: mode === 'career' ? 4 : 6, len: games, teams: [], players: {}, fa: [], sched: [], po: null, hist: [], news: [], draft: null, career: [] };
    TEAMS.forEach((t, i) => {
      const T = { id: i, city: t[0], name: t[1], abbr: t[2], c1: t[3], c2: t[4], conf: t[5], logo: t[6], w: 0, l: 0, pf: 0, pa: 0, st: 0, roster: [] };
      for (const s of ROSTERS[t[6]].split(';')) { const p = LG.unpack(s); L.players[p.id] = p; T.roster.push(p.id); }
      L.teams.push(T);
    });
    for (const s of ROSTERS.FA.split(';')) { const p = LG.unpack(s); L.players[p.id] = p; L.fa.push(p.id); }
    while (L.fa.length < 24) { const p = genPlayer(pick(POS), rnd(52, 63), rint(21, 33)); L.players[p.id] = p; L.fa.push(p.id); }
    L.teams.forEach(T => LG.autoLineup(L, T));
    if (mode === 'career') {
      const T = L.teams[my]; if (T.roster.length >= RULES.nba.max) LG.release(L, T, LG.roster(L, T).sort((a, b) => ovr(a) - ovr(b))[0].id);
      me.id = nextPid++; L.players[me.id] = me; L.me = me.id;
      T.roster.unshift(me.id); LG.autoLineup(L, T);
    }
    LG.schedule(L);
    LG.note(L, mode === 'career' ? `${me.fn} ${me.ln} signs with the ${L.teams[my].name}.` : `You take charge of the ${L.teams[my].city} ${L.teams[my].name}.`);
    return L;
  },
  /* a real player from the packed list in rosters.js */
  unpack(s) {
    const a = s.split('|'), k = a[8], r = {}; RK.forEach((x, i) => (r[x] = parseInt(a[7].substr(i * 2, 2), 36)));
    return { id: nextPid++, fn: a[0], ln: a[1], pos: POS[+a[2]], ht: +a[3], age: +a[4], n: +a[5], pot: +a[6], r, look: { s: +k[0], h: k.charCodeAt(1) - 97, hc: +k[2], b: +k[3], hb: +k[4], sl: +k[5], sh: +k[6], g: +k[7] } };
  },
  note(L, t) { L.news.unshift({ y: L.year, d: L.day, t }); L.news.length = Math.min(L.news.length, 30); },
  P: (L, id) => L.players[id],
  team: (L, id) => L.teams[id],
  roster: (L, T) => T.roster.map(i => L.players[i]),
  teamOf: (L, pid) => L.teams.find(t => t.roster.includes(pid)),
  strength(L, T) {
    const o = LG.roster(L, T).map(ovr);
    let s = 0, w = 0; o.forEach((v, i) => { const k = i < 5 ? 1 : i < 8 ? 0.35 : 0; s += v * k; w += k; });
    return s / w;
  },

  /* best natural player at each spot first, then the bench by rating */
  autoLineup(L, T) {
    const left = LG.roster(L, T).slice(), five = [];
    POS.forEach((pos, s) => {
      left.sort((a, b) => LG.fit(b, s, L) - LG.fit(a, s, L));
      five.push(left.shift());
    });
    left.sort((a, b) => ovr(b) - ovr(a));
    T.roster = [...five, ...left].filter(Boolean).map(p => p.id);
  },
  fit: (p, s, L) => ovr(p) - Math.abs(POS.indexOf(p.pos) - s) * 7 + (L.me === p.id && POS[s] === p.pos ? 100 : 0),

  schedule(L) {
    const n = L.teams.length, ids = L.teams.map(t => t.id).sort(() => Math.random() - 0.5), rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const g = [];
      for (let i = 0; i < n / 2; i++) { const a = ids[i], b = ids[n - 1 - i]; g.push((r + i) % 2 ? [a, b] : [b, a]); }
      rounds.push(g); ids.splice(1, 0, ids.pop());
    }
    const back = rounds.map(g => g.map(([a, b]) => [b, a])), mix = a => a.slice().sort(() => Math.random() - 0.5), len = L.len || 22;
    let all = [...rounds, ...back].slice(0, len);
    if (n > 12) { // keep home and away games even, however long the season is
      const hm = {}, even = g => g.map(([a, b]) => { const d = (hm[a] || 0) - (hm[b] || 0), x = d < 0 || (d === 0 && Math.random() < 0.5) ? [a, b] : [b, a]; hm[x[0]] = (hm[x[0]] || 0) + 1; hm[x[1]] = hm[x[1]] || 0; return x; });
      const one = mix(rounds).map(even); all = [...one, ...mix(one.map(g => g.map(([a, b]) => [b, a]))), ...mix(rounds).map(g => g)]; for (const i in hm) hm[i] = 0;
      all = [...all.slice(0, 58), ...all.slice(58).map(even)].slice(0, len);
    }
    L.sched = all.map(day => day.map(([h, a]) => ({ h, a, hs: null, as: null })));
    L.day = 0;
  },

  /* ---------- quick simulation, tuned to the live engine ---------- */
  sim(L, hid, aid, qlen) {
    const F = STORY(L) && (hid === L.my || aid === L.my) ? Story.feel(L) : null, mate = L.my === hid ? 0 : 1;
    const S = [hid, aid].map(id => {
      const pl = LG.roster(L, L.teams[id]).slice(0, 10);
      return { pl, str: L.teams.length > 12 ? LG.strength(L, L.teams[id]) : 0, box: Object.fromEntries(pl.map(p => [p.id, newLine()])), pts: 0, share: p => (pl.indexOf(p) < 5 ? 1 : 0.32) };
    });
    const run = (o, d, home) => {
      const use = p => Math.pow(Math.max(5, ovr(p) - 48), 1.9) * o.share(p) * (p.id === L.me ? 2 + (F ? F.tr * 0.5 : 0) : 1), s = weighted(o.pl, use), box = o.box;
      const D = d.pl.reduce((a, p) => a + p.r.def * d.share(p), 0) / d.pl.reduce((a, p) => a + d.share(p), 0);
      if (Math.random() < 0.112) { box[s.id].to++; if (Math.random() < 0.85) d.box[weighted(d.pl, p => Math.pow(p.r.stl, 2) * d.share(p)).id].stl++; return; }
      const wr = Math.exp((s.r.fin - 70) * 0.045) * 0.95, wm = Math.exp((s.r.mid - 72) * 0.04) * 1.35, wt = Math.exp((s.r.tre - 72) * 0.055) * 1.75;
      const k = weighted(['rim', 'mid', 'tre'], x => (x === 'rim' ? wr : x === 'mid' ? wm : wt)), v = k === 'tre' ? 3 : 2;
      const c = clamp(0.5 + (D - 72) * 0.011 + gauss() * 0.2, 0, 1);
      let p = makeP(s, k, k === 'tre' ? 24.5 : 13, c, 80) + (home ? 0.008 : -0.008) + (o.str - d.str) * 0.0085;
      if (F && o === S[mate]) p += F.ch * 0.01;
      if (k === 'rim') p += 0.11;
      if (Math.random() < (k === 'rim' ? 0.17 : 0.025)) {
        const f = d.box[weighted(d.pl, d.share).id]; f.pf++;
        for (let i = 0; i < v; i++) { box[s.id].fta++; if (Math.random() < makeP(s, 'ft')) { box[s.id].ftm++; box[s.id].pts++; o.pts++; } }
        return;
      }
      const B = box[s.id]; B.fga++; if (v === 3) B.tpa++;
      if (Math.random() < p) {
        B.fgm++; if (v === 3) B.tpm++; B.pts += v; o.pts += v;
        if (Math.random() < 0.63) { const m = o.pl.filter(x => x !== s); box[weighted(m, x => Math.pow(x.r.pas, 3) * o.share(x)).id].ast++; }
        return;
      }
      if (Math.random() < 0.09) d.box[weighted(d.pl, x => Math.pow(x.r.blk, 3) * d.share(x)).id].blk++;
      const off = Math.random() < 0.29, R = off ? o : d, r = weighted(R.pl, x => Math.pow(x.r.reb, 2.6) * R.share(x));
      R.box[r.id].reb++;
      if (off) { R.box[r.id].orb++; run(o, d, home); }
    };
    let n = Math.round(qlen * (L.teams.length > 12 ? 0.255 : 0.213) + gauss() * 1.2), ot = 0;
    do {
      for (let i = 0; i < n; i++) { run(S[0], S[1], true); run(S[1], S[0], false); }
      if (S[0].pts === S[1].pts) { n = Math.max(3, Math.round(qlen * 0.025)); ot++; } else break;
    } while (ot < 20);
    for (const s of S) for (const p of s.pl) s.box[p.id].min = qlen * 4 * (s.share(p) === 1 ? 0.76 : 0.24);
    return { hs: S[0].pts, as: S[1].pts, box: Object.assign({}, S[0].box, S[1].box), ot };
  },

  /* seeds 7 to 10 play for the last two spots in each conference */
  endRegular(L, qlen) {
    if (rules(L).seeds !== 8) { LG.startPlayoffs(L); return; }
    const g = []; for (const c of [0, 1]) { const s = LG.standings(L, c).map(t => t.id); g.push({ c, k: 'A', h: s[6], a: s[7], hs: null, as: null }, { c, k: 'B', h: s[8], a: s[9], hs: null, as: null }); }
    L.pi = { g }; L.phase = 'playin'; if (LG.next(L)) LG.note(L, 'You are in the play-in tournament.'); LG.playinSkip(L, qlen);
  },
  piwin: g => (g.hs > g.as ? g.h : g.a), pilose: g => (g.hs > g.as ? g.a : g.h),
  playinDay(L, qlen, mine) {
    for (const g of L.pi.g.filter(g => g.hs === null)) { const r = mine && mine.h === g.h && mine.a === g.a ? mine : LG.sim(L, g.h, g.a, qlen); g.hs = r.hs; g.as = r.as; if (g.h === L.my || g.a === L.my) LG.after(L, g, r, !!mine); }
    if (L.pi.g.length === 4) for (const c of [0, 1]) { const [a, b] = L.pi.g.filter(g => g.c === c); L.pi.g.push({ c, k: 'C', h: LG.pilose(a), a: LG.piwin(b), hs: null, as: null }); }
    if (L.pi.g.every(g => g.hs !== null)) LG.startPlayoffs(L); else LG.playinSkip(L, qlen);
  },
  /* nothing for the user to play: the rest is simulated at once */
  playinSkip(L, qlen) { let n = 0; while (L.phase === 'playin' && !LG.next(L) && n++ < 3) LG.playinDay(L, qlen, null); },

  addStats(L, box, po) {
    for (const id in box) {
      const p = L.players[id]; if (!p) continue;
      const key = po === 'f' ? 'fst' : po ? 'pst' : 'st', s = p[key] || (p[key] = Object.assign({ gp: 0 }, newLine()));
      if (box[id].min > 0) s.gp++;
      for (const k in box[id]) s[k] += box[id][k];
    }
  },
  record(L, h, a, r) {
    const H = L.teams[h], A = L.teams[a], w = r.hs > r.as ? H : A, l = w === H ? A : H;
    w.w++; l.l++; w.st = w.st > 0 ? w.st + 1 : 1; l.st = l.st < 0 ? l.st - 1 : -1;
    H.pf += r.hs; H.pa += r.as; A.pf += r.as; A.pa += r.hs;
    LG.addStats(L, r.box);
  },

  standings(L, conf) {
    return L.teams.filter(t => conf === undefined || t.conf === conf).sort((a, b) => b.w - a.w || (b.pf - b.pa) - (a.pf - a.pa));
  },

  /* the user's next game, or null */
  next(L) {
    if (L.phase === 'regular' && L.day < L.sched.length) { const g = L.sched[L.day].find(g => g.h === L.my || g.a === L.my); return { h: g.h, a: g.a, label: `Game ${L.day + 1} of ${L.sched.length}` }; }
    if (L.phase === 'playin') { const g = L.pi.g.find(g => g.hs === null && (g.h === L.my || g.a === L.my)); return g ? { h: g.h, a: g.a, label: g.k === 'A' ? 'Play-in, winner is the 7 seed' : g.k === 'B' ? 'Play-in, lose and you are out' : 'Play-in, last spot in the playoffs' } : null; }
    if (L.phase === 'playoffs') {
      const s = L.po.rounds[L.po.r].find(s => (s.a === L.my || s.b === L.my) && s.wa < LG.need(L) && s.wb < LG.need(L));
      if (s) { const n = s.wa + s.wb, home = HOME[LG.need(L)][n] ? s.a : s.b; return { h: home, a: home === s.a ? s.b : s.a, label: `${LG.rname(L, L.po.r)}, game ${n + 1} (${s.a === L.my ? s.wa : s.wb}-${s.a === L.my ? s.wb : s.wa})`, series: s }; }
    }
    return null;
  },
  rname: (L, r) => rules(L).rounds[r],
  /* wins needed in a playoff series: longer seasons get longer series */
  need: L => (L.po && L.po.need) || (L.teams.length <= 12 ? 2 : L.sched.length > 60 ? 4 : L.sched.length > 30 ? 3 : 2),

  /* play one day; `mine` is the finished user game or null to simulate it */
  advance(L, qlen, mine) { L.ql = qlen; LG.step(L, qlen, mine); if (STORY(L)) Story.day(L); },
  step(L, qlen, mine) {
    if (L.phase === 'regular') {
      for (const g of L.sched[L.day]) {
        const r = mine && g.h === mine.h && g.a === mine.a ? mine : LG.sim(L, g.h, g.a, qlen);
        g.hs = r.hs; g.as = r.as; LG.record(L, g.h, g.a, r);
        if (g.h === L.my || g.a === L.my) LG.after(L, g, r, !!mine);
      }
      L.day++;
      if (L.day >= L.sched.length) LG.endRegular(L, qlen);
    } else if (L.phase === 'playin') LG.playinDay(L, qlen, mine);
    else if (L.phase === 'playoffs') {
      const R = L.po.rounds[L.po.r], N = LG.need(L);
      for (const s of R) {
        if (s.wa >= N || s.wb >= N) continue;
        const h = HOME[N][s.wa + s.wb] ? s.a : s.b, a = h === s.a ? s.b : s.a;
        const r = mine && mine.h === h && mine.a === a ? mine : LG.sim(L, h, a, qlen);
        (r.hs > r.as ? h : a) === s.a ? s.wa++ : s.wb++;
        s.g.push([h, r.hs, r.as]); LG.addStats(L, r.box, true); if (R.length === 1) LG.addStats(L, r.box, 'f');
        if (h === L.my || a === L.my) LG.after(L, { h, a }, r, !!mine);
      }
      if (R.every(s => s.wa >= N || s.wb >= N)) LG.nextRound(L);
    }
  },
  after(L, g, r, played) {
    if (STORY(L)) Story.game(L, r, g.h === L.my, played); const me = g.h === L.my, a = me ? r.hs : r.as, b = me ? r.as : r.hs, win = a > b, opp = L.teams[me ? g.a : g.h];
    let tp = win ? 2 : 1;
    if (L.mode === 'career') { const s = r.box[L.me]; L.lastGrade = s ? LG.grade(s) : null; tp = s ? clamp(Math.round(L.lastGrade.v / 22), 0, 5) : 0; }
    if (played) tp++;
    if (L.sched.length > 29) { const x = (L.tpx || 0) + tp * 32 / L.sched.length; tp = Math.floor(x); L.tpx = x - tp; }   // long seasons do not hand out more training than short ones
    L.tp += tp; L.lastTp = tp;
    LG.note(L, `${win ? 'Won' : 'Lost'} ${a}-${b} ${me ? 'at home to' : 'away at'} the ${opp.name}.`);
  },
  grade(s) {
    const per = 360 / Math.max(60, s.min);
    const v = clamp(48 + (s.pts * 2.2 + s.reb * 1.6 + s.ast * 2.4 + s.stl * 4 + s.blk * 4 - s.to * 3 - (s.fga - s.fgm) * 1.3 - s.pf) * per * 1.15, 5, 115);
    const g = v > 100 ? 'A+' : v > 88 ? 'A' : v > 76 ? 'B' : v > 62 ? 'C' : v > 48 ? 'D' : 'F';
    return { v, g };
  },

  startPlayoffs(L) {
    const mk = (a, b) => ({ a: a.id, b: b.id, wa: 0, wb: 0, g: [] });
    const r = []; for (const c of [0, 1]) { const s = LG.standings(L, c); if (L.pi && rules(L).seeds === 8) { const g = L.pi.g.filter(g => g.c === c); s[6] = L.teams[LG.piwin(g[0])]; s[7] = L.teams[LG.piwin(g[2])]; } for (const [x, y] of rules(L).seeds === 8 ? [[0, 7], [3, 4], [1, 6], [2, 5]] : [[0, 3], [1, 2]]) r.push(Object.assign(mk(s[x], s[y]), { sa: x + 1, sb: y + 1 })); }
    L.po = { r: 0, need: LG.need(L), rounds: [r] }; L.phase = 'playoffs';
    LG.note(L, r.some(s => s.a === L.my || s.b === L.my) ? `You made the playoffs. Every series is best of ${['', '', 'three', 'five', 'seven'][LG.need(L)]}.` : 'The playoffs begin without you this year.');
  },
  swin: s => (s.wa > s.wb ? s.a : s.b),
  nextRound(L) {
    const R = L.po.rounds[L.po.r], w = R.map(LG.swin), better = (x, y) => (L.teams[x].w >= L.teams[y].w ? [x, y] : [y, x]);
    const seed = {}; for (const s of R) { seed[s.a] = s.sa; seed[s.b] = s.sb; }
    const mk = ([a, b]) => ({ a, b, wa: 0, wb: 0, g: [], sa: seed[a], sb: seed[b] });
    if (R.length === 1) { LG.finish(L, w[0]); return; }
    L.po.rounds.push(w.filter((x, i) => i % 2 === 0).map((x, i) => mk(better(x, w[i * 2 + 1]))));
    L.po.r++;
  },

  finish(L, champ) {
    const all = L.teams.flatMap(t => t.roster.map(i => ({ p: L.players[i], t }))).filter(x => x.p.st && x.p.st.gp > 8);
    const v = x => (x.p.st.pts + x.p.st.reb * 1.1 + x.p.st.ast * 1.4 + (x.p.st.stl + x.p.st.blk) * 2 - x.p.st.to) / x.p.st.gp * (0.75 + 0.5 * x.t.w / L.sched.length);
    const mvp = all.sort((a, b) => v(b) - v(a))[0], dv = x => (x.p.st.stl * 2 + x.p.st.blk * 2 + x.p.st.reb * 0.35) / x.p.st.gp * (0.4 + x.p.r.def / 99);
    const dpoy = all.slice().sort((a, b) => dv(b) - dv(a))[0], T = L.teams[L.my];
    const nm = x => ({ id: x.p.id, n: x.p.fn + ' ' + x.p.ln, t: x.t.abbr, l: LG.avg(x.p.st) });
    // the best player of the Finals, from the team that won them
    const C = L.teams[champ], fv = p => p.fst.pts + p.fst.reb * 1.1 + p.fst.ast * 1.4 + (p.fst.stl + p.fst.blk) * 2 - p.fst.to - (p.fst.fga - p.fst.fgm) * 0.3, fm = LG.roster(L, C).filter(p => p.fst && p.fst.gp).sort((a, b) => fv(b) - fv(a))[0], fmvp = fm ? { id: fm.id, n: fm.fn + ' ' + fm.ln, t: C.abbr, l: LG.avg(fm.fst) } : null;
    if (L.po) { L.po.champ = champ; L.foes = L.po.rounds.flat().filter(s => s.a === L.my || s.b === L.my).map(s => (s.a === L.my ? s.b : s.a)); }
    L.hist.unshift({ y: L.year, champ, fmvp, mvp: nm(mvp), dpoy: nm(dpoy), w: T.w, l: T.l, won: champ === L.my });
    if (L.mode === 'career') { const p = L.players[L.me]; if (p.st) L.career.unshift({ y: L.year, t: T.abbr, o: ovr(p), gp: p.st.gp, l: LG.avg(p.st) }); }
    L.phase = 'awards';
    LG.note(L, L.teams.length > 12 ? `The ${L.teams[champ].name} are the ${rules(L).year(L.year)} NBA champions.` : `The ${L.teams[champ].name} are champions of season ${L.year}.`);
  },
  avg: s => { const g = s.gp || 1; return { pts: s.pts / g, reb: s.reb / g, ast: s.ast / g, stl: s.stl / g, blk: s.blk / g, fg: s.fga ? s.fgm / s.fga : 0, tp: s.tpa ? s.tpm / s.tpa : 0, ft: s.fta ? s.ftm / s.fta : 0 }; },

  /* ---------- off-season ---------- */
  startOff(L) {
    L.moves = [];
    for (const id in L.players) {
      const p = L.players[id], T = LG.teamOf(L, p.id), before = ovr(p); p.age++;
      const mine = p.id === L.me;
      if (!mine && (p.age > 37 || (p.age > 33 && Math.random() < (74 - before) * 0.045))) {
        if (T) { T.roster = T.roster.filter(i => i !== p.id); if (T.id === L.my || before > 78) L.moves.push(`${p.fn} ${p.ln} (${T.abbr}) retires at ${p.age}.`); }
        else L.fa = L.fa.filter(i => i !== p.id);
        delete L.players[id]; continue;
      }
      let g = p.age <= 22 ? rnd(1, 5) : p.age <= 25 ? rnd(0, 3.6) : p.age <= 29 ? rnd(-1, 1.6) : p.age <= 32 ? rnd(-2.6, 0.6) : rnd(-5, -0.8);
      if (mine && g > 0) g *= 0.4;
      if (g > 0) g = Math.min(g, Math.max(0, (p.pot - before) / 1.4));
      for (const k of RK) p.r[k] = Math.round(clamp(p.r[k] + g + gauss() * 1.1 - (p.age > 31 && k === 'spd' ? 1 : 0), 20, 99));
      if (p.age > 27 && !mine) p.pot = Math.max(ovr(p), Math.min(p.pot, ovr(p) + 2));
      p.pot = Math.max(p.pot, ovr(p));
      if (T && T.id === L.my && Math.abs(ovr(p) - before) >= 3) L.moves.push(`${p.fn} ${p.ln} goes from ${before} to ${ovr(p)}.`);
      p.last = p.st ? Object.assign({ gp: p.st.gp }, LG.avg(p.st)) : p.last; delete p.st; delete p.pst; delete p.fst;
    }
    const cls = [];
    const cn = rules(L).cls; for (let i = 0; i < cn; i++) {
      const t = i < 3 ? rnd(68, 74) : i < cn * 0.4 ? rnd(62, 70) : rnd(53, 65), age = rint(19, 22);
      const p = genPlayer(POS[i % 5], t, age, t + rnd(4, i < 8 ? 25 : 18) + (22 - age)); p.sc = Math.round(p.pot + gauss() * 4); cls.push(p);
    }
    cls.sort((a, b) => ovr(b) * 0.6 + b.pot * 0.4 - ovr(a) * 0.6 - a.pot * 0.4).forEach(p => (L.players[p.id] = p));
    const order = L.teams.slice().sort((a, b) => a.w - b.w || (a.pf - a.pa) - (b.pf - b.pa)).map(t => t.id);
    let lead = order; if (L.teams.length > 12) { // lottery: the 14 teams that missed the playoffs draw for the first four picks
      const inPo = new Set(L.po.rounds[0].flatMap(s => [s.a, s.b])), miss = order.filter(i => !inPo.has(i)), top = [], odds = miss.map((id, i) => [id, i < 3 ? 14 : Math.max(0.5, 14 - (i - 2) * 1.5)]);
      while (top.length < 4) top.push(weighted(odds.filter(o => !top.includes(o[0])), o => o[1])[0]);
      lead = [...top, ...miss.filter(i => !top.includes(i)), ...order.filter(i => inPo.has(i))]; LG.note(L, `The ${L.teams[top[0]].name} win the draft lottery.`);
    }
    L.draft = { order: [...lead, ...order], i: 0, pool: cls.map(p => p.id), log: [] };
    L.phase = 'draft';
    if (L.mode === 'career') { while (LG.onClock(L) !== null) LG.aiPick(L); LG.endDraft(L); }
  },
  onClock: L => (L.draft && L.draft.i < L.draft.order.length ? L.draft.order[L.draft.i] : null),
  draftPick(L, pid) {
    const t = LG.onClock(L); L.draft.pool = L.draft.pool.filter(i => i !== pid);
    L.teams[t].roster.push(pid); L.draft.log.push([t, pid]); L.draft.i++;
  },
  aiPick(L) {
    const T = L.teams[LG.onClock(L)], ros = LG.roster(L, T);
    const val = p => ovr(p) * 0.55 + p.pot * 0.45 - Math.max(0, ros.filter(q => q.pos === p.pos).length - 1) * 2 + gauss() * 1.5;
    LG.draftPick(L, L.draft.pool.map(i => [i, val(L.players[i])]).sort((a, b) => b[1] - a[1])[0][0]);
  },
  endDraft(L) {
    L.fa.push(...L.draft.pool); L.draft.pool = [];
    for (const T of L.teams) if (T.id !== L.my || L.mode === 'career') LG.trim(L, T);
    L.phase = 'ready';
  },
  /* computer teams keep their roster to size and sign who they need */
  trim(L, T) {
    const keep = p => ovr(p) + Math.max(0, p.pot - ovr(p)) * 0.4 + (p.id === L.me ? 999 : 0);
    const [lo, hi] = rules(L).keep; while (T.roster.length > (L.phase === 'regular' ? rules(L).max : hi)) { const w = LG.roster(L, T).sort((a, b) => keep(a) - keep(b))[0]; LG.release(L, T, w.id); }
    while (T.roster.length < lo && L.fa.length) {
      const n = pos => LG.roster(L, T).filter(p => p.pos === pos).length;
      const best = L.fa.map(i => L.players[i]).sort((a, b) => ovr(b) - n(b.pos) * 5 - ovr(a) + n(a.pos) * 5)[0]; LG.sign(L, T, best.id);
    }
    LG.autoLineup(L, T);
  },
  release(L, T, pid) { T.roster = T.roster.filter(i => i !== pid); L.fa.push(pid); },
  sign(L, T, pid) { L.fa = L.fa.filter(i => i !== pid); T.roster.push(pid); },
  newSeason(L) {
    for (const T of L.teams) { T.w = T.l = T.pf = T.pa = T.st = 0; if (T.id === L.my && L.mode !== 'career') continue; LG.trim(L, T); }
    // keep the free-agent pool a sensible size
    L.fa.sort((a, b) => ovr(L.players[b]) - ovr(L.players[a])); for (const i of L.fa.splice(rules(L).fa[1])) delete L.players[i];
    while (L.fa.length < rules(L).fa[0]) { const p = genPlayer(pick(POS), rnd(50, 64), rint(22, 32)); L.players[p.id] = p; L.fa.push(p.id); }
    L.year++; L.len = L.sched.length; L.phase = 'regular'; L.po = null; L.pi = null; L.draft = null; L.tp += 4; LG.schedule(L);
    LG.note(L, L.teams.length > 12 ? `The ${rules(L).year(L.year)} season begins.` : `Season ${L.year} begins.`);
  },

  /* ---------- training and trades ---------- */
  cost: v => (v >= 92 ? 6 : v >= 85 ? 4 : v >= 76 ? 3 : v >= 65 ? 2 : 1),
  train(L, pid, k) {
    const p = L.players[pid], c = LG.cost(p.r[k]);
    if (L.tp < c || p.r[k] >= 99) return false;
    if (ovr(p) >= p.pot && L.mode !== 'career') return false;
    L.tp -= c; p.r[k]++; p.pot = Math.max(p.pot, ovr(p)); return true;
  },
  value(p) {
    const o = ovr(p), base = Math.pow(Math.max(0, o - 52), 2.1), up = p.age < 27 ? Math.pow(Math.max(0, p.pot - 60), 1.7) * (27 - p.age) * 0.045 : 0;
    return base * (p.age > 32 ? 0.55 : p.age > 29 ? 0.82 : 1) + up;
  },
  tradeScore(L, T, give, get) {              // from the computer team's side: what it gets over what it gives
    const v = ids => ids.map(i => LG.value(L.players[i])).sort((a, b) => b - a).reduce((s, x, i) => s + x * (i ? 0.72 : 1), 0);
    return (v(give) + 1) / (v(get) + 1);
  },
  trade(L, tid, give, get) {
    const A = L.teams[L.my], B = L.teams[tid];
    A.roster = A.roster.filter(i => !give.includes(i)).concat(get); B.roster = B.roster.filter(i => !get.includes(i)).concat(give);
    LG.autoLineup(L, A); LG.trim(L, B);
    LG.note(L, `Trade: ${get.map(i => L.players[i].ln).join(' and ')} in, ${give.map(i => L.players[i] ? L.players[i].ln : '').join(' and ')} out.`);
  },
  movePlayer(L, to) {                        // career: change teams
    const A = L.teams[L.my], B = L.teams[to]; A.roster = A.roster.filter(i => i !== L.me); B.roster.unshift(L.me);
    L.my = to; LG.trim(L, A); LG.trim(L, B); LG.note(L, `You join the ${B.city} ${B.name}.`);
  },
  leaders(L, k, n = 5) {
    const min = Math.max(1, L.day * 0.4);
    return L.teams.flatMap(t => t.roster.map(i => ({ p: L.players[i], t }))).filter(x => x.p.st && x.p.st.gp >= min)
      .map(x => ({ ...x, v: x.p.st[k] / x.p.st.gp })).sort((a, b) => b.v - a.v).slice(0, n);
  },
  matchTeam(L, id) { const T = L.teams[id]; return { id, name: T.name, city: T.city, abbr: T.abbr, c1: T.c1, c2: T.c2, logo: T.logo, kit: T.kit, custom: T.custom, players: LG.roster(L, T).slice(0, 12) }; },
  fixIds(L) { if (!L.scale) { for (const i in L.players) { const p = L.players[i]; p.pot = Math.max(ovr(p), Math.round(clamp(scale(p.pot), 25, 99))); } L.scale = 2; } nextPid = Math.max(nextPid, ...Object.keys(L.players).map(Number)) + 1; }
};
