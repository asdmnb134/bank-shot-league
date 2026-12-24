'use strict';
/* Screens, input, saving and the main loop. */
{
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const root = $('#app'), page = $('#page'), modal = $('#modal'), sheet = $('#sheet');
const R = new Renderer($('#cv'));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('bankshot.' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('bankshot.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
const app = { s: 'title', L: null, tab: 'home', set: Object.assign({ qlen: 120, diff: 1, snd: true, seen: false, brk: true, rep: true, intro: true, mus: true, cam: 0 }, store.get('set') || {}), m: null, paused: false, touch: matchMedia('(pointer:coarse)').matches, slow: 0, ff: false, pick: null, watch: false, speed: 1, rp: null, cut: null, mvT: 0, show: null, gw: null, goals: null, two: 0 };
const saveSet = () => store.set('set', app.set);
/* the made-up 12-team league from the first version keeps its own save slots */
const slot = L => (L.teams.length > 12 ? '' : 'old.') + L.mode;
const save = () => { if (app.L && app.L.mode !== 'quick') { store.set(slot(app.L), app.L); store.set('last', app.L.mode); } };
for (const k of ['franchise', 'career']) { const S = store.get(k); if (S && S.teams && S.teams.length === 12 && store.set('old.' + k, S)) try { localStorage.removeItem('bankshot.' + k); } catch (e) { /* nothing to move */ } }
const yr = (L, y = L.year) => rules(L).year(+y), lim = () => rules(app.L);
const f1 = v => (Math.round(v * 10) / 10).toFixed(1), pct = v => Math.round(v * 100) + '%';
const full = p => esc(p.fn + ' ' + p.ln);

/* ---------- small templates ---------- */
const logo = t => `<canvas data-logo="${t.id}"></canvas>`;
const chip = v => `<span class="rt r${v >= 89 ? 5 : v >= 81 ? 4 : v >= 72 ? 3 : v >= 63 ? 2 : 1}">${v}</span>`;
const stars = v => { const n = clamp(Math.round((v - ((app.L || app.quick).teams.length > 12 ? 74.5 : 63)) / ((app.L || app.quick).teams.length > 12 ? 1.2 : 2)) / 2, 0.5, 5); return `<span class="st" role="img" aria-label="${n} of 5 stars"><i style="width:${n * 20}%"></i></span>`; };
const jersey = t => `<span class="seg" role="group" aria-label="Jersey">${[['', 'Auto'], [0, 'White'], [1, 'Main'], [2, 'Alternate']].map(([v, n]) => `<button data-a="wear" data-id="${t.id}" data-v="${v}" aria-pressed="${v === (t.kit ?? '')}">${n}</button>`).join('')}</span>`;
const tm = (t, long) => `<span class="tm">${logo(t)}${esc(long ? t.city + ' ' + t.name : t.name)}</span>`;
const seg = (id, opts, v) => `<span class="seg" role="group" aria-label="${id}">${opts.map(([a, b]) => `<button data-a="set" data-k="${id}" data-v="${a}" aria-pressed="${a === v}">${b}</button>`).join('')}</span>`;
const medal = Screens.medal;
const plink = p => `<button class="pl" data-a="player" data-id="${p.id}">${full(p)}</button>`;
function paint(el) {
  el.querySelectorAll('canvas[data-logo]').forEach(c => { const t = (app.L || app.quick).teams[c.dataset.logo]; drawLogo(c, t.logo, t.c1, t.c2); });
  el.querySelectorAll('canvas[data-pic]').forEach(c => { const L = app.L || app.quick, p = c.dataset.pic === 'new' ? app.me : L.players[c.dataset.pic]; const T = L.teams[c.dataset.team] || L.teams[0]; if (p) { drawBust(c, p, T); c.style.setProperty('--tc', T.c1); } });
  Screens.icons(el);
  app.anim = [...document.querySelectorAll('canvas.strip,canvas[data-star],canvas[data-cup],canvas[data-cap],canvas[data-jump],canvas[data-story],canvas[data-camp]')];
}
function open(html, cls = '') { sheet.className = cls; modal.className = cls && 'arena'; sheet.innerHTML = html; paint(sheet); modal.hidden = false; sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); }
function close() { modal.hidden = true; sheet.innerHTML = ''; app.onclose = null; }
/* how the game is filmed */
const CAMS = [[0, 'Normal'], [1, 'Wide'], [2, 'Close'], [3, 'Behind you']];
const settings = () => `<div class="sets"><span class="set">Quarter ${seg('qlen', [[60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']], app.set.qlen)}</span><span class="set">Level ${seg('diff', LEVELS, app.set.diff)}</span><span class="set">Camera ${seg('cam', CAMS, app.set.cam)}</span>${[['snd', 'Sound'], ['mus', 'Menu music'], ['intro', 'Line-up intros'], ['brk', 'Breaks'], ['rep', 'Replays']].map(([k, n]) => `<span class="set">${n} ${seg(k, [[true, 'On'], [false, 'Off']], app.set[k])}</span>`).join('')}</div>`;

/* ---------- screens ---------- */
function go(s) { if (s !== 'match') Mus.play('menu', 0.34); app.s = s; root.dataset.s = s; root.classList.toggle('touch', app.touch); if (s !== 'match') { page.scrollTop = 0; scrollTo(0, 0); } render(); fit(); }
function render() {
  app.anim = []; const v = { title: vTitle, pick: vPick, hub: vHub, star: vStar, night: vNight, yard: () => YD.view(), camp: () => CU.view() }[app.s]; if (!v) return;
  const keep = document.activeElement && document.activeElement.dataset ? [document.activeElement.dataset.a, document.activeElement.dataset.v, document.activeElement.dataset.id, document.activeElement.dataset.k] : null, sc = scrollY;
  page.innerHTML = v(); paint(page); scrollTo(0, sc); wires();
  if (keep && keep[0]) { const b = [...page.querySelectorAll(`[data-a="${keep[0]}"]`)].find(x => x.tagName !== 'SECTION' && x.dataset.v === keep[1] && x.dataset.id === keep[2] && x.dataset.k === keep[3]); if (b) b.focus({ preventScroll: true }); }
}
const wires = () => { if (app.L) document.querySelectorAll('.bkt').forEach(b => Bracket.wire(b, app.L)); };
/* a full-screen sweep in team colours that hides the change from one screen to the next */
const SWEEP = { mode: 1, newgame: 1, home: 1, begin: 1, again: 1, play: 1, tohub: 1, oldsave: 1, load2: 1, star: 1, stargo: 1, off: 1, newseason: 1, night: 1, nightdone: 1, yard: 1, ystart: 1, yagain: 1, rematch: 1, chteams: 1, ychange: 1, yleave: 1, gymme: 1, camp: 1, campgo: 1 };
function sweepTo(f) {
  const w = $('#sw'), T = app.L ? app.L.teams[app.L.my] : app.s === 'pick' && app.pick && app.pick.a != null ? app.quick.teams[app.pick.a] : app.feat ? app.feat.T : app.quick.teams[0]; if (app.sw) return;
  app.sw = true; w.style.setProperty('--w1', T.c2); w.style.setProperty('--w2', '#0a0c1e'); w.style.setProperty('--w3', T.c1); drawLogo(w.querySelector('canvas'), T.logo, T.c1, T.c2); w.hidden = false; w.className = ''; void w.offsetWidth; w.className = 'go'; Snd.play('whoosh');
  setTimeout(() => { app.sw = false; f(); }, 300); clearTimeout(app.swt); app.swt = setTimeout(() => { w.hidden = true; }, 800);
}

/* ---------- small living pictures: the starting five, your player, the star on the main menu ---------- */
const best = (L, T) => LG.roster(L, T).slice().sort((a, b) => ovr(b) - ovr(a));
/* pick the next star for the main menu: one of the thirty best, never the same one twice in a row */
function nextStar() { const L = app.quick, all = L.teams.flatMap(T => LG.roster(L, T).map(p => ({ p, T }))).sort((a, b) => ovr(b.p) - ovr(a.p)).slice(0, 30); app.feat = pick(all.filter(x => !app.feat || (x.p.id !== app.feat.p.id && x.T !== app.feat.T))); app.fmix = null; }
const SUIT = { build: 'M', num: null, kit: { main: '#2f3a5e', sec: '#f2f2f7', acc: '#2f3a5e', shorts: '#2f3a5e', trim: '#f2f2f7' }, look: { skin: SKINS[1], hair: '#8a8a98', style: 'part', beard: 'stubble', gear: 'glasses', armL: '#2f3a5e', armR: '#2f3a5e', long: true, shoe: '#2a2030', sock: '#2f3a5e' } };
const shade = (B, x, y, rx, ry) => { for (let j = -Math.ceil(ry); j <= ry; j++) for (let i = -Math.ceil(rx); i <= rx; i++) if ((i / rx) ** 2 + (j / ry) ** 2 <= 1) B.px[(y + j) * B.w + x + i] = 0x70160808; };
const pix = (c, w, h) => { if (!c._b || c.width !== w) { c.width = w; c.height = h; c._g = c.getContext('2d'); c._im = c._g.createImageData(w, h); c._b = new Art.Buf(1, 1); Object.assign(c._b, { w, h, px: new Uint32Array(c._im.data.buffer) }); } c._b.px.fill(0); return c._b; };
/* who stands in the light on the main menu depends on the choice under the pointer */
function starring(c, t) {
  const k = app.mix || 'star', F = app.feat, B = pix(c, 72, 72); if (!F) return; if (c.parentNode) c.parentNode.classList.toggle('tall', k === 'all'); const key = k + F.p.id + F.T.id;
  if (app.fmix !== key) { app.fmix = key; const kit = (T, i) => teamKits(T)[i]; app.cast = k === 'gm' ? [new Art.Actor(SUIT)] : k === 'coach' ? [new Art.Actor(CU.COACH)] : k === 'duo' ? [actorOf(F.p, kit(F.T, 0)), (() => { const o = app.quick.teams[(F.T.id + 7) % app.quick.teams.length]; return actorOf(best(app.quick, o)[0], kitsFor(F.T, o)[1]); })()] : k === 'all' ? [actorOf(F.p, EX.KITS[F.T.conf][0])] : [actorOf(F.p, kit(F.T, 0))]; }
  const n = app.cast.length; app.cast.forEach((a, i) => {
    const x = n > 1 ? 20 + i * 32 : 36, S = n > 1 ? (i ? ['def'] : ['drib', 'drib', 'cross']) : k === 'gm' ? ['clap'] : k === 'coach' ? ['drib', 'cross', 'drib', 'spin', 'clap'] : k === 'all' ? ['trophy'] : k === 'me' ? ['flex', 'intro', 'fist'] : ['drib', 'drib', 'cross', 'drib', 'flex', 'drib', 'spin', 'drib', 'intro'], an = S[Math.floor(t / 1.9) % S.length], sp = { drib: 13, cross: 9, spin: 8, trophy: 5, clap: 6, flex: 5, intro: 5, def: 6, fist: 6 }[an] || 6, f = Math.floor((t % 1.9) * sp + (an === 'drib' ? t * 0 : 0)) % Art.actN(an), d = n > 1 ? (i ? 6 : 2) : 1;
    shade(B, x, 66, 12, 3.4); B.blit(a.frame(an, f, d, false, /drib|cross|spin/.test(an)), x, 66);
    if (k === 'all') { const q = Art.prop('trophy', 0, { 50: '#f2c14a', 51: '#b07c1c', 52: '#5a3a2a' }), up = [0, 1, 2, 1][f % 4]; B.blit({ w: q.w, h: q.h, x: -(q.w >> 1), y: -q.h, px: q.px }, x, 66 - 33 - up); }
  });
  c._g.putImageData(c._im, 0, 0);
}
function animate(t) {
  if (!app.anim || !app.anim.length || t - (app.at || 0) < 0.06) return; app.at = t; const L = app.L || app.quick, q = calm ? 0 : t;
  if (app.s === 'title' && !calm) { if (!app.next) app.next = t + 8; if (t > app.next && modal.hidden && !(app.mix && app.mix !== 'star') && !document.hidden) { app.next = t + 8; nextStar(); const s = page.querySelector('.sc'); if (s) { s.outerHTML = showcase(); paint(page); } } }
  for (const c of app.anim) {
    if (!c.isConnected || !c.clientWidth) continue; if (c.dataset.cup) { Screens.cup(c, calm ? 9 : t); continue; } if (c.dataset.star) { starring(c, q); continue; } if (c.dataset.cap) { capping(c, q); continue; } if (c.dataset.jump) { YD.jump(c, t); continue; } if (c.dataset.story) { SY.draw(c, t); continue; } if (c.dataset.camp) { CU.draw(c, t); continue; }
    const T = L.teams[c.dataset.team], list = c.dataset.strip === 'five' ? LG.roster(L, T).slice(0, 5) : [c.dataset.strip === 'new' ? app.me : L.players[c.dataset.strip]]; if (T && list[0]) drawStrip(c, list, T, q, c.dataset.strip === 'new' ? 4 : 3);
  }
}

/* ---------- main menu ---------- */
const onCol = c => (luma(c) > 150 ? '#0a0c1e' : '#ffffff'), tcol = T => `--m:${esc(T.c1)};--n:${onCol(T.c1)};--a:${esc(luma(T.c1) > 215 && luma(T.c2) > 215 ? '#0a0c1e' : T.c2)};--f:${onCol(T.c2)}`;
const showcase = () => { const F = app.feat; return `<div class="sc" style="${tcol(F.T)}" aria-hidden="true"><i></i><canvas class="scl" data-logo="${F.T.id}"></canvas><canvas class="scp" data-star="1"></canvas><div class="scn"><span>${esc(F.p.fn)}</span><strong class="${F.p.ln.length > 11 ? 'lg' : ''}">${esc(F.p.ln)}</strong><small>${esc(F.T.city)} ${esc(F.T.name)}</small></div></div>`; };
function vTitle() {
  if (!app.feat) nextStar();
  const sum = k => { const L = store.get(k); try { return L ? { t: `${esc(L.teams[L.my].name)}, ${+L.teams[L.my].w}-${+L.teams[L.my].l}`, id: +L.my, m: L.mode, n: L.mode === 'career' && L.players[L.me] ? esc(L.players[L.me].ln) : '' } : null; } catch (e) { return null; } };
  const F = sum('franchise'), C = sum('career'), O = ['franchise', 'career'].map(k => [k, sum('old.' + k)]).filter(x => x[1]), last = store.get('last'), now = (last === 'career' ? C || F : F || C);
  const it = (a, v, f, n, d, x = '') => `<button class="mb" data-a="${a}" data-v="${v}" data-f="${f}" ${x}><strong>${n}</strong><span>${d}</span></button>`;
  return `<div class="ttl"><div class="mm">
    ${now ? `<button class="mb main" data-a="mode" data-v="${now.m}" data-f="${now.m === 'career' ? 'me' : 'gm'}" data-first><strong>Continue</strong><span>${now.m === 'career' && now.n ? `${now.n}, ` : ''}${now.t}</span></button>` : ''}
    ${it('mode', 'quick', 'star', 'Play now', 'Any two NBA teams', now ? '' : 'data-first')}
    <div class="mb2">${it('camp', '', 'coach', 'Learn to play', 'Lessons with a coach')}${it('yard', 'gym', 'star', 'Practice gym', 'Work on your green')}</div>
    <div class="mb2">${it('mode', 'quick', 'duo', '2-4 players', 'Keyboard and controllers', 'data-two="1"')}${it('yard', 'street', 'duo', 'Street court', '1 on 1 up to 3 on 3')}</div>
    ${it('star', '', 'all', 'All-Star weekend', 'Dunk contest, threes and the game')}
    ${it('mode', 'franchise', 'gm', 'Franchise', F && now !== F ? F.t : F ? 'Run an NBA team' : 'Run an NBA team')}
    ${it('mode', 'career', 'me', 'Career', C && now !== C ? `${C.n}, ${C.t}` : 'Create a player, get drafted')}</div></div>${showcase()}
    <footer class="mf"><div><button data-a="settings">Settings</button><button data-a="how">How to play</button><button data-a="logos">Team logos</button><button data-a="load">Load a save code</button>${O.map(([k, t]) => `<button data-a="oldsave" data-v="${k}">Old league ${k}</button>`).join('')}</div>
    <p>2026-27 teams, rosters and jerseys as of ${ROSTER_DATE}. A fan-made game, not connected to the NBA or its teams.</p></footer>`;
}

/* ---------- picking teams ---------- */
/* overall, offense and defense for all thirty, spread so the best and worst are easy to tell apart */
function rates(L) {
  if (app.rt && app.rt.L === L && app.rt.k === (L.day || 0) + '.' + L.year) return app.rt.v; const w = [1.3, 1.3, 1.2, 1.1, 1.1, 0.6, 0.5, 0.4];
  const raw = L.teams.map(T => { const k = LG.roster(L, T).slice(0, 8), W = w.slice(0, k.length).reduce((a, b) => a + b, 0), av = f => k.reduce((s, p, i) => s + f(p.r) * w[i], 0) / W; return [LG.strength(L, T), av(r => r.fin + r.mid + r.tre + r.han + r.pas), av(r => r.def * 2 + r.stl + r.blk + r.reb)]; }), lo = [0, 1, 2].map(i => Math.min(...raw.map(r => r[i]))), hi = [0, 1, 2].map(i => Math.max(...raw.map(r => r[i])));
  const v = raw.map(r => r.map((x, i) => Math.round(72 + (x - lo[i]) / Math.max(0.01, hi[i] - lo[i]) * 25))); app.rt = { L, v, k: (L.day || 0) + '.' + L.year }; return v;
}
const faceRow = (L, T, n = 3) => `<ul class="tp3">${best(L, T).slice(0, n).map(p => `<li><canvas data-pic="${p.id}" data-team="${T.id}"></canvas><span>${esc(p.fn[0])}. ${esc(p.ln)}</span>${chip(ovr(p))}</li>`).join('')}</ul>`;
const rtRow = v => `<div class="rts">${[['Overall', v[0]], ['Offense', v[1]], ['Defense', v[2]]].map(([n, x]) => `<div><b>${x}</b><span>${n}</span><s><i style="width:${clamp((x - 60) * 2.6, 8, 100)}%"></i></s></div>`).join('')}</div>`;
function teamPanel(L, id, side, tag, on) {
  if (id == null) return `<section class="tpn ${side} none ${on ? 'on' : ''}" data-a="side" data-v="${side}"><button class="tpt" data-a="side" data-v="${side}">${tag}</button><p>Pick a team below</p></section>`;
  const T = L.teams[id]; return `<section class="tpn ${side} ${on ? 'on' : ''}" data-a="side" data-v="${side}" style="${tcol(T)}"><button class="tpt" data-a="side" data-v="${side}">${tag}</button><canvas class="tpl" data-logo="${id}"></canvas><div class="tpd"><h3><small>${esc(T.city)}</small>${esc(T.name)}</h3>${rtRow(rates(L)[id])}</div>${faceRow(L, T)}<div class="tpj">Jersey ${jersey(T)}</div></section>`;
}
const pseg = (k, o, v) => `<span class="seg" role="group">${o.map(([a, b]) => `<button data-a="pset" data-k="${k}" data-v="${a}" aria-pressed="${a === v}">${b}</button>`).join('')}</span>`;
const lgrid = (L, on) => `<div class="lgrid">${[1, 0].map(c => `<div><h4>${esc(rules(L).conf[c].replace('ern Conference', ''))}</h4>${L.teams.filter(t => t.conf === c).map(t => `<button data-a="pickt" data-v="${t.id}" aria-pressed="${on.includes(t.id)}" class="${on.indexOf(t.id) === 1 ? 'p2' : ''}" style="--k:${esc(t.c1)}" aria-label="${esc(t.city + ' ' + t.name)}">${logo(t)}<span>${esc(t.abbr)}</span></button>`).join('')}</div>`).join('')}</div>`;
/* floors for a single game: the usual ones, then the themed ones */
const CRT = [[0, 'Arena'], [1, 'Playoffs'], [2, 'Finals'], [3, 'City'], [4, 'Christmas'], [5, 'Throwback']], crtOf = v => (v > 2 ? { stage: 0, theme: ['city', 'xmas', 'retro'][v - 3] } : { stage: v || 0 });
function vPick() {
  const L = app.quick, k = app.pick; if (k.mode === 'career') return vMake();
  if (k.mode === 'quick') {
    const two = k.two || 0, tagA = two === 1 ? 'Player 1' : two === 4 ? 'Players 1 and 2' : 'Your team', tagB = two === 1 ? 'Player 2' : two === 4 ? 'Players 3 and 4' : 'Opponent', H = two ? YD.held(two === 4 ? 4 : 2) : null, ready = k.a != null && k.b != null, hold = !ready || (H && H.no);
    return `<div class="pk"><header class="pkh"><button data-a="home">Back</button><h2>${two === 4 ? 'Four players' : two ? 'Two players' : 'Play now'}</h2>${app.touch && !Input.pads ? '' : pseg('two', [[0, '1 player'], [1, '2, against each other'], [2, '2, same team'], [4, '4 players']], two)}</header>
      <div class="vsb">${teamPanel(L, k.a, 'a', tagA, k.side !== 'b')}<i class="vsv">vs</i>${teamPanel(L, k.b, 'b', tagB, k.side === 'b')}</div>
      ${lgrid(L, [k.a, k.b])}
      <div class="pko"><span class="set">Floor ${pseg('crt', CRT, k.crt || 0)}</span><span class="set">Level ${seg('diff', LEVELS, app.set.diff)}</span><span class="set">Quarter ${seg('qlen', [[60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']], app.set.qlen)}</span><span class="set">Camera ${seg('cam', CAMS, app.set.cam)}</span><span class="set">Crazy mode ${pseg('crazy', [[1, 'On'], [0, 'Off']], k.crazy || 0)}</span></div>
      <footer class="pkf"><span class="note ysm">${H ? H.t : k.crazy ? 'Big heads, a giant ball and low gravity.' : ''}</span><button data-a="rand">Random teams</button>${two ? '' : `<button data-a="begin" data-w="1" ${ready ? '' : 'disabled'}>Watch it live</button>`}<button class="go" data-a="begin" data-first ${hold ? 'disabled' : ''}>Tip off</button></footer></div>`;
  }
  return `<div class="pk one"><header class="pkh"><button data-a="home">Back</button><h2>Pick your franchise</h2></header>
    <div class="vsb">${teamPanel(L, k.a, 'a', 'Your franchise', true)}${k.a == null ? '' : `<div class="cards">${best(L, L.teams[k.a]).slice(0, 5).map(p => card(p, L.teams[k.a], { off: 1 })).join('')}</div>`}</div>${lgrid(L, [k.a])}
    <footer class="pkf"><span class="set">Season ${pseg('games', [[29, '29 games'], [58, '58 games'], [82, '82 games']], k.games || 29)}</span><span class="note">Playoff series are best of ${{ 29: 'three', 58: 'five', 82: 'seven' }[k.games || 29]}.</span><button class="go" data-a="begin" data-first ${k.a == null ? 'disabled' : ''}>Start the season</button></footer></div>`;
}

const ARCH = [
  { n: 'Floor general', pos: 'PG', d: 'Handles and passing first.', up: { han: 9, pas: 9, spd: 5, reb: -5, blk: -6 } },
  { n: 'Sharpshooter', pos: 'SG', d: 'Deadly from outside, light on defense.', up: { tre: 12, mid: 9, fin: -7, def: -3 } },
  { n: 'Slasher', pos: 'SG', d: 'Quick, bouncy and always at the rim.', up: { fin: 13, spd: 8, han: 3, tre: -9 }, ht: 78 },
  { n: 'Two-way wing', pos: 'SF', d: 'Guards anyone and does a bit of everything.', up: { def: 10, stl: 9, fin: 3, pas: -4 } },
  { n: 'Stretch big', pos: 'PF', d: 'Big man with a jumper.', up: { tre: 13, mid: 8, reb: -3, fin: -5 } },
  { n: 'Rim protector', pos: 'C', d: 'Blocks, boards and dunks.', up: { blk: 9, reb: 7, fin: 4, mid: -8, tre: -8 } }
];
function makeMe(i, old) {
  const a = ARCH[i], p = genPlayer(a.pos, 64, 20, 95);
  for (const k of RK) p.r[k] = Math.round(clamp(64 + OFF[a.pos][k] + (a.up[k] || 0), 25, 90));
  if (a.ht) p.ht = a.ht;
  if (old) { p.fn = old.fn; p.ln = old.ln; p.n = old.n; p.look = old.look; }
  p.bg = {}; p.bx = {}; return p;
}
/* create a player: who they are on the left, what they can do on the right */
/* your own jump shot: six to choose from, with the real timing of the meter */
const shotRow = (p, T, mk) => { const f = Style.form(p); return `<div class="jsh"><canvas data-jump="${mk ? 'new' : p.id}" data-team="${T.id}" aria-hidden="true"></canvas><div><h3>Jump shot</h3><div class="jsb">${Style.FK.map(k => `<button data-a="jform" data-v="${k}" ${mk ? 'data-k="new"' : ''} aria-pressed="${k === f.k}">${Style.FORMS[k].n}</button>`).join('')}</div><p class="note">${esc(f.t)}</p></div></div>`; };
function vMake() {
  const L = app.quick, k = app.pick, p = app.me, T = L.teams[k.a ?? 0], own = k.how === 'team';
  return `<div class="pk mk"><header class="pkh"><button data-a="home">Back</button><h2>Create your player</h2></header>
    <div class="mkg"><section class="mkl" style="${tcol(T)}"><canvas class="strip" data-strip="new" data-team="${T.id}"></canvas><div class="lks">${[['s', 'Skin tone'], ['h', 'Hair style'], ['hc', 'Hair colour'], ['b', 'Beard'], ['hb', 'Headband'], ['g', 'Glasses'], ['sl', 'Sleeve'], ['sh', 'Shoes']].map(([a, b]) => `<button data-a="look" data-k="${a}">${b}</button>`).join('')}</div>
      <div class="form"><label>First name<input id="cfn" maxlength="14" value="${esc(p.fn)}"></label><label>Last name<input id="cln" maxlength="16" value="${esc(p.ln)}"></label><label>Number<input id="cnum" type="number" min="0" max="99" value="${p.n}"></label></div></section>
      <section class="mkr"><h3>Playing style</h3><div class="ars">${ARCH.map((a, i) => `<button data-a="arch" data-v="${i}" aria-pressed="${i === k.arch}"><b>${a.n}</b><i>${a.pos}</i><span>${a.d}</span></button>`).join('')}</div>${ratings(p)}${shotRow(p, T, 1)}</section></div>
    <h3 class="mkh">How do you get to the NBA?</h3><div class="hows"><button data-a="pset" data-k="how" data-v="draft" aria-pressed="${!own}"><b>Draft night</b><span>Hear your name called. The draft decides your team.</span></button><button data-a="pset" data-k="how" data-v="team" aria-pressed="${own}"><b>Choose a team</b><span>Join any of the thirty right away.</span></button></div>
    ${own ? lgrid(L, [k.a]) : ''}
    <footer class="pkf"><span class="set">Season ${pseg('games', [[29, '29 games'], [58, '58 games'], [82, '82 games']], k.games || 29)}</span><span class="note">${esc(p.pos)}, ${fmtHt(p.ht)}, rated ${ovr(p)} to start.</span><button class="go" data-a="${own ? 'begin' : 'night'}" data-first ${own && k.a == null ? 'disabled' : ''}>${own ? 'Start your career' : 'Go to draft night'}</button></footer></div>`;
}

/* ---------- player cards: bronze, silver, gold and diamond frames ---------- */
const card = (p, T, o = {}) => { const v = ovr(p), t = EX.tier(v), b = EX.has(p).slice(0, 4), inn = `<span class="cr"><b>${v}</b><i>${o.pos || p.pos}</i></span><canvas data-pic="${p.id}" data-team="${T ? T.id : 0}"></canvas><strong class="${p.ln.length > 9 ? 'sm' : ''}">${esc(p.ln)}</strong><span class="cb">${b.map(([k, l]) => medal(k, l)).join('')}</span>`, at = `class="pcd t${t} ${o.big ? 'big' : ''} ${p.id === (app.L && app.L.me) ? 'you' : ''}" style="--k:${T ? esc(T.c1) : '#33458f'}" aria-label="${full(p)}, ${EX.TIER[t]} card, rated ${v}"`; return o.off ? `<div ${at} role="img">${inn}</div>` : `<button ${at} data-a="player" data-id="${p.id}">${inn}</button>`; };
const badges = (p, own) => { const l = own ? Object.keys(EX.BADGES).map(k => [k, EX.lv(p, k)]) : EX.has(p); return l.length ? `<ul class="bgs">${l.map(([k, v]) => { const B = EX.BADGES[k], c = own && p.bx ? p.bx[k] || 0 : 0, nx = B.at[v]; return `<li class="${v ? '' : 'none'}">${medal(k, v)}<div><b>${B.n}</b><span>${own && v < 3 ? `${B.how}: ${c} of ${nx}` : B.d}</span>${own && v < 3 ? `<s><i style="width:${Math.min(100, c / nx * 100)}%"></i></s>` : ''}</div></li>`; }).join('')}</ul>` : ''; };
const mug = (p, T) => `<span class="mug"><canvas data-pic="${p.id}" data-team="${T ? T.id : 0}"></canvas>${plink(p)}</span>`;

/* ---------- hub ---------- */
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const TABS = { franchise: [['home', 'Home'], ['roster', 'Roster'], ['stand', 'Standings'], ['po', 'Playoffs'], ['moves', 'Trades'], ['stats', 'Stats'], ['hist', 'History']], career: [['home', 'Home'], ['me', 'My player'], ['roster', 'Team'], ['stand', 'Standings'], ['po', 'Playoffs'], ['stats', 'Stats'], ['hist', 'History']] };
function vHub() {
  const L = app.L, T = L.teams[L.my], C = L.mode === 'career', me = C ? L.players[L.me] : null, sd = LG.standings(L, T.conf).findIndex(t => t.id === L.my) + 1, cf = rules(L).conf[T.conf].replace('ern Conference', '');
  return `<header class="hh" style="${tcol(T)}"><div class="hhi"><canvas class="hhl" data-logo="${T.id}"></canvas><div class="hht"><span>${C ? `${esc(T.city)} ${esc(T.name)}, number ${me.n}` : esc(T.city)}</span><h2>${C ? full(me) : esc(T.name)}</h2><ul><li><b>${T.w}-${T.l}</b>${yr(L)}</li><li><b>${ord(sd)}</b>${T.w + T.l ? `in the ${esc(cf)}` : esc(cf)}</li>${C ? `<li><b>${ovr(me)}</b>rated</li>` : ''}<li class="${L.tp ? 'gd' : ''}"><b>${L.tp}</b>training ${L.tp === 1 ? 'point' : 'points'}</li></ul></div><canvas class="strip" data-strip="${C ? me.id : 'five'}" data-team="${T.id}"></canvas><button class="hhm" data-a="menu">Menu</button></div></header>
    <nav class="hn"><div>${TABS[L.mode].map(([k, n]) => `<button data-a="tab" data-v="${k}" ${app.tab === k ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</div></nav>
    <div class="wrap">${({ home: tHome, roster: tRoster, stand: tStand, po: tPo, moves: tMoves, stats: tStats, hist: tHist, me: tMe })[app.tab]()}</div>`;
}

const fixr = T => { const n = T.roster.length - lim().max, k = LG.roster(app.L, T).sort((a, b) => ovr(a) - ovr(b)); return `<div class="row" style="margin:10px 0"><button data-a="fixr">${n > 0 ? `Release ${k.slice(0, n).map(p => esc(p.ln)).join(' and ')}` : 'Sign the best free agents'}</button><button data-a="tab" data-v="${n > 0 ? 'roster' : 'moves'}">Choose myself</button></div>`; };
/* the next game, dressed like the scoreboard */
function nextGame(L, n) {
  const T = L.teams[L.my], H = L.teams[n.h], A = L.teams[n.a], bad = T.roster.length < lim().min || T.roster.length > lim().max, rv = EX.rival(L, n.h, n.a), v = L.teams.length > 12 ? rates(L) : null, G = EX.goals(L, app.set.qlen);
  const side = (t, c) => `<div class="ngs ${c}" style="${tcol(t)}"><canvas data-logo="${t.id}"></canvas><div><b>${esc(t.name)}</b><span>${t.w}-${t.l}${v ? `, rated ${v[t.id][0]}` : ''}</span></div></div>`;
  return `<section class="ng"><h3>${esc(n.label)}${rv ? `<em>Rivalry: ${esc(rv)}</em>` : ''}</h3><div class="ngt">${side(A, 'aw')}<i>at</i>${side(H, 'hm')}</div>${bad ? `<div class="pad"><p class="note">You need ${lim().min} to ${lim().max} players to play. You have ${T.roster.length}.</p>${fixr(T)}</div>` : ''}
    <div class="ngb"><div class="mis"><button class="mi main" data-a="play" data-first ${bad ? 'disabled' : ''}>Play</button><button class="mi" data-a="play" data-w="1" ${bad ? 'disabled' : ''}>Watch it live</button><button class="mi" data-a="simd" ${bad ? 'disabled' : ''}>Simulate it</button>${L.phase === 'regular' ? `<button class="mi" data-a="simw" ${bad ? 'disabled' : ''}>Simulate 5</button><button class="mi" data-a="sims" ${bad ? 'disabled' : ''}>To the playoffs</button>` : ''}</div>
      <div class="ngr"><h4>Goals for this game</h4><ul class="gls">${G.map(g => `<li><i aria-hidden="true"></i>${esc(g.t)}<b>+1</b></li>`).join('')}${L.mode === 'career' && Story.promise(L) ? `<li class="pro"><i aria-hidden="true"></i>${esc(Story.promise(L))}</li>` : ''}</ul><p class="note">${real(H) ? `${esc(ARENA[H.logo])}. ` : ''}Each goal earns a training point when you play.</p><div class="set">Your jersey ${jersey(T)}</div></div></div></section>`;
}
const starCard = L => (EX.starBreak(L) ? `<section class="asw"><canvas data-logo="${L.my}" hidden></canvas><div><h3>All-Star weekend</h3><p>The season stops for the dunk contest, the three-point contest and the All-Star game.</p></div><div class="row"><button class="go" data-a="star">Go to All-Star weekend</button><button data-a="starskip">Skip it</button></div></section>` : '');
function tHome() {
  const L = app.L, T = L.teams[L.my]; let main = '', wide = '';
  if (L.phase === 'regular' || L.phase === 'playoffs' || L.phase === 'playin') {
    const n = LG.next(L);
    if (n) main = starCard(L) + nextGame(L, n);
    else main = `<div class="card"><h3>${L.phase === 'playoffs' && L.po.rounds[0].some(s => s.a === L.my || s.b === L.my) ? 'Knocked out' : 'Season over for you'}</h3><p>The rest of the playoffs go on without the ${esc(T.name)}.</p><div class="row" style="margin-top:12px"><button class="go" data-a="simp" data-first>Finish the playoffs</button></div></div>`;
    if (L.phase === 'playoffs' || L.phase === 'playin') wide = `<div class="wide">${Bracket.html(L)}</div>`;
  } else if (L.phase === 'awards') {
    const h = L.hist[0], aw = (t, x) => (x ? `<li><canvas data-pic="${x.id}" data-team="${(LG.teamOf(L, x.id) || L.teams[0]).id}"></canvas><div><small>${t}</small><b>${esc(x.n)}</b><span>${esc(x.t)}, ${f1(x.l.pts)} pts, ${f1(x.l.reb)} reb, ${f1(x.l.ast)} ast</span></div></li>` : '');
    main = `<div class="card"><h3>${h.won ? 'You are champions!' : `The ${esc(L.teams[h.champ].name)} win the title`}</h3><ul class="aws">${aw('Finals MVP', h.fmvp)}${aw('Player of the year', h.mvp)}${aw('Best defender', h.dpoy)}</ul><div class="row"><button class="go" data-a="off" data-first>${L.mode === 'career' ? 'Go to the off-season' : 'Go to the draft'}</button></div></div>`; wide = `<div class="wide">${Bracket.html(L)}</div>`;
  } else if (L.phase === 'draft') return vDraft();
  else if (L.phase === 'ready') {
    const bad = L.mode !== 'career' && (T.roster.length < lim().min || T.roster.length > lim().max);
    main = `<div class="card"><h3>Off-season</h3>${L.moves.length ? `<ul class="news">${L.moves.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : '<p>A quiet summer. Nobody changed much.</p>'}
      ${bad ? `<p class="note" style="margin-top:10px">You have ${T.roster.length} players. Release or sign players until you have ${lim().min} to ${lim().max}.</p>${fixr(T)}` : ''}
      <div class="row" style="margin-top:14px"><button class="go" data-a="newseason" data-first ${bad ? 'disabled' : ''}>Start ${L.teams.length > 12 ? `the ${yr(L, L.year + 1)} season` : `season ${L.year + 1}`}</button>${L.mode === 'career' ? '<button data-a="askmove">Change teams</button>' : ''}</div></div>`;
  }
  const five = `<div class="card flat"><h3>Starting five</h3><div class="cards">${LG.roster(L, T).slice(0, 5).map((p, i) => card(p, T, { pos: POS[i] })).join('')}</div></div>`, po = !!wide;
  return `${SY.card(L)}${po ? `<div class="cols">${main ? `<div>${main}</div>` : ''}<div class="card"><h3>News</h3><ul class="news">${L.news.slice(0, 7).map(n => `<li>${esc(n.t)}</li>`).join('')}</ul></div></div>${wide}${five}` : `<div class="cols"><div>${main}${L.phase === 'regular' ? upcoming() : ''}</div><div><div class="card"><h3>${rules(L).conf[T.conf]}</h3>${stable(LG.standings(L, T.conf), true)}</div></div></div>${five}<div class="card"><h3>News</h3><ul class="news two2">${L.news.slice(0, 8).map(n => `<li>${esc(n.t)}</li>`).join('')}</ul></div>`}`;
}
function upcoming() {
  const L = app.L, a = Math.max(0, Math.min(L.day - 2, L.sched.length - 7));
  return `<ol class="up" aria-label="Schedule">${L.sched.slice(a, a + 7).map((d, i) => { const g = d.find(g => g.h === L.my || g.a === L.my); if (!g) return ''; const home = g.h === L.my, my = home ? g.hs : g.as, op = home ? g.as : g.hs, t = L.teams[home ? g.a : g.h], dn = g.hs !== null; return `<li class="${a + i === L.day ? 'now' : dn ? (my > op ? 'w' : 'l') : ''}"><small>Game ${a + i + 1}</small>${logo(t)}<b>${dn ? `${my > op ? 'W' : 'L'} ${my}-${op}` : `${home ? 'v' : 'at'} ${esc(t.abbr)}`}</b></li>`; }).join('')}</ol>`;
}
function stable(list, short) {
  const L = app.L, S = rules(L).seeds, ln = S === 8 ? [6, 10] : [S];
  return `<div class="scroll"><table class="std"><tr><th></th><th class="l">Team</th><th>W</th><th>L</th>${short ? '' : '<th>For</th><th>Against</th><th>Streak</th><th>Rated</th>'}</tr>${list.map((t, i) => `<tr class="${t.id === L.my ? 'me' : ''} ${ln.includes(i) ? 'cut' : ''}"><td class="sd">${i + 1}</td><td class="l">${short ? tm(t) : `<button class="pl" data-a="team" data-v="${t.id}">${tm(t, false)}</button>`}</td><td>${t.w}</td><td>${t.l}</td>${short ? '' : `<td>${f1(t.pf / Math.max(1, t.w + t.l))}</td><td>${f1(t.pa / Math.max(1, t.w + t.l))}</td><td class="${t.st > 0 ? 'up' : t.st < 0 ? 'dn' : ''}">${t.st ? (t.st > 0 ? 'Won ' : 'Lost ') + Math.abs(t.st) : ''}</td><td>${chip(Math.round(LG.strength(L, t)))}</td>`}</tr>`).join('')}</table></div>`;
}
const tStand = () => `<div class="duo">${[1, 0].map(c => `<div class="card c${c}"><h3>${rules(app.L).conf[c]}</h3>${stable(LG.standings(app.L, c))}</div>`).join('')}</div><p class="note" style="margin-top:12px">${rules(app.L).seeds === 8 ? 'The top six go straight to the playoffs. Seven to ten meet in the play-in for the last two spots.' : 'The top four in each conference make the playoffs.'}</p>`;
const tPo = () => `<div class="wide">${Bracket.html(app.L)}</div><p class="note" style="margin-top:12px">${app.L.po ? 'Pick a series to see the scores of its games.' : app.L.phase === 'playin' ? 'The last two spots in each conference are still being played for.' : 'This is the bracket as the standings are now. It changes with every game.'}</p>`;

function tRoster() {
  const L = app.L, T = L.teams[L.my], C = L.mode === 'career', ps = LG.roster(L, T);
  return `<div class="card flat"><h3>Starting five</h3><div class="cards">${ps.slice(0, 5).map((p, i) => card(p, T, { pos: POS[i] })).join('')}</div></div>
    <div class="card"><h3>${C ? 'The whole team' : `Roster, ${ps.length} of ${lim().max}`}</h3>${C ? '' : `<div class="barrow"><button class="sm" data-a="auto">Best lineup</button><button class="sm" data-a="editteam">Edit team</button></div>`}
    <div class="scroll"><table><tr><th>Player</th><th>Pos</th><th>Age</th><th>Rating</th><th class="hide">Potential</th><th class="hide">Pts</th><th class="hide">Reb</th><th class="hide">Ast</th>${C ? '' : '<th></th>'}</tr>
    ${ps.map((p, i) => { const s = p.st && p.st.gp ? LG.avg(p.st) : null; return `<tr class="${app.swap === i || p.id === L.me ? 'me' : ''} ${i === 5 ? 'cut' : ''}"><td>${mug(p, T)}</td><td>${i < 5 ? POS[i] : p.pos}${i < 5 && p.pos !== POS[i] ? ` (${p.pos})` : ''}</td><td>${p.age}</td><td>${chip(ovr(p))}</td><td class="hide">${p.pot}</td><td class="hide">${s ? f1(s.pts) : ''}</td><td class="hide">${s ? f1(s.reb) : ''}</td><td class="hide">${s ? f1(s.ast) : ''}</td>${C ? '' : `<td><button data-a="swap" data-v="${i}">${app.swap === i ? 'Cancel' : app.swap == null ? 'Move' : 'Swap'}</button></td>`}</tr>`; }).join('')}</table></div>
    <p class="note" style="margin-top:12px">${C ? 'The first five start.' : 'The first five start, PG to C. Open a player to train, rename or release them.'}</p></div>`;
}

function ratings(p, train) {
  const L = app.L;
  const G = [['Scoring', ['fin', 'mid', 'tre']], ['Creating', ['han', 'pas', 'spd']], ['Defense', ['def', 'stl', 'blk', 'reb']]], bc = v => (v >= 85 ? '#d59cff' : v >= 76 ? '#7fe08e' : v >= 68 ? '#ffd95a' : v >= 58 ? '#ffab5a' : '#ff8676');
  return `<div class="grp">${G.map(([n, ks]) => `<div><h4>${n}</h4><div class="bars ${train ? 'tr' : ''}">${ks.map(k => { const c = LG.cost(p.r[k]), can = train && L.tp >= c && p.r[k] < 99 && (L.mode === 'career' || ovr(p) < p.pot); return `<div><span>${RN[k]}</span><em><i style="width:${p.r[k]}%;--b:${bc(p.r[k])}"></i></em><b>${p.r[k]}</b>${train ? `<button data-a="train" data-id="${p.id}" data-v="${k}" aria-label="Train ${RN[k]} for ${c} ${c === 1 ? 'point' : 'points'}" ${can ? '' : 'disabled'}>+1: ${c}</button>` : ''}</div>`; }).join('')}</div></div>`).join('')}</div>`;
}
const line = s => `${f1(s.pts)} pts, ${f1(s.reb)} reb, ${f1(s.ast)} ast, ${f1(s.stl)} stl, ${f1(s.blk)} blk. ${pct(s.fg)} shooting, ${pct(s.tp)} from three`;
function tMe() {
  const L = app.L, p = L.players[L.me], T = L.teams[L.my];
  return `<div class="cols"><div><div class="card"><h3>${full(p)}</h3><div class="pcard">${card(p, T, { big: 1, off: 1 })}<div><p>Number ${p.n}, ${p.pos}, ${fmtHt(p.ht)}, age ${p.age}</p><p>${p.st && p.st.gp ? line(LG.avg(p.st)) : 'No games yet this season.'}</p><p class="tpts"><b>${L.tp}</b>training ${L.tp === 1 ? 'point' : 'points'} to spend</p><button data-a="gymme" style="margin-top:10px">Practice gym</button></div></div>${shotRow(p, T)}${ratings(p, true)}</div></div>
    <div>${SY.page(L)}<div class="card"><h3>Skill badges</h3>${badges(p, true)}</div>
    <div class="card"><h3>Career</h3>${L.career.length ? `<div class="scroll"><table><tr><th>Season</th><th>Team</th><th>Rated</th><th>Pts</th><th>Reb</th><th>Ast</th></tr>${L.career.map(c => `<tr><td>${yr(L, c.y).replace('Season ', '')}</td><td>${esc(c.t)}</td><td>${c.o}</td><td>${f1(c.l.pts)}</td><td>${f1(c.l.reb)}</td><td>${f1(c.l.ast)}</td></tr>`).join('')}</table></div>` : '<p>Your first season is still going. Better games earn more training points.</p>'}</div></div></div>`;
}

function player(id) {
  const L = app.L, p = L.players[id]; if (!p) return;
  const T = LG.teamOf(L, p.id), mine = T && T.id === L.my, F = L.mode === 'franchise', s = p.st && p.st.gp ? LG.avg(p.st) : null, pros = L.draft && L.draft.pool.includes(p.id), bg = badges(p, p.id === L.me);
  open(`<h2>${full(p)}</h2><div class="pcard">${card(p, T, { big: 1, off: 1 })}<div><p>${p.pos}, ${fmtHt(p.ht)}, age ${p.age}, number ${p.n}</p><p>${T ? esc(T.city + ' ' + T.name) : pros ? 'Draft prospect' : 'Free agent'}</p><p><b>${pros ? `Scouted as: ${scout(p).toLowerCase()}` : `Potential ${p.pot}`}</b></p><p>${s ? line(s) : p.last ? 'Last season: ' + line(p.last) : 'No games yet this season.'}</p>${pros ? '' : `<p class="sty"><b>${esc(Style.of(p).t)}</b><span>Jump shot: ${esc(Style.form(p).n)}</span></p>`}</div></div>
    ${mine && F ? `<p class="note" style="margin-bottom:8px">${ovr(p) >= p.pot ? 'At full potential. Training is closed.' : `${L.tp} training points to spend.`}</p>` : ''}${ratings(p, mine && F)}${bg ? `<h3 class="sub">Skill badges</h3>${bg}` : ''}
    <div class="row"><button class="go" data-a="close">Done</button>${mine && F ? `<button data-a="rename" data-id="${p.id}">Rename</button><button data-a="release" data-id="${p.id}" ${T.roster.length <= lim().min ? 'disabled' : ''}>Release</button>` : ''}${pros && LG.onClock(L) === L.my ? `<button data-a="draftp" data-id="${p.id}">Draft</button>` : ''}${!T && F && !pros ? `<button data-a="sign" data-id="${p.id}" ${L.teams[L.my].roster.length >= lim().max ? 'disabled' : ''}>Sign</button>` : ''}</div>`);
}

function tMoves() {
  const L = app.L, T = L.teams[L.my], t = app.tr || (app.tr = { t: L.teams.find(x => x.id !== L.my).id, give: [], get: [] }), B = L.teams[t.t];
  const ok = !['playin', 'playoffs', 'awards', 'draft'].includes(L.phase);
  t.give = t.give.filter(i => T.roster.includes(i)); t.get = t.get.filter(i => B.roster.includes(i));
  const col = (TT, k) => `<div><div class="trh" style="${tcol(TT)}">${logo(TT)}<b>${esc(TT.name)}</b><span>${k === 'give' ? 'You send' : 'You get'}</span></div><div class="scroll"><table>${LG.roster(L, TT).map(p => `<tr class="${t[k].includes(p.id) ? 'me' : ''}"><td>${mug(p, TT)}</td><td>${p.pos}</td><td>${p.age}</td><td>${chip(ovr(p))}</td><td><input type="checkbox" data-t="${k}" data-id="${p.id}" id="t${k}${p.id}" aria-label="Include ${full(p)}" ${t[k].includes(p.id) ? 'checked' : ''}></td></tr>`).join('')}</table></div></div>`;
  const sc = t.give.length && t.get.length ? LG.tradeScore(L, B, t.give, t.get) : 0, size = T.roster.length - t.give.length + t.get.length, some = t.give.length && t.get.length;
  const say = !some ? 'Tick players on both sides to build an offer.' : size > lim().max ? `That would leave you with ${size} players. The limit is ${lim().max}.` : size < lim().min ? `That would leave you with only ${size} players.` : sc >= 1.04 ? `The ${esc(B.name)} would take this deal.` : sc > 0.85 ? `The ${esc(B.name)} want a little more.` : `The ${esc(B.name)} are not interested.`;
  const fa = L.fa.map(i => L.players[i]).sort((a, b) => ovr(b) - ovr(a));
  return `<div class="card"><h3>Trade</h3>${ok ? `<div class="trt"><label>Trade with<select id="trteam">${L.teams.filter(x => x.id !== L.my).map(x => `<option value="${x.id}" ${x.id === t.t ? 'selected' : ''}>${esc(x.city + ' ' + x.name)}</option>`).join('')}</select></label><div class="mtr ${sc >= 1.04 ? 'yes' : ''}"><b>${say}</b><s><i style="width:${some ? clamp(sc / 1.04 * 80, 4, 100) : 0}%"></i></s></div><button class="go" data-a="trade" ${sc >= 1.04 && size <= lim().max && size >= lim().min ? '' : 'disabled'}>Make the trade</button></div><div class="ask">${col(T, 'give')}${col(B, 'get')}</div>` : '<p>Trades open again once the draft is done.</p>'}</div>
    <div class="card"><h3>Free agents</h3><div class="scroll"><table><tr><th>Player</th><th>Pos</th><th>Age</th><th>Rating</th><th>Potential</th><th></th></tr>${fa.map(p => `<tr><td>${mug(p)}</td><td>${p.pos}</td><td>${p.age}</td><td>${chip(ovr(p))}</td><td>${p.pot}</td><td><button data-a="sign" data-id="${p.id}" ${T.roster.length >= lim().max || L.phase === 'draft' ? 'disabled' : ''}>Sign</button></td></tr>`).join('')}</table></div>${T.roster.length >= lim().max ? '<p class="note" style="margin-top:8px">Your roster is full. Release someone to sign a player.</p>' : ''}</div>`;
}

const scout = p => { const v = [[91, 'Superstar'], [86, 'Star'], [80, 'Starter'], [72, 'Bench']].find(x => p.sc >= x[0]); return v ? v[1] : 'Long shot'; };
function vDraft() {
  const L = app.L, D = L.draft, c = LG.onClock(L), mine = c === L.my, nx = D.order.indexOf(L.my, D.i), T = c === null ? L.teams[L.my] : L.teams[c], pool = D.pool.map(i => L.players[i]), from = Math.max(0, Math.min(D.i - 2, D.order.length - 9));
  return `<section class="dr" style="${tcol(T)}"><canvas data-logo="${T.id}"></canvas><div><span>${c === null ? 'Draft night' : `Pick ${D.i + 1}`}</span><h2>${c === null ? 'The draft is done' : mine ? 'You are on the clock' : `${esc(T.name)} are picking`}</h2></div>${c === null ? '<button class="go" data-a="enddraft" data-first>Go to the off-season</button>' : mine ? '' : `<button class="go" data-a="todraft" data-first>${nx < 0 ? 'Finish the draft' : `Skip to my pick, number ${nx + 1}`}</button>`}</section>
    <ol class="up dro" aria-label="Draft order">${D.order.slice(from, from + 9).map((id, i) => { const t = L.teams[id], k = from + i, g = D.log && D.log[k]; return `<li class="${k === D.i ? 'now' : k < D.i ? 'w' : ''}"><small>Pick ${k + 1}</small>${logo(t)}<b>${esc(t.abbr)}</b></li>`; }).join('')}</ol>
    ${pool.length ? `<div class="card flat"><h3>${mine ? 'Choose your player' : 'Best left'}</h3><div class="cards six">${pool.slice(0, 6).map(p => `<div class="prs">${card(p, null)}<span>${scout(p)}</span>${mine ? `<button class="go" data-a="draftp" data-id="${p.id}">Draft</button>` : ''}</div>`).join('')}</div></div>
    <div class="card"><h3>Every prospect</h3><div class="scroll"><table><tr><th>Prospect</th><th>Pos</th><th>Age</th><th>Rating</th><th>Scouted ceiling</th><th></th></tr>${pool.map(p => `<tr><td>${mug(p)}</td><td>${p.pos}</td><td>${p.age}</td><td>${chip(ovr(p))}</td><td>${scout(p)}</td><td>${mine ? `<button data-a="draftp" data-id="${p.id}">Draft</button>` : ''}</td></tr>`).join('')}</table></div></div>` : ''}`;
}
function tStats() {
  const L = app.L, K = [['pts', 'Points'], ['reb', 'Rebounds'], ['ast', 'Assists'], ['stl', 'Steals'], ['blk', 'Blocks'], ['tpm', 'Threes made']];
  const done = L.day > 0 && L.teams.some(t => t.roster.some(i => L.players[i].st));
  return done ? `<div class="lead">${K.map(([k, n]) => { const l = LG.leaders(L, k), x = l[0]; return `<div class="card"><h3>${n}</h3>${x ? `<div class="ld1" style="${tcol(x.t)}"><canvas data-pic="${x.p.id}" data-team="${x.t.id}"></canvas><div>${plink(x.p)}<span>${esc(x.t.name)}</span></div><b>${f1(x.v)}</b></div>` : ''}<table>${l.slice(1).map((x, i) => `<tr class="${x.t.id === L.my ? 'me' : ''}"><td class="sd">${i + 2}</td><td class="l">${plink(x.p)}</td><td>${esc(x.t.abbr)}</td><td class="big">${f1(x.v)}</td></tr>`).join('')}</table></div>`; }).join('')}</div><p class="note">Per game, league leaders.</p>` : '<div class="card"><h3>No stats yet</h3><p>Play or simulate a game to see the league leaders.</p></div>';
}
function tHist() {
  const L = app.L, t = L.hist.filter(h => h.won).length;
  return `<div class="card"><h3>${L.hist.length ? `${t} ${t === 1 ? 'title' : 'titles'} in ${L.hist.length} ${L.hist.length === 1 ? 'season' : 'seasons'}` : 'No finished seasons yet'}</h3>${L.hist.length ? `<div class="scroll"><table><tr><th>Season</th><th class="l">Champion</th><th class="l">Finals MVP</th><th class="l">Player of the year</th><th>Your record</th></tr>${L.hist.map(h => `<tr class="${h.won ? 'me' : ''}"><td>${yr(L, h.y).replace('Season ', '')}</td><td class="l">${tm(L.teams[h.champ])}</td><td class="l">${h.fmvp ? `${esc(h.fmvp.n)} (${esc(h.fmvp.t)})` : ''}</td><td class="l">${esc(h.mvp.n)} (${esc(h.mvp.t)})</td><td>${h.w}-${h.l}</td></tr>`).join('')}</table></div>` : '<p>Champions and awards are listed here after each season.</p>'}</div>`;
}

/* ---------- All-Star weekend ---------- */
const starState = () => { const L = app.L || app.quick; if (!app.star || app.star.L !== L || app.star.y !== L.year) app.star = { L, y: L.year, field: { dunk: EX.field(L, 'dunk').slice(0, 4), three: EX.field(L, 'three').slice(0, 6) }, res: {} }; const S = app.star; if (L.mode === 'career' && L.players[L.me]) for (const k of ['dunk', 'three']) { const me = L.players[L.me]; if (!S.field[k].includes(me)) S.field[k][S.field[k].length - 1] = me; } return S; };
const cn = (p, all) => (all.some(q => q !== p && q.ln === p.ln) ? `${p.fn.slice(0, 2)}. ${p.ln}` : p.ln);   /* two players with one name */
const teamOf = (L, p) => LG.teamOf(L, p.id) || L.teams[0];
function vStar() {
  const S = starState(), L = S.L, r = S.res, lg = !!app.L; if (!app.feat) nextStar(); app.mix = 'all';
  const row = (k, n, d) => `<button class="mb ${!r[k] && !['dunk', 'three', 'game'].slice(0, ['dunk', 'three', 'game'].indexOf(k)).some(x => !r[x]) ? 'main' : ''}" data-a="stargo" data-v="${k}" ${k === 'dunk' ? 'data-first' : ''}><strong>${n}</strong><span>${r[k] ? r[k].t : d}</span></button>`;
  return `<div class="ttl st8"><div class="mm"><h2 class="sth">All-Star <br>weekend</h2>${row('dunk', 'Dunk contest', S.field.dunk.map(p => esc(cn(p, S.field.dunk))).join(', '))}${row('three', 'Three-point contest', `${S.field.three.slice(0, 3).map(p => esc(cn(p, S.field.three))).join(', ')} and three more`)}${row('game', 'All-Star game', 'East v West')}
    <button class="mb sm8" data-a="${lg ? 'stardone' : 'home'}"><strong>${lg ? 'Back to the season' : 'Main menu'}</strong></button></div></div>${showcase()}`;
}
/* who do you want to be? */
function starPick(k) {
  const S = starState(), L = S.L, me = L.mode === 'career' ? L.players[L.me] : null; if (me) { contest(k, me); return; }
  open(`<h2>${k === 'dunk' ? 'Dunk contest' : 'Three-point contest'}</h2><p>Pick who you want to be.</p><div class="cards ${k === 'dunk' ? 'four' : 'six'}">${S.field[k].map(p => `<button class="pcd t${EX.tier(ovr(p))}" data-a="starme" data-k="${k}" data-v="${p.id}" style="--k:${esc(teamOf(L, p).c1)}"><span class="cr"><b>${p.r[k === 'dunk' ? 'fin' : 'tre']}</b><i>${k === 'dunk' ? 'DNK' : '3PT'}</i></span><canvas data-pic="${p.id}" data-team="${teamOf(L, p).id}"></canvas><strong class="${cn(p, S.field[k]).length > 9 ? 'sm' : ''}">${esc(cn(p, S.field[k]))}</strong></button>`).join('')}</div><div class="row"><button data-a="close">Cancel</button></div>`);
}
const conOpt = (p, you) => ({ teams: app.con.teams, diff: app.set.diff, you, mate: app.con.mate });
function contest(k, me) {
  const S = starState(), L = S.L; close(); app.con = { k, L, me, who: S.field[k].map(p => ({ p, T: teamOf(L, p), a: [], b: [] })), teams: EX.starTeams(L), fin: false, i: 0, t: 0, ph: 'open', used: {} }; const C = app.con; C.mate = L.teams[0] && LG.roster(L, C.who.find(w => w.p === me).T).find(p => p !== me); C.who.sort((a, b) => (a.p === me) - (b.p === me));   // you go last
  Mus.stop(); app.paused = false; app.ended = false; app.watch = false; app.goals = null; app.gw = null; app.stop = 0; app.slow = 0; app.lean = 0; acc = 0; Input.people = 1; app.two = 0; app.ctx = { L, h: 0, a: 0, o: { teams: C.teams }, rival: '', stage: 3 }; R.setTeams(C.teams[0], C.teams[1], { stage: 3 }); R.pops = []; R.crowd = 0.9;
  for (const w of C.who) R.act.set(w.p.id, actorOf(w.p, teamKits(w.T)[1])); Bug.reset && 0; mark('solo', true); seats(0); clearKeys(); Replay.reset(); app.says = []; $('#show').hidden = false; $('#show').className = 'con'; C.ph = 'open'; C.t = 0; conSeat(C.who[0].p, false); go('match'); conDraw(); Mus.play('star', 0.5);
}
function conSeat(p, you) { const C = app.con, K = C.k === 'dunk' ? Stars.Dunks : Stars.Threes; app.m = new K(p, conOpt(p, you)); app.m.press = i => conPress(i); R.follow(app.m, true); app.last8 = null; }
const conLow = () => [3.5, 1.6, 0][app.set.diff];   // the others are easier to beat on lower levels
const best2 = (C, w) => (C.k === 'dunk' ? (C.fin ? w.b : w.a).reduce((s, x) => s + x, 0) : (C.fin ? w.b : w.a)[0] ?? null);
const conIn = C => (C.fin ? C.who.filter(w => w.fin) : C.who);
/* the panels over the floor: who is where, what comes next, and the judges */
function conDraw() {
  const C = app.con, m = app.m, el = $('#show'), rows = conIn(C).slice().sort((a, b) => (best2(C, b) || 0) - (best2(C, a) || 0)), w = conIn(C)[C.i], you = w && w.p === C.me, dunk = C.k === 'dunk';
  const list = `<ol class="cl8"><li class="cap"><b>${C.fin ? 'Final' : 'First round'}</b></li>${rows.map(x => { const v = best2(C, x), A = C.fin ? x.b : x.a; return `<li class="${x === w && C.ph !== 'open' ? 'now' : ''} ${x.p === C.me ? 'you' : ''}" style="${tcol(x.T)}"><canvas data-pic="${x.p.id}" data-team="${x.T.id}"></canvas><span>${esc(cn(x.p, C.who.map(q => q.p)))}</span>${dunk ? `<small>${A.join(' + ')}</small>` : ''}<b>${v == null || !A.length ? '-' : v}</b></li>`; }).join('')}</ol>`;
  let mid = ''; const nm = w ? `<div class="pl8 big" style="${tcol(w.T)}"><div class="fc8"><canvas data-pic="${w.p.id}" data-team="${w.T.id}"></canvas></div><div><span>${esc(w.p.fn)}</span><strong>${esc(w.p.ln)}</strong><small>${dunk ? `Dunk ${(C.fin ? w.b : w.a).length + 1} of 2` : C.fin ? 'Final round' : 'First round'}</small></div><em>${w.p.n}</em></div>` : '';
  if (C.ph === 'open') mid = `<p class="shout">${dunk ? 'Dunk contest' : 'Three-point<br>contest'}</p>`;
  else if (C.ph === 'name') mid = nm;
  else if (C.ph === 'pick') { const left = w && best2(C, conIn(C).filter(x => x !== w).sort((a, b) => best2(C, b) - best2(C, a))[0]); mid = `<div class="dk8"><p>${C.again ? 'Missed. One more try.' : `Dunk ${(C.fin ? w.b : w.a).length + 1} of 2. Pick your dunk.`}${left ? ` The best so far is ${left}.` : ''}</p><div>${Stars.DUNKS.map((d, i) => `<button data-a="dk" data-v="${i}" aria-pressed="${i === C.sel}" class="${(C.used[w.p.id] || []).includes(d.k) ? 'old' : ''}"><b>${d.n}</b><i>${'<u></u>'.repeat(d.d)}</i></button>`).join('')}</div><small>${app.touch ? 'Hold Shoot on the green mark to jump, let go in the green to slam.' : 'Left and right to choose, <b>Space</b> to start. Hold <b>Space</b> on the green mark to jump, let go in the green to slam.'}</small></div>`; }
  else if (C.ph === 'cards') mid = `<div class="jg8">${C.j.c.map((n, i) => `<b class="${i < C.shown ? 'on' : ''} ${n === 10 ? 'ten' : ''}">${i < C.shown ? n : ''}</b>`).join('')}<strong class="${C.shown > 5 ? 'on' : ''}">${C.shown > 5 ? C.j.t : ''}</strong></div>`;
  else if (C.ph === 'count') mid = `<p class="shout">${C.n || 'Go!'}</p>`;
  else if (C.ph === 'shoot' || C.ph === 'timeup') mid = threeBar(m);
  else if (C.ph === 'sim') mid = `<p class="sub8">${C.fin ? 'The others shoot first' : 'You shoot last'}</p>`;
  else if (C.ph === 'table') mid = `<p class="sub8">${C.fin ? '' : rows.slice(0, dunk ? 2 : 3).some(x => x.p === C.me) ? 'You are in the final' : `${rows.slice(0, dunk ? 2 : 3).map(x => esc(x.p.ln)).join(', ').replace(/, ([^,]*)$/, ' and $1')} go to the final`}</p>`;
  else if (C.ph === 'won') { const q = C.win; mid = `<div class="chm" style="${tcol(q.T)}"><canvas data-cup="1" class="wc8"></canvas><p>${dunk ? 'Dunk contest' : 'Three-point contest'} winner</p><strong>${esc(q.p.ln)}</strong><span class="ws8">${best2(C, q)} in the final</span></div>`; }
  el.innerHTML = `${list}<div class="mid8 ph-${C.ph}">${mid}</div><button class="go" data-a="${C.ph === 'won' ? 'conend' : 'conskip'}" ${C.ph === 'pick' || (you && ['run', 'shoot', 'count'].includes(C.ph)) ? 'hidden' : ''}>${C.ph === 'won' ? 'Done' : 'Skip'}${KEY('Space')}</button>`; paint(el); app.anim = [...el.querySelectorAll('canvas[data-cup]')];
}
const threeBar = m => `<div class="tb8"><div class="tb9"><span>Time</span><b data-t>${Math.ceil(m.left)}</b></div><ol>${[0, 1, 2, 3, 4].map(r => `<li>${[0, 1, 2, 3, 4].map(i => { const n = r * 5 + i, v = m.log[n]; return `<i class="${Stars.gold(n) ? 'mb8' : ''} ${v ? 'in' : v === 0 ? 'no' : n === m.n ? 'at' : ''}"></i>`; }).join('')}</li>`).join('')}</ol><div class="tb9"><span>Score</span><b data-p>${m.pts}</b></div></div>`;
const conSet = (ph, d) => { const C = app.con; C.ph = ph; C.t = 0; Object.assign(C, d || {}); conDraw(); };
/* keys while choosing a dunk */
function conPress(i) { const C = app.con; if (!C || C.ph !== 'pick') return; const x = Math.abs(i.mx) > 0.5 ? Math.sign(i.mx) : 0, y = Math.abs(i.my) > 0.5 ? Math.sign(i.my) : 0; if ((x || y) && !C.held) { C.sel = (C.sel + (x || y * 4) + 8) % 8; Snd.play('move'); conDraw(); } C.held = !!(x || y); if (i.shootP && C.t > 0.25) dunkGo(); }
function dunkGo() { const C = app.con; C.def = Stars.DUNKS[C.sel]; clearKeys(); app.m.start(C.def); Snd.play('click'); conSet('run'); }
function conNext() {
  const C = app.con, In = conIn(C), dunk = C.k === 'dunk'; C.again = false;
  if (dunk) { const w = In[C.i], A = w && (C.fin ? w.b : w.a); if (A && A.length < 2) return conTurn(); C.i++; if (C.i < In.length) return conTurn(); } else if (C.i < In.length) return conTurn();
  if (C.fin) { C.win = In.slice().sort((a, b) => best2(C, b) - best2(C, a) || (b.p === C.me) - (a.p === C.me))[0]; const L = C.L, you = C.win.p === C.me, res = { id: C.win.p.id, you, t: `${you ? 'You won' : `${esc(C.win.p.ln)} won`} with ${best2(C, C.win)}` }; starState().res[C.k] = res; if (app.L) { if (you) L.tp += 3; LG.note(L, `${C.win.p.fn} ${C.win.p.ln} wins the ${dunk ? 'dunk' : 'three-point'} contest.`); save(); } Snd.play('win'); R.crowd = 1; if (!calm) R.confetti(['#ffcf3a', '#ffffff', C.win.T.c1, C.win.T.c2]); conSet('won'); return; }
  C.who.slice().sort((a, b) => best2(C, b) - best2(C, a) || (b.p === C.me) - (a.p === C.me)).slice(0, dunk ? 2 : 3).forEach(w => { w.fin = true; }); conSet('table');
}
function conTurn() { const C = app.con, w = conIn(C)[C.i], you = w.p === C.me; if (C.k === 'three' && !you) { conSet('sim'); return; } conSeat(w.p, you); conSet('name'); }
/* moves the contest along; called after every drawn picture */
function conTick(dt) {
  const C = app.con, m = app.m; if (!C || app.paused) return; C.t += dt; const w = conIn(C)[C.i], you = w && w.p === C.me, dunk = C.k === 'dunk';
  R.crowd = Math.max(R.crowd, 0.22);
  if (C.ph === 'open' && C.t > 2) { C.i = 0; Mus.stop(); conTurn(); }
  else if (C.ph === 'name' && C.t > 1.5) { if (!dunk) { m.on = false; conSet('count', { n: 3 }); Snd.play('tick'); } else if (you) conSet('pick', { sel: C.sel ?? 3 }); else { C.def = Stars.aiDunk(w.p, C.used[w.p.id] || []); m.start(C.def); conSet('run'); } }
  else if (C.ph === 'run' && m.res && (C.rt = (C.rt || 0) + dt) > (m.res.make ? 1.5 : 1.2)) {
    C.rt = 0; if (!m.res.make && !C.again) { m.reset(); C.again = true; if (you) conSet('pick'); else { m.start(C.def); conSet('run'); } return; }
    const u = C.used[w.p.id] || (C.used[w.p.id] = []); C.j = Stars.judge(C.def, m.res.balk ? { make: false } : m.res, u.includes(C.def.k), you ? 0 : conLow()); u.push(C.def.k); C.again = false; conSet('cards', { shown: 0 });
  } else if (C.ph === 'cards') { const n = Math.min(6, Math.floor((C.t - 0.25) / 0.27)); if (n > C.shown) { C.shown = n; Snd.play(n > 5 ? 'slam' : 'tick'); if (n > 5) { R.crowd = C.j.t >= 45 ? 1 : 0.5; Snd.play(C.j.t >= 45 ? 'cheer' : 'groan', { v: 0.9 }); } conDraw(); } if (C.t > 3.4) { (C.fin ? w.b : w.a).push(C.j.t); conNext(); } }
  else if (C.ph === 'count' && C.t > 0.75) { if (C.n > 0) { conSet('count', { n: C.n - 1 }); Snd.play(C.n ? 'tick' : 'whistle'); } else { m.on = true; conSet('shoot'); } }
  else if (C.ph === 'shoot') { const k = m.n + '.' + m.pts + '.' + m.log.filter(v => v !== null).length; if (k !== C.key) { C.key = k; const b = $('#show .mid8'); b.innerHTML = threeBar(m); } const t = $('#show [data-t]'); if (t) { t.textContent = Math.ceil(m.left); t.className = m.left < 10 ? 'low' : ''; } if (m.over2) { (C.fin ? w.b : w.a).push(m.pts); C.i++; conNext(); } }
  else if (C.ph === 'sim' && C.t > 0.55) { (C.fin ? w.b : w.a).push(Stars.simThrees(w.p, conLow())); Snd.play('swish', { clean: true }); C.i++; if (C.i < conIn(C).length) conTurn(); else conNext(); }
  else if (C.ph === 'table' && C.t > 2.6) { C.fin = true; C.i = 0; conTurn(); }
}
/* finish the current turn at once */
function conSkip() {
  const C = app.con; if (!C) return; const w = conIn(C)[C.i], dunk = C.k === 'dunk'; if (C.ph === 'won') { act.conend(); return; } if (C.ph === 'pick' || (w && w.p === C.me && ['run', 'shoot', 'count'].includes(C.ph))) return; if (C.t < 0.2) return;
  if (C.ph === 'open') { C.t = 9; return; } if (C.ph === 'table') { C.t = 9; return; } if (C.ph === 'cards') { (C.fin ? w.b : w.a).push(C.j.t); conNext(); return; } if (C.ph === 'name' && w.p === C.me) { C.t = 9; return; }
  if (dunk) { const A = C.fin ? w.b : w.a; while (A.length < 2) { const u = C.used[w.p.id] || (C.used[w.p.id] = []), r = Stars.simDunk(w.p, u, conLow()); u.push(r.d.k); A.push(r.r.t); } conNext(); } else C.t = 9;
}
function conStop() { YD.stop(); if (!app.con) return; app.con = null; mark('solo', false); $('#show').hidden = true; $('#show').innerHTML = ''; $('#show').className = ''; Mus.stop(); Snd.level(0); R.pops = []; }

/* ---------- draft night ---------- */
const FIRST = ['Darius', 'Malik', 'Jaylen', 'Trey', 'Andre', 'Isaiah', 'Marcus', 'Caleb', 'Devin', 'Elijah', 'Kofi', 'Luka', 'Mateo', 'Theo'];
function nightStart() { readMe(); const lot = EX.lottery(app.quick), names = Array.from({ length: 14 }, () => { const p = genPlayer(pick(POS), 70, 19, 90); return `${p.fn[0]}. ${p.ln}`; }); app.night = { lot, names, i: 0, ph: 'wait' }; app.pick.a = lot.team; go('night'); Mus.play('draft', 0.5); nightStep(); }
function nightStep() {
  clearTimeout(app.nt); const N = app.night; if (!N || app.s !== 'night') return; const me = N.i === N.lot.n - 1;
  if (N.ph === 'wait') { app.nt = setTimeout(() => { if (me) { N.ph = 'hold'; render(); Snd.play('heart'); app.nt = setTimeout(() => { N.ph = 'you'; render(); Snd.play('slam'); Snd.play('cheer', { v: 1 }); Mus.boom(); }, calm ? 600 : 2600); } else { N.i++; Snd.play('tick'); render(); nightStep(); } }, me ? 700 : 820); }
}
function vNight() {
  const N = app.night, L = app.quick, p = app.me, T = L.teams[N.lot.order[N.i]], you = N.ph === 'you', hold = N.ph === 'hold';
  return `<div class="ttl nt8"><div class="mm"><h2 class="sth">Draft night</h2><ol class="dl8">${N.lot.order.slice(0, Math.max(N.i + 1, 1)).slice(-9).map((id, k, a) => { const n = N.i + 1 - a.length + k, t = L.teams[id], now = n === N.i; return `<li class="${now ? 'now' : ''}" style="${tcol(t)}"><i>${n + 1}</i>${logo(t)}<b>${esc(t.name)}</b><span>${now ? (you ? full(p) : 'On the clock') : esc(N.names[n])}</span></li>`; }).join('')}</ol>${you ? `<button class="mb main" data-a="nightdone" data-first><strong>Start your career</strong><span>${esc(T.name)}, pick ${N.i + 1}</span></button>` : `<button class="mb sm8" data-a="nightskip"><strong>Skip</strong></button>`}</div></div>
    <div class="sc ${you ? 'got' : ''}" style="${tcol(T)}"><i></i><canvas class="scl" data-logo="${T.id}"></canvas>${you || hold ? `<canvas class="scp" data-cap="${you ? 1 : 0}" data-team="${T.id}"></canvas>` : ''}<div class="scn"><span>${you ? `With pick ${N.i + 1}, the ${esc(T.city)} ${esc(T.name)} select` : hold ? 'The pick is in' : `Pick ${N.i + 1}`}</span><strong class="${you && p.ln.length > 11 ? 'lg' : ''}">${you ? full(p) : esc(T.name)}</strong></div></div>`;
}
/* you in a suit at the podium, then with the team's cap on */
function capping(c, t) {
  const on = c.dataset.cap === '1', T = app.quick.teams[c.dataset.team], p = app.me, B = pix(c, 72, 72), key = p.id + JSON.stringify(p.look) + on; if (c._key !== key) { c._key = key; const k = { main: '#22263e', sec: '#f2f2f7', acc: '#22263e', shorts: '#22263e', trim: '#f2f2f7' }, l = lookOf(p, k); c._a = new Art.Actor({ build: buildOf(p), num: null, kit: k, look: Object.assign({}, l, { band: null, armL: '#22263e', armR: '#22263e', wrist: null, legL: null, legR: null, long: true, shoe: '#1c1a24', sock: '#22263e' }, on ? { style: 'buzz' } : {}) }); }
  const a = on ? ['intro', 'fist', 'intro', 'clap'][Math.floor(t / 1.6) % 4] : 'idle', f = Math.floor(t * (on ? 6 : 4)) % Art.actN(a), x = 36, y = 66, s = c._a.frame(a, f, 0, false, false); shade(B, x, y, 12, 3.4); B.blit(s, x, y);
  if (on) { // the cap sits on the top of the head, wherever this frame put it
    let top = 99, l = 99, r = 0; for (let j = 0; j < 52 && top === 99; j++) for (let i = 22; i < 50; i++) if (B.px[j * 72 + i]) { top = j; break; } for (let j = top + 2; j < top + 6; j++) for (let i = 20; i < 52; i++) if (B.px[j * 72 + i]) { l = Math.min(l, i); r = Math.max(r, i); } const cx = Math.round((l + r) / 2), m = Art.hex(T.c1), d = Art.hex(Art.mixh(T.c1, '#000000', 0.3)), b = Art.hex(T.c2), w = Math.max(6, Math.min(8, (r - l) >> 1)), I = Art.INK;
    for (let j = 0; j < 7; j++) { const q = [w - 3, w - 1, w, w, w, w, w][j]; B.rect(cx - q - 1, top - 2 + j, q * 2 + 3, 1, I); B.rect(cx - q, top - 2 + j, q * 2 + 1, 1, j > 4 ? d : m); } B.rect(cx - w + 2, top - 3, w * 2 - 3, 1, I); B.rect(cx - 1, top - 3, 3, 1, b); B.rect(cx - 2, top, 5, 3, b); B.rect(cx - w - 1, top + 5, w * 2 + 3, 3, I); B.rect(cx - w, top + 5, w * 2 + 1, 2, b);
  }
  c._g.putImageData(c._im, 0, 0);
}

/* ---------- dialogs ---------- */
const HOW = () => {
  const K = s => s.split('|').map(x => `<kbd>${x}</kbd>`).join(''), row = (k, t) => `<p>${K(k)}<span>${t}</span></p>`, ps = isPS(), pad = Input.pads > 0;
  const tbl = (h, r) => `<table class="kt8"><thead><tr>${h.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr><td>${x[0]}</td>${x.slice(1).map(c => `<td>${K(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const P = ps ? ['Stick', 'R2', '□', '✕', '○|Right stick', 'L1', 'R1', 'R3', '△', '□', '✕', 'L3', 'Options'] : ['Stick', 'RT', 'X', 'A', 'B|Right stick', 'LB', 'RB', 'R3', 'Y', 'X', 'A', 'LS', 'Menu'];
  const names = ['Move', 'Sprint', 'Shoot, dunk', 'Pass', 'Dribble move', 'Screen, post up', 'Change the play', 'Takeover', 'Jump, block', 'Steal', 'Switch player', 'Emote', 'Pause'];
  const one = ['WASD', 'Shift', 'Space', 'F', 'G', 'Q', 'R', 'E', 'Space', 'G', 'F', 'C', 'Esc'], two = ['Arrows', 'Right Shift', 'Enter', '.', '/', 'M', 'N', ',', 'Enter', '/', '.', 'L', 'Esc'], solo = ['WASD', 'Shift', 'Space', 'J', 'K', 'Q', 'R', 'E', 'Space', 'K', 'J', 'C', 'Esc'];
  const a = app.touch ? `<div><h3>With the ball</h3>${row('Stick', 'Move. Push it all the way to sprint')}${row('Shoot', 'Hold, then let go in the green at the end of the bar')}${row('Pass', 'Passes the way you are pointing')}${row('Move', 'Dribble move. The stick picks which one')}${row('Screen', 'Calls a teammate over to block your defender. Near the hoop it turns into Post up')}${row('Play', 'Changes how your team attacks or guards')}</div><div><h3>On defense</h3>${row('Jump', 'Block, contest or rebound')}${row('Steal', 'Reach for the ball. Miss and you may foul')}${row('Switch', 'Take the player nearest the ball')}${row('II', 'Pause, box score and subs')}</div>`
    : `<div class="wide">${app.two ? tbl(['', 'Player 1', 'Player 2'].concat(pad ? 'Controller' : []), names.map((n, i) => [n, one[i], two[i]].concat(pad ? P[i] : []))) : tbl(['', 'Keyboard', 'Controller'], names.map((n, i) => [n, solo[i], P[i]]))}</div>`;
  return `<h2>How to play</h2><div class="how">${a}
  <div><h3>Shooting</h3><p>Hold shoot and let go in the green at the very end of the bar. Green always goes in.</p><p>The green gets smaller when you are guarded, tired or far out, and on harder levels.</p><p>Tap shoot for a pump fake. Every star has their own jump shot, so the timing changes with the player. The practice gym on the main menu is the place to learn it.</p></div>
  <div><h3>At the rim</h3><p>Sprint in and shoot to dunk or lay it up. Point sideways for a Euro step, along the baseline for a reverse, or let go of the stick early for a floater.</p><p>Hold shoot under the hoop to put a miss right back in. On defense, chase a layup from behind and jump to pin it.</p></div>
  <div><h3>Screens and the post</h3><p>${app.touch ? 'Screen' : 'The screen button'} brings a big man over. Run your defender into them, then shoot, drive or pass to the big man rolling to the rim.</p><p>Close in, the same button backs your defender down. Shoot toward the hoop for a drop step, sideways for a hook, away for a fadeaway.</p></div>
  <div><h3>Plays</h3><p>${app.touch ? 'Play' : 'The play button'} switches your play when you have the ball and your defense when you do not. Pause and open Coaching to see them all.</p></div>
  <div><h3>Dribble moves</h3><p>No direction: hesitation. Sideways: crossover, or behind the back while sprinting. Forward: spin. Back: step back or between the legs.</p><p>Mix two or three moves for a better chance to break ankles.</p></div>
  <div><h3>Takeover</h3><p>Good plays fill the bar next to your player. When it is full, ${app.touch ? 'tap your player\'s panel' : 'press your takeover button'}. The green gets bigger and you run faster for a while.</p></div>
  <div><h3>Loose balls and talk</h3><p>Press ${app.touch ? 'Steal' : 'steal'} when the ball is loose on the floor to dive for it.</p><p>${app.touch ? 'After a basket the Play button turns into Emote.' : 'Press emote when you do not have the ball.'} Up gets the crowd going, left hushes them, right waves goodbye, down says too small.</p><p>Eight points in a row fires up your whole team.</p></div>
  <div><h3>Good to know</h3><p>Pass to a teammate cutting to the rim for an alley-oop.</p><p>${app.touch ? '' : '<b>1</b> to <b>5</b> passes to a position. <b>T</b> calls a timeout. '}Stop moving on defense and your player guards by themselves.</p></div></div>
  <div class="row"><button class="go" data-a="${app.startAfter ? 'startafter' : 'close'}">${app.startAfter ? 'Tip off' : 'Got it'}</button>${app.s === 'match' ? '' : '<button data-a="camp">Learn it with a coach</button>'}</div>`;
};

/* ---------- pause and final: the arena scoreboard, with the box score under it ---------- */
const qname = q => (q < 5 ? 'Q' + q : 'OT' + (q > 5 ? q - 4 : ''));
const nth = q => (q < 5 ? ['1st', '2nd', '3rd', '4th'][q - 1] + ' quarter' : 'Overtime' + (q > 5 ? ' ' + (q - 4) : ''));
const gclock = c => (c >= 60 ? Math.floor(c / 60) + ':' + String(Math.floor(c % 60)).padStart(2, '0') : Math.max(0, c).toFixed(1));
const inks = i => { const p = Bug.S.pal[i]; return `--m:${p.main};--n:${p.num};--a:${p.a};--f:${p.f}`; };
/* one colour a side that can be read on the dark panel */
function tints(m) {
  const P = Bug.S.pal, ok = i => [P[i].a, m.T[i].t.c1, m.T[i].t.c2, P[i].main].filter(c => /^#[0-9a-f]{6}$/i.test(c) && Bug.read(c, '#0d1331') >= 2.7), gap = (a, b) => { const x = Art.rgb(a), y = Art.rgb(b); return hyp(x[0] - y[0], (x[1] - y[1]) * 1.25, x[2] - y[2]) / 441; };
  const A = ok(1), H = ok(0), a = A[0] || '#ffffff', h = H.find(c => gap(c, a) > 0.25) || (gap(a, '#ffffff') > 0.25 ? '#ffffff' : '#5876dc'); return [h, a];
}
const sumOf = (T, k) => T.all.reduce((s, e) => s + (e.s[k] || 0), 0);

function hero(m, tag, big, sub, won) {
  const n = Math.max(4, m.T[0].qs.length), side = i => { const T = m.T[i]; return `<div class="sl ${i ? 'aw' : 'hm'} ${won == null ? '' : won === i ? 'won' : 'lost'}" style="${inks(i)}"><em><span>${esc(T.t.abbr)}</span></em><div class="id2"><canvas data-bd="${i}"></canvas><b>${esc(T.t.name)}</b></div><strong data-n="${T.score}">${T.score}</strong></div>`; };
  const line = i => `<tr><th scope="row">${esc(m.T[i].t.abbr)}</th>${Array.from({ length: n }, (_, k) => `<td>${m.T[i].qs[k] ?? '<i>-</i>'}</td>`).join('')}</tr>`;
  return `<div class="hero">${side(1)}<div class="ck"><small class="${won != null && won !== m.o.user0 && !m.o.neutral ? 'bad' : ''}">${tag}</small><b>${big}</b><span>${sub}</span><table><tr><th><span class="vh">Team</span></th>${Array.from({ length: n }, (_, k) => `<th scope="col">${qname(k + 1)}</th>`).join('')}</tr>${line(1)}${line(0)}</table></div>${side(0)}</div>`;
}

/* a shooting percentage: the number, a bar, and makes and attempts */
function shoot(name, a, b, hot) {
  const v = b ? Math.round(a / b * 100) : 0; return `<td class="pc ${!b ? 'no' : hot ? 'hot' : ''}" aria-label="${name} ${b ? v + ' percent, ' : ''}${a} of ${b}"><div><b>${b ? v + '<i>%</i>' : '-'}</b><small>${a}-${b}</small></div><s><i style="width:${v}%"></i></s></td>`;
}
const BENCH = n => `<tr class="cut"><td>Bench</td><td colspan="${n - 1}"></td></tr>`;
const HEAD = [['pts', 'Pts'], ['reb', 'Reb'], ['ast', 'Ast']], TAIL = [['stl', 'Stl'], ['blk', 'Blk'], ['to', 'TO'], ['min', 'Min']], ths = H => H.map(h => `<th scope="col">${h[1]}</th>`).join('');
function boxOf(m, i) {
  const T = m.T[i], live = !m.over, on = live ? T.on : [], by = (a, b) => b.s.min - a.s.min || b.s.pts - a.s.pts, list = [...on, ...T.all.filter(e => e.s.min > 0 && !on.includes(e)).sort(by)];
  const top = {}; for (const k of ['pts', 'reb', 'ast', 'stl', 'blk']) top[k] = Math.max(k === 'pts' ? 2 : 1, ...m.T.flatMap(t => t.all.map(e => e.s[k])));
  const row = (e, k) => { const s = e.s, tds = H => H.map(([q]) => { const v = q === 'min' ? Math.max(s.min > 0 ? 1 : 0, Math.round(s.min / 60)) : s[q]; return `<td class="${q}${top[q] && s[q] === top[q] ? ' hi' : ''}${v ? '' : ' nil'}">${v}</td>`; }).join(''); return `${live && k === 5 ? BENCH(11) : ''}<tr class="${e.p.id === m.o.lock0 ? 'me' : ''}" style="--i:${k}"><td><div class="pn2"><canvas data-face="${e.p.id}" data-side="${i}"></canvas><div><b>${esc(e.p.fn[0] + '. ' + e.p.ln)}</b><small>${live && k < 5 ? POS[k] : e.p.pos}</small></div></div></td>${tds(HEAD)}${shoot('Field goals', s.fgm, s.fga, s.fga > 2 && s.fgm / s.fga >= 0.55)}${shoot('Threes', s.tpm, s.tpa, s.tpa > 1 && s.tpm / s.tpa >= 0.42)}${shoot('Free throws', s.ftm, s.fta, s.fta > 1 && s.ftm / s.fta >= 0.85)}${tds(TAIL)}</tr>`; };
  const S = k => sumOf(T, k);
  return `<div class="scroll"><table class="bt2"><thead><tr><th scope="col">${live ? 'On court' : 'Player'}</th>${ths(HEAD)}<th scope="col" class="ph3">FG%</th><th scope="col" class="ph3">3P%</th><th scope="col" class="ph3">FT%</th>${ths(TAIL)}</tr></thead><tbody>${list.map(row).join('')}</tbody><tfoot><tr><td>Team</td>${HEAD.map(([q]) => `<td class="${q}">${q === 'pts' ? T.score : S(q)}</td>`).join('')}${shoot('Field goals', S('fgm'), S('fga'))}${shoot('Threes', S('tpm'), S('tpa'))}${shoot('Free throws', S('ftm'), S('fta'))}${TAIL.slice(0, 3).map(([q]) => `<td class="${q}">${S(q)}</td>`).join('')}<td></td></tr></tfoot></table></div>`;
}
function versus(m, only) {
  const f = (T, a, b) => { const y = sumOf(T, b); return y ? sumOf(T, a) / y : 0; };
  const R1 = [['Field goals', 'fgm', 'fga'], ['Threes', 'tpm', 'tpa'], ['Free throws', 'ftm', 'fta'], ['Rebounds', 'reb'], ['Assists', 'ast'], ['Steals', 'stl'], ['Blocks', 'blk'], ['Turnovers', 'to']].filter((_, i) => !only || only.includes(i));
  return `<div class="vsx">${R1.map(([n, a, b], k) => { const v = [1, 0].map(i => (b ? f(m.T[i], a, b) : sumOf(m.T[i], a))), mx = b ? 1 : Math.max(1, ...v), good = a === 'to' ? -1 : 1, w = v.map((x, i) => (x - v[1 - i]) * good >= 0); const t = (x, i) => `<b class="${w[i] ? 'up' : ''}">${b ? Math.round(x * 100) + '<i>%</i>' : x}</b>`, mk = i => (b ? `<small>${sumOf(m.T[i], a)}-${sumOf(m.T[i], b)}</small>` : '');
    return `<div style="--i:${k}"><span class="lv">${t(v[0], 0)}${mk(1)}</span><s class="lf"><i style="width:${v[0] / mx * 100}%"></i></s><em>${n}</em><s class="rg"><i style="width:${v[1] / mx * 100}%"></i></s><span class="rv">${mk(0)}${t(v[1], 1)}</span></div>`; }).join('')}</div>`;
}
function subsOf(m) {
  const U = m.T[m.o.user0], out = app.sub && U.on.find(e => e.p.id === app.sub);
  return `<div class="ph"><p class="note" role="status">${out ? `Now pick who comes in for <b>${full(out.p)}</b>.` : 'Pick who comes out, then who goes in.'}</p><span class="set">Auto subs ${seg('auto', [[true, 'On'], [false, 'Off']], !U.manual)}</span></div>
    <div class="scroll"><table class="bt2"><thead><tr><th scope="col">On court</th><th scope="col">Rating</th><th scope="col" class="ph3">Energy</th><th scope="col">Pts</th><th scope="col">Fouls</th><th><span class="vh">Swap</span></th></tr></thead><tbody>${[...U.on, ...U.all.filter(e => !U.on.includes(e))].map((e, i) => `${i === 5 ? BENCH(6) : ''}<tr class="${app.sub === e.p.id ? 'me' : ''}" style="--i:${i}"><td><div class="pn2"><canvas data-face="${e.p.id}" data-side="${m.o.user0}"></canvas><div><b>${esc(e.p.fn[0] + '. ' + e.p.ln)}</b><small>${i < 5 ? POS[i] : e.p.pos}</small></div></div></td><td>${chip(ovr(e.p))}</td><td class="pc ${e.en < 45 ? 'low' : ''}"><div><b>${Math.round(e.en)}<i>%</i></b></div><s><i style="width:${Math.round(e.en)}%"></i></s></td><td class="pts">${e.s.pts}</td><td>${e.s.pf}</td><td><button data-a="sub" data-id="${e.p.id}" ${e.out || (i > 4 && !app.sub) ? 'disabled' : ''}>${i < 5 ? (app.sub === e.p.id ? 'Cancel' : 'Take out') : 'Bring in'}</button></td></tr>`).join('')}</tbody></table></div>`;
}

/* how your team attacks and how it guards. "Coach picks" hands it back to the bench */
const coachOf = m => {
  const T = m.T[m.o.user0], one = (k, h, A) => `<h3>${h}</h3><div class="ars pls" role="group" aria-label="${h}">${Object.keys(A).map(v => `<button data-a="playset" data-k="${k}" data-v="${v}" aria-pressed="${!T.auto && T[k] === v}"><b>${A[v].n}</b><span>${A[v].t}</span></button>`).join('')}</div>`;
  return `<div class="pd coa"><div class="chd"><h2>Coaching</h2><button data-a="playset" data-k="auto" aria-pressed="${!!T.auto}">Let the coach pick</button></div>${one('off', 'When you have the ball', PLAYS)}${one('def', 'When they have the ball', DEFS)}</div>`;
};

/* fills the right-hand side: the box score with its tabs, or whatever the pause menu has open */
function panel(m, fresh) {
  const el = sheet.querySelector('.bx'); if (!el) return; const v = m.over || app.ended ? 'box' : app.pv, k = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset : null, key = k && [k.a, k.v, k.id], q = app.ctx.L.mode === 'quick', old = el.querySelector('.scroll'), sx = old && !fresh ? [old.scrollLeft, old.scrollTop] : null;
  const tab = (id, h, st = '') => `<button data-a="bx" data-v="${id}" aria-pressed="${app.bx === id}" style="${st}">${h}</button>`;
  el.innerHTML = v === 'subs' ? subsOf(m) : v === 'coach' ? coachOf(m) : v === 'how' ? `<div class="pd">${HOW().replace(/<div class="row"><button class="go"[\s\S]*$/, '')}</div>` : v === 'quit' ? `<div class="pd ask2"><h2>Quit this game?</h2><p>${q ? 'The score is not kept.' : 'The game is not counted. You can play it again from the start.'}</p><div class="row"><button class="go" data-a="pmenu">Keep playing</button><button data-a="${q ? 'home' : 'tohub'}">Quit</button></div></div>`
    : `<div class="tabs" role="group" aria-label="Box score">${[1, 0].map(i => tab(i, `<canvas data-bd="${i}"></canvas><span class="fu">${esc(m.T[i].t.name)}</span><span class="ab" aria-hidden="true">${esc(m.T[i].t.abbr)}</span>`, inks(i))).join('')}${tab('t', '<span>Team stats</span>', '--m:#ffcf3a;--n:#0a0c1e;--a:#0a0c1e;--f:#ffcf3a')}</div>${app.bx === 't' ? versus(m) : boxOf(m, app.bx)}`;
  const t = tints(m); el.style.setProperty('--ta', t[1]); el.style.setProperty('--th', t[0]); el.style.setProperty('--tt', v === 'subs' ? '#25a552' : t[app.bx === 't' ? 1 : app.bx]); el.classList.toggle('an', !!fresh && !calm);
  faces(el, m); const sc = el.querySelector('.scroll'); if (sx && sc) { sc.scrollLeft = sx[0]; sc.scrollTop = sx[1]; }
  if (key) { const b = [...el.querySelectorAll('button')].find(b => b.dataset.a === key[0] && b.dataset.v === key[1] && b.dataset.id === key[2]); if (b) b.focus({ preventScroll: true }); }
}
function faces(el, m) {
  Screens.icons(el);
  el.querySelectorAll('canvas[data-bd]').forEach(c => { const i = +c.dataset.bd; Bug.badge(c, m.T[i].t, Bug.S.pal[i], Logos.isOwn(m.T[i].t.logo) && c.closest('.hero') ? 66 : 44); });
  el.querySelectorAll('canvas[data-face]').forEach(c => {
    const i = +c.dataset.side, e = m.T[i].all.find(e => e.p.id === +c.dataset.face), k = R.kits[i]; if (!e) return; const s = R.bust(e.p, i), w = c.dataset.big ? 62 : 44, h = c.dataset.big ? 58 : 42;
    c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(Art.canvas(s), Math.round((w - s.w) / 2), c.dataset.big ? h - s.h : 2); c.parentElement.style.setProperty('--kit', Bug.S.pal[i].main === '#f4f4f8' ? m.T[i].t.c1 : Bug.S.pal[i].main);
  });
}

/* ---------- your own logos ---------- */
const keepLogos = () => (MyLogos.count() ? store.set('logos', MyLogos.all()) : (() => { try { localStorage.removeItem('bankshot.logos'); } catch (e) { /* nothing kept */ } return true; })());
function logoRoom(msg = '') {
  const n = MyLogos.count(), top = sheet.querySelector('.lgs') ? sheet.scrollTop : 0;
  open(`<h2>Team logos</h2><div class="lgtop"><div><p>Add picture files of the real logos and the game turns each one into pixels, with the same shape and colours.</p><p class="note">PNG, SVG, JPG or WebP. Pick all 30 at once, or drop them here. Teams are matched by file name, like <b>lakers.png</b>. They stay on this device.</p></div><div class="row"><button class="go" data-a="logopick">Add logo files</button>${n ? '<button data-a="logoreset">Use drawn logos</button>' : ''}</div></div>
    <p class="lgmsg" role="status">${msg || (n ? `${n} of 30 teams use your logos.` : 'All 30 teams use the drawn logos.')}</p>
    <div class="lgs">${TEAMS.map(T => `<button data-a="logopick" data-v="${T[2]}" class="${MyLogos.has(T[2]) ? 'own' : ''}" aria-label="${esc(T[0] + ' ' + T[1])}: ${MyLogos.has(T[2]) ? 'your logo' : 'drawn logo'}. Choose a file"><canvas data-lg="${T[2]}"></canvas><span>${esc(T[1])}</span></button>`).join('')}</div>
    <input type="file" id="logofile" accept="image/*,.svg" multiple hidden><div class="row"><button data-a="close">Done</button></div>`);
  sheet.querySelectorAll('canvas[data-lg]').forEach(c => drawLogo(c, c.dataset.lg)); sheet.scrollTop = top; app.onclose = () => { if (app.s === 'title') demo(); if (app.s !== 'match') render(); };
}
async function takeLogos(files, only) {
  files = [...files].filter(f => /^image\//.test(f.type) || /\.(png|svg|jpe?g|webp|gif|avif)$/i.test(f.name)); if (!files.length) { logoRoom('No picture files there. Use PNG, SVG, JPG or WebP.'); return; }
  const say = $('.lgmsg'); let done = 0; const lost = [], broke = [];
  for (const f of files) { const k = only || MyLogos.match(f.name); if (!k) { lost.push(f.name); continue; } if (say) say.textContent = `Working on ${f.name}`; try { if (MyLogos.set(k, await MyLogos.load(f))) done++; else broke.push(f.name); } catch (e) { broke.push(f.name); } }
  const kept = keepLogos(), few = a => esc(a.slice(0, 3).join(', ') + (a.length > 3 ? ` and ${a.length - 3} more` : ''));
  logoRoom([done && `Added ${done} ${done === 1 ? 'logo' : 'logos'}. ${MyLogos.count()} of 30 teams use yours.`, lost.length && `No team found for ${few(lost)}. Click the team below to set it.`, broke.length && `Could not read ${few(broke)}.`, !kept && 'There was no room to save them, so they last until you close the game.'].filter(Boolean).join(' '));
}

/* settings that step to the next choice on every press */
const ONOFF = [[true, 'On'], [false, 'Off']], CYC = { diff: ['Level', LEVELS], cam: ['Camera', CAMS], rep: ['Replays', ONOFF], snd: ['Sound', ONOFF] }, cycOf = k => CYC[k][1].find(o => o[0] === app.set[k]) || CYC[k][1][0];
function pauseMenu(view = 'box') {
  const m = app.m; if (app.yd) { YD.pause(); return; } if (app.con) { app.paused = true; clearKeys(); open(`<h2>Paused</h2>${settings()}<div class="row"><button class="go" data-a="resume" data-first>Resume</button><button data-a="conquit">Leave the contest</button></div>`); return; } if (!m || !m.o || app.s !== 'match' || app.ff || app.ended || m.over) return; app.paused = true; clearKeys(); const was = app.pv; app.pv = view;
  if (modal.hidden || !sheet.querySelector('.hero')) {
    const it = (a, t, x = '') => `<button class="mi" data-a="${a}" data-pv="${x}">${t}</button>`;
    open(`${hero(m, 'Paused', gclock(m.clock), nth(m.q))}<div class="under"><div class="side">
      <nav class="mis" aria-label="Pause menu"><button class="mi main" data-a="resume">Resume${app.touch ? '' : '<kbd>Esc</kbd>'}</button>${it('pmenu', 'Box score', 'box')}${app.watch ? '' : it('coach', 'Coaching', 'coach')}${m.o.lock0 ? '' : it('subs', 'Substitutions', 'subs')}${app.watch ? '' : it('how2', 'Controls', 'how')}${m.o.brk ? `<button class="mi" data-a="time" ${m.T[m.o.user0].tos < 1 || m.brk ? 'disabled' : ''}>Timeout<i>${m.T[m.o.user0].tos} left</i></button>` : ''}${it('take', app.watch ? 'Take control' : 'Watch the rest')}${it('ff', 'Simulate the rest')}${it('quit', 'Quit game', 'quit')}</nav>
      <div class="opts">${(app.watch ? ['cam', 'rep', 'snd'] : ['diff', 'cam', 'rep', 'snd']).map(k => `<button class="cy" data-a="cyc" data-k="${k}"><span>${CYC[k][0]}</span><b>${cycOf(k)[1]}</b></button>`).join('')}</div></div><section class="bx" aria-label="Details"></section></div>`, 'jumbo');
    arena(m); panel(m, true);
  } else { panel(m, view !== was); const b = sheet.querySelector('.bx'); if (b && b.getBoundingClientRect().top > innerHeight * 0.55) b.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }
  sheet.querySelectorAll('.mi[data-pv]').forEach(b => b.dataset.pv && b.setAttribute('aria-current', b.dataset.pv === view));
}
function arena(m) { modal.style.setProperty('--sa', Bug.S.pal[1].main); modal.style.setProperty('--sh', Bug.S.pal[0].main); faces(sheet, m); sheet.classList.toggle('in', !calm); }
/* arrow keys walk the menu and flip the box score */
function steer(e) {
  const d = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[e.code], x = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1 }[e.code]; if ((!d && !x) || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault();
  if (d) { const L = [...sheet.querySelectorAll('.side .mi')], i = L.indexOf(document.activeElement); L[i < 0 ? (d > 0 ? 0 : L.length - 1) : (i + d + L.length) % L.length].focus(); }
  else if (sheet.querySelector('.tabs')) { const o = [1, 0, 't']; app.bx = o[(o.indexOf(app.bx) + x + 3) % 3]; panel(app.m, true); }
}

/* ---------- watching: breaks, replays and the bar of TV controls ---------- */
const BRK = { to: 30, q: 60, half: 120 }, mark = (k, on) => root.classList.toggle(k, !!on), KEY = t => (app.touch ? '' : `<kbd>${t}</kbd>`);
function tvBar() {
  const el = $('#tv'); mark('watch', app.watch); el.hidden = !app.watch; if (!app.watch) { mark('quiet', false); return; } const had = document.activeElement && el.contains(document.activeElement) && document.activeElement.dataset.v;
  el.innerHTML = `<b>Live</b><span class="seg" role="group" aria-label="Speed">${[1, 2, 4].map(v => `<button data-a="speed" data-v="${v}" aria-pressed="${v === app.speed}">${v}x</button>`).join('')}</span><button class="sm" data-a="skipq">Skip quarter</button><button class="sm" data-a="ff">Skip to final</button>`;
  if (had) { const b = el.querySelector(`[data-v="${had}"]`); if (b) b.focus(); }
}
/* back to a plain court view, whatever was on */
function tvOff() {
  if (app.rp) { Replay.close(R, app.rp); app.rp = null; fit(); } app.cut = null; app.gw = null; app.tense = 0; R.burst = null; if (app.show) { app.show = null; R.show = null; } mark('show', false); $('#show').hidden = true; R.empty = false; Replay.S.due = null; app.slow = app.stop = 0; mark('rpl', false); mark('brk', false); for (const k of ['#wipe', '#brk', '#rpl']) $(k).hidden = true;
}
/* a sweep across the screen in team colours; f runs while the screen is covered, and play holds until then */
function sweep(i, f) {
  if (app.cut && app.cut.f) return; if (calm) { f(); return; } const w = $('#wipe'), P = Bug.S.pal, a = P[i == null ? 1 : i], b = P[i == null ? 0 : i];
  w.style.cssText = `--w1:${a.main};--w2:${i == null ? b.main : a.a};--w3:#0a0c1e`; const c = w.querySelector('canvas'); c.hidden = i == null; if (i != null) Bug.badge(c, app.m.T[i].t, a, 44);
  w.hidden = false; w.className = ''; void w.offsetWidth; w.className = 'go'; app.cut = { t: 0, f }; Snd.play('whoosh');
}
function breakOn(m, now) {
  const k = m.brk.k, T = m.brk.team, side = i => m.T[i].all.filter(e => e.s.min > 0).sort((a, b) => b.s.pts - a.s.pts || b.s.reb + b.s.ast - a.s.reb - a.s.ast).slice(0, 2).map(e => { const s = e.s; return `<li style="${inks(i)}"><div><canvas data-face="${e.p.id}" data-side="${i}"></canvas></div><p><b>${esc(e.p.fn[0] + '. ' + e.p.ln)}</b><span>${s.pts} pts, ${s.reb} reb, ${s.ast} ast</span></p><strong>${s.fga ? Math.round(s.fgm / s.fga * 100) + '<i>%</i>' : '-'}<small>${s.fgm}-${s.fga} FG</small></strong></li>`; }).join('');
  const show = () => {
    const el = $('#brk'), t = tints(m); R.empty = k === 'half'; mark('brk', true); el.className = now || calm ? '' : k === 'to' ? 'late' : 'soon'; el.style.cssText = `--ta:${t[1]};--th:${t[0]};${T == null ? '' : inks(T)}`;
    el.innerHTML = `<header class="${T == null ? '' : 'tm2'}"><h2>${k === 'to' ? `${esc(m.T[T].t.name)} timeout` : k === 'half' ? 'Half-time' : m.q >= 4 ? 'Going to overtime' : `End of the ${nth(m.q)}`}</h2><p class="cd"><span class="vh">Play starts again in</span><b></b></p><button class="go" data-a="skipb">Skip${KEY('Space')}</button></header><div class="bk"><ul>${side(1)}${side(0)}</ul>${versus(m, [0, 1, 3, 4, 7])}</div>`;
    el.hidden = false; app.cd = null; faces(el, m); clockDown(m); app.jam = 1.6;
  };
  if (k === 'half' && !now) sweep(null, show); else show();
}
function clockDown(m) { const s = Math.max(0, Math.ceil(m.brk.t)); if (app.cd === s) return; app.cd = s; const b = $('#brk .cd b'); if (b) { b.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); b.classList.toggle('low', s <= 5); } }
function breakOff() { R.empty = false; mark('brk', false); $('#brk').hidden = true; }
function breakEnd() { const m = app.m; if (!m || !m.brk) return; sweep(m.brk.k === 'to' ? m.brk.team : null, () => { if (m.brk) { if (m.brk.k !== 'to') Snd.play('buzzer'); m.skip(); } }); }
/* a big moment: hold play, run it again slowly from closer, then carry on */
function rollBack(m, d) {
  sweep(d.team, () => {
    const P = Replay.open(R, m, d); if (!P) return; app.rp = P; P.age = 0; app.slow = app.stop = 0; zoom = 1; $('#cv').style.transform = ''; mark('rpl', true); const s = d.by.s, el = $('#rpl'); el.style.cssText = inks(d.team);
    el.innerHTML = `<b class="tag">Replay</b><div class="cap"><strong>${esc(d.say)}</strong><span>${full(d.by.p)}, ${s.pts} ${s.pts === 1 ? 'point' : 'points'}</span></div><button class="go" data-a="skipr">Skip${KEY('Space')}</button>`; el.hidden = false; fit();
  });
}
function replaying(dt) {
  const P = app.rp, n = P.n; if (!app.paused) { P.age += dt; Replay.step(P, dt); if (P.n !== n) fit(); } for (const e of Replay.draw(R, P, app.paused ? 0 : dt)) Snd.play(e.k, e); R.crowd = Math.max(R.crowd, 0.5); Snd.level(app.paused ? 0 : 0.07);
  if (P.done && !app.paused && !app.cut) sweep(P.d.team, () => { Replay.close(R, P); app.rp = null; mark('rpl', false); $('#rpl').hidden = true; const c = [R.cx, R.cy]; fit(); [R.cx, R.cy] = c; });
}
/* Space or Enter: end whatever is holding up play. A press meant for a shot a moment ago does not count */
function skipNow() {
  const m = app.m; if (app.con) { const C = app.con, w = conIn(C)[C.i]; if (C.ph === 'pick' || (w && w.p === C.me && ['run', 'shoot', 'count'].includes(C.ph))) return false; conSkip(); return true; } if (app.show) { app.show.skip(); return true; } if (app.cut) return true; if (app.rp) { if (app.rp.age > 0.5) app.rp.done = true; return true; } if (m.brk) { if (m.pt > 0.7) breakEnd(); return true; } return false;
}
for (const n of ['pointermove', 'pointerdown', 'keydown']) addEventListener(n, () => { app.mvT = performance.now() / 1000; }, { passive: true });

/* ---------- match flow ---------- */
/* name cards for n people */
function seats(n) { for (let i = 2; i < 5; i++) $('#who' + i).hidden = i > n; mark('two', n > 1); mark('four', n > 2); }
const apart = () => app.two === 1 || app.two === 4;                      // people on both sides
/* o: stage 0 to 3 for the court, theme: a themed floor, crazy: big heads and low gravity, two: 1 against each other, 2 on the same team, 4 for two on each, again: straight back in, teams: ready-made sides, label: what the game is for */
function startMatch(L, h, a, user, lock, watch, o = {}) {
  const A = o.teams ? o.teams[0] : LG.matchTeam(L, h), B = o.teams ? o.teams[1] : LG.matchTeam(L, a), stage = o.stage || 0, rival = o.teams ? '' : EX.rival(L, h, a), two = watch ? 0 : o.two || 0, them = 1 - user, S = { 1: [user, them], 2: [user, user], 4: [user, user, them, them] }[two]; Input.people = S ? S.length : 1; app.two = two;
  const m = new Match(A, B, { qlen: app.set.qlen, user: watch ? null : user, lock: watch ? null : lock || null, seats: S, crazy: !!o.crazy, stage, rival: !!rival, diff: watch ? 1 : app.set.diff, brk: app.set.brk ? BRK : null, plan: watch || apart() || o.teams ? null : app.set.plan }); m.o.user0 = user; m.o.lock0 = lock || null; if (lock && L.mode === 'career' && !o.teams) m.o.story = Object.assign({ id: lock, team: user }, Story.feel(L)); m.o.neutral = (!!watch && L.mode === 'quick') || apart();
  tvOff(); app.watch = !!watch; app.speed = 1; Replay.reset(); Replay.S.on = app.set.rep;
  app.m = m; app.ctx = { L, h, a, o, rival, stage }; app.goals = L.mode !== 'quick' && !watch && !o.teams ? EX.goals(L, app.set.qlen) : null; app.hit = {}; app.gw = null; app.jam = 0; app.house = { t: 0, next: 14 }; app.paused = false; app.ended = false; app.ff = false; app.says = []; app.sub = null; app.whoId = null; app.endT = 0; app.bx = user;
  if (A.kit == null && B.kit == null && real(A) && Math.random() < 0.3) A.kit = pick([0, 2, 2]);   // home teams do not always wear the same jersey
  R.setTeams(A, B, { stage, theme: o.theme, crazy: !!o.crazy, rival: !!rival, sign: m.o.story && user === 0 && m.o.story.fan > 0.25 ? L.players[lock] : null }); R.pops = []; R.pad = 0; R.crowd = 0.9; Mus.stop(); R.follow(m, true); clearKeys(); go('match'); app.keyT = 0; $('#keys').classList.remove('gone'); app.bug = {}; Bug.build($('#bug'), m, R.kits); keysHint(true); tvBar(); seats(S ? S.length : 1);
  if (app.set.intro && !calm && !o.again) intro(); else banner(`${A.name} v ${B.name}`, 1.8);
  if ((!app.set.seen || (two && !app.set.seen2)) && !watch) { app.paused = true; app.startAfter = true; open(HOW()); }
}
function demo() {
  const L = app.quick, n = L.teams.length, a = rint(0, n - 1); let b = rint(0, n - 2); if (b >= a) b++;
  const A = LG.matchTeam(L, a), B = LG.matchTeam(L, b); app.m = new Match(A, B, { qlen: 300, user: null }); app.m.demo = true; R.setTeams(A, B, { stage: app.demoStage || 0 }); R.pops = []; app.paused = false; app.ended = false; app.show = null; app.gw = null; app.two = 0; Input.people = 1; seats(0);
  for (let i = 0; i < 260; i++) app.m.tick(); app.m.ev.length = 0; R.follow(app.m, true);
}
function finish() {
  const m = app.m; if (app.ended) return; tvOff(); app.ended = true; app.ff = false; banT = 0; $('#banner').classList.remove('on');
  const { L, h, a } = app.ctx, u = m.o.user0, my = m.T[u], op = m.T[1 - u], win = my.score > op.score, w = win ? u : 1 - u;
  const G = app.goals && !app.watch ? app.goals.map(g => Object.assign({ t: g.t }, EX.prog(g, m, u, L.mode === 'career' ? L.me : null))) : null, was = L.hist && L.hist.length;
  const boxes = {}; for (const T of m.T) for (const e of T.all) if (e.s.min > 0) { const s = Object.assign({}, e.s); boxes[e.p.id] = s; }
  const r = { h, a, hs: m.T[0].score, as: m.T[1].score, box: boxes }, me = L.mode === 'career' ? my.all.find(e => e.p.id === L.me && e.s.min > 0) : null;
  let extra = '', grade = '';
  if (L.mode === 'quick' && !app.ctx.o.teams) { const K = app.ser && app.ser.key === [h, a].join() ? app.ser : (app.ser = { key: [h, a].join(), w: [0, 0] }), W = K.w; W[w]++; if (W[0] + W[1] > 1) extra = `<p class="won2 srs">Series <b>${W[0] === W[1] ? `tied ${W[0]}-${W[1]}` : `${esc(m.T[W[0] > W[1] ? 0 : 1].t.name)} lead ${Math.max(...W)}-${Math.min(...W)}`}</b></p>`; }
  app.title = null; if (app.ctx.o.done) app.ctx.o.done(r, m); if (L.mode !== 'quick' && !app.ctx.o.teams) { LG.advance(L, app.set.qlen, r); const n = G ? G.filter(g => g.ok).length : 0; if (n) { L.tp += n; L.lastTp += n; } const ups = me && !app.watch ? EX.earn(L.players[L.me], me.cnt, me.s) : []; app.ups = ups; if (L.hist.length > was && L.hist[0].won) app.title = L.hist[0].fmvp ? L.hist[0].fmvp.id : 0; save(); if (me && L.lastGrade) grade = L.lastGrade.g; extra = `<p class="won2"><b>+${L.lastTp}</b> training ${L.lastTp === 1 ? 'point' : 'points'}</p>${G ? `<ul class="gls" aria-label="Goals">${G.map(g => `<li class="${g.ok ? 'ok' : ''}"><i aria-hidden="true"></i>${esc(g.t)}<b>${g.ok ? '+1' : g.late ? '' : `${g.v} of ${g.n}`}</b></li>`).join('')}</ul>` : ''}${ups.map(([k, l]) => `<p class="won2 bup">${medal(k, l)}<span>New badge: ${['', 'Bronze', 'Silver', 'Gold'][l]} ${EX.BADGES[k].n}</span></p>`).join('')}`; }
  const val = s => s.pts * 1.4 + s.reb * 0.7 + s.ast + s.stl * 1.4 + s.blk * 1.4 - (s.fga - s.fgm) * 0.35 - s.to * 0.7, best = me || m.T[w].all.slice().sort((x, y) => val(y.s) - val(x.s))[0], bi = me ? u : w, s = best.s;
  const pc = (n, x, y) => `<div><b>${y ? Math.round(x / y * 100) + '<i>%</i>' : '-'}</b><s><i style="width:${y ? x / y * 100 : 0}%"></i></s><small>${n} ${x}-${y}</small></div>`;
  if (app.ctx.stage === 2 && L.mode === 'quick' && (win || m.o.neutral)) app.title = best.p.id;
  if (win || m.o.neutral) { Snd.play('win'); if (!calm) R.confetti([m.T[w].t.c1, m.T[w].t.c2, '#ffffff', '#ffcf3a']); }
  app.bx = u;
  open(`${hero(m, m.o.neutral ? (app.two === 1 ? `Player ${m.U[0].team === w ? 1 : 2} wins` : app.two === 4 ? `Players ${m.U[0].team === w ? '1 and 2' : '3 and 4'} win` : `${esc(m.T[w].t.name)} win`) : win ? 'You win!' : 'You lose', 'Final', m.T[0].qs.length > 4 ? 'After ' + (m.T[0].qs.length > 5 ? m.T[0].qs.length - 4 + ' overtimes' : 'overtime') : m.T[w].score - m.T[1 - w].score === 1 ? 'By 1 point' : `By ${m.T[w].score - m.T[1 - w].score} points`, w)}<div class="under"><div class="side">
    <div class="pg" style="${inks(bi)}"><h2>${me ? 'Your game' : 'Player of the game'}</h2>${grade ? `<span class="gr" aria-label="Grade ${grade}">${grade}</span>` : ''}<div class="ph2"><u aria-hidden="true">${best.p.n}</u><canvas data-face="${best.p.id}" data-side="${bi}" data-big="1"></canvas></div><strong>${full(best.p)}</strong><div class="three"><div><b>${s.pts}</b>Pts</div><div><b>${s.reb}</b>Reb</div><div><b>${s.ast}</b>Ast</div></div><div class="pcs">${pc('FG', s.fgm, s.fga)}${pc('3PT', s.tpm, s.tpa)}${pc('FT', s.ftm, s.fta)}</div></div>${extra}
    <nav class="mis" aria-label="What next">${app.title != null ? '<button class="mi main" data-a="trophy">Lift the trophy</button>' : app.ctx.o.teams ? '<button class="mi main" data-a="star">Continue</button>' : L.mode === 'quick' ? `<button class="mi main" data-a="rematch">${app.watch ? 'Watch a rematch' : 'Rematch'}</button><button class="mi" data-a="chteams">Change teams</button><button class="mi" data-a="home">Main menu</button>` : '<button class="mi main" data-a="tohub">Continue</button>'}</nav></div><section class="bx" aria-label="Box score"></section></div>`, 'jumbo final');
  arena(m); panel(m, true); countUp();
}
/* the final scores run up from zero; the real numbers are already in the page if this never gets to run */
function countUp() {
  if (calm) return; const N = [...sheet.querySelectorAll('.hero strong')], t0 = performance.now(); const f = () => { const k = Math.min(1, (performance.now() - t0 - 250) / 900), q = k < 0 ? 0 : 1 - Math.pow(1 - k, 3); for (const e of N) { if (!e.isConnected) return; e.textContent = Math.round(+e.dataset.n * q); } if (k < 1) requestAnimationFrame(f); }; f(); setTimeout(() => N.forEach(e => { e.textContent = e.dataset.n; }), 1400);
}
let banT = 0;
function banner(t, s = 1.6) { const b = $('#banner'); b.textContent = t; b.classList.add('on'); banT = s; }

const put = (id, v) => { if (app.bug[id] !== v) { app.bug[id] = v; $('#' + id).textContent = v; } };
function hud(dt) {
  const m = app.m; Bug.tick(m, app.paused ? 0 : dt, app.ff);
  m.U.forEach((u, k) => whoCard(m, k)); if (app.goals && !app.watch && !m.over && (app.gt = (app.gt || 0) - dt) < 0) { app.gt = 0.4; goalCheck(m); }
  keysHint();
}
/* the name panel of whoever a person is controlling, with their takeover bar */
function whoCard(m, k) {
  const u = m.U[k], e = u && u.ctl, el = $('#who' + (k ? k + 1 : '')), P = 'w' + k; if (!e) return;
  if (app.hit[P] !== e.p.id || !el.firstChild) {
    app.hit[P] = e.p.id; const T = m.T[e.team].t, K = R.kits[e.team], c = Art.lum(K.main) > 0.8 ? T.c1 : K.main, s = R.bust(e.p, e.team); el.innerHTML = `<canvas width="62" height="62"></canvas><div><b class="${!app.two && (e.p.fn + e.p.ln).length > 17 ? 'lgn' : ''}">${app.two ? `<i class="pl${k}">P${k + 1}</i>` : ''}${esc(app.two ? e.p.ln : e.p.fn + ' ' + e.p.ln)}</b><span>${e.p.pos}, rated ${ovr(e.p)}</span><span class="ws"></span><u class="tkb"><i></i><em></em></u></div>`;
    el.querySelector('canvas').getContext('2d').drawImage(Art.canvas(s), Math.round(31 - s.w / 2), 62 - s.h + 1); el.style.setProperty('--tc', Art.mixh(c, '#0a0c1e', 0.25)); app.hit[P + 's'] = app.hit[P + 't'] = null;
  }
  const put = (id, v, f) => { if (app.hit[P + id] !== v) { app.hit[P + id] = v; f(v); } }; put('s', `${e.s.pts} pts, ${e.s.reb} reb, ${e.s.ast} ast`, v => { el.querySelector('.ws').textContent = v; });
  const on = e.tkT > 0, full = !on && e.tk >= 100, w = Math.round(on ? e.tkT / m.tkLen() * 100 : e.tk); put('t', (on ? 'o' : full ? 'f' : '') + w, () => { const b = el.querySelector('.tkb'); b.className = 'tkb' + (on ? ' on' : full ? ' full' : ''); b.firstChild.style.width = w + '%'; b.lastChild.textContent = on ? 'On takeover' : full ? `Takeover: ${tkKey(k)}` : 'Takeover'; });
}
const isPS = () => { const p = Input.P.find(p => p.pad && p.pad.on); return !!p && !/xbox|045e|xinput/i.test(p.pad.g.id) && /054c|playstation|dualsense|dualshock|wireless controller/i.test(p.pad.g.id); }, padOn = k => !!(Input.P[k].pad && Input.P[k].pad.on);
const tkKey = k => (app.touch ? 'tap here' : padOn(k) && (k || Input.S.last === 'pad') ? 'push the right stick in' : k ? 'press comma' : 'press E');
function goalCheck(m) {
  app.goals.forEach((g, i) => { if (app.hit['g' + i]) return; const r = EX.prog(g, m, m.o.user0, app.ctx.L.mode === 'career' ? app.ctx.L.me : null); if (r.ok && !r.late) { app.hit['g' + i] = 1; toast(`Goal done: ${g.t}`, '+1 training point'); Snd.play('goal'); } });
}
let toT = 0;
function toast(a, b) { const t = $('#toast'); t.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`; t.hidden = false; t.className = ''; void t.offsetWidth; t.className = 'on'; clearTimeout(toT); toT = setTimeout(() => { t.hidden = true; }, 3200); }

/* ---------- the arena around the game ---------- */
/* organ riffs in the gaps, DE-FENSE when the visitors settle into their attack, a drum roll late on. Never two at once */
function house(m, dt) {
  const H = app.house; if (!H || m.over) return; H.t += dt; const close = m.q >= 4 && Math.abs(m.T[0].score - m.T[1].score) <= 6, tense = close ? clamp(1 - m.clock / Math.max(45, m.o.qlen * 0.4), 0, 1) : 0; app.tense = tense; if (tense > 0) R.crowd = Math.max(R.crowd, 0.28 + tense * 0.42);
  if (m.ph === 'ft' && m.ft && m.ft.e.team === 1 && m.ft.st === 'aim') R.crowd = Math.max(R.crowd, 0.74);
  if (app.jam > 0 && (app.jam -= dt) <= 0) { H.next = H.t + 8 + (pick([0, 1]) ? Mus.beat(2, 0.9) : Mus.riff()); return; }
  if (H.t < H.next) return; const loud = (m.o.story && m.o.story.team === 0 ? 1 - Math.max(0, m.o.story.fan) * 0.35 : 1) * (m.o.stage ? 0.7 : 1) * (m.o.rival ? 0.8 : 1) * (close ? 0.6 : 1);
  if (m.ph === 'live' && m.pos === 1 && m.front && m.sc > 8 && m.sc < 20 && m.b.h) { const n = close || (m.o.story && m.o.story.team === 0 && m.o.story.fan > 0.6) ? 3 : 2; H.next = H.t + Mus.chant(n, close ? 1.15 : 0.9) + rnd(16, 30) * loud; R.crowd = Math.max(R.crowd, 0.62); }
  else if (m.ph === 'live' && m.pos === 0 && !m.front && m.b.h && Math.random() < 0.02) H.next = H.t + Mus.riff() + rnd(14, 26) * loud;
  else if (m.ph === 'wait' && Math.random() < 0.006) H.next = H.t + Mus.beat(1, 0.8) + rnd(14, 24) * loud;
}

/* ---------- line-ups ---------- */
const rounds = n => ['Playoffs', 'Playoffs', 'NBA Finals', 'All-Star weekend'][n];
const plate = (e, i, big) => `<div class="pl8 ${big ? 'big' : ''}" style="${inks(i)}"><div class="fc8"><canvas data-face="${e.p.id}" data-side="${i}" data-big="1"></canvas></div><div><span>${esc(e.p.fn)}</span><strong>${esc(e.p.ln)}</strong><small>${{ PG: 'Point guard', SG: 'Shooting guard', SF: 'Small forward', PF: 'Power forward', C: 'Center' }[e.p.pos]}, ${fmtHt(e.p.ht)}</small></div><em>${e.p.n}</em></div>`;
function intro() {
  const m = app.m, el = $('#show'), C = app.ctx, put = (h, c) => { el.querySelector('.sb').innerHTML = h; el.className = c || ''; faces(el, m); };
  mark('show', true); el.innerHTML = `<div class="sb"></div><button class="go" data-a="skips">Skip${KEY('Space')}</button>`; el.hidden = false;
  app.show = new Show.Intro(R, m, {
    open(T) { put(`<div class="tcard"><div style="${inks(1)}"><canvas data-bd="1"></canvas><b>${esc(T[1].t.name)}</b></div><i>at</i><div style="${inks(0)}"><canvas data-bd="0"></canvas><b>${esc(T[0].t.name)}</b></div></div><p class="sub8">${esc(C.rival || C.o.label || (C.stage ? rounds(C.stage) : real(T[0].t) ? ARENA[T[0].t.logo] : T[0].t.city))}</p>`, 'mid'); },
    five(i) { put(`<div class="fv8" style="${inks(i)}"><h2><canvas data-bd="${i}"></canvas>${esc(m.T[i].t.name)}</h2><ol>${m.T[i].on.map((e, k) => `<li style="--i:${k}"><b>${e.p.n}</b><span>${esc(e.p.fn[0] + '. ' + e.p.ln)}</span><i>${POS[k]}</i></li>`).join('')}</ol></div>`, 'low'); },
    one(i, e) { put(plate(e, i, true), 'low'); }, end(T) { put(`<p class="shout" style="${inks(0)}">${esc(T[0].t.name)}!</p>`, 'mid'); },
    close() { el.hidden = true; el.innerHTML = ''; mark('show', false); app.show = null; acc = 0; for (const k in edge) edge[k] = false; clearKeys(); R.follow(m, true); R.crowd = 0.9; Mus.drum(); banner(app.ctx.stage === 2 ? 'The Finals' : 'Tip-off', 1.5); }
  });
}
/* the winners get their trophy, then the champions screen */
function trophy() {
  const m = app.m, w = m.T[0].score > m.T[1].score ? 0 : 1, el = $('#show'), T = m.T[w].t, id = app.title, L = app.ctx.L, h = L.mode === 'quick' ? null : L.hist[0], e = m.T[w].all.find(e => e.p.id === id) || m.T[w].all.slice().sort((a, b) => b.s.pts - a.s.pts)[0]; close(); app.paused = false; app.title = null; app.bx = w;
  const ln = h && h.fmvp ? h.fmvp.l : { pts: e.s.pts, reb: e.s.reb, ast: e.s.ast }, F = h && L.po ? L.po.rounds[L.po.rounds.length - 1][0] : null, sc = F ? `${Math.max(F.wa, F.wb)}-${Math.min(F.wa, F.wb)}` : `${m.T[w].score}-${m.T[1 - w].score}`, f = v => (h ? f1(v) : v);
  if (R.stage !== 2) R.setTeams(m.T[0].t, m.T[1].t, { stage: 2 }); mark('show', true); el.innerHTML = `<div class="sb"></div><button class="go" data-a="skips">Skip${KEY('Space')}</button>`; el.hidden = false; const put = (s, c) => { el.querySelector('.sb').innerHTML = s; el.className = c; faces(el, m); };
  app.show = new Show.Trophy(R, m, w, e.p.id, {
    champs() { put(`<div class="chm" style="${inks(w)}"><canvas data-bd="${w}"></canvas><p>${h ? yr(L) + ' ' : ''}champions</p><strong>${esc(T.name)}</strong></div>`, 'top'); },
    mvp() { put(`<div class="chm" style="${inks(w)}"><canvas data-bd="${w}"></canvas><p>${h ? yr(L) + ' ' : ''}champions</p><strong>${esc(T.name)}</strong></div><div class="fm8"><b>Finals MVP</b>${plate(e, w, true)}<ul><li><b>${f(ln.pts)}</b>Pts</li><li><b>${f(ln.reb)}</b>Reb</li><li><b>${f(ln.ast)}</b>Ast</li></ul></div>`, 'top'); },
    close() { app.show = null; el.hidden = true; el.innerHTML = ''; mark('show', false); Snd.play('win'); open(`<div class="chs" style="${inks(w)}"><canvas data-cup="1"></canvas><div class="cht"><span>${h ? yr(L) : 'Finals'} champions</span><h2>${esc(T.city)}<br>${esc(T.name)}</h2><p>${F ? `Won the Finals ${sc}. ${L.teams[L.my].w}-${L.teams[L.my].l} in the season.` : `Won ${sc}.`}</p><div class="fm8"><b>Finals MVP</b>${plate(e, w, true)}<ul><li><b>${f(ln.pts)}</b>Pts</li><li><b>${f(ln.reb)}</b>Reb</li><li><b>${f(ln.ast)}</b>Ast</li></ul></div><div class="row"><button class="go" data-a="${h ? 'tohub' : 'home'}">Continue</button></div></div></div>`, 'jumbo champs'); arena(m); Screens.cup(sheet.querySelector('[data-cup]')); }
  });
}
function keysHint(force) {
  const m = app.m, e = m.ctl, gl = !!e && m.canGlass(e), emo = !!e && m.b.h !== e && m.yard !== 'gym' && !m.solo && !m.camp && m.ph !== 'ft', dead = emo && (m.ph === 'wait' || !!m.chk), solo1 = m.yard === 'gym' || (m.yard && m.n === 1), off = !!(e && (m.b.h === e || (m.pos === e.team && !m.o.lock))), k = m.ph === 'ft' && m.ft && m.ft.e.team === m.o.user ? 'ft' : off ? 'off' : m.pos === (e && e.team) ? 'lock' : m.o.lock ? 'ldef' : 'def', sp = !!e && k === 'off' && m.b.h === e ? (e.post ? 'Face up' : gl ? (app.touch ? 'Glass' : 'Off the glass') : m.canPost(e) ? 'Post up' : solo1 ? '' : 'Screen') : !solo1 && (k === 'lock' || k === 'off') ? 'Screen' : '', T0 = e && m.T[e.team], pl = m.camp ? '' : m.yard === 'gym' ? (m.g ? 'Defender off' : 'Defender on') : !T0 || k === 'ft' || m.solo || m.yard ? '' : m.pos === e.team ? PLAYS[T0.off].n : DEFS[T0.def].n, hk = k + Input.S.last + sp + pl + emo + dead; if (!force && app.hint === hk) return; app.hint = hk;
  const H = { off: ['Shoot', 'Pass', 'Dribble move'], def: ['Jump', 'Switch', 'Steal'], ldef: ['Jump', '', 'Steal'], lock: ['Jump', 'Call for ball', ''], ft: ['Hold, let go in green', '', ''] }[k].map((x, i) => (solo1 && i === 1 ? '' : x)), pd = Input.S.last === 'pad' && padOn(0), ps = pd && isPS();
  const N = pd ? (ps ? ['Stick', 'R2', k === 'def' || k === 'ldef' || k === 'lock' ? '\u25b3' : '\u25a1', '\u2715', k === 'def' || k === 'ldef' ? '\u25a1' : '\u25cb', 'Options', 'L1', 'R1', 'L3'] : ['Stick', 'RT', k === 'def' || k === 'ldef' || k === 'lock' ? 'Y' : 'X', 'A', k === 'def' || k === 'ldef' ? 'X' : 'B', 'Menu', 'LB', 'RB', 'LS']) : ['WASD', 'Shift', 'Space', app.two ? 'F' : 'J', app.two ? 'G' : 'K', 'Esc', 'Q', 'R', 'C'];
  $('#keys').innerHTML = `<div><kbd>${N[0]}</kbd>Move</div><div><kbd>${N[1]}</kbd>Sprint</div><div><kbd>${N[2]}</kbd>${H[0]}</div>${H[1] ? `<div><kbd>${N[3]}</kbd>${H[1]}</div>` : ''}${H[2] ? `<div><kbd>${N[4]}</kbd>${H[2]}</div>` : ''}${sp ? `<div><kbd>${N[6]}</kbd>${sp}</div>` : ''}${pl ? `<div><kbd>${N[7]}</kbd>${pl}</div>` : ''}${emo ? `<div><kbd>${N[8]}</kbd>Emote</div>` : ''}<div><kbd>${N[5]}</kbd>Pause</div>`;
  const P = { off: ['Shoot', 'Pass', 'Move'], def: ['Jump', 'Switch', 'Steal'], ldef: ['Jump', '', 'Steal'], lock: ['Jump', 'Call', ''], ft: ['Shoot', '', ''] }[k].map((x, i) => (solo1 && i === 1 ? '' : x)); $('#pA').textContent = P[0]; $('#pC').textContent = P[1]; $('#pB').textContent = P[2]; $('#pC').style.visibility = P[1] ? '' : 'hidden'; $('#pB').style.visibility = P[2] ? '' : 'hidden'; $('#pD').textContent = sp; $('#pD').style.visibility = sp ? '' : 'hidden'; $('#pE').textContent = dead ? 'Emote' : pl; $('#pE').dataset.p = dead ? 'ta' : 'pl'; $('#pE').style.visibility = dead || pl ? '' : 'hidden';
}

function events(m, quiet) {
  for (const e of m.ev) {
    if (!quiet && !m.demo) { if (!m.solo) Replay.note(e, m); if (e.k === 'brk') breakOn(m); else if (e.k === 'brkend') { breakOff(); R.follow(m, true); } }
    if (!quiet) R.event(e, m);
    if (!quiet && !m.demo && !m.solo && !m.yard) Bug.event(e, m);
    if (e.k === 'pop') { if (!quiet) R.addPop(e); }
    else if (e.k === 'say') { if (!m.demo) { app.says.unshift(e.t); app.says.length = Math.min(3, app.says.length); $('#say').innerHTML = app.says.map(s => `<p>${esc(s)}</p>`).join(''); } }
    else if (e.k === 'qend') { if (!quiet && !m.demo) banner(e.q === 2 ? 'Half-time' : e.q >= 4 ? 'Overtime!' : `End of quarter ${e.q}`, 2.4); }
    else if (e.k === 'qstart') { R.follow(m, true); }
    else if (e.k === 'plan') { if (!quiet) { const p = (e.off ? PLAYS : DEFS)[e.p]; toast(p.n, p.t); Snd.play('plan'); if (!apart() && !app.ctx.o.teams) { const T = m.T[e.team]; app.set.plan = { off: T.off, def: T.def }; saveSet(); } } }
    else if (e.k === 'over') { if (m.demo) { demo(); return; } if (!quiet) { edge.shoot = false; const W = m.T[m.T[0].score > m.T[1].score ? 0 : 1]; banner(m.yard && !apart() && m.T[0] === W && app.yd ? 'You win!' : m.yard ? (m.n > 1 ? `${W.on[0].p.ln}'s side wins!` : `${W.on[0].p.ln} wins!`) : `${W.t.name} win!`, 9); } if (!quiet && !calm) { const w = m.T[m.T[0].score > m.T[1].score ? 0 : 1].t; R.confetti([w.c1, w.c2, '#ffffff', '#ffcf3a']); } }
    else if (!quiet) {
      if (e.k === 'cheer') R.crowd = Math.max(R.crowd, e.v);
      if (!m.demo) moment(e, m);
      if (!calm && !m.demo) { if (e.k === 'dunk') { R.shake = e.big ? 4.6 : 3.2; app.stop = e.big ? 0.13 : 0.075; } else if (e.k === 'block') { R.shake = 1.8; app.stop = 0.06; } }
      if (!m.demo) Snd.play(e.k, e);
    }
    if (e.k === 'pop' && (e.text === 'POSTER!' || e.text === 'ANKLES!') && !calm && !quiet && !m.demo) app.slow = 0.7;
  }
  m.ev.length = 0;
}

/* big moments get more than a sound */
function moment(e, m) {
  const mine = q => q && m.human(q), who = q => m.U.findIndex(u => u.ctl === q);
  if (e.k === 'rel' && e.g && mine(e.e)) Input.rumble(who(e.e), 0.15, 0.5, 90);
  else if (e.k === 'dunk') { if (mine(e.e)) Input.rumble(who(e.e), 1, 0.6, e.big ? 320 : 200); }
  else if (e.k === 'block') Input.rumble(0, 0.7, 0.3, 120);
  else if (e.k === 'and1') { R.crowd = 1; Snd.play('slam'); if (!calm) { app.stop = 0.42; app.lean = 0.42; R.burst = { t0: performance.now(), d: 0.62, e: e.e, c: m.T[e.e.team].t.c1 }; } }
  else if (e.k === 'takeover') { if (!calm) { app.stop = 0.3; app.lean = 0.3; R.burst = { t0: performance.now(), d: 0.5, e: e.e, c: '#ffd23a' }; } if (mine(e.e)) Input.rumble(who(e.e), 0.5, 1, 420); }
  else if (e.k === 'run') { banner(`${e.n}-0 run!`, 1.8); if (e.team === 0 || m.yard) R.crowd = 1; }
  else if (e.k === 'shoot' && e.win && !calm) { app.gw = { id: m.b.id, t: 0, h: 0 }; }
  else if (e.k === 'swish' && !e.dunk && !e.and1 && e.hard > 0.62 && (m.isUserTeam(e.team) || e.team === 0) && !calm) { app.stop = 0.12; R.shake = Math.max(R.shake, 1.6); }
}

/* ---------- input ---------- */
const edge = {}, stick = Input.S.stick;
function clearKeys() { Input.clear(); for (const k in edge) edge[k] = false; const i = $('#stick i'); if (i) i.style.transform = ''; document.querySelectorAll('#pads .dn').forEach(b => b.classList.remove('dn')); }
addEventListener('keydown', e => {
  Snd.start(); Mus.wake();
  if (e.code === 'Escape' || (e.code === 'KeyP' && app.s === 'match' && modal.hidden)) {
    if (app.s === 'match' && !app.ended) { if (app.startAfter) act.startafter(); else if (modal.hidden) pauseMenu(); else act.resume(); e.preventDefault(); }
    else if (!modal.hidden && !app.ended) close();
    return;
  }
  if (!modal.hidden && sheet.querySelector('.hero')) { steer(e); return; }
  if ((app.s !== 'match' || !modal.hidden) && /^Arrow/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target.closest && e.target.closest('input,select,textarea'))) { if (navTo({ ArrowLeft: -1, ArrowRight: 1 }[e.code] || 0, { ArrowUp: -1, ArrowDown: 1 }[e.code] || 0)) e.preventDefault(); return; }
  if (app.s !== 'match' || !modal.hidden) return;
  if (e.code === 'Space' || e.code === 'Enter') { if (e.target.closest && e.target.closest('button')) return; if (!e.repeat && skipNow()) { e.preventDefault(); return; } }
  if (e.code === 'KeyT' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { act.time(); return; }
  if (app.watch) return;
  if (/^Digit[1-5]$/.test(e.code) && !e.repeat) { Input.slot(+e.code[5] - 1); return; }
  const k = Input.find(e.code); if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault(); if (app.touch) { app.touch = false; root.classList.remove('touch'); fit(); }
  if (k[1] === 'shoot' && !e.repeat) edge.shoot = true; if (!e.repeat) Input.down(e);
});
addEventListener('keyup', e => Input.up(e));
addEventListener('blur', () => { if (app.watch) { clearKeys(); return; } if (app.s === 'match' && app.m && !app.ended && !app.ff && modal.hidden) pauseMenu(); else clearKeys(); });
document.addEventListener('visibilitychange', () => { if (app.watch) { if (document.hidden) Snd.level(0); return; } if (document.hidden && app.s === 'match' && modal.hidden && !app.ended && !app.ff) pauseMenu(); });
addEventListener('touchstart', () => { if (!app.touch) { app.touch = true; root.classList.add('touch'); fit(); } }, { passive: true });

const st = $('#stick'); let sid = null;
const mv = e => { const r = st.getBoundingClientRect(), q = r.width / 2; let x = (e.clientX - r.left - q) / q, y = (e.clientY - r.top - q) / q; const d = hyp(x, y); if (d > 1) { x /= d; y /= d; } stick.x = x; stick.y = y; $('#stick i').style.transform = `translate(${x * q * 0.6}px,${y * q * 0.6}px)`; };
st.addEventListener('pointerdown', e => { sid = e.pointerId; st.setPointerCapture(sid); stick.on = true; mv(e); e.preventDefault(); });
st.addEventListener('pointermove', e => { if (e.pointerId === sid) mv(e); });
for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, e => { if (e.pointerId === sid) { sid = null; stick.on = false; stick.x = stick.y = 0; $('#stick i').style.transform = ''; } });
for (const b of document.querySelectorAll('#pads button')) {
  let k = b.dataset.p;
  b.addEventListener('pointerdown', e => { k = b.dataset.p; Snd.start(); b.setPointerCapture(e.pointerId); Input.press(k); edge[k] = true; b.classList.add('dn'); e.preventDefault(); });
  for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { Input.lift(k); b.classList.remove('dn'); });
}
['#who', '#who2', '#who3', '#who4'].forEach((id, k) => $(id).addEventListener('click', () => { const u = app.m && app.m.U[k]; if (u) Input.P[k].edge.tk = true; }));
/* what each person is pressing this tick */
function input(m) { edge.shoot = false; return m.U.map((u, k) => { const i = Input.read(k, m.pos === u.team || (m.ph === 'ft' && m.ft && m.ft.e.team === u.team)), v = R.v; if (v) { const x = i.mx; i.mx = -i.my * v; i.my = x * v; } return i; }); }
/* which way the picture is turned: behind you while the ball is live, from the side for everything else */
function angle(m) { return app.set.cam === 3 && app.s === 'match' && !m.demo && !m.yard && !m.solo && !app.show && !app.rp && !app.con && !app.watch && !app.ff && !m.brk && !m.over && m.U.length && !m.duel() ? m.dir(m.U[0].team) : 0; }

/* ---------- getting around the menus with arrow keys or a controller ---------- */
const spots = () => { const box = !modal.hidden ? sheet : app.s === 'match' ? $('#stage') : page; return [...box.querySelectorAll('button:not(:disabled),select,input:not([type=hidden]):not([type=file]),textarea')].filter(b => b.id !== 'pausebtn' && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden'); };
function navTo(dx, dy) {
  const L = spots(); if (!L.length) return false; const cur = L.includes(document.activeElement) ? document.activeElement : null; root.classList.add('nav');
  if (!cur) { (L.find(b => b.matches('.go,.main,[data-first]')) || L[0]).focus(); return true; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bs = 1e9;
  for (const b of L) { if (b === cur) continue; const q = b.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, gap = dx ? (dx > 0 ? q.left - r.right : r.left - q.right) : dy > 0 ? q.top - r.bottom : r.top - q.bottom, f = dx ? x * dx : y * dy; if (f < 4 || gap < -Math.min(dx ? r.width : r.height, dx ? q.width : q.height) * 0.5) continue; const off = dx ? Math.max(0, q.top - r.bottom, r.top - q.bottom) * 3 + Math.abs(y) * 0.35 : Math.max(0, q.left - r.right, r.left - q.right) * 3 + Math.abs(x) * 0.35, s = Math.max(0, gap) + off; if (s < bs) { bs = s; best = b; } }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); Snd.play('move'); } return true;
}
function padMenus() {
  for (const n of Input.S.nav) {
    Snd.start(); Mus.wake(); const game = app.s === 'match' && modal.hidden;
    if (game) { if (app.show || app.rp || (app.m && app.m.brk) || app.cut) { if (n.ok || n.start) { if (skipNow()) clearKeys(); } else if (n.start) pauseMenu(); } else if (n.start) { if (!app.ended) pauseMenu(); } else if (n.sel) act.time(); continue; }
    const a = document.activeElement, inHero = !modal.hidden && sheet.querySelector('.hero');
    if (n.ok) { const L = spots(); if (L.includes(a)) a.click(); else navTo(0, 1); }
    else if (n.back || n.start) { if (app.startAfter) act.startafter(); else if (!modal.hidden) { if (app.s === 'match') { if (!app.ended) act.resume(); } else act.close(); } else if (n.back && app.s === 'pick') { if (app.pick.a != null) act.repick(); else act.home(); } else if (n.back && (app.s === 'yard' || app.s === 'camp')) act.home(); else if (app.s === 'hub') act.menu(); else if (n.start) { const b = page.querySelector('[data-first],.go'); if (b) b.click(); } }
    else if (n.tab) { if (inHero && sheet.querySelector('.tabs')) { const o = [1, 0, 't']; app.bx = o[(o.indexOf(app.bx) + n.tab + 3) % 3]; panel(app.m, true); } else if (app.s === 'hub' && modal.hidden) { const T = TABS[app.L.mode].map(t => t[0]), i = T.indexOf(app.tab); act.tab({ v: T[(i + n.tab + T.length) % T.length] }); } }
    else if (n.dx || n.dy) navTo(n.dx, n.dy);
  }
}

/* ---------- main loop ---------- */
let last = 0, acc = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
  SY.tick(dt); animate(t / 1000); Input.poll(t / 1000); if (Input.S.nav.length) padMenus();
  const m = app.m; if (!m || !/^(match|title|star|night)$/.test(app.s)) return;
  if (!(app.cut && app.cut.f) && R.bg && R.turnTo(angle(m))) { fit(); R.follow(m, true); }
  if (app.cut) { const c = app.cut; c.t += dt; if (c.f && c.t >= 0.36) { const f = c.f; c.f = null; f(); } if (c.t > 0.8 && app.cut === c) { app.cut = null; $('#wipe').hidden = true; } }
  if (app.ff) {
    const t0 = performance.now(), q = app.ff === 'q', stop = () => q && (m.q !== app.ffq || (m.brk && m.brk.k !== 'to')); while (!m.over && !stop() && performance.now() - t0 < 24) { m.skip(); m.tick(); m.ev.length = 0; }
    R.follow(m, true); R.draw(m, dt, false); hud(dt); if (m.over) finish(); else if (stop()) { app.ff = false; banT = 0; $('#banner').classList.remove('on'); Replay.reset(); acc = 0; if (m.brk) breakOn(m, true); } return;
  }
  if (app.show) { const s = app.show; if (!app.paused) { s.tick(dt); if (app.show !== s) return; } R.draw(s.m, app.paused ? 0 : dt, false); Snd.level(app.paused ? 0 : 0.03 + R.crowd * 0.1); return; }
  if (app.rp) { replaying(dt); return; }
  if (app.watch) root.classList.toggle('quiet', t / 1000 - app.mvT > 4 && modal.hidden && !$('#tv').contains(document.activeElement));
  const sp = app.s === 'match' ? app.speed : 1, held = !!(app.cut && app.cut.f);
  if (!app.paused && !held && !(m.demo && calm)) {
    if (app.slow > 0) app.slow -= dt;
    if (app.stop > 0) app.stop -= dt; else acc += dt * sp * pace(m, dt); let n = 0;
    while (acc >= DT && n < 7 * sp) {
      const i = m.demo || !m.U.length ? null : input(m), had = m.b.h; m.tick(i); acc -= DT; n++; if (had && !m.b.h) R.freed(m);
      R.follow(m, false);
      if (i) m.U.forEach((u, k) => { if (u.ctl && m.b.h === u.ctl && !m.solo) R.aims[k] = m.pickTarget(u.ctl, u.inp.mx, u.inp.my); });
      events(app.m); if (app.m !== m) return;
      if (m.over) break;
    }
    if (acc > 0.2 * sp) acc = 0;
  }
  R.draw(m, app.paused || held || app.stop > 0 ? 0 : dt * sp * (app.slow > 0 ? 0.4 : app.gw ? 0.34 : 1), !m.demo);
  if (app.s === 'match' && !m.demo && !m.solo) {
    if (app.set.rep) Replay.keep(R, m);
    if (!app.paused && !app.cut) { const d = Replay.ready(m); if (d && sp < 4) rollBack(m, d); else if (m.brk) { clockDown(m); if (m.brk.t < 0.4 * sp) breakEnd(); } }
  }
  if (app.yd) { YD.tick(dt); if (!app.yd || app.m !== m) return; punch(m, dt); if (app.yd.k === 'street') m.U.forEach((u, k) => whoCard(m, k)); keysHint(); if (!app.paused) { if ((app.keyT = (app.keyT || 0) + dt) > 34) $('#keys').classList.add('gone'); if (banT > 0 && (banT -= dt) <= 0) $('#banner').classList.remove('on'); } return; }
  if (app.con) { conTick(dt); punch(m, dt); Snd.level(app.paused ? 0 : 0.04 + R.crowd * 0.13); return; }
  punch(m, dt);
  if (app.s === 'match' && !app.paused && (app.keyT = (app.keyT || 0) + dt) > 34) $('#keys').classList.add('gone');
  if (app.s === 'match') { hud(dt); if (!app.paused && !m.demo && !app.ff) house(m, dt); Snd.level(app.paused ? 0 : app.gw ? 0.012 : 0.04 + R.crowd * 0.13, app.paused || app.gw ? 0 : app.tense || 0); if (banT > 0 && !app.paused) { banT -= dt; if (banT <= 0) $('#banner').classList.remove('on'); } if (m.over && !app.ended && ((app.endT += dt) > (calm ? 0.8 : 2.2) || edge.shoot)) finish(); }
}
/* lean in on the big moments */
let zoom = 1;
/* how fast the game runs. A shot that can win it hangs in the air, with only a heartbeat to listen to */
function pace(m, dt) {
  const g = app.gw; if (g && (m.b.k !== 'shot' || m.b.id !== g.id || g.t > 6)) app.gw = null; else if (g) { g.t += dt; if ((g.h -= dt) < 0) { g.h = 0.62; Snd.play('heart'); Input.rumble(0, 0.4, 0, 90); } return 0.34; }
  return app.slow > 0 ? 0.4 : 1;
}
function punch(m, dt) {
  if (app.lean > 0) app.lean -= dt; const w = app.s === 'match' && !app.paused ? (app.lean > 0 ? 1.5 : app.slow > 0 ? 1.45 : app.gw ? 1.3 : 1) : 1; if (zoom === w) return; zoom += (w - zoom) * Math.min(1, dt * 9); if (Math.abs(zoom - w) < 0.004) zoom = w;
  const c = $('#cv'), p = R.ballXY(m.b), kx = parseFloat(c.style.width) / R.W; c.style.transformOrigin = `${clamp(p[0] - R.ox, 0, R.W) * kx}px ${clamp(p[1] - R.oy + 14, 0, R.H) * kx}px`; c.style.transform = zoom === 1 ? '' : `scale(${zoom.toFixed(3)})`;
}
/* wide: as much of the floor as there is (half steps are fine here); close: one step nearer */
function lens(k, w, h) {
  const c = app.set.cam, far = c === 1 || (c === 3 && !!R.v); if (c === 2) return w / (k + 1) > 230 ? k + 1 : k; if (!far) return k; const mw = R.v ? R.V.bg.w : WW;
  for (let q = Math.max(1, k - 1); q < k; q += 0.5) if (h / q <= WH - 4 && w / q <= mw - 8) return q; return k;
}
/* whole device pixels per art pixel, so nothing ever blurs */
function fit() {
  const b = $('#stage').getBoundingClientRect(), d = window.devicePixelRatio || 1; if (b.width < 10 || b.height < 10) return;
  let k = Math.max(1, Math.round(b.height * d / 262)); while (k > 1 && b.width * d / k < 300) k--; while (b.width * d / k > 760 || b.height * d / k > 420) k++; if (app.s === 'match' && !app.rp && !app.con && !(app.yd && app.yd.k !== 'street')) k = lens(k, b.width * d, b.height * d); if (app.rp) k = Math.max(k + 1, Math.round(k * app.rp.shot.z));
  const w = Math.ceil(b.width * d / k), h = Math.ceil(b.height * d / k), c = $('#cv'); if (w !== R.W || h !== R.H) R.resize(w, h); c.style.width = w * k / d + 'px'; c.style.height = h * k / d + 'px'; if (app.s === 'match') { const z = app.yd ? YD.size(b.width, b.height) : Bug.size($('#bug'), b.width, b.height, app.touch); R.pad = Math.round(z.h * d / k); $('#stage').style.setProperty('--bugh', z.h + 'px'); const tight = !app.touch && b.width - z.w < 529; root.classList.toggle('tight', tight); $('#who').style.maxWidth = app.touch || tight ? '' : Math.floor((b.width - z.w) / 2 - 22) + 'px'; } else R.pad = 0; if (app.rp) { app.rp.fresh = true; return; } if (app.m && R.bg) { R.follow(app.m, true); R.draw(app.m, 0, app.s === 'match'); }
}
const ro = new ResizeObserver(fit); ro.observe($('#stage'));

/* ---------- actions ---------- */
const refresh = () => { save(); render(); };
const simTo = f => { const L = app.L; let g = 0; while (g++ < 80 && f(L)) LG.advance(L, app.set.qlen, null); refresh(); };
const act = {
  star() { close(); tvOff(); conStop(); app.watch = false; tvBar(); if (app.s === 'match') { app.m = null; demo(); } app.ended = false; Snd.level(0); go('star'); }, stargo(d) { const S = starState(); if (d.v !== 'game') { starPick(d.v); return; } act.stargame(); },
  starme(d) { contest(d.k, starState().L.players[d.v]); }, starskip() { const L = app.L; L.asw = { y: L.year }; refresh(); }, stardone() { const L = app.L; L.asw = { y: L.year }; app.mix = null; save(); app.m = null; app.tab = 'home'; go('hub'); },
  stargame() { const S = starState(), L = S.L, T = EX.starTeams(L), side = app.L ? L.teams[L.my].conf : 0, me = app.L && L.mode === 'career' ? L.me : null, inn = me != null && T[side].players.some(p => p.id === me); startMatch(L, 0, 1, side, inn ? me : null, false, { teams: T, stage: 3, label: 'All-Star game', done(r) { const w = r.hs > r.as ? 0 : 1; S.res.game = { t: `${w ? 'West' : 'East'} won ${Math.max(r.hs, r.as)}-${Math.min(r.hs, r.as)}` }; if (app.L) { if (w === side) L.tp += 2; LG.note(L, `The ${w ? 'West' : 'East'} win the All-Star game ${Math.max(r.hs, r.as)}-${Math.min(r.hs, r.as)}.`); save(); } } }); },
  dk(d) { const C = app.con; if (!C || C.ph !== 'pick') return; if (C.sel === +d.v) dunkGo(); else { C.sel = +d.v; conDraw(); } }, conskip() { conSkip(); }, conend() { act.star(); }, conquit() { app.paused = false; act.star(); },
  night() { nightStart(); }, nightskip() { const N = app.night; clearTimeout(app.nt); N.i = N.lot.n - 1; N.ph = 'you'; render(); Snd.play('slam'); Mus.boom(); }, nightdone() { app.night = null; act.begin(); },
  series(d) { const h = Bracket.games(app.L, +d.r, +d.i); if (h) open(h); },
  side(d) { app.pick.side = d.v; if (app.pick.mode === 'quick') render(); },
  pickt(d) { const k = app.pick, v = +d.v; readMe(); if (k.mode !== 'quick') { k.a = v; render(); return; } const s = k.side === 'b' ? 'b' : 'a', o = s === 'a' ? 'b' : 'a'; if (k[o] === v) k[o] = k[s]; k[s] = v; k.side = o; render(); },
  rand() { const k = app.pick, n = app.quick.teams.length; k.a = rint(0, n - 1); do k.b = rint(0, n - 1); while (k.b === k.a); render(); },
  pset(d) { readMe(); app.pick[d.k] = d.k === 'how' ? d.v : +d.v; if (d.k === 'how' && d.v === 'team' && app.pick.a == null) app.pick.a = 0; render(); }, arch(d) { readMe(); app.pick.arch = +d.v; app.me = makeMe(+d.v, app.me); render(); },
  mode(d) { app.mode = d.v; const S = d.v !== 'quick' && store.get(d.v); if (S && !d.fresh) { openLeague(S); return; } act.newgame(d); },
  newgame(d) { const v = d.v; close(); if (!app.quick) app.quick = LG.create('quick', 0); app.L = null; app.mix = null; app.pick = { mode: v, a: null, b: null, arch: 0, two: d.two ? 1 : 0, crt: 0, crazy: 0, side: 'a', how: 'draft', games: 29 }; if (v === 'quick') { const w = store.get('teams') || []; app.pick.a = app.quick.teams[w[0]] ? w[0] : app.feat ? app.feat.T.id : 13; app.pick.b = app.quick.teams[w[1]] && w[1] !== app.pick.a ? w[1] : (app.pick.a + 1 + rint(0, 27)) % 30; if (app.pick.b === app.pick.a) app.pick.b = (app.pick.a + 1) % 30; } if (v === 'franchise') app.pick.a = app.feat ? app.feat.T.id : 1; if (v === 'career') { app.me = makeMe(0); } go('pick'); },
  home() { close(); tvOff(); conStop(); app.mix = null; app.pick = null; app.watch = false; app.speed = 1; tvBar(); app.L = null; app.quick = LG.create('quick', 0); demo(); Snd.level(0); go('title'); },
  picka(d) { app.pick.a = +d.v; readMe(); render(); },
  pickb(d) { if (+d.v !== app.pick.a) { app.pick.b = +d.v; render(); } },
  wear(d) { readMe(); const T = (app.L || app.quick).teams[d.id]; if (d.v === '') delete T.kit; else T.kit = +d.v; if (app.L) save(); render(); },
  jform(d) { if (!Style.FORMS[d.v]) return; readMe(); const p = d.k === 'new' ? app.me : app.L && app.L.players[app.L.me]; if (!p) return; p.form = d.v; if (app.L) save(); render(); },
  oldsave(d) { app.mode = d.v; openLeague(store.get('old.' + d.v)); },
  repick() { app.pick.a = app.pick.b = null; render(); },
  look(d) { readMe(); const l = app.me.look, n = { s: SKINS.length, h: HAIRS.length, hc: HAIRC.length, b: BEARDS.length, hb: 2, sh: SHOES.length, g: 2, sl: 2 }[d.k]; l[d.k] = ((l[d.k] || 0) + 1) % n; render(); },
  begin(d = {}) {
    const k = app.pick; if (k.mode === 'quick') { const home = Math.random() < 0.5; app.last = [home ? k.a : k.b, home ? k.b : k.a, home ? 0 : 1, !!d.w, Object.assign(crtOf(k.crt), { crazy: k.crazy, two: d.w ? 0 : k.two || 0 })]; app.ser = null; store.set('teams', [k.a, k.b]); act.again(); return; }
    readMe(); const names = k.mode === 'career' ? app.me : null; const N = LG.create(k.mode, k.a, names, k.games || 29), w = app.quick.teams[k.a].kit; if (w != null) N.teams[k.a].kit = w; for (const T of N.teams) while (T.roster.length > rules(N).max) LG.release(N, T, LG.roster(N, T).filter(p => p.id !== N.me).sort((a, b) => ovr(a) - ovr(b))[0].id); openLeague(N); if (N.mode === 'career') { Story.open(N); render(); setTimeout(() => app.s === 'hub' && modal.hidden && SY.show(), calm ? 0 : 520); } save();
  },
  again() { close(); startMatch(app.quick, app.last[0], app.last[1], app.last[2], null, app.last[3], app.last[4]); },
  /* same teams, straight back in; or back to the teams with everything as it was */
  rematch() { close(); const l = app.last; startMatch(app.quick, l[0], l[1], l[2], null, l[3], Object.assign({}, l[4], { again: true })); },
  chteams() { close(); tvOff(); conStop(); const k = app.pick; Object.assign(app, { ended: false, watch: false, speed: 1, m: null, two: 0, title: null }); tvBar(); Input.people = 1; seats(0); Snd.level(0); if (!k) { act.newgame({ v: 'quick' }); return; } go('pick'); },
  tab(d) { app.tab = d.v; app.swap = null; render(); const w = page.querySelector('.wrap'); if (w && !calm) w.classList.add('fade8'); },
  play(d = {}) { const L = app.L, n = LG.next(L); startMatch(L, n.h, n.a, n.h === L.my ? 0 : 1, L.mode === 'career' ? L.me : null, !!d.w, { stage: L.phase === 'playoffs' ? (L.po.r === rules(L).rounds.length - 1 ? 2 : 1) : L.phase === 'playin' ? 1 : 0, label: n.label }); },
  simd() { let n = 0; simTo(() => n++ < 1); }, simw() { let n = 0; simTo(L => L.phase === 'regular' && n++ < 5); }, sims() { simTo(L => L.phase === 'regular'); }, simp() { simTo(L => L.phase === 'playoffs' && !LG.next(L)); },
  off() { const L = app.L; LG.startOff(L); app.tab = 'home'; if (L.mode === 'career') Story.summer(L); refresh(); scrollTo(0, 0); talk(); },
  todraft() { const L = app.L; while (LG.onClock(L) !== null && LG.onClock(L) !== L.my) LG.aiPick(L); refresh(); },
  draftp(d) { const L = app.L; if (LG.onClock(L) !== L.my) return; close(); LG.draftPick(L, +d.id); act.todraft(); },
  enddraft() { LG.endDraft(app.L); refresh(); scrollTo(0, 0); }, newseason() { const L = app.L; LG.newSeason(L); if (L.mode === 'career') Story.open(L); refresh(); scrollTo(0, 0); talk(); },
  askmove() { const L = app.L, o = L.teams.filter(t => t.id !== L.my).sort(() => Math.random() - 0.5).slice(0, 3); if (!app.offers || app.offers.y !== L.year) app.offers = { y: L.year, o: o.map(t => t.id) }; open(`<h2>Offers</h2><p>These teams want you.</p><div class="teams">${app.offers.o.map(i => L.teams[i]).map(t => `<button data-a="movet" data-v="${t.id}">${logo(t)}${esc(t.name)}<span>${esc(t.city)}</span>${stars(LG.strength(L, t))}</button>`).join('')}</div><div class="row"><button class="go" data-a="close">Stay put</button></div>`); },
  movet(d) { LG.movePlayer(app.L, +d.v); Story.get(app.L).meet = 1; app.L.story.cur = null; app.offers = { y: app.L.year, o: [] }; close(); refresh(); },
  player(d) { player(+d.id); },
  team(d) { const L = app.L, T = L.teams[d.v]; open(`<h2>${esc(T.city)} ${esc(T.name)}</h2><canvas class="strip" data-strip="five" data-team="${T.id}"></canvas>${real(T) ? `<p class="note" style="margin:8px 0">${esc(ARENA[T.logo])}</p>` : ''}<div class="scroll"><table><tr><th>Player</th><th>Pos</th><th>Age</th><th>Rating</th></tr>${LG.roster(L, T).map((p, i) => `<tr class="${i === 5 ? 'cut' : ''}"><td>${plink(p)}</td><td>${p.pos}</td><td>${p.age}</td><td>${chip(ovr(p))}</td></tr>`).join('')}</table></div><div class="row"><button class="go" data-a="close">Done</button></div>`); },
  swap(d) { const T = app.L.teams[app.L.my], i = +d.v; if (app.swap == null) app.swap = i; else { if (app.swap !== i) [T.roster[i], T.roster[app.swap]] = [T.roster[app.swap], T.roster[i]]; app.swap = null; } refresh(); },
  fixr() { const L = app.L, T = L.teams[L.my]; while (T.roster.length > lim().max) LG.release(L, T, LG.roster(L, T).sort((a, b) => ovr(a) - ovr(b))[0].id); while (T.roster.length < lim().min && L.fa.length) LG.sign(L, T, L.fa.slice().sort((a, b) => ovr(L.players[b]) - ovr(L.players[a]))[0]); refresh(); },
  auto() { LG.autoLineup(app.L, app.L.teams[app.L.my]); app.swap = null; refresh(); },
  train(d) { if (LG.train(app.L, +d.id, d.v)) { Snd.play('click'); save(); render(); if (!modal.hidden) { const y = sheet.scrollTop; player(+d.id); sheet.scrollTop = y; const b = sheet.querySelector(`[data-a=train][data-v=${d.v}]`); if (b) b.focus({ preventScroll: true }); } } },
  release(d) { const L = app.L, p = L.players[d.id]; open(`<h2>Release ${full(p)}?</h2><p>They become a free agent and any team can sign them.</p><div class="row"><button class="go" data-a="player" data-id="${p.id}">Keep them</button><button data-a="release2" data-id="${p.id}">Release</button></div>`); },
  release2(d) { const L = app.L; LG.release(L, L.teams[L.my], +d.id); close(); refresh(); },
  sign(d) { const L = app.L, T = L.teams[L.my]; if (T.roster.length < lim().max && L.fa.includes(+d.id)) { LG.sign(L, T, +d.id); LG.note(L, `You sign ${L.players[d.id].fn} ${L.players[d.id].ln}.`); } close(); refresh(); },
  trade() { const L = app.L, t = app.tr; if (LG.tradeScore(L, L.teams[t.t], t.give, t.get) < 1.04) return; LG.trade(L, t.t, t.give, t.get); t.give = []; t.get = []; refresh(); },
  rename(d) { const p = app.L.players[d.id]; open(`<h2>Rename player</h2><div class="form"><label>First name<input id="rfn" maxlength="14" value="${esc(p.fn)}"></label><label>Last name<input id="rln" maxlength="16" value="${esc(p.ln)}"></label><label>Number<input id="rnum" type="number" min="0" max="99" value="${p.n}"></label></div><div class="row"><button class="go" data-a="rename2" data-id="${p.id}">Save</button><button data-a="player" data-id="${p.id}">Cancel</button></div>`); },
  rename2(d) { const p = app.L.players[d.id]; p.fn = $('#rfn').value.trim() || p.fn; p.ln = $('#rln').value.trim() || p.ln; p.n = clamp(Math.round(+$('#rnum').value) || 0, 0, 99); save(); render(); player(p.id); },
  editteam() { const T = app.L.teams[app.L.my]; open(`<h2>Edit team</h2><div class="form"><label>City<input id="tcity" maxlength="16" value="${esc(T.city)}"></label><label>Name<input id="tname" maxlength="14" value="${esc(T.name)}"></label><label>Short name<input id="tabbr" maxlength="3" value="${esc(T.abbr)}"></label><span></span><label>Main colour<input id="tc1" type="color" value="${esc(T.c1)}"></label><label>Second colour<input id="tc2" type="color" value="${esc(T.c2)}"></label></div><div class="row"><button class="go" data-a="editteam2">Save</button><button data-a="close">Cancel</button></div>`); },
  editteam2() { const T = app.L.teams[app.L.my], v = i => $(i).value.trim(); const was = T.c1 + T.c2; T.city = v('#tcity') || T.city; T.name = v('#tname') || T.name; T.abbr = (v('#tabbr') || T.abbr).toUpperCase(); if (/^#[0-9a-f]{6}$/i.test(v('#tc1'))) T.c1 = v('#tc1'); if (/^#[0-9a-f]{6}$/i.test(v('#tc2'))) T.c2 = v('#tc2'); if (T.c1 + T.c2 !== was) T.custom = 1; close(); refresh(); },
  menu() { const L = app.L; open(`<h2>Menu</h2>${settings()}<div class="row"><button class="go" data-a="close">Back to the season</button><button data-a="home">Main menu</button><button data-a="how">How to play</button></div><div class="row"><button data-a="code">Copy save code</button><button data-a="fresh">Start over</button></div><p class="note" id="codenote" style="margin-top:12px">The season saves itself in this browser. Copy a save code to move it to another device.</p>`); app.onclose = render; void L; },
  fresh() { open(`<h2>Start a new ${app.L.mode === 'career' ? 'career' : 'franchise'}?</h2><p>This replaces your current save once the new season starts.</p><div class="row"><button class="go" data-a="close">Keep playing</button><button data-a="newgame" data-v="${app.L.mode}">Start over</button></div>`); },
  async code() { const t = JSON.stringify(app.L), n = $('#codenote'); try { await navigator.clipboard.writeText(t); n.textContent = 'Copied. Paste it under "Load a save code" on the main menu.'; } catch (e) { n.innerHTML = 'Copying was blocked. Select this text and copy it:<textarea id="codeout" rows="4" readonly></textarea>'; $('#codeout').value = t; $('#codeout').select(); } },
  load() { open(`<h2>Load a save code</h2><label>Paste the code here<textarea id="codein" rows="6"></textarea></label><p class="note" id="codeerr" style="margin-top:8px"></p><div class="row"><button class="go" data-a="load2">Load</button><button data-a="close">Cancel</button></div>`); },
  load2() { const S = clean($('#codein').value); if (!S) { $('#codeerr').textContent = 'That is not a Bank Shot League save. Copy the whole code and try again.'; return; } close(); openLeague(S); save(); },
  set(d) {
    if (d.k === 'auto') { app.m.T[app.m.o.user0].manual = d.v !== 'true'; pauseMenu('subs'); return; }
    app.set[d.k] = ['snd', 'rep', 'brk', 'intro', 'mus'].includes(d.k) ? d.v === 'true' : +d.v; saveSet(); if (d.k === 'rep') { Replay.reset(); Replay.S.on = app.set.rep; } if (d.k === 'snd') { Snd.set(app.set.snd); Mus.wake(); } if (d.k === 'mus') Mus.set(app.set.mus); if (d.k === 'diff' && app.m && !app.m.demo) app.m.o.diff = app.set.diff; if (d.k === 'cam') fit();
    document.querySelectorAll(`[data-a=set][data-k=${d.k}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === d.v));
  },
  cyc(d) { let L = CYC[d.k][1]; if (d.k === 'cam' && (app.watch || (app.m && app.m.duel && app.m.duel()))) L = L.slice(0, 3); const i = L.findIndex(o => o[0] === app.set[d.k]), n = L[(i + 1) % L.length]; act.set({ k: d.k, v: String(n[0]) }); const b = sheet.querySelector(`[data-a=cyc][data-k=${d.k}] b`); if (b) b.textContent = n[1]; },
  skips() { if (app.show) app.show.skip(); }, trophy() { trophy(); }, settings() { open(`<h2>Settings</h2>${settings()}<div class="row"><button class="go" data-a="close">Done</button></div>`); },
  logos() { logoRoom(); }, logopick(d) { app.logoFor = d.v || null; const f = $('#logofile'); f.multiple = !d.v; f.value = ''; f.click(); },
  logoreset() { for (const k of Object.keys(MyLogos.all())) MyLogos.drop(k); keepLogos(); logoRoom('Back to the drawn logos.'); },
  how() { app.startAfter = false; open(HOW()); }, how2() { app.startAfter = false; pauseMenu('how'); }, coach() { pauseMenu('coach'); },
  playset(d) { const m = app.m, T = m.T[m.o.user0]; if (d.k === 'auto') { T.auto = true; app.set.plan = null; } else { m.plan(m.o.user0, { [d.k]: d.v }); app.set.plan = { off: T.off, def: T.def }; } if (app.ctx.o.teams || apart()) app.set.plan = null; saveSet(); pauseMenu('coach'); },
  startafter() { app.startAfter = false; app.set.seen = true; if (app.two) app.set.seen2 = true; saveSet(); close(); app.paused = false; },
  close() { const f = app.onclose; close(); if (f) f(); },
  pause() { pauseMenu(); }, pmenu() { app.sub = null; pauseMenu(); }, resume() { close(); clearKeys(); app.paused = false; }, subs() { pauseMenu('subs'); },
  sub(d) { const T = app.m.T[app.m.o.user0], id = +d.id, on = T.on.find(e => e.p.id === id); if (on) app.sub = app.sub === id ? null : id; else if (app.sub) { const a = T.on.find(e => e.p.id === app.sub), b = T.all.find(e => e.p.id === id); if (a && b && app.m.b.h !== a && !(app.m.in && (app.m.in.e === a || app.m.in.to === a)) && !(app.m.ft && app.m.ph === 'ft' && app.m.ft.e === a) && app.m.b.to !== a) app.m.swap(T, a, b); else if (a && b) { app.sub = null; pauseMenu('subs'); sheet.querySelector('.note').textContent = `${a.p.ln} is handling the ball. Try again in a moment.`; return; } app.sub = null; } pauseMenu('subs'); },
  speed(d) { app.speed = +d.v; tvBar(); }, skipb() { breakEnd(); }, skipr() { if (app.rp) app.rp.done = true; },
  skipq() { const m = app.m; if (m.over || app.ff) return; if (m.brk && m.brk.k !== 'to') { breakEnd(); return; } tvOff(); app.ff = 'q'; app.ffq = m.q; banner('Simulating', 99); },
  time() { const m = app.m, u = m.o.user0; if (!modal.hidden) act.resume(); if (!m.o.brk || m.brk || m.over) return; const r = m.ask(u); m.emit('say', { t: r === 'on' ? (m.b.h && m.b.h.team === u && m.ph === 'live' ? `${m.T[u].t.name} want time.` : `Timeout at the next whistle.`) : r === 'off' ? 'Timeout called off.' : `${m.T[u].t.name} have no timeouts left.` }); events(m); },
  take() { const m = app.m; app.watch = !app.watch; app.speed = 1; m.seat(app.watch ? null : m.o.user0, m.o.lock0); m.o.diff = app.watch ? 1 : app.set.diff; app.whoId = null; R.aims = []; tvBar(); act.resume(); fit(); },
  ff() { close(); tvOff(); app.m.seat(null); app.ff = true; app.paused = false; banner('Simulating', 99); },
  quit() { pauseMenu('quit'); }, bx(d) { app.bx = d.v === 't' ? 't' : +d.v; panel(app.m, true); },
  tohub() { close(); tvOff(); conStop(); app.ended = false; app.watch = false; app.speed = 1; tvBar(); app.m = null; Snd.level(0); app.tab = 'home'; go('hub'); talk(); }
};
/* somebody is waiting for you: let the new page settle first */
const talk = () => { const L = app.L; if (L && L.mode === 'career' && L.story && L.story.cur && !L.story.cur.shown) setTimeout(() => app.s === 'hub' && app.L === L && modal.hidden && SY.show(), calm ? 0 : 520); };
const YX = { app, R, $, seats, esc, full, logo, chip, card, paint, open, close, go, render, seg, tcol, mark, inks, store, saveSet, clearKeys, toast, banner, calm, keysHint, tvOff, KEY, pix, shade, faces, act, stopAll() { tvOff(); conStop(); }, how() { app.paused = true; app.startAfter = true; open(HOW()); } }, YD = YardUI(YX); Object.assign(act, YD.act);
const SY = StoryUI({ app, $, esc, open, close, go, render, pix, act, calm, save }); Object.assign(act, SY.act);
const CU = CampUI(Object.assign({ isPS, padOn, root, nextStar, begin: YD.begin, side: YD.side, fresh: YD.fresh, room: SY.room }, YX)); YX.camp = CU; Object.assign(act, CU.act);
function readMe() { if (!app.pick || app.pick.mode !== 'career' || !$('#cfn')) return; const p = app.me; p.fn = $('#cfn').value.trim() || p.fn; p.ln = $('#cln').value.trim() || p.ln; p.n = clamp(Math.round(+$('#cnum').value) || 0, 0, 99); }
/* accept only a save with the right shape, and keep colours and logos to safe characters */
const safe = v => { if (typeof v === 'string') return v.replace(/[<>"]/g, ''); if (v && typeof v === 'object') for (const k in v) v[k] = safe(v[k]); return v; };
function clean(t) {
  try {
    const L = safe(typeof t === 'string' ? JSON.parse(t.trim()) : t);
    if (!L || L.v !== 1 || !['franchise', 'career'].includes(L.mode) || ![12, TEAMS.length].includes(L.teams.length) || !L.teams[L.my]) return null;
    for (const T of L.teams) { if (!/^#[0-9a-f]{6}$/i.test(T.c1) || !/^#[0-9a-f]{6}$/i.test(T.c2) || !(/^[.bwk]{144}$/.test(T.logo) || KITS[T.logo]) || !T.roster.every(i => L.players[i])) return null; T.id = +T.id; if (![0, 1, 2].includes(T.kit)) delete T.kit; }
    for (const i in L.players) { const p = L.players[i]; p.id = +p.id; p.n = +p.n || 0; p.age = +p.age; p.ht = +p.ht; p.pot = +p.pot; if (!POS.includes(p.pos) || !p.look) return null; for (const k of RK) p.r[k] = clamp(+p.r[k] || 50, 20, 99); for (const k in p.look) p.look[k] = +p.look[k] || 0; }
    if (L.mode === 'career' && !L.players[L.me]) return null;
    return L;
  } catch (e) { return null; }
}
function openLeague(S) { const L = clean(S); if (!L) { app.L = null; act.newgame({ v: app.mode || 'franchise' }); return; } LG.fixIds(L); if (L.mode === 'career') { const p = L.players[L.me]; p.bg = p.bg || {}; p.bx = p.bx || {}; p.me = 1; if (p.form && !Style.FORMS[p.form]) delete p.form; } Story.fix(L); close(); app.L = L; app.star = null; app.mix = null; store.set('last', L.mode); app.m = null; app.tab = 'home'; app.swap = null; app.tr = null; go('hub'); }

document.addEventListener('click', e => {
  Snd.start(); Mus.wake(); const b = e.target.closest('[data-a]');
  if (b && !b.disabled) { if (b.id === 'pausebtn') b.blur(); Snd.play('click'); const d = Object.assign({}, b.dataset), f = () => act[d.a](d); if (SWEEP[d.a] && !calm && !document.hidden && !(d.a === 'stargo' && d.v !== 'game')) sweepTo(f); else f(); }
  else if (e.target === modal && !app.ended && !app.startAfter) { if (app.s === 'match') act.resume(); else act.close(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'logofile') { if (t.files.length) takeLogos(t.files, app.logoFor); return; }
  if (t.id === 'trteam') { app.tr = { t: +t.value, give: [], get: [] }; render(); }
  else if (t.dataset.t) { const a = app.tr[t.dataset.t], i = +t.dataset.id; if (t.checked) { if (a.length < 3) a.push(i); } else a.splice(a.indexOf(i), 1); const id = t.id; render(); const n = document.getElementById(id); if (n) n.focus({ preventScroll: true }); }
  else if (t.id === 'cfn' || t.id === 'cln' || t.id === 'cnum') { readMe(); paint(page); }
});

/* the star on the main menu changes with the choice under the pointer */
for (const n of ['pointerover', 'focusin']) page.addEventListener(n, e => { const b = e.target.closest && e.target.closest('.mb[data-f]'); if (b && app.s === 'title') app.mix = b.dataset.f; });
addEventListener('resize', () => { if (app.s === 'hub') wires(); });
for (const n of ['dragover', 'drop']) document.addEventListener(n, e => { if (modal.hidden || !sheet.querySelector('.lgs')) return; e.preventDefault(); if (n === 'drop' && e.dataTransfer && e.dataTransfer.files.length) { const b = e.target.closest && e.target.closest('.lgs button'), f = e.dataTransfer.files; takeLogos(f, b && f.length === 1 ? b.dataset.v : null); } });

/* ---------- start ---------- */
MyLogos.start(store.get('logos'));
async function start(d) {
  try { await Art.load(); } catch (e) { $('#load').textContent = 'This browser is too old to unpack the artwork. Please update it.'; return; }
  $('#load').remove(); drawTitle($('#logo canvas')); app.quick = LG.create('quick', 0); Snd.on = app.set.snd; Snd.mus = app.set.mus;
  const L = d && d.L ? clean(d.L) : null; demo(); go('title'); if (L) { app.L = L; openLeague(L); } requestAnimationFrame(() => root.classList.add('up8'));
  requestAnimationFrame(frame);
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ L: app.L }));
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
window.bankshot = { app, R, act };
}
