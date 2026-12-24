'use strict';
/* The playoff bracket: West in red on the left, East in blue on the right, the trophy in the middle.
   Before the playoffs it shows how the bracket would look today. */
const Bracket = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), won = (s, N) => (s && s.wa >= N ? s.a : s && s.wb >= N ? s.b : null);
  /* every slot of the tree, filled in as far as it is known */
  function model(L) {
    const R = rules(L), n = R.rounds.length, N = LG.need(L), rounds = [], proj = !L.po;
    if (L.po) rounds[0] = L.po.rounds[0];
    else {
      rounds[0] = []; for (const c of [0, 1]) {
        const s = LG.standings(L, c).map(t => t.id), pi = L.phase === 'playin' && L.pi; if (pi) { const g = L.pi.g.filter(g => g.c === c), d = g => (g && g.hs !== null ? LG.piwin(g) : null); s[6] = d(g[0]); s[7] = d(g.find(g => g.k === 'C')); }
        for (const [x, y] of R.seeds === 8 ? [[0, 7], [3, 4], [1, 6], [2, 5]] : [[0, 3], [1, 2]]) rounds[0].push({ a: s[x], b: s[y], sa: x + 1, sb: y + 1, wa: 0, wb: 0, g: [], soon: 1 });
      }
    }
    const seed = {}; for (const s of rounds[0]) { seed[s.a] = s.sa; seed[s.b] = s.sb; }
    for (let r = 1; r < n; r++) { const k = 1 << (n - 1 - r); rounds[r] = Array.from({ length: k }, (_, i) => (L.po && L.po.rounds[r] && L.po.rounds[r][i]) || (() => { const p = rounds[r - 1], a = proj ? null : won(p[i * 2], N), b = proj ? null : won(p[i * 2 + 1], N); return { a, b, wa: 0, wb: 0, g: [], soon: 1 }; })()); }
    return { n, N, rounds, proj, seed, champ: L.po && L.po.champ != null ? L.po.champ : null };
  }
  function row(L, M, s, k, r) {
    const id = s[k], w = s['w' + k], o = s[k === 'a' ? 'wb' : 'wa'], sd = r ? M.seed[id] : s['s' + k]; if (id == null) return `<span class="bw no">${r ? '' : `<i>${sd}</i><b>Play-in</b>`}</span>`;
    const T = L.teams[id]; return `<span class="bw ${w >= M.N ? 'win' : o >= M.N ? 'out' : ''} ${id === L.my ? 'me' : ''}" style="--k:${esc(T.c1)}"><i>${sd || ''}</i><canvas data-logo="${id}"></canvas><b>${esc(T.abbr)}</b>${s.soon ? '' : `<u>${w}</u>`}</span>`;
  }
  const said = (L, s) => (s.a == null || s.b == null ? 'Not decided yet' : `${L.teams[s.a].name} ${s.wa}, ${L.teams[s.b].name} ${s.wb}`);
  const cell = (L, M, s, r, i) => { const live = !s.soon && s.wa < M.N && s.wb < M.N; return `<button class="bs ${live ? 'live' : ''} ${s.a === L.my || s.b === L.my ? 'my' : ''}" data-n="${r}.${i}" data-a="series" data-r="${r}" data-i="${i}" aria-label="${esc(said(L, s))}" ${s.g.length ? '' : 'disabled'}>${row(L, M, s, 'a', r)}${row(L, M, s, 'b', r)}</button>`; };
  function html(L) {
    const M = model(L), R = rules(L), n = M.n, side = c => Array.from({ length: n - 1 }, (_, r) => { const h = M.rounds[r].length / 2, l = M.rounds[r].slice(c * h, c * h + h); return `<div class="bc"><h4>${esc(R.rounds[r].replace('Conference ', 'Conf. ').replace('semifinals', 'semis'))}</h4><div>${l.map((s, i) => cell(L, M, s, r, c * h + i)).join('')}</div></div>`; });
    const F = M.rounds[n - 1][0], wk = F.a != null && L.teams[F.a].conf === 1 ? 'a' : F.b != null && L.teams[F.b].conf === 1 ? 'b' : F.a != null ? 'b' : 'a', ek = wk === 'a' ? 'b' : 'a', C = M.champ != null ? L.teams[M.champ] : null;
    const big = (k, c) => { const id = F[k]; if (id == null) return `<span class="bb no ${c}"></span>`; const T = L.teams[id], w = F['w' + k], o = F[k === 'a' ? 'wb' : 'wa']; return `<span class="bb ${c} ${w >= M.N ? 'win' : o >= M.N ? 'out' : ''} ${id === L.my ? 'me' : ''}" style="--k:${esc(T.c1)}"><canvas data-logo="${id}"></canvas><b>${esc(T.abbr)}</b>${F.soon ? '' : `<u>${w}</u>`}</span>`; };
    const nm = c => esc(R.conf[c].replace(' Conference', '').replace('ern', ''));
    return `<div class="bkt n${n} ${C ? 'done' : ''} ${M.proj ? 'proj' : ''}"><svg aria-hidden="true"></svg><h3 class="bx1">${nm(1)}</h3><h3 class="bx0">${nm(0)}</h3>${side(1).join('')}
      <div class="bf"><p>${C ? `${esc(rules(L).year(L.year))} champions` : M.proj ? (L.phase === 'playin' ? 'Play-in week' : 'If the season<br>ended today') : `${esc(rules(L).year(L.year))}<br>playoffs`}</p>${C ? `<strong>${esc(C.name)}</strong>` : ''}<div class="cupw"><canvas data-cup="1"></canvas></div><h4>${esc(R.rounds[n - 1])}</h4><button class="bq ${!F.soon && !C ? 'live' : ''}" data-n="${n - 1}.0" data-a="series" data-r="${n - 1}" data-i="0" aria-label="${esc(said(L, F))}" ${F.g.length ? '' : 'disabled'}>${big(wk, 'w')}${big(ek, 'e')}</button></div>
      ${side(0).reverse().join('')}</div>${playin(L)}`;
  }
  function playin(L) {
    if (!L.pi) return ''; const one = g => { const row = (id, s, o, sd) => (id == null ? '<span class="bw no"></span>' : `<span class="bw ${g.hs !== null ? (s > o ? 'win' : 'out') : ''} ${id === L.my ? 'me' : ''}" style="--k:${esc(L.teams[id].c1)}"><canvas data-logo="${id}"></canvas><b>${esc(L.teams[id].abbr)}</b>${g.hs !== null ? `<u>${s}</u>` : ''}</span>`); return `<div class="pg4"><small>${{ A: '7 seed', B: '9 v 10, loser out', C: '8 seed' }[g.k]}</small>${row(g.h, g.hs, g.as)}${row(g.a, g.as, g.hs)}</div>`; };
    return `<div class="pin"><h4>Play-in</h4>${[1, 0].map(c => { const G = L.pi.g.filter(g => g.c === c), l = ['A', 'B', 'C'].map(k => G.find(g => g.k === k) || { k, h: null, a: null, hs: null }); return `<div class="p${c}">${(c ? l : l.slice().reverse()).map(one).join('')}</div>`; }).join('')}</div>`;
  }
  /* join the series with lines that light up behind whoever goes through */
  function wire(el, L) {
    const b = el.getBoundingClientRect(), svg = el.querySelector('svg'), M = model(L), box = n => { const q = el.querySelector(`[data-n="${n}"]`); if (!q) return null; const r = q.getBoundingClientRect(); return { l: r.left - b.left, r: r.right - b.left, y: r.top + r.height / 2 - b.top }; }, out = [];
    if (!b.width) return; svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
    for (let r = 1; r < M.n; r++) for (let i = 0; i < M.rounds[r].length; i++) for (const j of [0, 1]) {
      const A = box(`${r - 1}.${i * 2 + j}`), B = box(`${r}.${i}`); if (!A || !B) continue; const s = M.rounds[r - 1][i * 2 + j], w = M.proj ? null : won(s, M.N), right = A.l < B.l, x1 = Math.round(right ? A.r : A.l), x2 = Math.round(right ? B.l : B.r), xm = Math.round((x1 + x2) / 2), west = right ? 'w' : 'e', y1 = Math.round(A.y), y2 = Math.round(B.y);
      out.push([w == null ? 0 : w === L.my ? 2 : 1, `<path class="${w == null ? '' : 'lit'} ${west} ${w != null && w === L.my ? 'me' : ''}" style="--d:${(r * 0.22 + 0.1).toFixed(2)}s" pathLength="1" d="M${x1} ${y1}H${xm}V${y2}H${x2}"/>`]);
    }
    svg.innerHTML = out.sort((a, b) => a[0] - b[0]).map(o => o[1]).join('');
  }
  /* the games of one series */
  function games(L, r, i) {
    const M = model(L), s = M.rounds[r] && M.rounds[r][i]; if (!s || s.a == null || s.b == null || !s.g.length) return ''; const A = L.teams[s.a], B = L.teams[s.b], w = won(s, M.N), up = s.wa === s.wb ? `Tied ${s.wa}-${s.wb}` : `${esc(L.teams[s.wa > s.wb ? s.a : s.b].name)} ${w == null ? 'lead' : 'won'} ${Math.max(s.wa, s.wb)}-${Math.min(s.wa, s.wb)}`;
    return `<h2>${esc(rules(L).rounds[r])}</h2><div class="sgh"><canvas data-logo="${A.id}"></canvas><div><b>${esc(A.name)} v ${esc(B.name)}</b><span>${up}</span></div><canvas data-logo="${B.id}"></canvas></div><ol class="sgs">${s.g.map(([h, hs, as], k) => { const pa = h === s.a ? hs : as, pb = h === s.a ? as : hs; return `<li><small>Game ${k + 1}</small><b class="${pa > pb ? 'up' : ''}">${esc(A.abbr)} ${pa}</b><b class="${pb > pa ? 'up' : ''}">${pb} ${esc(B.abbr)}</b><small>at ${esc(L.teams[h].city)}</small></li>`; }).join('')}</ol><div class="row"><button class="go" data-a="close">Done</button></div>`;
  }
  return { model, html, wire, games };
})();
