'use strict';
/* The broadcast scoreboard: flat panels in the colours each side is wearing, round badges, sideways
   abbreviations and a stat strip. Things move like a dribble: a hard snap, a hold, another snap. */
const Bug = (() => {
  const INK = '#14131f', WHITE = '#ffffff', SNAP = 'cubic-bezier(.2,1.7,.4,1)', OUT = 'cubic-bezier(.7,0,1,.5)', IN = 'cubic-bezier(.1,.8,.3,1)';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const far = (a, b) => { const x = Art.rgb(a), y = Art.rgb(b); return Math.hypot(x[0] - y[0], (x[1] - y[1]) * 1.25, x[2] - y[2]) / 441; };
  /* how readable one colour is on another: 1 is invisible, 21 is black on white */
  const lin = c => Art.rgb(c).reduce((s, v, i) => s + (v / 255 <= 0.04045 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4)) * [0.2126, 0.7152, 0.0722][i], 0), read = (a, b) => { const x = lin(a), y = lin(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const best = (list, on, min) => list.find(c => read(c, on) >= min) || list.slice().sort((a, b) => read(b, on) - read(a, on))[0];
  const ord = q => (q > 4 ? 'OT' + (q > 5 ? q - 4 : '') : ['1ST', '2ND', '3RD', '4TH'][q - 1]);
  const S = { el: null, m: null };
  const $ = s => S.el.querySelector(s);

  /* ---------- colours and pictures ---------- */
  function palette(T, kit) {
    const main = kit.main, num = best([kit.num, kit.trim, kit.stripe, kit.hem, WHITE, INK], main, 3.3), a = [kit.trim, kit.stripe, kit.hem, kit.side, T.c1, T.c2, INK, WHITE].find(c => far(c, main) >= 0.26);
    return { main, num, a, f: best([main, num, WHITE, INK], a, 3.3) };
  }
  /* emblem on a disc that it stands out from, always the same size whatever its shape */
  function badge(cv, T, pal, n) {
    const c = (n - 1) / 2, r = n / 2 - 0.5, W = Math.max(1, Math.round(n / 26)); cv.width = cv.height = n; const g = cv.getContext('2d'), im = g.createImageData(n, n), px = new Uint32Array(im.data.buffer);
    let E = null, at = 0;
    if (Logos.has(T.logo)) { const L = Logos.get(T.logo, 64); let q = 1; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (L.px[y * 64 + x]) q = Math.max(q, Math.hypot(x - 31.5, y - 31.5)); const k = Math.min(n, Math.round((r - W - 0.5) / q * 64)); E = Logos.get(T.logo, k); at = Math.floor((n - k) / 2); }
    const rim = E ? new Set() : null, cols = [WHITE, T.c1, T.c2, INK].filter(c => /^#[0-9a-f]{6}$/i.test(c));
    let disc = WHITE;
    if (E) {   // the colours along the emblem's outer edge, just inside its outline
      const w = E.w, P = E.px, cnt = {}; let all = 0; for (let y = 2; y < w - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (P[i] && (!P[i - 2] || !P[i + 2] || !P[i - 2 * w] || !P[i + 2 * w])) { cnt[P[i]] = (cnt[P[i]] || 0) + 1; all++; } }
      const hx = v => '#' + [v & 255, (v >> 8) & 255, (v >> 16) & 255].map(k => k.toString(16).padStart(2, '0')).join(''), lost = c => Object.entries(cnt).reduce((s, [v, k]) => s + (far(hx(+v), c) < 0.22 ? k : 0), 0) / (all || 1);
      disc = cols.slice().sort((p, q) => lost(p) + (far(p, pal.main) < 0.2 ? 0.12 : 0) - lost(q) - (far(q, pal.main) < 0.2 ? 0.12 : 0))[0];
    }
    const D = Art.hex(disc), ring = Art.hex(far(disc, WHITE) < 0.2 ? (far(pal.a, WHITE) < 0.2 ? pal.num : pal.a) : WHITE);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - c, y - c); if (d <= r) px[y * n + x] = d > r - W ? ring : D; if (E && d <= r - W) { const u = x - at, v = y - at; if (u >= 0 && v >= 0 && u < E.w && v < E.w && E.px[v * E.w + u]) px[y * n + x] = E.px[v * E.w + u]; } }
    g.putImageData(im, 0, 0);
    if (!E) { const t = document.createElement('canvas'); drawLogo(t, T.logo, T.c1, T.c2); g.imageSmoothingEnabled = false; g.save(); g.beginPath(); g.arc(n / 2, n / 2, r - W, 0, 7); g.clip(); g.drawImage(t, 0, 0, n, n); g.restore(); }
  }
  /* the hand for a three: modelled in 3D and filmed from fifteen sides. One picture holds the light on it, the other what is hand, band and stripe */
  const HW = 224, HH = 288, HN = 15, sheet = { l: null, k: null }, two = (a, b, t) => a + (b - a) * t;
  for (const k of ['l', 'k']) { const im = new Image(); im.onload = () => { sheet[k] = im; if (S.el && S.pal && sheet.l && sheet.k) paintHands(); }; im.src = 'img/hand_' + k + '.webp'; }
  function hands(pal) {
    if (!sheet.l || !sheet.k) return null; const c = far(pal.main, pal.a) > 0.26 ? pal.main : pal.f, dark = lin(c) < 0.03, wh = lin(c) ** 0.7, H = Art.rgb(dark ? Art.mixh(c, '#ffffff', 0.14) : c), B = Art.rgb(pal.a), T = Art.rgb(far(pal.f, pal.a) > 0.2 ? pal.f : WHITE), t = document.createElement('canvas'); t.width = HW * HN; t.height = HH; const g = t.getContext('2d', { willReadFrequently: true });
    g.drawImage(sheet.k, 0, 0); const K = g.getImageData(0, 0, t.width, HH), k = K.data; g.drawImage(sheet.l, 0, 0); const l = g.getImageData(0, 0, t.width, HH).data;
    for (let q = 0; q < k.length; q += 4) { const h = k[q], b = k[q + 1], s = k[q + 2], w = h + b + s; if (w < 10) { k[q + 3] = 0; continue; } const v = l[q] / 255, L = v * v * 1.6, d = Math.min(1.12, 0.16 - 0.06 * wh + L * (1.28 - 0.3 * wh)), sp = Math.max(0, L - 0.72) * (235 - 190 * wh); for (let n = 0; n < 3; n++) k[q + n] = Math.min(255, (H[n] * h + B[n] * b + T[n] * s) / w * d + sp); k[q + 3] = Math.min(255, w * 1.06); }
    g.putImageData(K, 0, 0); return t;
  }
  const paintHands = () => { S.hands = S.pal.map(hands); };
  /* one moment of the move, u from 0 to 1: it bursts out of the number toward you, sways, and dives back into it */
  function handAt(i, u) {
    const cv = S.tm[i].querySelector('.hand'), H = S.hands && S.hands[i]; if (!H) return; const e = x => 1 - (1 - x) ** 3, sg = i ? 1 : -1; let sc, y, yaw, x = 0, rot = 0;
    if (u < 0.17) { const q = u / 0.17, b = 1 + 1.9 * (q - 1) ** 3 + 0.9 * (q - 1) ** 2; sc = 0.12 + b * 1.06; y = two(-0.2, 1.0, b); yaw = two(-62, 14, e(q)); rot = two(-16, 3, e(q)); }
    else if (u < 0.80) { const q = (u - 0.17) / 0.63, w = Math.sin(q * Math.PI * 3); sc = 1.18 - 0.16 * Math.min(1, q * 7) + 0.03 * Math.sin(q * 9); y = two(1.0, 0.84, Math.min(1, q * 7)); yaw = 14 - 30 * w * (1 - q * 0.35); rot = 3 + 6 * w; }
    else { const q = (u - 0.80) / 0.20, k = q * q * q; sc = q < 0.3 ? two(1.02, 1.12, q / 0.3) : two(1.12, 0.06, ((q - 0.3) / 0.7) ** 2); y = two(0.84, -0.35, k); yaw = two(14, 70, q); rot = two(3, -18, k); }
    const f = Math.max(0, Math.min(HN - 1, Math.round((yaw * sg + 70) / 10))); if (cv.width !== HW) { cv.width = HW; cv.height = HH; cv._f = -1; } if (cv._f !== f || cv._h !== H) { cv._f = f; cv._h = H; const g = cv.getContext('2d'); g.clearRect(0, 0, HW, HH); g.drawImage(H, f * HW, 0, HW, HH, 0, 0, HW, HH); }
    cv.style.transform = `translate(${x}em,${(-y).toFixed(3)}em) rotate(${(rot * sg).toFixed(2)}deg) scale(${sc.toFixed(3)})`; cv.style.filter = `drop-shadow(${(-0.12 * sg).toFixed(2)}em ${(0.1 + 0.28 * Math.max(0, sc - 0.3)).toFixed(2)}em ${(0.08 + 0.2 * Math.max(0, sc - 0.3)).toFixed(2)}em rgba(0,0,0,.6))`;
  }
  const ball = cv => put(cv, Logos.make(40, g => g.c('#c9531a', 50, 50, 46).c('#ff8030', 47, 46, 41).l('#5a2210', 5, [[50, 4], [50, 96]]).l('#5a2210', 5, [[4, 50], [96, 50]]).r('#5a2210', 2, 50, 34, 5).r('#5a2210', 98, 50, 34, 5).l('#ffc08a', 6, [[27, 24], [36, 17]])));
  function put(cv, L) { cv.width = cv.height = L.w; const g = cv.getContext('2d'); g.putImageData(new ImageData(new Uint8ClampedArray(L.px.buffer.slice(0)), L.w, L.w), 0, 0); }

  /* ---------- building it ---------- */
  const JAG = `<svg class="jag" viewBox="0 0 7 28" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M3 0h1v11h-1zM4 10h1v2h-1zM5 11h1v2h-1zM4 12h1v2h-1zM3 13h1v2h-1zM2 14h1v2h-1zM1 15h1v2h-1zM2 16h1v2h-1zM3 17h1v11h-1z"/></svg>`;
  function build(el, m, kits) {
    S.el = el; S.m = m; S.q = []; S.todo = []; S.busy = [0, 0]; S.anim = [[], []]; S.sc = [m.T[0].score, m.T[1].score]; S.f = [0, 0]; S.run = { t: -1, p: 0 }; S.idle = 0; S.nth = 0; S.txt = {}; S.pos = undefined; S.face = null; S.cover = null;
    S.pal = m.T.map((T, i) => palette(T.t, kits[i]));
    const side = i => { const p = S.pal[i]; return `<div class="bt ${i ? 'aw' : 'hm'}" data-i="${i}" style="--m:${p.main};--n:${p.num};--a:${p.a};--f:${p.f}"><em><span>${esc(m.T[i].t.abbr)}</span></em><div class="pn"><canvas class="md"></canvas>${JAG}<b class="n"><i>${m.T[i].score}</i></b></div><div class="fx"><div class="clip"><s></s><s></s><s></s><strong></strong></div><div class="up"><canvas class="hand"></canvas><canvas class="ball"></canvas></div></div></div>`; };
    el.innerHTML = `<div class="bar">${side(1)}<div class="clk"><small>BANK SHOT</small><span class="t"></span><div><i class="q"></i><i class="s"></i></div><u class="ar l"></u><u class="ar r"></u><div class="cov"><span></span></div></div>${side(0)}</div><div class="strip"></div>`;
    S.tm = [$('.hm'), $('.aw')]; S.num = S.tm.map(t => t.querySelector('.n i')); S.hd = [0, 0]; paintHands(); S.pal.forEach((p, i) => ball(S.tm[i].querySelector('.ball')));
    badges(); face(fouls(), true); intro();
  }
  function badges() { if (!S.el || !S.tm) return; const n = Math.max(30, Math.round(2.8 * (S.fs || 16))); if (n === S.bn && S.bm === S.m) return; S.bn = n; S.bm = S.m; S.tm.forEach((t, i) => badge(t.querySelector('.md'), S.m.T[i].t, S.pal[i], n)); }
  /* everything is sized in em; -> its height, so the camera can leave room */
  function size(el, w, h, touch) {
    const land = touch && matchMedia('(max-height:560px) and (min-width:560px)').matches, room = land ? w - 340 : w - 12; let fs = Math.max(13, Math.min(19, h / 30)); fs = Math.min(fs, room / 30); if (!touch && w - fs * 30 < 530 && w >= 940) fs = (w - 530) / 30; const top = land && fs < 12.5; if (top) fs = Math.min(13, (w - 130) / 30);
    el.classList.toggle('high', top); el.style.fontSize = fs.toFixed(2) + 'px'; S.fs = fs; badges(); return { h: top ? 0 : Math.round(fs * 5.3 + 10), w: fs * 30 };
  }

  /* ---------- motion ---------- */
  const now = () => performance.now(), later = (ms, f, i) => S.todo.push({ at: now() + ms, f, i });
  const go = (el, k, o) => el.animate(k, Object.assign({ fill: 'backwards', easing: SNAP }, o));
  const X = v => ({ transform: `translateX(${v}%)` }), Y = v => ({ transform: `translateY(${v}%)` }), Z = v => ({ transform: `scale(${v})` });
  function intro() {
    if (calm) return; const bar = $('.bar');
    go(bar.querySelector('.clk'), [Y(180), Y(0)], { duration: 190, delay: 60 });
    S.tm.forEach((t, i) => {
      go(t, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 200, delay: 330 }); go(t.querySelector('.md'), [Z(0), Z(1)], { duration: 210, delay: 600 + (1 - i) * 90 });
      go(t.querySelector('.jag'), [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 120, delay: 830 }); go(S.num[i], [Y(-130), Y(0)], { duration: 170, delay: 880 }); go(t.querySelector('em span'), [{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: 760, easing: 'steps(1)' });
    });
    go($('.strip'), [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 170, delay: 1080 });
  }
  /* a plain bucket or free throw: the old number drops out, the new one snaps in, the badge bounces */
  function swap(i, v) {
    S.sc[i] = v; if (calm || S.quick) { num(i, v); return; }
    S.busy[i] = now() + 210; go(S.num[i], [Y(0), Y(125)], { duration: 70, easing: OUT, fill: 'both' }); 
    later(70, () => { S.num[i].getAnimations().forEach(a => a.cancel()); num(i, v); go(S.num[i], [Y(-125), Y(0)], { duration: 150 }); }, i);
    go(S.tm[i].querySelector('.md'), [Z(1), Z(0.82), Z(1.16), Z(1)], { duration: 240, delay: 50, easing: 'ease-out' });
  }
  const num = (i, v) => { S.num[i].textContent = v; S.num[i].classList.toggle('k', v > 99); };
  function clear(i) { S.todo = S.todo.filter(x => x.i !== i); S.anim[i].forEach(a => a.cancel()); S.anim[i] = []; S.tm[i].querySelector('.fx').className = 'fx'; S.hd[i] = 0; }
  function big(i, v, kind, word) {
    clear(i); const t = S.tm[i], fx = t.querySelector('.fx'), s = fx.querySelectorAll('s'), w = fx.querySelector('strong'), b = fx.querySelector('.ball'), d = i ? 1 : -1, add = (el, k, o) => S.anim[i].push(go(el, k, Object.assign({ fill: 'both' }, o)));
    w.textContent = word; w.style.setProperty('--sq', Math.min(1, 7 / word.length).toFixed(2)); fx.className = 'fx on ' + kind; const long = kind === 'three' ? 1780 : 1320; S.busy[i] = now() + long + 60;
    if (kind === 'three') {   // two slabs cut across, the hand bursts out of the number, over the top edge, and dives back in
      add(s[0], [X(102 * d), X(0)], { duration: 100, easing: IN }); add(s[1], [X(102 * d), X(0)], { duration: 100, delay: 70, easing: IN });
      later(130, () => { S.hd[i] = now(); }, i);
      add(w, [{ transform: `translateX(${60 * d}%) scaleX(var(--sq))`, opacity: 0 }, { transform: 'translateX(0) scaleX(var(--sq))', opacity: 1 }], { duration: 150, delay: 210 });
    } else {   // the ball is thrown down through the panel and the whole bar takes the hit
      add(b, [{ transform: 'translateY(-420%)' }, { transform: 'translateY(0)' }], { duration: 150, easing: 'cubic-bezier(.6,0,1,.8)' });
      later(150, () => { add(b, [{ transform: 'translateY(0) scale(1.25,.7)' }, { transform: 'translateY(190%)' }], { duration: 120, easing: OUT }); go($('.bar'), [0, 0.62, -0.3, 0.16, 0].map(y => ({ transform: `translateY(${y}em)` })), { duration: 300, easing: 'ease-out' }); go($('.strip'), [0, 0.8, -0.1, 0.1, 0].map(y => ({ transform: `translateY(${y}em)` })), { duration: 330, delay: 20, easing: 'ease-out' }); }, i);
      add(s[2], [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 70, delay: 150, easing: 'linear' }); add(s[1], [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 90, delay: 230, easing: IN });
      add(w, [{ transform: 'scale(2.6) scaleX(var(--sq))', opacity: 0 }, { transform: 'scale(1) scaleX(var(--sq))', opacity: 1 }], { duration: 160, delay: 250, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    }
    later(long - 120, () => { num(i, S.sc[i] = v); add(w, [{ opacity: 1 }, { opacity: 0 }], { duration: 30, easing: 'steps(1)' }); if (kind === 'three') add(s[0], [X(0), X(-102 * d)], { duration: 110, delay: 50, easing: OUT }); else S.anim[i].push(...[s[0], s[2]].map(e => go(e, [{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' }))); add(s[1], [X(0), X(-102 * d)], { duration: 100, easing: OUT }); }, i);
    later(long, () => { go(S.num[i], [Z(1.55), Z(1)], { duration: 190 }); }, i); later(long + 60, () => clear(i), i);
  }

  /* ---------- the strip underneath ---------- */
  const sum = (T, k) => T.all.reduce((s, e) => s + e.s[k], 0), top = T => T.all.reduce((a, e) => (e.s.pts > a.s.pts ? e : a), T.all[0]);
  const pips = n => Array.from({ length: 5 }, (_, i) => `<q class="${i < n ? 'on' : ''}"></q>`).join('');
  const three = (l, c, r) => `<span>${l}</span><b>${c}</b><span>${r}</span>`;
  function fouls() { const [h, a] = S.m.T, bn = '<u>BONUS</u>'; return { k: 'foul', html: three(`<p>${pips(a.fouls)}</p>${h.fouls >= 4 ? bn : ''}`, 'FOULS', `${a.fouls >= 4 ? bn : ''}<p>${pips(h.fouls)}</p>`) }; }
  const STATS = [['REBOUNDS', T => sum(T, 'reb')], ['ASSISTS', T => sum(T, 'ast')], ['THREES', T => sum(T, 'tpm') + '-' + sum(T, 'tpa'), 'tpa'], ['BLOCKS', T => sum(T, 'blk')], ['SHOOTING', T => { const a = sum(T, 'fga'); return a ? Math.round(sum(T, 'fgm') / a * 100) + '%' : '0%'; }, 'fga'], ['STEALS', T => sum(T, 'stl')], ['TURNOVERS', T => sum(T, 'to')], ['TIMEOUTS LEFT', T => T.tos], ['POINTS', T => { const e = top(T); return e.s.pts ? `${esc(e.p.ln)} ${e.s.pts}` : '0'; }]];
  function stat(n) { const [h, a] = S.m.T, [name, f, need] = n; const l = f(a), r = f(h); if (need ? !(sum(h, need) && sum(a, need)) : l == 0 && r == 0) return null; return { k: name, dur: 3.4, html: three(l, name, r) }; }
  const team = (i, html, dur, k) => ({ k, dur, cls: 'one', i, html });
  function scorer(e, i, v, kind) { const s = e.s; return team(i, `<b>${esc(e.p.ln)}</b><span>${s.pts} PTS</span><span>${kind === 'ft' ? `${s.ftm}-${s.fta} FT` : v === 3 ? `${s.tpm}-${s.tpa} THREES` : `${s.fgm}-${s.fga} FG`}</span>`, 2.7, 'pts' + e.p.id); }
  function face(f, still) {
    const el = $('.strip'), old = el.lastElementChild, n = document.createElement('div'); n.className = 'fc ' + (f.cls || ''); n.innerHTML = f.html; if (f.i !== undefined) { const p = S.pal[f.i]; n.style.cssText = `background:${p.main};color:${p.num}`; }
    [...el.children].forEach(c => c !== old && c.remove()); el.append(n); S.face = Object.assign({ t: 0 }, f); S.idle = 0; fitText(n);
    if (still || calm || S.quick || !old) { if (old) old.remove(); return; }
    go(old, [Y(0), Y(-105)], { duration: 100, easing: OUT, fill: 'both' }).onfinish = () => old.remove(); go(n, [Y(105), Y(0)], { duration: 150, delay: 60, easing: 'cubic-bezier(.2,1.25,.4,1)' });
  }
  /* long names get narrower instead of spilling out */
  function fitText(n) { const w = n.clientWidth; if (!w) return; if (n.classList.contains('one')) { const kids = [...n.children], need = kids.reduce((s, c) => s + c.scrollWidth, 0) + S.fs * (kids.length + 0.5); if (need > w) kids[0].style.cssText = `font-stretch:condensed;letter-spacing:-.04em;max-width:${Math.floor(w - (need - kids[0].scrollWidth))}px`; } else for (const c of n.querySelectorAll('span')) if (c.scrollWidth > c.clientWidth + 1) c.classList.add('sm'); }
  const queue = (f, first) => { if (!f) return; if (first) S.q = [f]; else S.q.push(f); if (first || !S.face || S.face.k === 'foul') { if (S.q.length) face(S.q.shift()); } };

  /* ---------- what the game tells it ---------- */
  function event(e, m) {
    if (!S.tm || S.quick) return;
    if (e.k === 'swish' && e.by) {
      const i = e.team, v = e.v, p = e.by; if (S.run.t === i) S.run.p += v; else S.run = { t: i, p: v };
      if (!calm && (e.v3 || e.dunk)) big(i, m.T[i].score, e.v3 ? 'three' : 'slam', e.v3 ? 'THREE' : e.poster ? 'POSTER!' : e.oop ? 'ALLEY-OOP' : 'SLAM!');
      queue(scorer(p, i, v, e.ft ? 'ft' : ''), true);
      if (!e.ft && p.hot === 3) S.q.push(team(i, `<b>${esc(p.p.ln)}</b><span>IS ON FIRE</span>`, 2.4, 'hot'));
      if (S.run.p >= 8) S.q.push(team(i, `<b>${esc(m.T[i].t.name)}</b><span>${S.run.p}-0 RUN</span>`, 2.6, 'run'));
    } else if (e.k === 'block') queue(stat(STATS[3]), true);
    else if (e.k === 'steal') queue(stat(STATS[5]), true);
    else if (e.k === 'brk') { if (e.b === 'to') { cover('TIMEOUT'); const T = m.T[e.team]; S.q = []; face(team(e.team, `<b>${esc(T.t.name)}</b><span>${T.tos} ${T.tos === 1 ? 'TIMEOUT' : 'TIMEOUTS'} LEFT</span>`, 5, 'to')); } }
    else if (e.k === 'brkend') { if (e.b === 'to') cover(null); }
    else if (e.k === 'qend') cover(e.q === 2 ? 'HALF' : e.q >= 4 ? 'TIED' : 'END ' + ord(e.q));
    else if (e.k === 'qstart') { cover(null); S.run = { t: -1, p: 0 }; }
    else if (e.k === 'over') cover('FINAL');
  }
  function cover(t) {
    const c = $('.cov'); if (S.cover === t) return; const was = S.cover; S.cover = t; if (t) { c.firstChild.textContent = t; c.classList.add('on'); if (!calm) { go(c, [Y(-105), Y(0)], { duration: 160 }); go(c.firstChild, [Z(1.8), Z(1)], { duration: 170, delay: 130 }); } S.q = [stat(STATS[4]), stat(STATS[7]), stat(STATS[0]), stat(STATS[2])].filter(Boolean); if (S.q.length) face(S.q.shift()); }
    else if (was) { if (calm) c.classList.remove('on'); else go(c, [Y(0), Y(105)], { duration: 100, easing: OUT }).onfinish = () => { if (!S.cover) c.classList.remove('on'); }; }
  }
  const txt = (s, v) => { if (S.txt[s] !== v) { S.txt[s] = v; $(s).textContent = v; return true; } };
  function tick(m, dt, quick) {
    if (!S.tm || S.m !== m) return; S.quick = quick; const T0 = now();
    if (S.todo.length) { const due = S.todo.filter(x => x.at <= T0); if (due.length) { S.todo = S.todo.filter(x => x.at > T0); due.sort((a, b) => a.at - b.at).forEach(x => x.f()); } }
    for (const i of [0, 1]) if (S.hd[i]) { const u = (T0 - S.hd[i]) / 1560; if (u >= 1) { S.hd[i] = 0; S.tm[i].querySelector('.hand').style.transform = 'scale(0)'; } else handAt(i, u); }
    for (const i of [0, 1]) if (S.sc[i] !== m.T[i].score && (quick || S.busy[i] <= T0)) { if (quick) clear(i); swap(i, m.T[i].score); }
    const c = m.clock; txt('.q', ord(m.q)); if (quick) cover(m.over ? 'FINAL' : m.brk && m.brk.k !== 'to' ? (m.brk.k === 'half' ? 'HALF' : m.q >= 4 ? 'TIED' : 'END ' + ord(m.q)) : null);
    txt('.t', c >= 60 ? Math.floor(c / 60) + ':' + String(Math.floor(c % 60)).padStart(2, '0') : c.toFixed(1));
    const sc = m.sc < c && m.pos !== null ? Math.ceil(m.sc) : ''; if (txt('.s', sc) && !calm && !quick && sc !== '' && sc <= 5) go($('.s'), [Z(1.5), Z(1)], { duration: 200 });
    const low = c < 10 && !m.over; if (S.txt.low !== low) { S.txt.low = low; $('.t').classList.toggle('low', low); } const w = Math.ceil(c); if (low && S.txt.w !== w && !calm && !quick) { S.txt.w = w; go($('.t'), [Z(1.2), Z(1)], { duration: 180 }); }
    if (S.pos !== m.pos) { S.pos = m.pos; $('.ar.l').classList.toggle('on', m.pos === 1); $('.ar.r').classList.toggle('on', m.pos === 0); }
    const f0 = m.T[0].fouls, f1 = m.T[1].fouls; if (f0 !== S.f[0] || f1 !== S.f[1]) { const up = f0 > S.f[0] ? 0 : f1 > S.f[1] ? 1 : -1; S.f = [f0, f1]; if (S.face.k === 'foul') { $('.fc:last-child').innerHTML = fouls().html; } else if (up >= 0) { S.q = []; face(fouls()); } if (up >= 0 && !calm && !quick) { const p = $(`.fc:last-child span:${up ? 'first' : 'last'}-child p`), q = p && [...p.children].filter(x => x.className === 'on')[up ? S.f[1] - 1 : S.f[0] - 1]; if (q) go(q, [Z(2.6), Z(0.8), Z(2), Z(1)], { duration: 520, delay: 160, easing: 'steps(6)' }); } }
    if (!dt) return; S.face.t += dt;
    if (S.face.k !== 'foul') { if (S.face.t > S.face.dur) face(S.q.length ? S.q.shift() : fouls()); }
    else if (S.face.t > 7 && !S.cover) { for (let k = 0; k < STATS.length; k++) { const f = stat(STATS[S.nth++ % STATS.length]); if (f) { face(f); break; } } S.face.t = 0; }
  }
  return { build, size, tick, event, S, palette, read, badge };
})();
