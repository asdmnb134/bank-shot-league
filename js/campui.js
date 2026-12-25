'use strict';
/* The training page: the coach, a list of lessons, and what floats over the floor during one (his words, the stick guide, your reps).
   ui.js hands over its helpers; yardui.js lends the gym and passes tick, size and pause on. */
const CampUI = X => {
  const { app, R, $, esc, open, close, go, seg, mark, saveSet, clearKeys, calm, pix, shade, isPS, padOn, begin, side, fresh, room, root } = X, hx = Art.hex, INK = Art.INK;
  const COACH = { build: 'M', num: null, kit: { main: '#2f3a5e', sec: '#ffcf3a', acc: '#2f3a5e', shorts: '#2f3a5e', stripe: '#ffcf3a', hem: '#2f3a5e', trim: '#ffcf3a', side: '#ffcf3a' }, look: { skin: SKINS[3], hair: '#2a2230', style: 'fade', beard: 'goatee', gear: null, armL: '#2f3a5e', armR: '#2f3a5e', long: true, shoe: '#f2f2f7', sole: '#dcdce6', sock: '#2f3a5e' } };
  const did = () => app.set.camp || (app.set.camp = {}), GOLD = '#ffcf3a';
  /* the coach as a player: quick hands, a jumper that never changes, and nobody on any team */
  const coachP = () => { const p = Object.values(app.quick.players)[0]; return Object.assign({}, p, { id: 900001, fn: 'Coach', ln: 'Coach', n: null, pos: 'PG', ht: 77, form: 'shoot', look: Object.assign({}, p.look), r: Object.assign({}, p.r, { spd: 84, han: 96, pas: 90, tre: 95, mid: 95, fin: 95, def: 70, stl: 0, blk: 20, reb: 60 }) }); };

  /* ---------- what you are holding, and what its buttons are called ---------- */
  function dev() { const k = Input.pads && (app.s !== 'match' || Input.S.last === 'pad') ? 'pad' : app.touch ? 'touch' : 'keys', ps = k === 'pad' && isPS(); return k === 'pad' ? { dev: k, mv: ps ? '\u25cb' : 'B', run: ps ? 'R2' : 'RT', sh: ps ? '\u25a1' : 'X' } : k === 'touch' ? { dev: k, mv: 'Move', run: '', sh: 'Shoot' } : { dev: k, mv: 'K', run: 'Shift', sh: 'Space' }; }
  /* button names stand out from the words around them */
  const keyed = (t, D) => { const N = D.dev === 'pad' ? [D.mv, D.run, D.sh] : D.dev === 'touch' ? ['Move', 'Shoot'] : ['Shift', 'Space', 'W', 'A', 'S', 'D', 'K']; return t.split(/(\s|[.,]+(?=\s|$))/).map(w => (N.includes(w) ? `<kbd>${w}</kbd>` : esc(w))).join(''); };

  /* ---------- drawing the stick ---------- */
  function arrow(B, cx, cy, [dx, dy], a, b, w, c) {
    const h = (b - a) * 0.52, S = Math.ceil(b) + 3, at = (x, y, g) => { const u = x * dx + y * dy, v = Math.abs(y * dx - x * dy), n = b - h; return u > a - g && u < b + g * 1.4 && (u < n ? v < w + g || (u > n - g && v < w * 2.1 + g) : v < (b - u) / h * w * 2.1 + g); };
    for (const [g, k] of [[1.3, INK], [0, c]]) for (let y = -S; y <= S; y++) for (let x = -S; x <= S; x++) if (at(x, y, g)) B.set(Math.round(cx + x), Math.round(cy + y), k);
  }
  /* o: dirs, live [x, y], ghost [x, y], flash 'g' | 'b', rest: the stick should be left alone */
  function stick(B, cx, cy, r, o) {
    const t = o.t || 0, disc = (x, y, q, c, a = 1) => B.ellipse(x, y, q, q, typeof c === 'string' ? hx(c) : c, a), kn = r * 0.4, go = r * 0.52;
    disc(cx, cy, r + 2, INK); disc(cx, cy, r, o.flash === 'g' ? '#2fd467' : o.flash === 'b' ? '#d8424a' : '#68646e'); disc(cx, cy, r - 2, '#1a191c'); disc(cx, cy, r * 0.56, '#111013');
    const p = 0.5 + 0.5 * Math.sin(t * 7); for (const d of o.dirs || []) arrow(B, cx, cy, d, r * 0.3, r * (0.9 + p * 0.1), r * 0.11 + 0.6, hx(p > 0.25 ? GOLD : '#e0a81c'));
    const knob = (v, top, mid, low) => { const x = cx + v[0] * go, y = cy + v[1] * go; disc(x, y, kn + 1.4, INK); disc(x, y, kn, low); disc(x, y - 1, kn - 0.8, mid); disc(x - kn * 0.22, y - kn * 0.32, kn * 0.42, top); };
    if (o.ghost && hyp(o.ghost[0], o.ghost[1]) > 0.1) { const x = cx + o.ghost[0] * go, y = cy + o.ghost[1] * go; disc(x, y, kn + 1.4, INK, 0.7); disc(x, y, kn, GOLD, 0.85); }
    knob(o.live || [0, 0], '#ff9a8c', '#e4473f', '#a3252c'); if (o.rest) { const q = kn + 3 + p * 1.6; for (let a = 0; a < 90; a++) B.set(Math.round(cx + Math.cos(a / 14.3) * q), Math.round(cy + Math.sin(a / 14.3) * q), hx(GOLD)); }
  }
  function key(B, x, y, s, on, dn) { const w = 15, h = 15, c = on ? GOLD : dn ? '#ffffff' : '#46434b', q = dn ? 1 : 0; B.rect(x - 8, y - 8 + q, w + 2, h + 2 - q, INK); B.rect(x - 7, y - 7 + q, w, h - q, hx(on ? '#b5830f' : dn ? '#b5b1ba' : '#26242a')); B.rect(x - 7, y - 7 + q, w, h - 3, hx(c)); B.text(s, x - 2, y - 5 + q, on || dn ? INK : hx('#ffffff'), { bold: 1 }); }
  const need = (dirs, x, y) => dirs.some(d => (x ? d[0] * x : d[1] * y) > 0.38);

  /* ---------- the coach showing a lesson, for the page ---------- */
  /* where he is in it at a given second: a drawing, what the stick does, and the meter */
  function pose(k, s) {
    const V = { cross: 'cross', behind: 'behind', legs: 'btl', step: 'stepback', spin: 'spin', hesi: 'hesi' }, drib = run => ({ an: run ? 'dribrun' : 'drib', f: Math.floor(s * 13) % 8, has: true }), mv = (m, u) => { const n = Art.actN(V[m]); return { an: V[m], f: Math.min(n - 1, Math.floor(u * n)), has: true, st: WAYS[m], run: m === 'behind', mv: true }; };
    const shot = u => { const r = u - 0.56, F = Style.form({ form: 'shoot' }); void F; if (u < 0.56) return { an: 'shoot', f: Math.min(4, Math.floor(u / 0.56 * 5)), has: true, m: u / 0.56, sh: true, z: Math.sin(clamp((u - 0.31) / 0.62, 0, 1) * Math.PI) * 9 }; if (r < 0.72) return { an: 'shoot', f: r < 0.3 ? 5 : r < 0.42 ? 6 : r < 0.52 ? 7 : r < 0.62 ? 8 : 9, has: false, m: r < 0.5 ? 1 : 0, on: r < 0.5, z: Math.sin(clamp((u - 0.31) / 0.62, 0, 1) * Math.PI) * 9, fly: r }; return { an: 'idle', f: Math.floor(s * 5) % 4, has: false }; };
    if (V[k]) { const q = s % 2; return q > 0.95 && q < 1.45 ? mv(k, (q - 0.95) / 0.5) : q >= 1.45 && q < 1.6 ? Object.assign(drib(), { st: WAYS[k], run: k === 'behind' }) : drib(); }
    if (k === 'move') { const q = s % 2.4, r = q > 1.2; return { an: r ? 'dribsprint' : 'dribrun', f: Math.floor(s * (r ? 16 : 12)) % 8, has: true, st: [r ? 1 : 0.6, 0], run: r }; }
    if (k === 'combo' || k === 'shake') { const q = s % 3; const p = q > 0.9 && q < 1.35 ? mv('cross', (q - 0.9) / 0.45) : q > 1.45 && q < 1.9 ? mv('legs', (q - 1.45) / 0.45) : drib(); p.down = k === 'shake' && q > 1.6 ? q - 1.6 : 0; p.foe = k === 'shake'; return p; }
    if (k === 'green') { const q = s % 2.6; return q < 0.9 ? drib() : shot(q - 0.9); }
    if (k === 'fake') { const q = s % 2; const u = q - 1; return u > 0 && u < 0.4 ? { an: 'shoot', f: [0, 1, 2, 2, 1][Math.min(4, Math.floor(u / 0.08))], has: true, m: Math.min(0.3, u), sh: u < 0.14 } : drib(); }
    if (k === 'stepshot') { const q = s % 3; return q < 0.8 ? drib() : q < 1.2 ? mv('step', (q - 0.8) / 0.4) : shot(q - 1.2); }
    const q = s % 2.8, u = q - 1.2; if (q < 1.2) return { an: 'dribsprint', f: Math.floor(s * 16) % 8, has: true, st: [1, 0], run: true, down: k === 'final' ? 1.2 : 0 }; if (u < 0.75) return { an: 'dunk1', f: Math.min(6, Math.floor(u / 0.75 * 7)), has: u < 0.6, z: Math.sin(Math.min(1, u / 0.75) * Math.PI * 0.72) * 15, sh: u < 0.55, m: Math.min(1, u / 0.55), on: u > 0.5 }; return { an: 'fist', f: Math.floor(s * 8) % 5, has: false };
  }
  let coach = null, foe = null, foeK = '';
  const meter = (B, x, y, h, p, w = 7) => { B.rect(x - 2, y - 2, w + 4, h + 4, INK); B.rect(x, y, w, h, hx('#2b292e')); const g = Math.round(h * 0.18), e = Math.round(h * clamp(p.m || 0, 0, 1)); B.rect(x, y, w, g, hx(p.on ? '#8dffab' : '#1f8f4c')); if (e) B.rect(x, y + h - e, w, e, hx(p.on ? '#2fd467' : '#ffffff')); };
  const sheet9 = (c, w, h) => { if (!c._b || c._im.width !== w || c._im.height !== h) { c._im = new ImageData(w, h); c._b = new Art.Buf(1, 1); Object.assign(c._b, { w, h, px: new Uint32Array(c._im.data.buffer) }); } return c._b; };
  function hero(c, t) {
    const cw = c.clientWidth, d = Math.max(2, Math.round(c.clientHeight / 62)), W = Math.max(100, Math.round(cw / d)), H = Math.round(c.clientHeight / d), B = sheet9(c, W, H), T = app.feat ? app.feat.T : app.quick.teams[0], L = LESSONS[app.cs || 0], small = W < 125, x = small ? Math.round(W * 0.24) : 30, sx = small ? Math.round(W * 0.7) : Math.round(W * 0.53);
    B.px.fill(0);
    if (c._l !== L.k) { c._l = L.k; c._t = t; } if (!coach) coach = new Art.Actor(COACH); const p = pose(L.k, calm ? (L.ch === 'move' ? 1.2 : 1.4) : t - c._t), y = H - 6, z = p.z || 0;
    if (p.foe || L.k === 'final') { const F = app.feat, q = F.p.id + '.' + F.T.id; if (foeK !== q) { foeK = q; foe = actorOf(F.p, teamKits(F.T)[0]); } const X2 = x + (small ? 20 : 25), n = Art.actN('fall'); if (L.k !== 'final') { shade(B, X2, y - 2, 11, 3); B.blit(p.down ? foe.frame('fall', Math.min(n - 1, Math.floor(p.down * 9)), 6, false) : foe.frame('def', Math.floor(t * 7) % 4, 6, false), X2, y - 2); } }
    shade(B, x, y, 12 - z * 0.3, 3.4); B.blit(coach.frame(p.an, p.f, 1, false, p.has), x, Math.round(y - z));
    if (p.fly !== undefined && p.fly < 0.6) B.blit(R.balls ? R.balls[Math.floor(p.fly * 14) & 7] : Art.prop('ball', 1, {}), Math.round(x + 5 + p.fly * 60), Math.round(y - 47 - p.fly * 92 + p.fly * p.fly * 90));
    const gun = L.k === 'green' || L.k === 'fake', off = hyp(...(p.st || [0, 0])), dirs = p.mv || L.k === 'move' || p.run ? (off > 0.1 ? [p.st] : []) : WAYS[L.k] && off < 0.1 && L.k !== 'hesi' ? [wayTo({ x: HX1 - 25, y: 25 }, L.k, 1)] : L.k === 'stepshot' && !p.sh && !p.fly ? [[-1, 0]] : [];
    if (gun) meter(B, sx - 5, H / 2 - 27 | 0, 50, p, 10); else { stick(B, sx, Math.round(H / 2), Math.min(small ? 20 : 24, H * 0.36), { t, dirs, live: p.st, rest: L.k === 'hesi' }); if (L.ch !== 'move') meter(B, sx + (small ? 23 : 31), H / 2 - 19 | 0, 38, p, 6); }
    onFloor(c, W, H, y, x);
  }
  /* the pixels go over the arena picture, with a shadow and a faint mirror image on its floor */
  function onFloor(c, W, H, y, x) {
    const im = Real.pic('arena'), dp = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1))), w = c.clientWidth * dp, h = c.clientHeight * dp, o = c._o || (c._o = document.createElement('canvas')), k = w / W, k2 = h / H; if (!w) return; if (o.width !== W || o.height !== H) { o.width = W; o.height = H; } const og = o.getContext('2d'); og.putImageData(c._im, 0, 0); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d'); g.globalAlpha = 1; g.fillStyle = '#0c0b0e'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true; if (im) { const z = Math.max(w / 1672, h / 400), sw = w / z, sh = h / z; g.drawImage(im, Math.max(0, 720 - sw / 2), 930 - sh, sw, sh, 0, 0, w, h); }
    g.imageSmoothingEnabled = false; g.save(); g.beginPath(); g.rect(0, (y + 1) * k2, w, h); g.clip(); g.globalAlpha = 0.2; g.translate(0, (y * 2 + 1) * k2); g.scale(1, -1); g.drawImage(o, 0, 0, W >> 1, H, 0, 0, (W >> 1) * k, h); g.restore(); g.drawImage(o, 0, 0, w, h);
  }
  /* the little picture on each lesson */
  function icon(c, t) {
    const i = +c.dataset.camp, L = LESSONS[i], hot = i === app.cs && !calm; if (!hot && c._s === 1) return; c._s = hot ? 2 : 1; const B = pix(c, 34, 34), E = { x: HX1 - 25, y: 25 }, q = hot ? t % 1.4 : 0, dirs = L.k === 'move' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : L.k === 'combo' || L.k === 'shake' ? [[0, -1], [-0.707, 0.707]] : L.k === 'stepshot' ? [[-1, 0]] : L.k === 'drive' ? [[1, 0]] : WAYS[L.k] && L.k !== 'hesi' ? (L.k === 'step' || L.k === 'spin' ? [wayTo(E, L.k, 1)] : [wayTo(E, L.k, 1), wayTo(E, L.k, -1)]) : [];
    if (L.k === 'green' || L.k === 'fake') meter(B, 12, 3, 28, { m: hot ? Math.min(1, q / 0.9) * (L.k === 'fake' ? 0.25 : 1) : L.k === 'fake' ? 0.25 : 1, on: L.k === 'green' && (!hot || q > 0.88) }, 10);
    else if (L.k === 'final') { const P = []; for (let a = 0; a < 10; a++) { const r = a & 1 ? 6.4 : 15, g = a * Math.PI / 5 - Math.PI / 2; P.push([17 + Math.cos(g) * r, 18 + Math.sin(g) * r]); } const ins = (x, y, k) => { let o = false; for (let a = 0, b = 9; a < 10; b = a++) { const p = [17 + (P[a][0] - 17) * k, 18 + (P[a][1] - 18) * k], s = [17 + (P[b][0] - 17) * k, 18 + (P[b][1] - 18) * k]; if ((p[1] > y) !== (s[1] > y) && x < (s[0] - p[0]) * (y - p[1]) / (s[1] - p[1]) + p[0]) o = !o; } return o; }; for (let y = 0; y < 34; y++) for (let x = 0; x < 34; x++) if (ins(x + 0.5, y + 0.5, 1.12)) B.set(x, y, ins(x + 0.5, y + 0.5, 0.88) ? hx(x + y < 34 ? '#ffe07a' : GOLD) : INK); }
    else { const w = dirs.length && hot && q > 0.5 && q < 0.9 ? dirs[Math.floor(t / 1.4) % dirs.length] : [0, 0]; stick(B, 17, 17, 14, { t: hot ? t : 0.2, dirs, live: w, rest: L.k === 'hesi' }); }
    c._g.putImageData(c._im, 0, 0);
  }
  function draw(c, t) { if (c.dataset.camp === 'hero') { if (app.pn !== Input.pads + app.touch) { app.pn = Input.pads + app.touch; X.render(); return; } hero(c, t); } else icon(c, t); }

  /* ---------- the page ---------- */
  const next = () => { const i = LESSONS.findIndex(l => !did()[l.k]); return i < 0 ? 0 : i; };
  function talkBox() {
    const i = app.cs, L = LESSONS[i], D = dev(), n = LESSONS.filter(l => did()[l.k]).length;
    return `<h3>${L.n}</h3><p class="cha9">${esc(L.say)}</p><p class="chw">${keyed(L.how(D), D)}</p><button class="go" data-a="campgo" data-v="${i}" data-first>${n && n < LESSONS.length && i === next() ? 'Continue training' : n ? 'Start this lesson' : i ? 'Start this lesson' : 'Start training'}</button>`;
  }
  function view() {
    const D = dev(), Q = did(), n = LESSONS.filter(l => Q[l.k]).length, cardOf = (L, i) => `<button class="lc9 ${Q[L.k] ? 'ok' : ''} ${i ? '' : 'w'}" data-a="campgo" data-v="${i}"><canvas data-camp="${i}" aria-hidden="true"></canvas><span><b>${L.n}</b><small>${esc(short(L, D))}</small></span>${Q[L.k] ? '<i role="img" aria-label="Done"></i>' : ''}</button>`, all = LESSONS.map((L, i) => [L, i]); app.pn = Input.pads + app.touch;
    return `<div class="pk cm9"><header class="pkh"><button data-a="home">Back</button><h2>Learn to play</h2><span class="yrec">${n === LESSONS.length ? 'All lessons done' : `Lessons done: <b>${n}</b> of ${LESSONS.length}`}</span></header>
      <section class="ch9"><canvas data-camp="hero" role="img" aria-label="The coach showing the move"></canvas><div class="cht">${talkBox()}</div></section>
      <div class="cg9"><section><h3>Dribble moves</h3><div class="cgd two">${all.filter(([l]) => l.ch === 'move').map(([l, i]) => cardOf(l, i)).join('')}</div></section><section><h3>Shooting</h3><div class="cgd">${all.filter(([l]) => l.ch !== 'move').map(([l, i]) => cardOf(l, i)).join('')}</div></section></div>
      ${D.dev === 'keys' ? '<p class="note pkn">Got a controller? Press any button on it and the lessons switch to its sticks.</p>' : ''}</div>`;
  }
  /* a few words for the card: the button or the way to push */
  const short = (L, D) => ({ move: 'Warm up', hesi: by3(D, D.mv + ', no stick', 'Move, no stick', 'K, no direction'), cross: 'Up or down', behind: 'Up or down, sprinting', legs: 'Back and to the side', step: 'Straight back', spin: 'At the hoop', combo: 'Two moves in a row', shake: 'Beat the coach', green: 'Let go in the green', fake: 'Tap, don\'t hold', stepshot: 'Step back, then shoot', drive: 'Dunks and layups', final: 'Everything at once' }[L.k]);
  function choose(i) { if (app.s !== 'camp' || app.cs === i) return; app.cs = i; const b = document.querySelector('.cht'); if (b) b.innerHTML = talkBox(); }

  /* ---------- on the floor ---------- */
  function start(i) {
    if (!app.quick) app.quick = LG.create('quick', 0); fresh('gym'); const L = app.quick, P = app.yp, p = L.players[P.a[1]], cp = coachP(), A = side(L, P.a), B = Object.assign(LG.matchTeam(L, P.a[0]), { players: [cp] }); if (Input.pads) Input.S.last = 'pad';
    const m = new Camp(p, { teams: [A, B], diff: app.set.diff, coach: cp, look: COACH, D: dev() }); m.start(i); begin({ k: 'camp', L }, m, A, B, 'gym'); R.act.set(cp.id, new Art.Actor(COACH));
  }
  let ui = null;
  function build() {
    ui = { id: -1, i: -1, n: 0, got: -1, dev: '', ph: '' }; $('#yd').innerHTML = `<section class="cpn"><canvas class="cpf" aria-hidden="true"></canvas><div class="cpt"><h3><small></small><b></b></h3><p class="cps" aria-hidden="true"><span></span><i></i></p><p class="vh" role="status"></p><p class="cph"></p></div><div class="cpr"><div class="cpp" role="img"></div><div class="cpb"><button data-a="campskip">Skip</button><button data-a="camp">Lessons</button></div></div></section><div class="cst" aria-hidden="true"><b></b><canvas></canvas><div class="csb"></div></div>`;
    const s = $('#stick'); s.querySelectorAll('.sa9').forEach(e => e.remove()); for (let i = 0; i < 2; i++) { const a = document.createElement('u'); a.className = 'sa9'; s.prepend(a); } mark('campm', true);
  }
  function stop() { mark('campm', false); document.querySelectorAll('.sa9').forEach(e => e.remove()); for (const b of ['#pA', '#pB']) $(b).classList.remove('cue'); ui = null; }
  const put = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
  function tick(dt) {
    const m = app.m, d = $('#yd'); if (!ui || !m.camp) return; Snd.level(0); const D = (m.D = dev()), L = m.L, q = s => d.querySelector(s);
    if (ui.i !== m.i || ui.dev !== D.dev + D.sh) { ui.i = m.i; ui.dev = D.dev + D.sh; put(q('h3 small'), `Lesson ${m.i + 1} of ${LESSONS.length}`); put(q('h3 b'), L.n); q('.cph').innerHTML = keyed(L.how(D), D); ui.got = -1; app.cs = m.i; put(q('[data-a=campskip]'), m.i === LESSONS.length - 1 ? 'Finish' : 'Skip'); d.classList.toggle('pad', D.dev === 'pad'); lift(); }
    if (ui.got !== m.got) { const up = ui.got >= 0 && m.got > ui.got; ui.got = m.got; q('.cpp').innerHTML = Array.from({ length: L.need }, (_, i) => `<i class="${i < m.got ? 'on' : ''} ${up && i === m.got - 1 ? 'new' : ''}"></i>`).join(''); q('.cpp').setAttribute('aria-label', `${m.got} of ${L.need} done`); if (up) Snd.play(m.got >= L.need ? 'goal' : 'rel', { g: 1 }); }
    if (m.phase === 'done' && !did()[L.k]) { did()[L.k] = 1; saveSet(); }
    // his words, typed out
    const S = m.line; if (S && ui.id !== S.id) { ui.id = S.id; ui.n = calm ? S.t.length : 0; ui.b = 0; put(q('.cpt [role=status]'), S.t); q('.cpn').dataset.m = S.mood; lift(); } if (S && !app.paused) ui.n = Math.min(S.t.length, ui.n + dt * 52);
    if (S) { const n = Math.floor(ui.n); put(q('.cps span'), S.t.slice(0, n)); put(q('.cps i'), S.t.slice(n)); if (n < S.t.length && n > ui.b + 4) { ui.b = n; if (!app.paused) Snd.play('word', { who: 0 }); } }
    const now = performance.now() / 1000; if (now - (ui.at || 0) > 0.03) { ui.at = now; face(q('.cpf'), now, S && ui.n < S.t.length, S ? S.mood : ''); guide(d, m, D, now); }
    if (m.fin && !app.ended && !app.paused) over();
  }
  function face(c, t, talking, mood) {
    const B = pix(c, 30, 30); B.rect(0, 0, 30, 30, hx(mood === 'good' || mood === 'win' ? '#1d6b3c' : mood === 'bad' ? '#6b2430' : '#2b292e')); B.ellipse(15, 31, 15, 12, hx('#ffffff'), 0.1); if (!coach) coach = new Art.Actor(COACH); const an = talking && !calm ? 'talk' : mood === 'win' ? 'fist' : 'idle', f = calm ? 0 : Math.floor(t * (an === 'talk' ? 9 : 5)) % Art.actN(an);
    B.blit(coach.frame(an, f, 0, false), 15, 43); c._g.putImageData(c._im, 0, 0);
  }
  /* the stick: what to do in gold, what you are doing in red, what the coach is doing in see-through gold */
  function guide(d, m, D, t) {
    const c = m.cue(), io = m.L.g ? {} : m.cm.io, P = Input.P[0], pad = P.pad && P.pad.on ? P.pad : null, i = m.U[0].inp || NOIN, flash = m.time - (m.good || -9) < 0.5 ? 'g' : m.time - (m.badT || -9) < 0.4 ? 'b' : '', two = D.dev === 'pad' && c.stick === 'R';
    if (D.dev === 'touch') {
      const A = document.querySelectorAll('#stick .sa9'); A.forEach((a, k) => { const v = c.dirs[k]; a.style.display = v ? 'block' : 'none'; if (v) a.style.transform = `rotate(${Math.round(Math.atan2(v[1], v[0]) * 57.3)}deg)`; }); $('#pB').classList.toggle('cue', c.mv); $('#pA').classList.toggle('cue', c.sh); return;
    }
    const cv = d.querySelector('.cst canvas'), keys = D.dev === 'keys', B = pix(cv, 100, keys ? 100 : 72), cy = keys ? 50 : 36, live = two ? [pad.g.axes[2] || 0, pad.g.axes[3] || 0] : [i.mx, i.my].map(v => v || 0), L = hyp(live[0], live[1]); if (L > 1) { live[0] /= L; live[1] /= L; }
    const e = m.e, sh = e.st === 'shot' && e.sh && !e.sh.done, gun = m.L.ch !== 'move' && !c.mv && (c.sh || sh || m.time - (m.relT || -9) < 1.2) && (!c.dirs.length || sh || m.time - (m.relT || -9) < 1.2);
    if (gun) bigMeter(B, m, e, sh, keys ? 100 : 72, t); else stick(B, 50, cy, keys ? 28 : 33, { t, dirs: c.dirs, live, ghost: io.x || io.y ? [io.x, io.y] : null, flash, rest: c.k === 'hesi' }); if (keys && !gun) { const K = P.key; key(B, 50, 9, 'W', need(c.dirs, 0, -1), K.u); key(B, 9, 50, 'A', need(c.dirs, -1, 0), K.l); key(B, 50, 91, 'S', need(c.dirs, 0, 1), K.d); key(B, 91, 50, 'D', need(c.dirs, 1, 0), K.r); }
    cv._g.putImageData(cv._im, 0, 0); put(d.querySelector('.cst>b'), gun ? 'Shot meter' : keys ? 'Direction' : two ? 'Right stick' : 'Left stick');
    const list = keys ? [[D.run, c.run, i.sprint, 'Sprint'], [D.mv, c.mv, P.key.move, 'Move'], [D.sh, c.sh, i.shoot, 'Shoot']] : [[D.run, c.run, i.sprint, 'Sprint'], [D.mv, c.k === 'hesi', pad && pad.b[1], 'Move'], [D.sh, c.sh, i.shoot, 'Shoot']], h = list.map(([k, a, b]) => k + +!!a + +!!b).join(); if (ui.csb !== h) { ui.csb = h; d.querySelector('.csb').innerHTML = list.map(([k, a, b, n]) => `<span class="${a ? 'on' : ''} ${b ? 'dn' : ''}"><kbd>${k}</kbd>${n}</span>`).join(''); }
  }
  /* the shot meter, big: yours while you shoot, the coach's while he does */
  function bigMeter(B, m, e, sh, H, t) {
    const s = m.log[m.log.length - 1], rest = !sh && s && m.time - (m.relT || -9) < 1.2, k = m.cm.e, his = !m.L.g && !sh && !rest && k.st === 'shot' && k.sh ? k.sh : null, w = clamp(sh ? m.green(e) : rest ? s.w : his ? m.cm.green(k) : 0.16, 0.05, 0.4), v = clamp(sh ? e.sh.m : rest ? s.m : his ? his.m : 0, 0, 1.08), h = H - 12, y = 6, x = 28, W = 22, gh = Math.max(5, Math.round(h * w)), hit = v >= 1 - w && v <= 1.004;
    B.rect(x - 3, y - 3, W + 6, h + 6, INK); B.rect(x, y, W, h, hx('#2b292e')); B.rect(x, y, W, gh, hx(hit ? '#2fd467' : '#1f8f4c')); const f = Math.round(h * Math.min(1, v)); if (f) { B.rect(x, y + h - f, W, f, hx(v > 1.004 ? '#e4473f' : hit ? '#59f08a' : his ? GOLD : rest ? '#ff9a5c' : '#ffffff')); B.rect(x + 3, y + h - f, 4, f, hx(hit ? '#c8ffd8' : '#ffffff')); } B.rect(x - 1, y + gh, W + 2, 2, INK);
    const T = (a, b, c) => { B.text(a, x + W + 9, b, hx(c), { bold: 1 }); }, on = !sh && !rest && !his && Math.sin(t * 7) > -0.3; T('LET', y - 1, '#59f08a'); T('GO', y + 9, '#59f08a'); T('HOLD', y + h - 9, on || (sh && !hit) ? GOLD : '#9a969f');
  }
  /* the floor slides down so the panel never covers anybody */
  function lift() { const p = document.querySelector('#yd .cpn'), s = $('#stage'); if (p && app.m && app.m.camp) app.m.lift = Math.round(p.offsetHeight * R.H / Math.max(1, s.clientHeight) * 0.5); }
  function size(w, h) { const el = $('#yd'); el.classList.toggle('tiny', w < 760 || h < 470); el.classList.toggle('flat', h < 470 && w >= 600); lift(); return { h: 0, w: 0 }; }

  function pause() {
    const m = app.m; if (app.ended) return; app.paused = true; clearKeys(); open(`<h2>Paused</h2><div class="sets"><span class="set">Level ${seg('diff', LEVELS, app.set.diff)}</span><span class="set">Sound ${seg('snd', [[true, 'On'], [false, 'Off']], app.set.snd)}</span></div>
      <div class="row"><button class="go" data-a="resume" data-first>Resume</button><button data-a="campredo">Start this lesson over</button><button data-a="camp">All lessons</button><button data-a="home">Main menu</button></div><p class="note" style="margin-top:14px">The level changes how big the green is. Rookie is the easiest place to learn it.</p>`); void m;
  }
  function over() {
    const n = LESSONS.filter(l => did()[l.k]).length, all = n === LESSONS.length; app.ended = true; clearKeys(); if (all) { Snd.play('win'); if (!calm) R.confetti([GOLD, '#2fd467', '#ffffff', '#8a8690']); }
    open(`<div class="yend ce9"><h2>${all ? 'You\'re ready' : 'That\'s the last one'}</h2><canvas class="cef" aria-hidden="true"></canvas><p>${all ? 'You can dribble, shake a defender and hit the green. Go use it.' : `You did ${n} of ${LESSONS.length} lessons. The rest are there whenever you want them.`}</p><div class="row"><button class="go" data-a="mode" data-v="quick" data-first>Play a game</button><button data-a="yard" data-v="gym">Practice gym</button><button data-a="camp">Lessons</button></div></div>`, 'yes8');
    const c = document.querySelector('.cef'); if (c) { const B = pix(c, 60, 46); shade(B, 30, 41, 13, 3.6); B.blit(coach.frame(all ? 'fist' : 'idle', 1, 0, false), 30, 41); c._g.putImageData(c._im, 0, 0); } const b = document.querySelector('#sheet .go'); if (b) b.focus({ preventScroll: true });
  }

  const act = {
    camp() { close(); X.stopAll(); app.L = null; app.mix = null; app.ended = false; app.paused = false; app.m = null; if (!app.quick) app.quick = LG.create('quick', 0); if (!app.feat) X.nextStar(); app.cs = next(); go('camp'); },
    campgo(d) { start(+d.v || 0); }, campredo() { const m = app.m; close(); clearKeys(); app.paused = false; m.start(m.i); if (ui) ui.i = -1; },
    campskip() { const m = app.m, a = document.activeElement; if (a && a !== document.body) a.blur(); if (app.paused || app.ended) return; m.start(m.i + 1); }
  };
  for (const n of ['pointerover', 'focusin']) $('#page').addEventListener(n, e => { const b = e.target.closest && e.target.closest('.lc9'); if (b && (n === 'focusin' || e.pointerType !== 'touch')) choose(+b.dataset.v); });
  return { act, view, draw, build, stop, tick, size, pause, COACH };
};
