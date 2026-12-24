'use strict';
/* Card tiers, skill badges, goals for each game, rivalries and the All-Star teams. No DOM in here. */
const EX = {
  /* ---------- player cards ---------- */
  TIER: ['Bronze', 'Silver', 'Gold', 'Diamond'],
  tier: v => (v >= 90 ? 3 : v >= 83 ? 2 : v >= 75 ? 1 : 0),

  /* ---------- skill badges: 0 none, 1 bronze, 2 silver, 3 gold ---------- */
  BADGES: {
    dead: { n: 'Deadeye', d: 'Hands in your face shrink the green less', how: 'Make guarded shots', at: [15, 50, 120], r: p => (p.r.mid + p.r.tre) / 2 },
    range: { n: 'Limitless', d: 'Keeps the green big from way out', how: 'Make threes from deep', at: [8, 28, 70], r: p => p.r.tre },
    ankle: { n: 'Ankle Breaker', d: 'Dribble moves shake more defenders', how: 'Shake defenders', at: [6, 24, 60], r: p => p.r.han },
    poster: { n: 'Posterizer', d: 'Dunk in more traffic', how: 'Make dunks', at: [6, 24, 60], r: p => p.r.fin - Math.max(0, 77 - p.ht) * 2 },
    acro: { n: 'Acrobat', d: 'Tough layups get a bigger green', how: 'Make layups', at: [10, 35, 90], r: p => (p.r.fin + p.r.spd) / 2 },
    pick: { n: 'Pickpocket', d: 'More steals', how: 'Get steals', at: [8, 30, 75], r: p => p.r.stl },
    wall: { n: 'Rim Protector', d: 'More blocks', how: 'Get blocks', at: [5, 20, 50], r: p => p.r.blk },
    clutch: { n: 'Ice Veins', d: 'Bigger green late in close games', how: 'Score late in close games', at: [4, 14, 35], r: p => ovr(p) - 1 },
    heat: { n: 'Heat Check', d: 'Takeover fills faster', how: 'Go into takeover', at: [5, 18, 45], r: p => ovr(p) - 3 }
  },
  /* real players have theirs from their ratings; a career player earns every one */
  lv(p, k) { if (p.bg) return p.bg[k] || 0; const v = EX.BADGES[k].r(p); return v >= 94 ? 3 : v >= 89 ? 2 : v >= 84 ? 1 : 0; },
  has(p) { return Object.keys(EX.BADGES).map(k => [k, EX.lv(p, k)]).filter(b => b[1]).sort((a, b) => b[1] - a[1]); },
  /* count what a career player did; returns the badges that went up */
  earn(p, x, s) {
    p.bg = p.bg || {}; const c = (p.bx = p.bx || {}), add = { dead: x.hard, range: x.deep, ankle: x.ank, poster: x.dunk, acro: x.lay, pick: s.stl, wall: s.blk, clutch: x.clu, heat: x.tko }, up = [];
    for (const k in add) { c[k] = (c[k] || 0) + (add[k] || 0); const l = EX.BADGES[k].at.filter(n => c[k] >= n).length; if (l > (p.bg[k] || 0)) { p.bg[k] = l; up.push([k, l]); } } return up;
  },

  /* ---------- three goals for every game ---------- */
  key(L) { const n = LG.next(L); return n ? `${L.year}.${L.phase}.${L.day}.${n.h}.${n.a}.${n.series ? n.series.g.length : 0}` : ''; },
  goals(L, qlen) {
    const key = EX.key(L); if (!key) return []; if (L.goals && L.goals.key === key && L.goals.q === qlen) return L.goals.list;
    const k = qlen / 120, G = [], N = (v, lo) => Math.max(lo, Math.round(v)), few = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    if (L.mode === 'career') {
      const p = L.players[L.me], i = POS.indexOf(p.pos), st = p.st && p.st.gp > 2 ? LG.avg(p.st) : null, a = st || { pts: 11 * k, reb: [2, 2.5, 3.5, 5, 6][i] * k, ast: [5, 3.5, 2.5, 2, 1.5][i] * k, stl: 1.2 * k, blk: [0.3, 0.4, 0.8, 1.4, 2][i] * k }, up = () => rnd(1, 1.3);
      const pool = [{ k: 'reb', n: N(a.reb * up(), 2), t: n => few(n, 'rebound', 'rebounds') }, { k: 'ast', n: N(a.ast * up(), 2), t: n => few(n, 'assist', 'assists') }, { k: 'stl', n: N(a.stl * up(), 1), t: n => few(n, 'steal', 'steals') }, { k: 'tpm', n: N(2 * k * up(), 1), t: n => few(n, 'three', 'threes') }, { k: 'green', n: N(4 * k * up(), 2), t: n => few(n, 'green release', 'green releases') }, { k: 'fg', n: 50, t: () => 'Shoot 50% on 5 shots or more' }, { k: 'to', n: 1, t: () => 'One turnover or fewer' }];
      if (i > 1) pool.push({ k: 'blk', n: N(a.blk * up(), 1), t: n => few(n, 'block', 'blocks') }); if ((p.ht - 74) * 3.2 + p.r.fin * 0.7 + p.r.spd * 0.25 > 72) pool.push({ k: 'dunk', n: N(1.6 * k * up(), 1), t: n => few(n, 'dunk', 'dunks') });
      G.push({ k: 'pts', n: N(a.pts * up(), 6), t: n => few(n, 'point', 'points') }); while (G.length < 3) { const g = pick(pool.filter(g => !G.some(x => x.k === g.k))); G.push(g); }
    } else {
      const T = L.teams[L.my], star = LG.roster(L, T).slice(0, 5).sort((a, b) => ovr(b) - ovr(a))[0], pool = [{ k: 'win5', n: 5, t: () => 'Win by 5 or more' }, { k: 'hold', n: N(38 * k, 14), t: n => `Hold them under ${n} points` }, { k: 'tpm', n: N(rnd(4, 6) * k, 3), t: n => few(n, 'three', 'threes') + ' as a team' }, { k: 'ast', n: N(rnd(7, 10) * k, 4), t: n => few(n, 'assist', 'assists') + ' as a team' }, { k: 'stl', n: N(rnd(3, 5) * k, 2), t: n => few(n, 'steal', 'steals') + ' as a team' }, { k: 'dunk', n: N(rnd(2.6, 4) * k, 2), t: n => few(n, 'dunk', 'dunks') + ' as a team' }, { k: 'board', n: 1, t: () => 'Win the rebound battle' }, { k: 'green', n: N(rnd(7, 11) * k, 4), t: n => few(n, 'green release', 'green releases') }];
      if (star) G.push({ k: 'star', n: N(rnd(11, 15) * k, 6), id: star.id, t: n => `${n} points from ${star.ln}` }); while (G.length < 3) G.push(pick(pool.filter(g => !G.includes(g))));
    }
    L.goals = { key, q: qlen, list: G.map(g => ({ k: g.k, n: g.n, id: g.id, t: g.t(g.n) })) }; return L.goals.list;
  },
  /* how far along a goal is: v out of n, ok when it is done. `late` ones are only settled by the final buzzer */
  prog(g, m, u, me) {
    const T = m.T[u], O = m.T[1 - u], sum = (X, f) => X.all.reduce((s, e) => s + f(e), 0), e = me != null && T.all.find(e => e.p.id === me), one = f => (e ? f(e) : sum(T, f)), r = (v, n = g.n) => ({ v: Math.min(v, n), n, ok: v >= n });
    switch (g.k) {
      case 'green': return r(one(e => e.cnt.g)); case 'dunk': return r(one(e => e.cnt.dunk)); case 'star': { const s = T.all.find(e => e.p.id === g.id); return r(s ? s.s.pts : 0); }
      case 'fg': { const a = one(e => e.s.fga), b = one(e => e.s.fgm); return { v: b, n: a, ok: a >= 5 && b / a >= 0.5, late: 1, txt: `${b} of ${a}` }; }
      case 'to': { const v = one(e => e.s.to); return { v, n: 1, ok: v <= 1 && (!e || e.s.min > 0), late: 1, txt: `${v} so far` }; }
      case 'win5': { const v = T.score - O.score; return { v, n: 5, ok: v >= 5, late: 1, txt: v > 0 ? `Up ${v}` : v < 0 ? `Down ${-v}` : 'Tied' }; }
      case 'hold': return { v: O.score, n: g.n, ok: O.score < g.n, late: 1, txt: `They have ${O.score}` };
      case 'board': { const a = sum(T, e => e.s.reb), b = sum(O, e => e.s.reb); return { v: a, n: b, ok: a > b, late: 1, txt: `${a} to ${b}` }; }
      default: return r(one(e => e.s[g.k] || 0));
    }
  },

  /* ---------- rivalries ---------- */
  RIV: [['BOS', 'LAL', 'Celtics v Lakers, the classic'], ['BOS', 'PHI', 'Atlantic grudge match'], ['BOS', 'NYK', 'Boston v New York'], ['BOS', 'MIA', 'East heavyweights'], ['NYK', 'BKN', 'Battle of New York'], ['NYK', 'IND', 'Garden bad blood'], ['NYK', 'MIA', 'The old wars'], ['LAL', 'LAC', 'Battle of Los Angeles'], ['LAL', 'GSW', 'California rivals'], ['LAL', 'DEN', 'West grudge match'], ['GSW', 'CLE', 'Four finals in a row'], ['GSW', 'SAC', 'Northern California'], ['GSW', 'MEM', 'No love lost'], ['HOU', 'GSW', 'Playoff scars'], ['CHI', 'DET', 'Bad blood since the 80s'], ['CHI', 'MIL', 'An hour and a half apart'], ['CLE', 'DET', 'Lake Erie rivals'], ['MIL', 'IND', 'Central grudge match'], ['DAL', 'SAS', 'Texas rivals'], ['DAL', 'HOU', 'Texas rivals'], ['HOU', 'SAS', 'Texas rivals'], ['DAL', 'PHX', 'Game 7 history'], ['OKC', 'DAL', 'Red River rivals'], ['OKC', 'DEN', 'Northwest showdown'], ['MIN', 'DEN', 'Northwest showdown'], ['POR', 'LAL', 'West coast grudge'], ['POR', 'OKC', 'Northwest showdown'], ['UTA', 'DEN', 'Rocky Mountain rivals'], ['UTA', 'HOU', 'Old West rivals'], ['ORL', 'MIA', 'Battle of Florida'], ['ATL', 'CHA', 'Southeast rivals'], ['ATL', 'NYK', 'The Garden villain'], ['TOR', 'PHI', 'The bounce'], ['TOR', 'BOS', 'Atlantic rivals'], ['WAS', 'CHA', 'Southeast rivals'], ['WAS', 'CLE', 'Old playoff foes'], ['NOP', 'MEM', 'Southern rivals'], ['PHX', 'LAC', 'Pacific rivals']],
  rival(L, a, b) { const x = L.teams[a].logo, y = L.teams[b].logo, r = EX.RIV.find(r => (r[0] === x && r[1] === y) || (r[0] === y && r[1] === x)); if (r) return r[2]; const o = a === L.my ? b : b === L.my ? a : -1; return L.foes && L.foes.includes(o) ? 'Playoff rematch' : ''; },

  /* ---------- the All-Star teams: twelve from each conference, on form and rating ---------- */
  STAR: ['.....bb.....', '.....bb.....', '....bbbb....', 'bbbbbbbbbbbb', '.bbbbbbbbbb.', '..bbbbbbbb..', '...bbbbbb...', '..bbbbbbbb..', '..bbbbbbbb..', '.bbbb..bbbb.', '.bbb....bbb.', '.b........b.'].join(''),
  KITS: [
    [{ main: '#1746b8', sec: '#ffcf3a', acc: '#ffcf3a', num: '#ffffff', stripe: '#ffcf3a', trim: '#ffcf3a', side: '#0f2f86', hem: '#ffcf3a' }, { main: '#f4f4f8', sec: '#1746b8', acc: '#1746b8', num: '#1746b8', stripe: '#1746b8', trim: '#1746b8', side: '#d8def0', hem: '#1746b8' }, { main: '#14224e', sec: '#59a8ff', acc: '#59a8ff', num: '#ffffff', stripe: '#59a8ff', trim: '#59a8ff', side: '#0c1638', hem: '#59a8ff' }],
    [{ main: '#c81e2c', sec: '#ffcf3a', acc: '#ffcf3a', num: '#ffffff', stripe: '#ffcf3a', trim: '#ffcf3a', side: '#931220', hem: '#ffcf3a' }, { main: '#f4f4f8', sec: '#c81e2c', acc: '#c81e2c', num: '#c81e2c', stripe: '#c81e2c', trim: '#c81e2c', side: '#f0dcde', hem: '#c81e2c' }, { main: '#4a1018', sec: '#ff8a6a', acc: '#ff8a6a', num: '#ffffff', stripe: '#ff8a6a', trim: '#ff8a6a', side: '#340a10', hem: '#ff8a6a' }]
  ],
  form(L, p) { const s = p.st && p.st.gp > 3 ? LG.avg(p.st) : null; return ovr(p) * 1.2 + (s ? (s.pts + s.reb * 1.1 + s.ast * 1.4 + (s.stl + s.blk) * 2) * 0.55 : 0); },
  allStars(L) {
    return [0, 1].map(c => { const all = L.teams.filter(t => t.conf === c).flatMap(t => LG.roster(L, t)).sort((a, b) => EX.form(L, b) - EX.form(L, a)), out = []; for (const pos of POS) { const p = all.find(p => p.pos === pos && !out.includes(p)); if (p) out.push(p); } for (const p of all) if (out.length < 12 && !out.includes(p)) out.push(p); return out; });
  },
  starTeams(L) { const P = EX.allStars(L); return [0, 1].map(c => ({ id: 100 + c, name: c ? 'West' : 'East', city: 'All-Stars', abbr: c ? 'WST' : 'EST', c1: c ? '#c81e2c' : '#1746b8', c2: '#ffcf3a', logo: EX.STAR, custom: 1, kits: EX.KITS[c], players: P[c] })); },
  /* four dunkers and four shooters; the career player is always asked */
  field(L, kind) {
    const all = L.teams.flatMap(t => LG.roster(L, t).slice(0, 10)), v = kind === 'dunk' ? p => p.r.fin * 0.8 + p.r.spd * 0.7 + Math.max(0, p.ht - 75) * 1.5 - p.age * 0.9 : p => p.r.tre * 1.3 + p.r.mid * 0.3, top = all.slice().sort((a, b) => v(b) - v(a)).slice(0, 12), out = [];
    while (out.length < 6 && top.length) { const p = weighted(top, x => 1 / (2 + top.indexOf(x))); top.splice(top.indexOf(p), 1); out.push(p); } return out;
  },
  /* the season stops half-way for All-Star weekend */
  starBreak: L => L.phase === 'regular' && L.teams.length > 12 && L.day >= Math.floor(L.sched.length / 2) && (!L.asw || L.asw.y !== L.year),

  /* ---------- draft night for a new career ---------- */
  lottery(L) { // the weaker the team, the earlier it picks; you land somewhere in the first fourteen
    const T = L.teams.slice().sort((a, b) => LG.strength(L, a) - LG.strength(L, b)).slice(0, 14), order = []; const bag = T.map((t, i) => [t, 15 - i]); while (bag.length) { const x = weighted(bag, b => b[1]); order.push(x[0].id); bag.splice(bag.indexOf(x), 1); }
    const n = weighted([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], i => (i < 4 ? 3 : i < 9 ? 2 : 1)); return { order, n, team: order[n - 1] };
  }
};
