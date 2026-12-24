'use strict';
/* The talks in Career mode: a small acted scene, what they say, and your answers. ui.js hands over what it needs. */
const StoryUI = X => {
  const { app, $, esc, open, close, go, render, pix, act, calm, save } = X, hx = Art.hex, mix = Art.mixh, INK = Art.INK;
  const suit = (c, sk, st, hc, bd, g) => ({ build: 'M', num: null, kit: { main: c, sec: '#f2f2f7', acc: c, shorts: c, stripe: c, hem: c, trim: '#f2f2f7' }, look: { skin: SKINS[sk], hair: hc, style: st, beard: bd, gear: g, armL: c, armR: c, long: true, shoe: '#2a2030', sole: '#1a141e', sock: c } });
  const COACH = suit('#2f3a5e', 3, 'fade', '#2a2230', 'goatee', null), AGENT = suit('#23232c', 2, 'part', '#3a2418', '', 'glasses');
  const PRESS = [['#8a4a3a', 1, 'part', '#6a4424', '', 'glasses'], ['#3a6a6e', 4, 'braids', '#1c161c', '', null], ['#6a5a8a', 0, 'bun', '#8a5a30', '', null], ['#4a5a3a', 3, 'buzz', '#1c161c', 'strap', 'glasses']];
  const tone = T => (Art.lum(T.c1) < 0.13 ? mix(T.c1, '#ffffff', 0.12) : T.c1), on = c => (Art.lum(c) > 0.55 ? '#1c1a28' : '#ffffff');

  /* ---------- the rooms. W and H are art pixels, f is where the floor starts, m the middle ---------- */
  function logoAt(B, T, n, x, y, a = 1) {
    if (Logos.has(T.logo)) { const L = Logos.get(T.logo, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = L.px[j * n + i]; if (v) B.blend(x + i, y + j, v, a); } return; }
    const g = logoGrid(T.logo, 2), C = [0, hx(T.c1), hx(T.c2), hx('#ffffff')]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = g.a[Math.floor(j / n * g.w) * g.w + Math.floor(i / n * g.w)]; if (v) B.blend(x + i, y + j, C[v] || C[3], a); }
  }
  const box = (B, x, y, w, h, c, hi, lo) => { B.rect(x - 1, y - 1, w + 2, h + 2, INK); B.rect(x, y, w, h, hx(c)); if (hi) B.rect(x, y, w, 1, hx(hi)); if (lo) B.rect(x, y + h - 1, w, 1, hx(lo)); };
  const boards = (B, W, H, f, a, b, s) => { for (let y = f; y < H; y++) B.rect(0, y, W, 1, hx((y - f) % 7 === 0 ? s : ((y - f) / 7 | 0) % 2 ? a : b)); for (let y = f, r = 0; y < H; y += 7, r++) for (let x = (r * 37) % 53; x < W; x += 53) B.rect(x, y + 1, 1, 6, hx(s)); };
  const glow = (B, x, y, rx, ry, c, a) => { for (let k = 4; k > 0; k--) B.ellipse(x, y, rx * k / 4, ry * k / 4, hx(c), a); };
  const ROOM = {
    office(B, W, H, f, m, T, c1) {
      const wall = mix(c1, '#1a1c30', 0.62), lo = mix(wall, '#000000', 0.25); B.rect(0, 0, W, f, hx(wall)); for (let x = m % 24; x < W; x += 24) B.rect(x, 0, 1, f - 22, hx(mix(wall, '#ffffff', 0.05))); B.rect(0, f - 22, W, 22, hx(lo)); B.rect(0, f - 23, W, 1, hx(mix(wall, '#ffffff', 0.18))); for (let x = (m + 9) % 28 - 28; x < W; x += 28) { B.rect(x, f - 18, 24, 14, hx(mix(lo, '#ffffff', 0.05))); B.rect(x, f - 18, 24, 1, hx(mix(lo, '#000000', 0.3))); } B.rect(0, f - 2, W, 2, INK);
      // the city at night through the window
      const wx = m - 104, wy = 8; box(B, wx, wy, 58, 40, '#141c46'); for (let i = 0; i < 7; i++) { const h = [14, 24, 18, 30, 12, 26, 20][i]; B.rect(wx + i * 8 + 1, wy + 40 - h, 8, h, hx(['#22306a', '#1c2858'][i % 2])); for (let y = 0; y < h - 4; y += 4) for (const q of [2, 5]) if ((i * 7 + y * 3 + q) % 5 < 2) B.rect(wx + i * 8 + 1 + q, wy + 42 - h + y, 1, 2, hx('#ffd86a')); } B.rect(wx + 28, wy, 2, 40, INK); B.rect(wx - 3, wy + 41, 64, 3, hx(mix(wall, '#ffffff', 0.3)));
      // whiteboard with a play on it
      const bx = m - 32, by = 7; box(B, bx, by, 66, 40, '#f2f4fa', '#ffffff', '#c8cddf'); const K = hx('#3a66c8'), R2 = hx('#d8323a'), G = hx('#8a90a8'); B.rect(bx + 24, by + 1, 1, 14, G); B.rect(bx + 42, by + 1, 1, 14, G); B.rect(bx + 24, by + 15, 19, 1, G); for (let a = 0; a <= 40; a++) { const q = a / 40 * Math.PI; B.set(bx + 33 + Math.cos(q) * 25, by + 2 + Math.sin(q) * 27, G); } for (const [x, y] of [[14, 12], [51, 20], [33, 31]]) { B.line(bx + x - 2, by + y - 2, bx + x + 2, by + y + 2, R2); B.line(bx + x + 2, by + y - 2, bx + x - 2, by + y + 2, R2); } for (const [x, y] of [[22, 22], [44, 9]]) for (let a = 0; a < 16; a++) B.set(bx + x + Math.cos(a / 2.5) * 2.6, by + y + Math.sin(a / 2.5) * 2.6, K); B.line(bx + 25, by + 21, bx + 31, by + 9, K); B.line(bx + 31, by + 9, bx + 28, by + 10, K); B.line(bx + 31, by + 9, bx + 32, by + 13, K); B.rect(bx + 4, by + 41, 58, 2, hx('#8f97b4'));
      // shelf with trophies, and the team on the wall
      logoAt(B, T, 40, m + 48, 4);
      boards(B, W, H, f, '#6a4630', '#63412c', '#4e3222'); B.rect(m - 62, f + 9, 124, H - f - 9, hx(mix(c1, '#1a1c30', 0.35))); B.rect(m - 62, f + 9, 124, 1, hx(T.c2)); B.rect(m - 58, f + 12, 116, 1, hx(mix(c1, '#ffffff', 0.15)));
      // the desk
      const d = m + 62; box(B, d, f - 14, W - d + 4, 5, '#a86c3c', '#cf9458'); box(B, d + 4, f - 8, W - d, 20, '#7a4a28', '#935c34'); box(B, d + 30, f - 25, 15, 10, '#2a2e44', '#4a5074'); B.rect(d + 37, f - 15, 2, 1, INK); B.rect(d + 20, f - 16, 7, 2, hx('#f2f4fa')); glow(B, d + 37, f - 20, 13, 9, '#9ad0ff', 0.05); { const q = cup(); B.blit({ w: q.w, h: q.h, x: -(q.w >> 1), y: -q.h, px: q.px }, d + 9, f - 13); }
    },
    locker(B, W, H, f, m, T, c1) {
      B.rect(0, 0, W, f, hx('#241a1c')); const k = teamKits(T), w = 34, n0 = Math.ceil((m + w / 2) / w); B.rect(0, 0, W, 9, hx(mix(c1, '#000000', 0.15))); B.rect(0, 9, W, 1, hx(T.c2)); { const t = T.name.toUpperCase(), tw = Art.textW(t); for (let x = m - (tw >> 1) - Math.ceil(m / (tw + 24)) * (tw + 24); x < W; x += tw + 24) B.text(t, x, 1, hx(on(mix(c1, '#000000', 0.15)))); }
      for (let i = -n0; i <= n0; i++) {
        const x = m + i * w - w / 2, a = '#9a6436', b = '#7c4e2a'; B.rect(x, 11, w, f - 11, hx(b)); B.rect(x + 1, 12, w - 3, f - 13, hx(a)); B.rect(x + 4, 22, w - 9, f - 34, hx('#2c1c18')); B.rect(x + 4, 22, w - 9, 2, INK); B.rect(x + 4, f - 13, w - 9, 2, hx('#c08a50')); B.rect(x + w - 1, 11, 1, f - 11, INK);
        B.rect(x + 8, 14, w - 18, 5, hx(T.c2 === T.c1 ? '#ffffff' : T.c2)); B.rect(x + 7, 25, w - 15, 1, hx('#8f97b4'));
        const K = k[(i + 9) % 3 === 0 ? 1 : 0], j = x + (w >> 1) - 1; B.rect(j - 9, 27, 18, 21, INK); B.rect(j - 8, 28, 16, 19, hx(K.main)); B.rect(j - 8, 28, 3, 6, hx('#2c1c18')); B.rect(j + 5, 28, 3, 6, hx('#2c1c18')); B.rect(j - 2, 28, 4, 2, hx(K.sec)); B.rect(j - 8, 45, 16, 2, hx(K.sec)); const nn = String(((i + 20) * 7 + T.id * 3) % 55); B.text(nn, j - (nn.length > 1 ? 5 : 2), 35, hx(K.num || K.sec));
        B.rect(x + 7, f - 7, 6, 4, hx('#f2f2f7')); B.rect(x + 15, f - 7, 6, 4, hx(i % 2 ? c1 : '#24222e')); B.rect(x + 7, f - 4, 6, 1, INK); B.rect(x + 15, f - 4, 6, 1, INK);
      }
      const cp = mix(c1, '#161428', 0.45); B.rect(0, f, W, H - f, hx(cp)); for (let y = f; y < H; y += 2) for (let x = (y / 2 % 2) * 2; x < W; x += 4) B.set(x, y, hx(mix(cp, '#ffffff', 0.05))); B.rect(0, f, W, 1, INK);
      { const L = 60, sq = 0.42; if (Logos.has(T.logo)) { const g = Logos.get(T.logo, L); for (let j = 0; j < L * sq; j++) for (let i = 0; i < L; i++) { const v = g.px[Math.floor(j / sq) * L + i]; if (v) B.blend(m - L / 2 + i, f + 5 + j, v, 0.55); } } }
      for (const x of [m - 118, m + 74]) { box(B, x, f + 2, 44, 4, '#c08a50', '#e0aa6c'); B.rect(x + 4, f + 7, 3, 8, INK); B.rect(x + 37, f + 7, 3, 8, INK); }
    },
    gym(B, W, H, f, m, T, c1) {
      B.rect(0, 0, W, f, hx('#c4c9da')); for (let y = 0; y < f; y += 7) { B.rect(0, y + 6, W, 1, hx('#b2b8cc')); for (let x = (y / 7 & 1) * 10; x < W; x += 20) B.rect(x, y, 1, 6, hx('#b2b8cc')); }
      for (let i = -3; i <= 3; i++) { const x = m + i * 52 - 19; box(B, x, 4, 38, 13, '#1c2656'); for (const q of [6, 19, 30]) B.rect(x + q, 6 + (q % 5), 1, 1, hx('#dfe6ff')); B.rect(x + 12, 4, 1, 13, hx('#5a6484')); B.rect(x + 25, 4, 1, 13, hx('#5a6484')); }
      B.rect(0, f - 24, W, 24, INK); for (let x = m % 22 - 22; x < W; x += 22) { B.rect(x + 1, f - 23, 20, 22, hx(c1)); B.rect(x + 1, f - 23, 20, 1, hx(mix(c1, '#ffffff', 0.3))); B.rect(x + 20, f - 23, 1, 22, hx(mix(c1, '#000000', 0.25))); } { const t = T.name.toUpperCase(), w = Art.textW(t, { k: 2, bold: 1 }); if (f > 62) B.text(t, m + 6 - (w >> 1), 24, hx(mix(c1, '#c4c9da', 0.12)), { k: 2, bold: 1 }); }
      // the hoop
      const x = m - 92; B.rect(x - 1, 0, 6, 12, INK); B.rect(x, 0, 4, 12, hx('#7b86ad')); box(B, x - 17, 10, 38, 25, '#f4f7ff', '#ffffff', '#b8c2dc'); B.rect(x - 6, 19, 16, 1, hx('#d8323a')); B.rect(x - 6, 19, 1, 11, hx('#d8323a')); B.rect(x + 9, 19, 1, 11, hx('#d8323a')); B.rect(x - 6, 30, 16, 1, hx('#d8323a')); B.rect(x - 6, 32, 17, 4, INK); B.rect(x - 5, 33, 15, 2, hx('#f0702c')); for (let j = 0; j < 9; j++) for (let i = 0; i < 13; i++) if ((i + j) % 4 === 0 || (i - j + 40) % 4 === 0) if (i >= j / 3 && i < 13 - j / 3) B.set(x - 4 + i, 36 + j, hx('#ffffff'));
      // a rack of balls
      const r = m + 78, ball = Art.prop('ball', 0, null); for (const y of [f - 21, f - 8]) { B.rect(r - 1, y, 50, 4, INK); B.rect(r, y + 1, 48, 2, hx('#8f97b4')); for (let i = 0; i < 5; i++) { B.ellipse(r + 6 + i * 9, y - 4, 4.4, 4.4, INK, 1); B.ellipse(r + 6 + i * 9, y - 4, 3.4, 3.4, hx('#e8763a'), 1); B.rect(r + 6 + i * 9, y - 7, 1, 7, hx('#8a3a1c')); B.set(r + 4 + i * 9, y - 6, hx('#ffb07a')); } } for (const q of [0, 46]) { B.rect(r + q - 1, f - 26, 4, 30, INK); B.rect(r + q, f - 25, 2, 28, hx('#565d78')); } void ball;
      const o = real(T) ? WOOD[FLOOR[T.logo].wood] : WOODS[T.id % WOODS.length]; boards(B, W, H, f, o.a, o.b, o.s); B.rect(0, f, W, 1, INK); B.rect(0, f + 5, W, 2, hx(c1)); for (let a = 0; a < 400; a++) { const q = a / 400 * Math.PI; B.rect(m + Math.cos(q) * 96, f + 6 + Math.sin(q) * 26, 2, 1, hx('#fbf6ee')); } glow(B, m, f + 18, 60, 9, '#ffffff', 0.05);
    },
    press(B, W, H, f, m, T, c1) {
      const a = mix(c1, '#0c0e20', 0.3), b = mix(c1, '#0c0e20', 0.42); B.rect(0, 0, W, f, hx('#12142a')); const x0 = m - 96, x1 = m + 40; B.rect(x0 - 2, 2, x1 - x0 + 4, f - 2, INK); for (let y = 3, r = 0; y < f; y += 24, r++) for (let x = x0, q = 0; x < x1; x += 34, q++) { B.rect(x, y, Math.min(34, x1 - x), Math.min(24, f - y), hx((r + q) % 2 ? a : b)); if ((r + q) % 2) logoAt(B, T, 20, x + 7, y + 2); else { const t = T.abbr, w = Art.textW(t); B.text(t, x + 17 - (w >> 1), y + 8, hx(T.c2 && T.c2 !== T.c1 ? T.c2 : '#ffffff')); } }
      // lights on stands
      for (const [x, d] of [[m - 112, 1], [m + 104, -1]]) { B.rect(x, 14, 2, f + 8, INK); box(B, x - 5, 6, 12, 9, '#3a3f5c'); B.rect(x - 3, 8, 8, 5, hx('#fff6d0')); for (let k = 0; k < 34; k++) for (let j = -k * 0.4; j < k * 0.4; j++) B.blend(x + 1 + d * (6 + k), 11 + k * 0.5 + j, hx('#fff2c0'), 0.06); }
      B.rect(0, f, W, H - f, hx('#2a2c48')); for (let y = f; y < H; y += 3) B.rect(0, y, W, 1, hx('#30334f')); B.rect(0, f, W, 1, INK);
    },
    bus(B, W, H, f, m, T, c1) {
      for (let y = 0; y < f; y++) B.rect(0, y, W, 1, hx(mix('#0c1030', '#3a2a5c', y / f))); for (let i = 0; i < 40; i++) B.set((i * 73) % W, (i * 31) % 30, hx(i % 3 ? '#8a94c8' : '#ffffff')); for (let i = 0; i * 19 < W; i++) { const h = 24 + (i * 37) % 26; B.rect(i * 19, f - h, 18, h, hx(i % 2 ? '#181c40' : '#1e2350')); for (let y = 3; y < h; y += 5) for (let x = 2; x < 16; x += 4) if ((i * 5 + x * 3 + y) % 7 < 2) B.rect(i * 19 + x, f - h + y, 2, 2, hx('#e8b84a')); }
      // the team bus
      const x = m - 98, y = 12, w = 196, h = f - y - 2, k = mix(c1, '#ffffff', 0.04); B.rect(x - 2, y - 2, w + 4, h + 3, INK); B.rect(x, y, w, h, hx(k)); B.rect(x, y, w, 2, hx(mix(k, '#ffffff', 0.35))); B.rect(x, y + h - 9, w, 3, hx(T.c2)); B.rect(x, y + h - 4, w, 4, hx(mix(k, '#000000', 0.35)));
      for (let i = 0; i < 6; i++) { const q = x + 6 + i * 27; box(B, q, y + 7, 23, 16, '#ffe9a8', '#fff6d6'); if (i % 2) { B.rect(q + 5, y + 19, 13, 4, hx('#6a5658')); B.rect(q + 6, y + 18, 11, 1, hx('#6a5658')); B.ellipse(q + 11, y + 14, 3, 3.4, hx('#6a5658'), 1); } } box(B, x + w - 27, y + 7, 20, h - 14, '#26305a', '#5a6aa8'); B.rect(x + w - 18, y + 7, 2, h - 14, INK); { const t = T.name.toUpperCase(), tw = Art.textW(t, { bold: 1 }); B.text(t, x + 86 - (tw >> 1), y + 27, hx(on(k)), { bold: 1 }); }
      for (const q of [x + 30, x + w - 52]) { B.ellipse(q, f - 1, 10, 9, INK, 1); B.ellipse(q, f - 1, 7, 6.4, hx('#3a3d52'), 1); B.ellipse(q, f - 1, 3, 3, hx('#a8aec8'), 1); }
      B.rect(0, f, W, H - f, hx('#343850')); for (let i = 0; i < W * 1.2; i++) B.set((i * 47) % W, f + (i * 29) % (H - f), hx(i % 2 ? '#3d425c' : '#2c3046')); B.rect(0, f + 3, W, 2, hx('#8a90a8')); B.rect(0, f + 5, W, 1, INK); const l = m + 108; B.rect(l, 6, 3, f, INK); box(B, l - 7, 3, 15, 5, '#ffe9a8'); glow(B, m, f + 18, 90, 12, '#ffe9a8', 0.035);
    },
    tunnel(B, W, H, f, m, T, c1) {
      B.rect(0, 0, W, H, hx('#34384e')); const vx = m, vy = f - 20, w0 = 27, h0 = 25; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (x - vx) / w0, dy = (y - vy) / (y < vy ? h0 : 15), k = Math.max(Math.abs(dx), Math.abs(dy)); if (k < 1) continue; const d = 1 / k, side = Math.abs(dx) >= Math.abs(dy), u = side ? dy / k : dx / k; let c = side ? (u > 0.25 && u < 0.62 ? c1 : u > 0.18 && u < 0.25 ? T.c2 : '#59607e') : dy > 0 ? '#474c66' : '#3a3f58'; if (side && (Math.floor(8 / d) % 6 === 0)) c = mix(c, '#000000', 0.12); if (!side && dy < 0 && Math.abs(u) < 0.12 && Math.floor(5 / d) % 3) c = '#fff2c4'; B.px[y * W + x] = hx(mix(c, d > 0.55 ? '#fff0c8' : '#0c0e1e', d > 0.55 ? (d - 0.55) * 0.8 : (0.55 - d) * 0.95)); }
      B.rect(vx - w0, vy - h0, w0 * 2, h0 + 15, hx('#ffe9b0')); B.rect(vx - w0, vy + 6, w0 * 2, 9, hx('#e8b070')); for (let i = 0; i < 70; i++) B.rect(vx - w0 + (i * 17) % (w0 * 2), vy - h0 + 3 + (i * 7) % 21, 2, 2, hx(['#c86a4a', '#8a5a8a', '#4a6ab0', '#f2f2f7', c1][i % 5])); glow(B, vx, vy, 52, 36, '#fff2c8', 0.09); glow(B, vx, f + 16, 58, 11, '#ffe9b0', 0.08);
    }
  };
  let CUP = null; const cup = () => CUP || (CUP = Art.prop('trophy', 0, { 50: '#f2c14a', 51: '#b07c1c', 52: '#5a3a2a' }));

  /* ---------- the scene ---------- */
  let S = null;   // the talk on screen: the scene, how much of the line is out, and the answer once there is one
  function start(sc) { const L = app.L, T = L.teams[L.my], p = L.players[L.me], kit = teamKits(T)[0]; S = { sc, L, T, t: 0, n: 0, say: sc.q, turn: 'them', me: actorOf(p, kit), them: sc.who.k === 'mate' ? actorOf(sc.who.p, kit) : new Art.Actor(sc.who.k === 'coach' ? COACH : sc.who.k === 'agent' ? AGENT : suit(...PRESS[(sc.k.length + sc.k.charCodeAt(0)) % 4])), crew: sc.at === 'press' ? [2, 0, 3, 1].map(i => new Art.Actor(suit(...PRESS[i]))) : null, fl: [] }; }
  function draw(c, t) {
    if (!S || !c.clientWidth) return; const d = window.devicePixelRatio || 1, cw = c.clientWidth * d, ch = c.clientHeight * d, k = Math.max(1, Math.round(ch / 104)), W = Math.ceil(cw / k), H = Math.ceil(ch / k), B = pix(c, W, H), f = H - 32, m = W >> 1, T = S.T;
    const key = [W, H, S.sc.at, T.id, S.sc.k].join(); if (S.bk !== key) { S.bk = key; S.bg = new Art.Buf(W, H); ROOM[S.sc.at](S.bg, W, H, f, m, T, tone(T)); }
    B.px.set(S.bg.px); const press = S.sc.at === 'press', q = calm ? 0 : t, A = (a, an, sp, dir, x, y) => { const n = Art.actN(an), i = calm ? 0 : Math.floor(q * sp) % n; B.ellipse(x, y, 10, 3.6, Art.pack(10, 6, 24), 0.4); B.blit(a.frame(an, i, dir, false, false), x, y); };
    const busy = S.n < S.say.length, them = S.turn === 'them' && busy, mine = S.turn === 'me' && busy, x1 = press ? m - 28 : m - 23, x2 = press ? m + 60 : m + 23, y = f + 17;
    if (press) { // you behind the table, the press in front of it
      A(S.me, mine ? 'talk' : 'idle', mine ? 5 : 3, 1, x1, f + 6); const w = 92, tx = x1 - w / 2, c1 = tone(T); B.rect(tx - 1, f - 1, w + 2, 22, INK); B.rect(tx, f, w, 4, hx('#e8ecf6')); B.rect(tx, f + 4, w, 16, hx(mix(c1, '#0c0e20', 0.12))); B.rect(tx, f + 4, w, 1, hx(mix(c1, '#000000', 0.4))); B.rect(tx, f + 18, w, 1, hx(T.c2)); { const s = T.name.toUpperCase(), tw = Art.textW(s); if (tw < w - 8) B.text(s, x1 - (tw >> 1), f + 8, hx(on(c1))); }
      for (const [i, cc] of [[-19, '#d8323a'], [-13, '#3a66c8'], [13, '#ffcf3a'], [19, '#2f9c6a']]) { B.rect(x1 + i, f - 7, 1, 7, hx('#1c1a28')); B.rect(x1 + i - 1, f - 10, 3, 4, hx(cc)); B.rect(x1 + i - 1, f - 10, 3, 1, hx('#ffffff')); } B.rect(x1 + 30, f - 6, 4, 6, hx('#bfe6ff')); B.rect(x1 + 30, f - 6, 4, 1, hx('#3a66c8'));
      A(S.them, them ? 'talk' : 'idle', them ? 6 : 3, 7, x2, y); S.crew.forEach((a, i) => { const x = m - 84 + i * 30 + (i > 1 ? 4 : 0); B.blit(a.frame('idle', calm ? 0 : Math.floor(q * 3 + i) % Art.actN('idle'), [3, 4, 4, 5][i], false, false), x, H + 24); });
      if (!calm && Math.random() < 0.05) S.fl.push({ x: m - 84 + Math.floor(Math.random() * 4) * 30, y: H - 17, a: 1 }); S.fl = S.fl.filter(e => (e.a -= 0.34) > -0.4); for (const e of S.fl) if (e.a > 0) { B.ellipse(e.x, e.y, 9 * e.a, 9 * e.a, hx('#ffffff'), 0.5); B.ellipse(e.x, e.y, 4, 4, hx('#ffffff'), 0.9); }
    } else { A(S.them, them ? 'talk' : 'idle', them ? 6 : 3, 7, x2, y); A(S.me, mine ? 'talk' : 'idle', mine ? 6 : 3, 1, x1, y); }
    c._g.putImageData(c._im, 0, 0);
  }
  /* the words come out one letter at a time; the full line is in the page for screen readers from the start */
  function tick(dt) {
    if (!S || S.n >= S.say.length) { if (S && S.turn === 'me' && (S.t += dt) > 0.75) { S.turn = 'them'; S.after = 1; say(S.res.r); } return; }
    const o = Math.floor(S.n); S.n = calm ? S.say.length : Math.min(S.say.length, S.n + dt * 42); if (Math.floor(S.n) !== o) { const e = $('#stw'); if (e) e.textContent = S.say.slice(0, Math.floor(S.n)); if (Math.floor(S.n) % 3 === 0 && !/\s/.test(S.say[Math.floor(S.n) - 1] || ' ')) Snd.play('word', { who: S.turn === 'me' ? 0 : S.sc.who.k === 'mate' ? 1 : S.sc.who.k === 'coach' ? 2 : 3 }); } if (S.n >= S.say.length) done();
  }
  function say(t) { S.say = t; S.n = 0; S.t = 0; const n = $('#stn'); if (n) n.textContent = S.turn === 'me' ? 'You' : S.sc.who.n; const e = $('#stw'); if (e) e.textContent = ''; const f = $('#stf'); if (f) f.textContent = `${S.turn === 'me' ? 'You' : S.sc.who.n}: ${t}`; const b = $('#sts'); if (b) b.classList.toggle('mine', S.turn === 'me'); }
  function done() {
    if (!S.res) { const a = $('#sta'); if (a && a.classList.contains('wait')) { a.classList.remove('wait'); for (const b of a.querySelectorAll('button')) b.disabled = false; const f = a.querySelector('button'); if (f) f.focus({ preventScroll: true }); } return; }
    if (S.after === 1) { S.after = 2; $('#sta').innerHTML = `<ul class="stx">${S.res.out.map(o => `<li class="${o.v > 0 ? 'up' : o.v < 0 ? 'dn' : ''}">${o.v ? `<b>${o.v > 0 ? '+' : ''}${o.v}</b>` : ''}${esc(o.n)}</li>`).join('')}</ul><button class="go" data-a="storyend">Continue</button>`; const b = $('#sta .go'); if (b) b.focus({ preventScroll: true }); if (S.res.out.some(o => o.v > 0 || !o.v)) Snd.play('goal'); }
  }
  /* put the waiting talk on screen; false if there is none */
  function show(then) {
    const L = app.L; if (!L || L.mode !== 'career') return false; const sc = Story.scene(L); if (!sc) return false; start(sc); S.then = then; L.story.cur.shown = 1; save();
    open(`<div class="stv"><canvas id="stc" data-story="1" aria-hidden="true"></canvas><button class="stk" data-a="storyskip">Not now</button></div><div class="sts" id="sts"><b id="stn">${esc(sc.who.n)}</b><p id="stw" aria-hidden="true"></p><span class="sr" id="stf" aria-live="polite">${esc(sc.who.n)}: ${esc(sc.q)}</span></div><div class="sta wait" id="sta">${sc.a.map((a, i) => `<button class="mi" data-a="storysay" data-v="${i}" disabled>${esc(a)}</button>`).join('')}</div>`, 'story'); const f = $('#stf'); f.setAttribute('aria-live', 'polite'); app.onclose = end; return true;
  }
  function end() { S = null; if (app.s === 'hub') render(); }
  const acts = {
    story() { show(); },
    storysay(d) { if (!S || S.res || S.n < S.say.length) return; const r = Story.answer(app.L, +d.v); if (!r) return; S.res = r; S.turn = 'me'; save(); const k = $('.stk'); if (k) k.remove(); $('#sta').innerHTML = ''; say(r.t.startsWith('(') ? '...' : r.t); },
    storyend() { close(); end(); }, storyskip() { close(); end(); }
  };
  /* a press on the picture or the words finishes the line at once */
  document.addEventListener('click', e => { if (S && S.n < S.say.length && e.target.closest('.stv,.sts') && !e.target.closest('button')) { S.n = S.say.length; const w = $('#stw'); if (w) w.textContent = S.say; done(); } });
  document.addEventListener('keydown', e => { if (S && (e.key === ' ' || e.key === 'Enter') && S.n < S.say.length && !(e.target.closest && e.target.closest('.stk'))) { e.preventDefault(); S.n = S.say.length; const w = $('#stw'); if (w) w.textContent = S.say; done(); } });

  /* ---------- on the career pages ---------- */
  const card = L => { if (L.mode !== 'career') return ''; const sc = Story.scene(L); if (!sc) return ''; const T = L.teams[L.my]; return `<section class="stc8" style="--k:${esc(tone(T))}">${sc.who.k === 'mate' ? `<canvas data-pic="${sc.who.p.id}" data-team="${T.id}"></canvas>` : '<i aria-hidden="true"></i>'}<div><h3>${{ coach: 'Coach wants a word', press: 'The press is waiting', agent: 'Your agent called' }[sc.who.k] || `${esc(sc.who.n)} wants to talk`}</h3><p>What you say changes how they see you.</p></div><button class="go" data-a="story">Talk</button></section>`; };
  const bars = L => { const s = Story.get(L); return `<ul class="stb">${[['tr', 'Coach'], ['ch', 'Team'], ['fan', 'Fans']].map(([k, n]) => `<li><b>${n}</b><span>${Story.words(k, s[k])}</span><s role="img" aria-label="${Math.round(s[k])} of 100"><i style="width:${Math.round(s[k])}%"></i></s></li>`).join('')}</ul>`; };
  const page = L => `<div class="card"><h3>${Story.get(L).cap ? 'Team captain' : 'Around the team'}</h3>${bars(L)}<p class="note">When the coach trusts you, the team looks for you more. A close team shoots a little better. Fans who love you make home games louder.</p>${Story.get(L).log.length ? `<h4 class="sub4">What you said</h4><ul class="stl">${Story.get(L).log.slice(0, 5).map(e => `<li><b>${esc(e.w)}</b><span>${esc(e.t)}</span></li>`).join('')}</ul>` : ''}</div>`;
  return { act: acts, show, draw, tick, card, page, room: ROOM, on: () => !!S };
};
