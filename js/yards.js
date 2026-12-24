'use strict';
/* Courts without an arena around them: seven places to play street ball, and the practice gym (which is the team's own floor with plain walls).
   time: the hour it looks best at. in: there is a roof over it, so no weather and no sky. boss: who you have to beat to call the court yours. */
const YARDS = {
  city: { n: 'City park', t: 'Brick walls and chain-link', apron: '#5d626e', a: '#2d7f9c', b: '#348caa', arc: '#d9643f', arc2: '#cf5a36', key: '#f0b93a', line: '#fbf6e8', pad: '#2c6b4a', chain: ['#e4e8f4', '#a4abc4'], time: 'noon', boss: ['Jalen', 'Brunson'], ball: 'park' },
  night: { n: 'Night court', t: 'Lights on, music up', apron: '#2b2a44', a: '#4b2f8f', b: '#5636a0', arc: '#d13f8f', arc2: '#c23482', key: '#26c4d8', line: '#f4f0ff', pad: '#22233a', chain: ['#e8ecff', '#9aa0cc'], time: 'midnight', boss: ['Kyrie', 'Irving'], ball: 'neon' },
  beach: { n: 'Beach court', t: 'Sand, palms and the sea', apron: '#c9b48c', a: '#38b6c4', b: '#46c4cf', arc: '#ffd166', arc2: '#f8c552', key: '#ff7b54', line: '#ffffff', pad: '#e0503a', chain: ['#ffffff', '#b4c8dc'], time: 'noon', boss: ['LeBron', 'James'], ball: 'sea' },
  roof: { n: 'Rooftop', t: 'Forty floors up', apron: '#77727f', a: '#c8503c', b: '#d25a44', arc: '#2c3a6e', arc2: '#273462', key: '#f2c14a', line: '#fff8ea', pad: '#27304e', chain: ['#eef0f8', '#a8aec2'], time: 'sunset', boss: ['Shai', 'Gilgeous-Alexander'], ball: 'royal' },
  subway: { n: 'Subway', t: 'Underground, trains and all', apron: '#8d8a86', a: '#4a4e58', b: '#535762', arc: '#e8b23a', arc2: '#dca530', key: '#d8423a', line: '#f6f4ec', pad: '#1f5a44', chain: ['#d8dce4', '#8f94a0'], time: 'noon', in: 1, boss: ['Anthony', 'Edwards'], ball: 'token' },
  snow: { n: 'Mountain snow', t: 'Pines, a cabin and cold hands', apron: '#e6eef6', a: '#2f6fb0', b: '#387abb', arc: '#e8f2fa', arc2: '#d8e6f2', key: '#d8443c', line: '#ffffff', pad: '#8a3a34', chain: ['#ffffff', '#9fb4cc'], time: 'noon', wx: 'snow', boss: ['Nikola', 'Jokic'], ball: 'ice' },
  desert: { n: 'Desert', t: 'Red rock and nobody for miles', apron: '#d9a066', a: '#b5533a', b: '#c05d42', arc: '#2f8f8a', arc2: '#28827e', key: '#f2d08a', line: '#fff4dc', pad: '#7a3a2a', chain: ['#f4ecdc', '#b8a68c'], time: 'sunset', boss: ['Devin', 'Booker'], ball: 'sun' }
};
/* balls to play with outside and in the gym, and what it takes to win each one. S is the street record */
const BALLS = {
  classic: { n: 'Classic', c: ['#ee7a2e', '#5f2716'], ok: () => true },
  white: { n: 'Chalk', c: ['#f2ede2', '#3a3f58'], h: 'Win a street game', ok: S => S.w >= 1 },
  red: { n: 'Cherry', c: ['#d8323a', '#ffffff'], h: 'Win 5 street games', ok: S => S.w >= 5 },
  gold: { n: 'Solid gold', c: ['#f2c14a', '#7a4a12'], h: 'Win 15 street games', ok: S => S.w >= 15 },
  park: { n: 'Park green', c: ['#2f9c5a', '#f0e8d0'], y: 'city' }, neon: { n: 'Neon', c: ['#e0409a', '#4af0ff'], y: 'night' }, sea: { n: 'Seaside', c: ['#38b6c4', '#ffffff'], y: 'beach' }, royal: { n: 'Skyline', c: ['#2c3a78', '#f2c14a'], y: 'roof' },
  token: { n: 'Token', c: ['#aeb6c8', '#2a2e3a'], y: 'subway' }, ice: { n: 'Ice', c: ['#d4ecfa', '#2f7fc4'], y: 'snow' }, sun: { n: 'Hot sun', c: ['#ff5a2a', '#ffd23a'], y: 'desert' },
  crown: { n: 'Royal purple', c: ['#7b3fb8', '#ffd23a'], h: 'Win 5 in a row as king', ok: S => S.king >= 5 },
  black: { n: 'Blackout', c: ['#2a2a34', '#ff5a4d'], h: 'Win 10 in a row as king', ok: S => S.king >= 10 },
  fame: { n: 'Hall of Fame', c: ['#1d3f9a', '#ffffff'], h: 'Win on Hall of Fame level', ok: S => !!S.hof }
};
for (const k in BALLS) { const b = BALLS[k], y = b.y; if (y) { b.h = `Beat ${YARDS[y].boss.join(' ')}`; b.ok = S => !!(S.own && S.own[y]); } }
/* the hours of the day: the sky from top to bottom, what the light does to every colour, and which way the shadows fall */
const TIMES = {
  sunrise: { n: 'Sunrise', sky: ['#7f9fe0', '#c8b4e0', '#ffd6b4'], mul: [1.05, 0.94, 0.93], add: [10, 3, 8], sh: [-1.25, 0.3], sun: ['#fff0c8', 150], wall: 0.12 },
  noon: { n: 'Noon', sky: ['#58aeea', '#8fd0f4', '#d0eefa'], mul: [1, 1, 1], add: [0, 0, 0], wall: 0 },
  sunset: { n: 'Sunset', sky: ['#5b3f94', '#d8608a', '#ffa860'], mul: [1.03, 0.87, 0.83], add: [12, 2, 12], sh: [1.35, 0.32], sun: ['#ffe08a', 660], wall: 0.3, lit: 0.45 },
  midnight: { n: 'Midnight', sky: ['#0f0e2e', '#2a2358', '#55307a'], mul: [0.42, 0.42, 0.62], add: [4, 4, 18], lamp: 1, moon: 1, wall: 0.55, lit: 0.6 }
};
/* what falls out of the sky: wet is how slippery the floor gets, from 0 to 1 */
const WEATHER = { clear: { n: 'Clear', wet: 0 }, rain: { n: 'Rain', wet: 1, mul: [0.8, 0.86, 0.96] }, snow: { n: 'Snow', wet: 0.6, mul: [0.95, 0.98, 1.04] } };
{
  const X0 = WX, Y0 = WT, cw = CL * SX, ch = CW * SY, hx = c => Art.hex(c), glow = c => (Art.hex(c) & 0xffffff | 0xfe000000) >>> 0, mix = (a, b, k) => Art.mixh(a, b, k);
  const rng = s => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  /* a round, leafy treetop seen from above */
  const bush = (B, x, y, r, c, rr) => { const cols = [mix(c, '#0c1a14', 0.45), c, mix(c, '#f4ffb0', 0.22), mix(c, '#f4ffb0', 0.42)].map(hx); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = hyp(i, j * 1.12) / r + (rr() - 0.5) * 0.16; if (d > 1) continue; const l = (-i * 0.5 - j) / r + (rr() - 0.5) * 0.7; B.set(x + i, y + j, d > 0.9 ? Art.INK : cols[l > 0.75 ? 3 : l > 0.2 ? 2 : l > -0.45 ? 1 : 0]); } };
  /* wire fence between two heights: posts, a rail along the top and the mesh in between */
  const fence = (B, x0, x1, y0, y1, c, k) => { const m = hx(c), p = hx(mix(c, '#0a0c1e', 0.35)); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if ((x + y) % 7 === 0 || (x - y + 7000) % 7 === 0) B.blend(x, y, m, k); B.rect(x0, y0 - 2, x1 - x0, 1, Art.INK); B.rect(x0, y0 - 1, x1 - x0, 2, m); B.rect(x0, y1 - 1, x1 - x0, 1, p); for (let x = x0 + 14; x < x1; x += 58) { B.rect(x - 1, y0 - 5, 5, y1 - y0 + 6, Art.INK); B.rect(x, y0 - 4, 3, y1 - y0 + 5, p); B.rect(x, y0 - 4, 1, y1 - y0 + 5, m); } };
  const palm = (B, x, y, h, rr) => { for (let i = 0; i < h; i++) { const w = 2 + (i > h - 6 ? 1 : 0), X = Math.round(x + Math.sin(i / h * 2) * 5); B.rect(X - 1, y - i, w + 2, 1, Art.INK); B.rect(X, y - i, w, 1, hx(i % 5 < 2 ? '#7a5230' : '#94683e')); } const tx = Math.round(x + Math.sin(2) * 5) + 1, ty = y - h; for (const [a, l] of [[-2.9, 24], [-2.3, 22], [-1.7, 18], [-0.9, 20], [-0.25, 24], [0.25, 19], [2.9, 19]]) for (let i = 0; i < l; i++) { const k = i / l, X = tx + Math.cos(a) * i, Y = ty + Math.sin(a) * i * 0.7 + k * k * 13, w = Math.round(4 * Math.sin(Math.min(1, k * 1.2 + 0.15) * 2.7)) + 1; B.rect(X, Y - 1, 1, w + 2, Art.INK); } for (const [a, l] of [[-2.9, 24], [-2.3, 22], [-1.7, 18], [-0.9, 20], [-0.25, 24], [0.25, 19], [2.9, 19]]) for (let i = 0; i < l - 1; i++) { const k = i / l, X = tx + Math.cos(a) * i, Y = ty + Math.sin(a) * i * 0.7 + k * k * 13, w = Math.round(4 * Math.sin(Math.min(1, k * 1.2 + 0.15) * 2.7)); B.rect(X, Y, 1, Math.max(1, w), hx(i % 4 < 1 ? '#1f7a4a' : rr() < 0.3 ? '#5cc46a' : '#35a05a')); } };
  const windows = (B, x0, x1, y0, y1, st, rr) => { for (let y = y0; y + st.h < y1; y += st.dy) for (let x = x0; x + st.w < x1; x += st.dx) { const on = rr() < st.lit, g = on ? pickR(rr, st.on) : st.off; B.rect(x - 1, y - 1, st.w + 2, st.h + 2, Art.INK); B.rect(x, y, st.w, st.h, (on && st.em ? glow : hx)(g)); if (st.sill) { B.rect(x - 2, y + st.h, st.w + 4, 2, hx(st.sill)); B.rect(x, y, st.w, 2, hx(mix(g, '#ffffff', 0.35))); B.rect(x + (st.w >> 1), y, 1, st.h, hx(mix(st.off, '#000000', 0.3))); } } };
  const pickR = (r, a) => a[Math.floor(r() * a.length)];
  /* fat spray-painted letters with an outline and two colours down the face */
  const tag = (B, t, x, y, k, c1, c2, edge) => { const put = (dx, dy, f) => { let cx = x; for (const c of t) { const g = Art.FONT[c] || Art.FONT[' ']; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) if (g[i] >> j & 1) B.rect(cx + i * k + dx, y + j * k + dy, k + 1, k, f(j)); cx += 6 * k + 2; } }; for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2], [-2, -2], [2, -2], [-2, 2], [3, 3], [4, 4]]) put(a, b, () => hx(edge)); put(0, 0, j => hx(j < 3 ? c1 : c2)); put(1, 0, j => hx(j < 3 ? c1 : c2)); };

  Object.assign(Renderer.prototype, {
    /* a painted court on asphalt, and what stands around it */
    makeYard(k) {
      const Y = YARDS[k], Z = (this.hour = Y.in ? TIMES.noon : TIMES[this.time] || TIMES.noon), B = (this.bg = new Art.Buf(WW, WH)), r = rng({ city: 11, night: 23, beach: 37, roof: 51, subway: 67, snow: 83, desert: 97 }[k]), sp = (c, q) => { const p = Art.rgb(c), v = 1 + (r() - 0.5) * q; return Art.pack(Math.min(255, p[0] * v), Math.min(255, p[1] * v), Math.min(255, p[2] * v)); };
      // the ground all round
      for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) B.px[y * WW + x] = sp(Y.apron, r() < 0.08 ? 0.3 : 0.07);
      this[k + 'Top'](B, r, Z);
      // the court: two shades in a big pattern, the arc, the key and the lines, all a little worn
      const three = (x, y) => !isThree(x, y, x < 47 ? HOOPX[0] : HOOPX[1]) && (x < 47 ? x : 94 - x) < 33, key = (x, y) => { const a = x < 47 ? x : 94 - x; return a < 19 && Math.abs(y - 25) < 8; }, fc = (x, y) => hyp((x < 47 ? x : 94 - x) - 19, y - 25) < 6, cc = (x, y) => hyp(x - 47, y - 25) < 6.6, half = x => x < 47;
      const pat = k === 'city' ? (x, y) => ((x + y * 0.8 + 200) / 9 | 0) & 1 : k === 'night' ? (x, y) => (hyp(x - 47, (y - 25)) / 5.5 | 0) & 1 : k === 'beach' ? (x, y) => ((x + Math.sin(y * 0.42) * 2.6 + 200) / 7 | 0) & 1 : k === 'roof' ? (x, y) => ((Math.abs(x - 47) + Math.abs(y - 25) * 1.2) / 8 | 0) & 1 : k === 'subway' ? (x, y) => ((x / 6 | 0) + (y / 6 | 0)) & 1 : k === 'snow' ? (x, y) => ((x + Math.abs(((y + 60) % 12) - 6) * 1.3 + 200) / 8 | 0) & 1 : (x, y) => (((x + 200) / 5 | 0) + ((Math.abs(((x + 200) % 5) - 2.5) * 1.6 + y + 90) / 6 | 0)) & 1;
      const C = {}; for (const n of ['a', 'b', 'arc', 'arc2', 'key', 'line']) C[n] = Y[n]; C.key2 = mix(Y.key, '#000000', 0.07);
      const sun = (x, y) => { const a = (Math.atan2(y - 25, x - (x < 47 ? HOOPX[0] : HOOPX[1])) + 7) / 0.26 | 0; return a & 1; };
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const x = (i + 0.5) / SX, y = (j + 0.5) / SY, x1 = x + 1.6 / SX, y1 = y + 1.01 / SY, a = x < 47 ? x : 94 - x, ed = f => { const v = f(x, y); return v !== f(x1, y) || v !== f(x, y1); };
        let c = key(x, y) ? (pat(x * 2, y * 2) ? C.key : C.key2) : cc(x, y) ? (hyp(x - 47, y - 25) < 4.4 ? C.key : C.arc) : three(x, y) ? (sun(x, y) ? C.arc : C.arc2) : pat(x, y) ? C.a : C.b, ln = ed(three) || ed(key) || ed(cc) || half(x) !== half(x1); if (!ln && ed(fc)) ln = a > 19 || (j >> 2) & 1; if (!ln && a < 15 && a > 6 && Math.abs(Math.abs(y - 25) - 8.5) < 0.5) ln = Math.abs((a - 7) % 3.1) < 0.25;
        const w = r(); B.px[(Y0 + j) * WW + X0 + i] = ln && w > 0.05 ? hx(C.line) : sp(w < 0.018 ? mix(c, Y.apron, 0.55) : c, 0.055);
      }
      const L = hx(Y.line); B.rect(X0 - 2, Y0 - 2, cw + 4, 2, L); B.rect(X0 - 2, Y0 + ch, cw + 4, 2, L); B.rect(X0 - 2, Y0, 2, ch, L); B.rect(X0 + cw, Y0, 2, ch, L);
      // cracks, where the paint has given way
      if (k !== 'beach') for (let n = 0; n < 7; n++) { let x = X0 + r() * cw, y = Y0 + r() * ch, a = r() * 6.28; for (let i = 0; i < 26 + r() * 40; i++) { a += (r() - 0.5) * 0.9; x += Math.cos(a); y += Math.sin(a) * 0.6; B.blend(x, y, Art.INK, 0.34); } }
      else for (let n = 0; n < 60; n++) { const x = X0 + r() * cw, y = Y0 + (r() < 0.5 ? r() * 14 : ch - r() * 14), R = 3 + r() * 9; for (let j = -R; j <= R; j++) for (let i = -R * 2; i <= R * 2; i++) if (hyp(i / 2, j) < R * (0.6 + r() * 0.5) && r() < 0.42) B.blend(x + i, y + j, hx('#e8d3a4'), 0.55); }
      if (this.own) this.ownIt(B);
      if (this.wx === 'rain') this.wetted(B, r, Z);
      if (this.wx === 'snow' || k === 'snow') this.snowed(B, r, k === 'snow' ? 0.5 : 0.8);
      this.light(k, Z);
    },
    /* the court belongs to whoever beat its boss: a crown in the circle and their name along the sideline */
    ownIt(B) {
      const t = this.own.toUpperCase() + (/S$/i.test(this.own) ? "' COURT" : "'S COURT"), k = t.length > 18 ? 1 : 2, w = Art.textW(t, { k, bold: 1 }), x = X0 + Math.round(cw * 0.665 - w / 2), y = Y0 + ch - 22, g = hx('#ffcf3a'), d = hx('#c98f16'); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [2, 2]]) B.text(t, x + a, y + b, Art.INK, { k, bold: 1 }); B.text(t, x, y, g, { k, bold: 1 });
      const M = ['..#.......#.......#..', '.#y#.....#y#.....#y#.', '.#yy#...#yyy#...#yy#.', '.#yyy#.#yyyyy#.#yyy#.', '.#yyyy#yyyyyyy#yyyy#.', '.#yyyyyyyyyyyyyyyyy#.', '.#yyryyyybybyyyyryy#.', '.#ddddddddddddddddd#.', '..#################..']; M.forEach((s, j) => [...s].forEach((c, i) => { if (c !== '.') B.rect(X0 + cw / 2 - 31 + i * 3, Y0 + ch / 2 - 14 + j * 3, 3, 3, c === '#' ? Art.INK : c === 'y' ? g : c === 'd' ? d : hx(c === 'r' ? '#d8323a' : '#3aa0e8')); }));
    },
    /* a sky for the hour, with the sun, the moon and the stars in it */
    sky(B, r, h, Z, o = {}) {
      const C = Z.sky, n = Math.ceil(h / 5); for (let y = 0; y < h; y++) { const k = Math.floor(y / 5) / Math.max(1, n - 1) * 2; B.rect(0, y, WW, 1, glow(k < 1 ? mix(C[0], C[1], k) : mix(C[1], C[2], Math.min(1, k - 1)))); }
      if (Z.moon) { for (let i = 0; i < 110; i++) B.set(r() * WW, r() * h * 0.7, glow(pickR(r, ['#ffffff', '#c8c4ff', '#8f8ad0']))); const x = 640, y = 16; for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) if (hyp(i, j) < 9) B.set(x + i, y + j, glow(hyp(i - 3, j + 2) < 3 || hyp(i + 4, j - 3) < 2 ? '#d8d2f0' : '#f6f2ff')); }
      else if (Z.sun) { const [c, x] = Z.sun, y = Math.round(h * 0.6); for (let j = -17; j <= 17; j++) for (let i = -17; i <= 17; i++) { const d = hyp(i, j); if (y + j >= h) continue; if (d < 11) B.set(x + i, y + j, glow(d < 8 ? mix(c, '#ffffff', 0.5) : c)); else if (d < 17 && (i + j & 1)) B.set(x + i, y + j, glow(mix(c, C[2], 0.45))); } }
      if (!Z.moon && !o.bare) for (const [x, y, w] of [[90, 8, 46], [330, 5, 60], [560, 11, 40], [730, 6, 34]]) { const a = glow(mix('#ffffff', C[2], Z.sun ? 0.5 : 0.05)), b = glow(mix('#e2f6fb', C[1], Z.sun ? 0.5 : 0.1)); B.rect(x, y, w, 4, a); B.rect(x + 7, y - 3, w * 0.5, 4, a); B.rect(x + 3, y + 4, w - 9, 2, b); }
    },
    /* a soaked floor: darker paint, and puddles that hold a piece of the sky */
    wetted(B, r, Z) {
      const G = Array.from({ length: 60 * 30 }, () => r()), nz = (x, y) => { const a = x / 26, b = y / 13, i = a | 0, j = b | 0, u = a - i, v = b - j, s = q => q * q * (3 - 2 * q), g = (p, q) => G[(q % 30) * 60 + p % 60], p = s(u), q = s(v); return lerp(lerp(g(i, j), g(i + 1, j), p), lerp(g(i, j + 1), g(i + 1, j + 1), p), q); }, c = hx(mix(Z.sky[1], '#c8dcf0', 0.4)), w = hx('#f4faff');
      for (let y = 92; y < WH; y++) for (let x = 0; x < WW; x++) { const q = y * WW + x, v = B.px[q], n = nz(x, y); B.px[q] = Art.pack((v & 255) * 0.86, (v >> 8 & 255) * 0.87, (v >> 16 & 255) * 0.92); if (n > 0.71) { B.blend(x, y, c, n > 0.735 ? 0.4 : 0.2); if (n > 0.735 && nz(x, y - 1) <= 0.735) B.blend(x, y, w, 0.5); } }
    },
    /* blown snow: deep around the court, thin and patchy on it */
    snowed(B, r, much) {
      const G = Array.from({ length: 60 * 30 }, () => r()), nz = (x, y) => { const a = x / 14, b = y / 11, i = a | 0, j = b | 0, u = a - i, v = b - j, g = (p, q) => G[(q % 30) * 60 + p % 60]; return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v); }, w1 = hx('#ffffff'), w2 = hx('#dce8f4'), w3 = hx('#c2d4e8');
      for (let y = 70; y < WH; y++) for (let x = 0; x < WW; x++) { const inx = x >= X0 && x < X0 + cw && y >= Y0 && y < Y0 + ch, e = inx ? Math.min(x - X0, X0 + cw - x, (y - Y0) * 1.5, (Y0 + ch - y) * 1.5) : 0, n = nz(x, y) + (r() - 0.5) * 0.12, q = inx ? 0.84 - (1 - Math.min(1, e / 34)) * 0.34 * much : y < 92 ? 1.2 : 0.42; if (n > q) B.set(x, y, n > q + 0.22 ? w1 : n > q + 0.07 ? w2 : inx ? w3 : w2); }
    },
    /* the light of the hour as tables: one for daylight, or ten steps from the dark to right under a lamp */
    light(k, Z) {
      const wx = WEATHER[this.wx] || WEATHER.clear, wm = wx.mul || [1, 1, 1], table = m => { const t = new Uint8Array(768); for (let c = 0; c < 3; c++) for (let v = 0; v < 256; v++) t[c * 256 + v] = clamp(v * m[0][c] * wm[c] + m[1][c], 0, 255); return t; }; this.sunS = !YARDS[k].in && this.wx === 'clear' && Z.sh ? Z.sh : null; this.lampMap = null;
      if (Z === TIMES.noon && !wx.mul) { this.tone = null; return; }
      if (!Z.lamp) { this.tone = [table([Z.mul, Z.add])]; return; }
      this.tone = Array.from({ length: 10 }, (_, i) => { const q = i / 9; return table([[0, 1, 2].map(c => lerp(Z.mul[c], [1.07, 1.01, 0.9][c], q)), Z.add.map(v => v * (1 - q))]); });
      const G = [[X0 + 24, Y0 + 14], [X0 + cw / 2, Y0 + 4], [X0 + cw - 40, Y0 + 14], [X0 + cw * 0.26, Y0 + ch - 14], [X0 + cw * 0.78, Y0 + ch - 14]], L = (this.lampMap = new Uint8Array(WW * WH)); this.lamps = G;
      for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) { let l = 0; for (const [a, b] of G) l += Math.exp(-(((x - a) / 128) ** 2 + ((y - b) / 82) ** 2)); L[y * WW + x] = Math.min(9, Math.floor((Math.min(1, l * 0.92) + ((x + y) & 1) * 0.035) * 9)); }
    },
    /* laid over the finished picture, before anything that is written on the glass. The sky, lit windows and neon keep their own light */
    grade() {
      const T = this.tone, P = this.b.px, W = this.W, H = this.H, gx = this.ox + WX, gy = this.oy + WT, M = this.lampMap; if (!T) return;
      for (let y = 0, q = 0; y < H; y++) { const wy = clamp(gy + y, 0, WH - 1) * WW; let t = T[0]; for (let x = 0; x < W; x++, q++) { const v = P[q]; if (v >>> 24 === 254) { P[q] = (v | 0xff000000) >>> 0; continue; } if (M) { const wx = gx + x; t = T[wx < 0 || wx >= WW ? 0 : M[wy + wx]]; } P[q] = (0xff000000 | t[512 + (v >> 16 & 255)] << 16 | t[256 + (v >> 8 & 255)] << 8 | t[v & 255]) >>> 0; } }
    },
    /* rain and snow in front of everything, and little rings where the drops land */
    weather(dt) {
      const B = this.b, W = this.W, H = this.H, t = this.t, o = this.ox, n = Math.round(W * H / (this.wx === 'rain' ? 1150 : 1000)); if (this.wx === 'clear' || !this.wx || !this.yard || this.yard === 'gym' || YARDS[this.yard].in) return;
      if (this.wx === 'rain') {
        const a = Art.pack(200, 222, 248), b = Art.pack(150, 180, 220), m = (v, k) => ((v % k) + k) % k;
        for (let i = 0; i < n * 0.5; i++) { const life = 0.35, s = t / life + i * 0.618, c = Math.floor(s), u = s - c, x = m(Math.sin(c * 12.9 + i * 78.2) * 43758.5, WW) - WX - o, y = m(Math.sin(c * 39.3 + i * 11.1) * 24634.6, WH - 96) + 96 - WT - this.oy; if (x < 2 || y < 2 || x > W - 4 || y > H - 3) continue; if (u < 0.3) B.blend(x, y, a, 0.7); else { const w = u < 0.65 ? 1 : 2; B.blend(x - w, y, a, 0.45); B.blend(x + w, y, a, 0.45); if (w > 1) { B.blend(x, y - 1, a, 0.3); B.blend(x, y + 1, a, 0.3); } } }
        for (let i = 0; i < n; i++) { const z = i % 3, v = 330 + z * 90, x = m(i * 97.3 + t * -46 - o * (0.9 + z * 0.15), W + 20) - 10, y = m(i * 53.7 + t * v, H + 20) - 10, l = 5 + z * 2; for (let k = 0; k < l; k++) B.blend(Math.round(x - k * 0.16), y + k, z ? a : b, 0.2 + z * 0.12); }
      } else { const w = Art.pack(255, 255, 255), m = (v, k) => ((v % k) + k) % k; for (let i = 0; i < n; i++) { const z = i % 4, x = m(i * 91.7 + Math.sin(t * (0.7 + z * 0.2) + i) * 9 + t * -9 - o * (0.8 + z * 0.12), W + 8) - 4, y = m(i * 47.3 + t * (22 + z * 13), H + 8) - 4; if (z === 3) { B.blend(x, y, w, 0.95); B.blend(x + 1, y, w, 0.95); B.blend(x, y + 1, w, 0.95); B.blend(x + 1, y + 1, w, 0.8); } else B.blend(x, y, w, 0.5 + z * 0.2); } }
    },
    cityTop(B, r, Z) {
      // a brick wall with windows and a painted name, the fence in front of it, the pavement and a bench
      B.rect(0, 0, WW, 70, hx('#8d4a3b')); for (let y = 0; y < 70; y += 5) { B.rect(0, y + 4, WW, 1, hx('#6d372d')); for (let x = (y / 5 & 1) * 5 - 5; x < WW; x += 10) { B.rect(x + 9, y, 1, 4, hx('#6d372d')); if (r() < 0.22) B.rect(x, y, 9, 4, hx(r() < 0.5 ? '#9c5645' : '#7e4033')); } }
      windows(B, 18, 236, 4, 60, { w: 17, h: 22, dx: 40, dy: 60, em: !!Z.lit, lit: Z.lit ? 0.7 : 0.2, on: ['#ffe9a8'], off: '#5d8fae', sill: '#d8cbb4' }, r); windows(B, 596, WW, 4, 60, { w: 17, h: 22, dx: 40, dy: 60, em: !!Z.lit, lit: Z.lit ? 0.7 : 0.2, on: ['#ffe9a8'], off: '#5d8fae', sill: '#d8cbb4' }, r);
      tag(B, 'BANK SHOT', 260, 12, 5, '#ffe14d', '#ff8f2e', '#1c1424'); B.rect(248, 54, 316, 3, hx('#38b6c4'));
      B.rect(0, 66, WW, 10, hx('#8f94a0')); B.rect(0, 75, WW, 2, hx('#6b707c')); for (let x = 9; x < WW; x += 34) B.rect(x, 66, 1, 10, hx('#767b88'));
      fence(B, 0, WW, 46, 92, '#b9c0d2', 0.42);
      for (const x of [150, 640]) { B.rect(x - 1, 84, 52, 9, Art.INK); B.rect(x, 85, 50, 3, hx('#b07a44')); B.rect(x, 89, 50, 2, hx('#8d5e32')); B.rect(x + 4, 92, 3, 5, Art.INK); B.rect(x + 43, 92, 3, 5, Art.INK); }
      this.yardSides(B, r, '#4f8a4a', '#b9c0d2', 0.4);
      for (let x = 6; x < WW + 20; x += 38 + r() * 26) bush(B, Math.round(x), Math.round(Y0 + ch + 46 + r() * 8), Math.round(17 + r() * 9), pickR(r, ['#3f8f4c', '#4b9c4a', '#2f7d4a']), r);
    },
    nightTop(B, r, Z) {
      // rooftops against a purple sky, the fence, and strings of little lights
      this.sky(B, r, 80, Z); const day = !Z.lamp;
      for (let x = -10; x < WW;) { const w = 34 + r() * 52 | 0, h = 26 + r() * 36 | 0, c = pickR(r, day ? ['#6a7aa8', '#7a88b4', '#5c6a98', '#8a7f9c'] : ['#1a1838', '#201c44', '#161430']); B.rect(x, 78 - h, w, h, hx(c)); B.rect(x, 78 - h, w, 1, hx(mix(c, '#8f8ad0', 0.3))); windows(B, x + 5, x + w - 2, 78 - h + 5, 76, { w: 4, h: 5, dx: 9, dy: 10, em: !!Z.lit, lit: Z.lit ? 0.42 : 0.12, on: ['#ffd98a', '#ffb45a', '#8fe0ff'], off: day ? '#43507c' : '#2a2650' }, r); x += w + 2; }
      B.rect(0, 78, WW, 26, hx('#2b2a44')); fence(B, 0, WW, 52, 92, '#6f74a4', 0.34);
      tag(B, 'NIGHT GAME', 292, 56, 3, '#8ff4ff', '#26c4d8', '#141230');
      for (let x = 0; x < WW; x += 1) { const y = 40 + Math.abs(((x % 116) - 58) / 58) ** 2 * -9 + 9; if (x % 3 === 0) B.set(x, y, hx('#4a4680')); if (x % 14 === 7) { B.rect(x - 1, y + 1, 3, 3, (day ? hx : glow)(pickR(r, ['#ffe9a8', '#ff8fc0', '#8ff4ff']))); } }
      this.yardSides(B, r, '#2b4a4a', '#6f74a4', 0.34);
      for (let x = 6; x < WW + 20; x += 40 + r() * 26) bush(B, Math.round(x), Math.round(Y0 + ch + 48 + r() * 8), Math.round(16 + r() * 8), '#2b5a5a', r);
    },
    beachTop(B, r, Z) {
      // sky, sea with lines of surf, then sand up to the court
      this.sky(B, r, 22, Z);
      for (let y = 22; y < 52; y++) { const c = mix('#2478b4', '#46c4cf', (y - 22) / 30); B.rect(0, y, WW, 1, hx(c)); } for (let i = 0; i < 90; i++) B.rect(r() * WW, 24 + r() * 26, 5 + r() * 16, 1, hx('#a8e8f0'));
      for (let x = 0; x < WW; x++) { const y = 51 + Math.round(Math.sin(x * 0.045) * 2 + Math.sin(x * 0.13)); B.rect(x, y, 1, 3, hx('#ffffff')); B.rect(x, y + 3, 1, 60 - y + 40, hx('#d8c08c')); B.rect(x, y + 5, 1, 60 - y + 38, hx('#ecd6a4')); }
      for (let i = 0; i < 900; i++) B.set(r() * WW, 58 + r() * 40, hx(r() < 0.5 ? '#d9c18e' : '#f7e6bc'));
      // sand on the other three sides too
      for (let y = 92; y < WH; y++) for (let x = 0; x < WW; x++) if (x < X0 - 58 || x > X0 + cw + 58 || y > Y0 + ch + 18) { const v = r(); B.px[y * WW + x] = hx(v < 0.06 ? '#d9c18e' : v < 0.1 ? '#f7e6bc' : '#ecd6a4'); }
      B.rect(X0 - 58, Y0 - 12, cw + 116, 2, hx('#a8946c')); B.rect(X0 - 58, Y0 + ch + 17, cw + 116, 2, hx('#a8946c'));
      { const x = 486, y = 60; B.rect(x - 1, y - 26, 32, 20, Art.INK); B.rect(x, y - 25, 30, 18, hx('#f4f4f8')); B.rect(x, y - 25, 30, 5, hx('#e0503a')); B.rect(x - 3, y - 29, 36, 4, Art.INK); B.rect(x - 2, y - 28, 34, 2, hx('#ff7b54')); B.rect(x + 11, y - 18, 8, 7, hx('#5db4d8')); for (const q of [2, 26]) { B.rect(x + q - 1, y - 7, 4, 14, Art.INK); B.rect(x + q, y - 7, 2, 13, hx('#c8a878')); } }
      for (const [x, y, h] of [[40, 86, 44], [214, 82, 38], [394, 84, 40], [606, 86, 46], [770, 84, 40]]) palm(B, x, y, h, r);
      for (let i = 0; i < 9; i++) { const x = 40 + i * 92 + r() * 30 | 0, y = Y0 + ch + 40 + r() * 10 | 0, c = pickR(r, ['#ff7b54', '#38b6c4', '#ffd166', '#e0503a']); if (i % 3 === 2) { B.rect(x - 1, y - 6, 28, 12, Art.INK); B.rect(x, y - 5, 26, 10, hx(c)); for (let q = 3; q < 26; q += 7) B.rect(x + q, y - 5, 3, 10, hx('#ffffff')); } else for (let b = -15; b <= 15; b++) for (let a = -17; a <= 17; a++) { const d = hyp(a / 17, b / 14); if (d < 1) B.set(x + a, y + b, d > 0.93 ? Art.INK : hx(((Math.atan2(b, a) + 3.2) / 0.785 | 0) & 1 ? c : '#fff6e4')); } }
    },
    roofTop(B, r, Z) {
      // the skyline, then the wall round the edge of the roof with a water tank, a stair hut and fans on it
      this.sky(B, r, 78, Z); const far = Z.lamp ? ['#1c1a3c', '#24204a'] : ['#8898c4', '#7a8ab8'].map(c => mix(c, Z.sky[1], 0.35)), nr = Z.lamp ? ['#141230', '#1a1738', '#201b42'] : ['#54628c', '#4a5780', '#625f86'].map(c => mix(c, Z.sky[2], 0.12));
      for (let x = -20; x < WW;) { const w = 22 + r() * 34 | 0, h = 30 + r() * 36 | 0; B.rect(x, 78 - h, w, h, hx(pickR(r, far))); x += w + r() * 8; }
      for (let x = -10; x < WW;) { const w = 30 + r() * 46 | 0, h = 18 + r() * 44 | 0, c = pickR(r, nr); B.rect(x, 78 - h, w, h, hx(c)); B.rect(x, 78 - h, w, 1, hx(mix(c, '#ffffff', 0.25))); if (r() < 0.4) { B.rect(x + w / 2, 78 - h - 12, 1, 12, hx(c)); B.set(x + w / 2, 78 - h - 13, glow('#ff5a4d')); } windows(B, x + 4, x + w - 2, 78 - h + 4, 76, { w: 3, h: 4, dx: 7, dy: 8, em: !!Z.lit, lit: Z.lit ? 0.5 : 0.1, on: ['#ffd98a', '#ffc46a', '#cfeaff'], off: mix(c, '#0a0c1e', 0.3) }, r); x += w + 1; }
      const wall = (y, h) => { B.rect(0, y - 1, WW, h + 2, Art.INK); B.rect(0, y, WW, 5, hx('#d8c8b4')); B.rect(0, y + 4, WW, 1, hx('#a8947c')); B.rect(0, y + 5, WW, h - 5, hx('#a2604a')); for (let j = y + 5; j < y + h; j += 4) { B.rect(0, j + 3, WW, 1, hx('#7e4636')); for (let x = (j & 4) * 1.5; x < WW; x += 12) B.rect(x, j, 1, 3, hx('#7e4636')); } }; wall(70, 20);
      { const x = 246, y = 90; for (const q of [2, 13, 24]) { B.rect(x + q - 1, y - 32, 4, 33, Art.INK); B.rect(x + q, y - 32, 2, 32, hx('#6a6478')); } B.rect(x - 3, y - 64, 34, 34, Art.INK); for (let i = 0; i < 32; i++) B.rect(x - 2 + i, y - 63, 1, 32, hx(i % 5 === 4 ? '#6d4429' : i < 8 ? '#a87246' : i < 22 ? '#96623a' : '#7c5030')); B.rect(x - 2, y - 54, 32, 1, Art.INK); B.rect(x - 2, y - 40, 32, 1, Art.INK); for (let j = 0; j < 13; j++) { B.rect(x + 14 - 17 * (j / 12) - 1, y - 77 + j, 34 * (j / 12) + 3, 1, Art.INK); B.rect(x + 14 - 17 * (j / 12), y - 77 + j, 34 * (j / 12), 1, hx(j % 4 ? '#5c6484' : '#747ca0')); } }
      { const x = 560, y = 92; B.rect(x - 1, y - 42, 66, 43, Art.INK); B.rect(x, y - 41, 64, 41, hx('#8c8694')); B.rect(x, y - 41, 64, 4, hx('#b4aebc')); B.rect(x + 20, y - 31, 24, 31, Art.INK); B.rect(x + 21, y - 30, 22, 30, hx('#3a6a8c')); B.rect(x + 38, y - 16, 3, 3, hx('#ffcf3a')); B.rect(x + 25, y - 37, 14, 4, (Z.lit ? glow : hx)('#ffe9a8')); }
      for (const x of [384, 420, 690]) { const y = 92; B.rect(x - 1, y - 17, 30, 18, Art.INK); B.rect(x, y - 16, 28, 16, hx('#b8bcc8')); B.rect(x, y - 16, 28, 2, hx('#dfe2ea')); for (let j = -5; j <= 5; j++) for (let i = -9; i <= 9; i++) if (hyp(i / 9, j / 5) < 1) B.set(x + 14 + i, y - 8 + j, hx(hyp(i / 9, j / 5) > 0.8 ? '#4a4e60' : (Math.atan2(j * 1.8, i) * 3 + 9 | 0) & 1 ? '#6a7084' : '#565b70')); }
      { const x = 30, y = 40, t = 'HOTEL', c = Z.lit ? glow : hx; B.rect(x - 8, y - 6, 118, 31, Art.INK); B.rect(x - 7, y - 5, 116, 29, hx('#2a2238')); B.text(t, x, y, c('#ff6a5a'), { k: 3, bold: 1 }); for (const q of [6, 92]) B.rect(x + q, y + 25, 3, 12, Art.INK); }
      // past the other edges it is a long way down: smaller roofs and a street with cars
      const down = (x0, x1, y0, y1) => { for (let y = y0; y < y1; y++) B.rect(x0, y, x1 - x0, 1, hx('#3c3a4e')); for (let y = y0 + 4; y < y1; y += 34) for (let x = x0 + 4; x < x1 - 10; x += 46 + r() * 10) { const w = 34 + r() * 8 | 0, h = 24 + r() * 6 | 0, c = pickR(r, ['#6a5f70', '#5a6480', '#7a6660', '#57606c']); B.rect(x, y, Math.min(w, x1 - x), h, hx(c)); B.rect(x, y, Math.min(w, x1 - x), 2, hx(mix(c, '#ffffff', 0.25))); B.rect(x + 6, y + 7, 8, 6, hx(mix(c, '#000000', 0.3))); if (Z.lit) for (let i = 0; i < 4; i++) B.set(x + r() * w, y + h + 2, glow('#ffd98a')); } };
      down(0, X0 - 74, 92, WH); down(X0 + cw + 74, WW, 92, WH); down(0, WW, Y0 + ch + 34, WH);
      for (const x of [X0 - 74, X0 + cw + 66]) { B.rect(x - 1, 90, 10, Y0 + ch - 58, Art.INK); B.rect(x, 90, 8, Y0 + ch - 60, hx('#d8c8b4')); B.rect(x + 7, 90, 1, Y0 + ch - 60, hx('#a8947c')); }
      B.rect(X0 - 75, Y0 + ch + 25, cw + 150, 10, Art.INK); B.rect(X0 - 74, Y0 + ch + 26, cw + 148, 7, hx('#d8c8b4')); B.rect(X0 - 74, Y0 + ch + 32, cw + 148, 1, hx('#a8947c'));
    },
    subwayTop(B, r) {
      // a tiled wall with the name of the stop, the track the trains use, and the yellow edge of the platform
      B.rect(0, 0, WW, 46, hx('#e8e6dc')); for (let y = 0; y < 46; y += 6) { B.rect(0, y + 5, WW, 1, hx('#c4c2b6')); for (let x = (y / 6 & 1) * 6; x < WW; x += 12) B.rect(x, y, 1, 5, hx('#c4c2b6')); }
      for (const [y, h, c] of [[6, 4, '#1f7a5a'], [11, 2, '#e8b23a'], [30, 2, '#e8b23a'], [33, 4, '#1f7a5a']]) for (let x = 0; x < WW; x += 6) B.rect(x, y, 5, h, hx(mix(c, '#ffffff', r() * 0.18)));
      for (const x of [96, 330, 566, 756]) { const t = 'BANK ST', w = Art.textW(t, { k: 2, bold: 1 }) + 16; B.rect(x - 2, 6, w + 4, 28, Art.INK); B.rect(x - 1, 7, w + 2, 26, hx('#e8b23a')); B.rect(x + 1, 9, w - 2, 22, hx('#174f8c')); B.text(t, x + 8, 13, hx('#ffffff'), { k: 2, bold: 1 }); }
      for (let x = 30; x < WW; x += 118) { B.rect(x - 1, -1, 54, 4, Art.INK); B.rect(x, 0, 52, 2, hx('#ffffff')); }
      B.rect(0, 46, WW, 34, hx('#1c1a20')); B.rect(0, 46, WW, 3, hx('#4a4840')); for (let x = 0; x < WW; x += 13) B.rect(x, 58, 6, 16, hx('#3a3028')); for (const y of [60, 71]) { B.rect(0, y, WW, 2, hx('#a8acb8')); B.rect(0, y + 2, WW, 1, hx('#50525c')); }
      const edge = y => { B.rect(0, y, WW, 9, hx('#f2c62e')); for (let x = 2; x < WW; x += 5) for (const q of [2, 5]) B.rect(x, y + q, 2, 2, hx('#c99a18')); B.rect(0, y - 1, WW, 1, Art.INK); B.rect(0, y + 9, WW, 1, hx('#6e6b68')); };
      edge(80); const tl = [hx('#8d8a86'), hx('#959290'), hx('#7e7b78')]; for (let y = 90; y < WH; y += 9) for (let x = 0; x < WW; x += 14) { B.rect(x, y, 13, 8, tl[r() < 0.75 ? 0 : 1]); B.rect(x + 13, y, 1, 9, tl[2]); B.rect(x, y + 8, 14, 1, tl[2]); if (r() < 0.05) B.rect(x + r() * 9, y + r() * 5, 3, 2, hx('#6a6764')); }
      edge(Y0 + ch + 26); B.rect(0, Y0 + ch + 36, WW, 30, hx('#1c1a20')); for (let x = 5; x < WW; x += 13) B.rect(x, Y0 + ch + 40, 6, 16, hx('#3a3028')); for (const y of [Y0 + ch + 42, Y0 + ch + 53]) { B.rect(0, y, WW, 2, hx('#a8acb8')); B.rect(0, y + 2, WW, 1, hx('#50525c')); }
      // steel columns, a bench, a bin and a map
      for (const x of [16, 62, X0 + cw + 24, X0 + cw + 78, 330, 506]) { const y = 98; B.rect(x - 1, 0, 14, y, Art.INK); B.rect(x, 0, 12, y - 1, hx('#1f6a50')); B.rect(x + 3, 0, 2, y - 1, hx('#2f8f6c')); B.rect(x + 8, 0, 2, y - 1, hx('#14493a')); for (let q = 6; q < y; q += 12) { B.set(x + 1, q, hx('#54b48f')); B.set(x + 10, q, hx('#54b48f')); } B.rect(x - 3, y - 5, 18, 6, Art.INK); B.rect(x - 2, y - 4, 16, 4, hx('#2f8f6c')); }
      for (const x of [170, 610]) { B.rect(x - 1, 88, 60, 12, Art.INK); B.rect(x, 89, 58, 4, hx('#b07a44')); B.rect(x, 94, 58, 2, hx('#8d5e32')); for (const q of [4, 28, 51]) B.rect(x + q, 97, 3, 5, Art.INK); } { const x = 440, y = 98; B.rect(x - 1, y - 20, 16, 21, Art.INK); B.rect(x, y - 19, 14, 19, hx('#4a5a6e')); B.rect(x, y - 19, 14, 3, hx('#7a8ca4')); }
    },
    snowTop(B, r, Z) {
      // peaks with white caps, a line of pines, a cabin with the fire going
      this.sky(B, r, 60, Z); const rock = ['#7f93b4', '#6a7ea2'].map(c => mix(c, Z.sky[1], Z.lamp ? 0.6 : 0.25));
      [[70, 46, 1.5], [230, 54, 1.7], [400, 40, 1.9], [560, 56, 1.6], [730, 46, 1.8]].forEach(([x, h, k], n) => { for (let j = 0; j < h; j++) { const w = j * k, y = 62 - h + j, cap = j < h * 0.36 + Math.sin(j * 1.7 + n) * 2; B.rect(x - w, y, w, 1, hx(cap ? '#ffffff' : rock[0])); B.rect(x, y, w, 1, hx(cap ? '#d4e2f0' : rock[1])); } });
      for (let y = 60; y < WH; y++) for (let x = 0; x < WW; x++) { const v = r(); B.px[y * WW + x] = hx(v < 0.05 ? '#cfdeec' : v < 0.1 ? '#ffffff' : '#e8f0f8'); }
      const pine = (x, y, h) => { B.rect(x - 2, y - 5, 5, 6, Art.INK); B.rect(x - 1, y - 5, 3, 5, hx('#6a4630')); for (let j = 0; j < h; j++) { const t = j / h, w = Math.round((t * 0.75 + ((j % 9) / 9) * 0.32) * h * 0.36) + 1, Y = y - 5 - h + j; B.rect(x - w - 1, Y, w * 2 + 3, 1, Art.INK); B.rect(x - w, Y, w * 2 + 1, 1, hx(j % 9 < 2 + (h & 1) ? '#f4f9ff' : '#235a48')); if (j % 9 >= 3) B.rect(x + 1, Y, w, 1, hx('#184438')); } };
      for (let x = 4; x < WW; x += 21 + r() * 16) if (x < 268 || x > 372) pine(Math.round(x), 74 + Math.round(r() * 8), 30 + Math.round(r() * 22));
      { const x = 284, y = 88; B.rect(x - 1, y - 32, 74, 33, Art.INK); for (let j = 0; j < 32; j++) B.rect(x, y - 32 + j, 72, 1, hx(j % 6 === 5 ? '#5a3822' : j % 6 < 2 ? '#a06c42' : '#8a5a36')); for (let j = 0; j < 20; j++) { B.rect(x - 9 + j * 0.9 - 1, y - 32 - j - 1, 90 - j * 1.8 + 2, 2, Art.INK); B.rect(x - 9 + j * 0.9, y - 32 - j, 90 - j * 1.8, 1, hx(j < 3 ? '#c2d4e8' : '#ffffff')); } B.rect(x + 50, y - 62, 11, 18, Art.INK); B.rect(x + 51, y - 61, 9, 17, hx('#8a8490')); B.rect(x + 49, y - 64, 13, 4, hx('#ffffff')); for (const q of [8, 48]) { B.rect(x + q - 1, y - 25, 17, 14, Art.INK); B.rect(x + q, y - 24, 15, 12, glow('#ffd27a')); B.rect(x + q + 7, y - 24, 1, 12, Art.INK); B.rect(x + q, y - 19, 15, 1, Art.INK); } B.rect(x + 28, y - 23, 15, 24, Art.INK); B.rect(x + 29, y - 22, 13, 22, hx('#b23a34')); }
      for (let x = 0; x < WW; x += 26) { if (x > 250 && x < 380) continue; B.rect(x, 80, 5, 14, Art.INK); B.rect(x + 1, 80, 3, 13, hx('#8a5a36')); B.rect(x + 1, 78, 3, 2, hx('#ffffff')); B.rect(x + 5, 83, 21, 3, Art.INK); B.rect(x + 5, 84, 21, 1, hx('#a06c42')); B.rect(x + 5, 82, 21, 1, hx('#ffffff')); }
      for (let x = -4; x < WW + 20; x += 34 + r() * 20) pine(Math.round(x), Y0 + ch + 58 + Math.round(r() * 6), 30 + Math.round(r() * 12));
      { const x = X0 + cw + 46, y = 128; for (const [d, R] of [[0, 9], [-13, 7], [-23, 5]]) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const q = hyp(i, j); if (q <= R) B.set(x + i, y + d + j, q > R - 1 ? Art.INK : hx(i > R * 0.3 ? '#d4e2f0' : '#ffffff')); } B.set(x - 2, y - 25, Art.INK); B.set(x + 2, y - 25, Art.INK); B.rect(x, y - 23, 4, 1, hx('#ff8f2e')); B.rect(x - 5, y - 30, 11, 2, Art.INK); B.rect(x - 3, y - 36, 7, 6, Art.INK); B.rect(x - 4, y - 18, 9, 2, hx('#d8323a')); }
    },
    desertTop(B, r, Z) {
      // table mountains, sand, cactus and a road sign
      this.sky(B, r, 58, Z); const C = ['#c8663e', '#b0502f', '#e08a56', '#8f3d28'].map(c => mix(c, Z.sky[1], Z.lamp ? 0.45 : 0.12));
      for (const [x, w, h] of [[-20, 130, 26], [150, 74, 38], [300, 150, 20], [492, 60, 42], [596, 120, 28], [756, 90, 36]]) for (let j = 0; j < h; j++) { const e = Math.max(0, j - h * 0.45) * 0.9 + (j % 7 < 2 ? 1 : 0), y = 60 - h + j; B.rect(x - e, y, w + e * 2, 1, hx(j % 9 < 2 ? C[2] : j % 9 > 6 ? C[1] : C[0])); B.rect(x + w * 0.68, y, w * 0.32 + e, 1, hx(C[1])); if (j < 2) B.rect(x, y, w, 1, hx(C[2])); }
      for (let y = 58; y < WH; y++) for (let x = 0; x < WW; x++) { const v = r(), w = Math.sin(x * 0.05 + y * 0.32 + Math.sin(y * 0.09) * 3); if (y < 96 || x < X0 - 58 || x > X0 + cw + 58 || y > Y0 + ch + 18) B.px[y * WW + x] = hx(v < 0.05 ? '#c98a50' : w > 0.86 ? '#f0c088' : '#e2ac70'); }
      const cactus = (x, y, h) => { const g = ['#2f7a4a', '#3f9458', '#1f5a38'].map(hx), col = (X, Y, w, H) => { B.rect(X - 1, Y - 1, w + 2, H + 1, Art.INK); B.rect(X, Y, w, H, g[0]); B.rect(X + 1, Y, 1, H, g[1]); B.rect(X + w - 1, Y, 1, H, g[2]); }; col(x, y - h, 6, h); col(x - 8, y - h * 0.72, 4, h * 0.3); col(x - 5, y - h * 0.46, 5, 4); col(x + 10, y - h * 0.86, 4, h * 0.34); col(x + 6, y - h * 0.55, 5, 4); for (let j = 3; j < h; j += 5) B.set(x + 3, y - j, hx('#f4ecc8')); };
      for (const [x, h] of [[44, 34], [204, 28], [412, 24], [566, 36], [700, 28], [786, 34]]) cactus(x, 88, h);
      { const x = 300, y = 90; B.rect(x + 13, y - 20, 4, 21, Art.INK); B.rect(x + 14, y - 20, 2, 20, hx('#8a90a0')); B.rect(x - 1, y - 40, 34, 22, Art.INK); B.rect(x, y - 39, 32, 20, hx('#ffffff')); B.rect(x + 1, y - 38, 30, 18, hx('#1c1a28')); B.text('66', x + 9, y - 33, hx('#ffffff'), { bold: 1 }); }
      for (let i = 0; i < 26; i++) { const x = r() * WW, y = r() < 0.4 ? 84 + r() * 8 : Y0 + ch + 28 + r() * 30, w = 5 + r() * 9; B.rect(x - 1, y - 1, w + 2, w * 0.6 + 2, Art.INK); B.rect(x, y, w, w * 0.6, hx('#a86a44')); B.rect(x, y, w, 2, hx('#d0925e')); }
      for (let x = 30; x < WW; x += 110 + r() * 40) cactus(Math.round(x), Math.round(Y0 + ch + 54 + r() * 5), 26 + Math.round(r() * 8));
      B.rect(X0 - 58, Y0 - 12, cw + 116, 2, hx('#b87c48')); B.rect(X0 - 58, Y0 + ch + 17, cw + 116, 2, hx('#b87c48'));
    },
    yardSides(B, r, grass, wire, k) {
      const G = [grass, mix(grass, '#0a1a10', 0.16), mix(grass, '#f4ffb0', 0.14)].map(hx); for (let y = 92; y < WH; y++) for (let x = 0; x < WW; x++) { const side = x < X0 - 66 || x > X0 + cw + 65, low = y > Y0 + ch + 20; if (side || low) { const v = r(); B.px[y * WW + x] = G[v < 0.12 ? 1 : v < 0.2 ? 2 : 0]; } }
      B.rect(X0 - 67, Y0 + ch + 19, cw + 134, 3, hx('#9a9fac')); B.rect(X0 - 67, Y0 + ch + 22, cw + 134, 1, Art.INK);
      for (const x of [X0 - 70, X0 + cw + 66]) { B.rect(x - 1, 90, 6, Y0 + ch - 68, Art.INK); B.rect(x, 91, 4, Y0 + ch - 70, hx(wire)); for (let y = 96; y < Y0 + ch + 18; y += 5) B.rect(x, y, 4, 1, hx(mix(wire, '#0a0c1e', 0.35))); for (let y = 100; y < Y0 + ch + 20; y += 52) { B.rect(x - 2, y - 1, 8, 7, Art.INK); B.rect(x - 1, y, 6, 5, hx(mix(wire, '#0a0c1e', 0.35))); } }
    },
    /* plain walls, padding and banners around the practice floor */
    gymWalls() {
      const B = this.bg, T = this.home, c1 = Art.lum(T.c1) < 0.13 ? mix(T.c1, '#ffffff', 0.12) : T.c1, H = Y0 - 30, wall = '#c9cede', on = c => (Art.lum(c) > 0.55 ? '#1c1a28' : '#ffffff');
      B.rect(0, 0, WW, H, hx(wall)); for (let y = 0; y < H; y += 8) { B.rect(0, y + 7, WW, 1, hx('#b7bdd0')); for (let x = (y / 8 & 1) * 11; x < WW; x += 22) B.rect(x, y, 1, 7, hx('#b7bdd0')); }
      for (let x = 14; x < WW; x += 98) { B.rect(x - 1, 3, 62, 15, Art.INK); B.rect(x, 4, 60, 13, hx('#8fd0ee')); B.rect(x, 4, 60, 4, hx('#c8ecfa')); for (let q = 15; q < 60; q += 15) B.rect(x + q, 4, 1, 13, hx('#5a7a94')); }
      B.rect(0, H - 34, WW, 34, Art.INK); for (let x = 0; x < WW; x += 30) { B.rect(x + 1, H - 33, 28, 32, hx(c1)); B.rect(x + 1, H - 33, 28, 2, hx(mix(c1, '#ffffff', 0.25))); B.rect(x + 27, H - 33, 2, 32, hx(mix(c1, '#000000', 0.22))); }
      const say = (t, x) => { const w = Art.textW(t, { k: 2, bold: 1 }); B.rect(x - (w >> 1) - 7, H - 58, w + 14, 22, Art.INK); B.rect(x - (w >> 1) - 6, H - 57, w + 12, 20, hx(T.c2 && T.c2 !== T.c1 ? T.c2 : '#ffffff')); B.text(t, x - (w >> 1), H - 54, hx(on(T.c2)), { k: 2, bold: 1 }); };
      say(T.name.toUpperCase(), WW / 2); say('PRACTICE', WW / 2 - 236); say('PRACTICE', WW / 2 + 236);
      // folded seats along the near side and the two ends
      for (const [x, y, w, h] of [[0, Y0 + ch + 20, WW, WH], [0, H, X0 - 58, WH], [X0 + cw + 58, H, WW, WH]]) { B.rect(x, y, w, h, hx('#3a3f5c')); }
      for (let y = Y0 + ch + 22; y < WH; y += 9) { B.rect(0, y, WW, 6, hx('#59608a')); B.rect(0, y, WW, 1, hx('#7a82b0')); B.rect(0, y + 6, WW, 1, Art.INK); }
      for (let q = 0; q < 7; q++) for (const x of [X0 - 66 - q * 9, X0 + cw + 60 + q * 9]) { B.rect(x, H, 6, Y0 + ch + 20 - H, hx('#59608a')); B.rect(x, H, 1, Y0 + ch + 20 - H, hx('#7a82b0')); B.rect(x + 6, H, 1, Y0 + ch + 20 - H, Art.INK); }
      B.rect(X0 - 58, H, cw + 116, 2, Art.INK);
      // a rack of balls, a water cooler and a bench
      const rack = x => { const y = Y0 - 9; B.rect(x - 1, y - 21, 50, 4, Art.INK); B.rect(x, y - 20, 48, 2, hx('#8f97b4')); B.rect(x - 1, y - 9, 50, 4, Art.INK); B.rect(x, y - 8, 48, 2, hx('#8f97b4')); for (const q of [0, 45]) { B.rect(x + q - 1, y - 24, 5, 25, Art.INK); B.rect(x + q, y - 23, 3, 23, hx('#565d78')); } for (let i = 0; i < 6; i++) for (const j of [0, 12]) B.blit(this.balls[(i + j) & 7], x + 7 + i * 7, y - 22 + j); };
      rack(X0 + 330); rack(X0 + 392); { const x = X0 + 300, y = Y0 - 9; B.rect(x - 1, y - 24, 14, 25, Art.INK); B.rect(x, y - 23, 12, 13, hx('#7cd0f4')); B.rect(x, y - 23, 12, 3, hx('#d8f2fc')); B.rect(x, y - 10, 12, 10, hx('#f0f0f6')); }
      B.rect(X0 + 100, Y0 - 24, 126, 6, Art.INK); B.rect(X0 + 101, Y0 - 23, 124, 3, hx('#b07a44')); for (const q of [106, 160, 214]) B.rect(X0 + q, Y0 - 18, 3, 8, Art.INK);
    },
    /* people who stopped to watch, in ordinary clothes */
    makeGang(k) {
      const cl = ['#f2f2f7', '#26262e', '#d8323a', '#3a66c8', '#ffb53a', '#2f9c6a', '#8a4fb0', '#e8763a', '#6f7a94'], P = this.yard === 'gym' ? 0 : 15, F = (this.fans = []); this.low = []; const xs = []; for (let i = 0; i < P; i++) xs.push(-52 + i * (cw + 104) / (P - 1) + rnd(-11, 11));
      xs.forEach((x, i) => { if (Math.random() < 0.12) return; const c = pick(cl), leg = pick(['#2c3150', '#3a3a48', '#5a5044', '#48506a', '#c8b890']), cold = k === 'snow' || this.wx === 'snow', long = cold || Math.random() < 0.4, warm = k === 'beach' || k === 'desert'; F.push({ x, y: -9 + (i % 3) * 2.4, d: [0, 0, 1, 7][rint(0, 3)], ph: rnd(9), th: rnd(0.15, 0.7), sp: rnd(0.8, 1.2), up: 0, row: 'yard', a: new Art.Actor({ build: pick(['S', 'M', 'M', 'L']), num: null, kit: { main: c, sec: mix(c, '#ffffff', 0.3), acc: mix(c, '#000000', 0.2), shorts: leg, stripe: leg, hem: leg }, look: { skin: SKINS[rint(0, 5)], hair: pick(HAIRC), style: pick(HAIRS.slice(1)), beard: Math.random() < 0.3 ? pick(BEARDS) : '', band: null, gear: Math.random() < 0.2 ? 'glasses' : null, hat: Math.random() < (cold ? 0.8 : 0.3) ? (cold ? pick(['beanie', 'beanie', 'hood']) : pick(['cap', 'capb', 'beanie'])) : null, hatc: pick(cl), hatc2: '#f4f4f8', armL: long && !warm ? c : null, armR: long && !warm ? c : null, long: !warm && Math.random() < 0.6, shoe: pick(SHOES), sock: warm ? '#f4f4f8' : leg } }) }); });
      F.sort((a, b) => a.y - b.y);
    },
    gang(f, dt) {
      const x = f.x - this.ox, y = f.y - this.oy; if (x < -20 || x > this.W + 20) return; const hot = this.crowd > f.th; f.up = clamp(f.up + dt * (hot ? 4 : -1.3), 0, 1); let a = 'idle', k = Math.floor(this.t * 3.4 * f.sp + f.ph) % 4, z = 0;
      if (f.up > 0.3) { const q = this.t * f.sp; if (this.crowd > 0.75 && f.th < 0.45) { a = 'jumpjoy'; k = 1 + Math.floor(q * 8 + f.ph) % 3; z = Math.abs(Math.sin(q * 7 + f.ph)) * 4; } else if (f.ph < 3) { a = 'roar'; k = Math.floor(q * 6) % Art.actN('roar'); } else { a = 'clap'; k = Math.floor(q * 8 + f.ph) % 2; } }
      this.b.ellipse(x, y, 7, 3, Art.pack(18, 8, 30), 0.36); this.b.blit(f.a.frame(a, k, f.d), x, y - z);
    },
    /* the sea keeps moving, and moths circle the lamps */
    yardLife(dt) {
      const B = this.b, t = this.t;
      if (this.yard === 'subway') { // a train every half minute or so
        const p = t % 26, L = 620; if (p >= 7.4) this.trn = 0; else if (!this.trn) { this.trn = 1; this.heard = 'train'; } if (p < 7.4) { const u = p / 7.4, e = u < 0.36 ? 1 - (1 - u / 0.36) ** 2 : u < 0.62 ? 1 : 1 + ((u - 0.62) / 0.38) ** 2, x0 = Math.round(lerp(cw + WX + 20, -40, Math.min(1, e)) - (e > 1 ? (e - 1) * (L + WX + 90) : 0)) - this.ox, y0 = 14 - WT - this.oy, sil = hx('#b8bec8'); if (u > 0.3 && u < 0.7) this.crowd = Math.max(this.crowd, 0.12);
          for (let c = 0; c < 3; c++) { const x = x0 + c * 206; if (x > this.W || x < -206) continue; B.rect(x - 1, y0 - 1, 204, 58, Art.INK); B.rect(x, y0, 202, 56, sil); B.rect(x, y0, 202, 5, hx('#dfe4ec')); for (let q = 38; q < 56; q += 4) B.rect(x, y0 + q, 202, 1, hx('#8f95a2')); B.rect(x, y0 + 33, 202, 4, hx('#1f6ab8')); for (let i = 0; i < 6; i++) { const X = x + 8 + i * 33, d = i === 1 || i === 4; B.rect(X - 1, y0 + 8, 26, d ? 47 : 22, Art.INK); B.rect(X, y0 + 9, 24, d ? 45 : 20, hx(d ? '#9aa0ac' : '#ffe9b0')); if (d) { B.rect(X + 2, y0 + 12, 8, 17, hx('#ffe9b0')); B.rect(X + 14, y0 + 12, 8, 17, hx('#ffe9b0')); B.rect(X + 11, y0 + 9, 1, 45, Art.INK); } else if ((i + c) % 3) { B.rect(X + 8, y0 + 16, 8, 13, hx('#3a4058')); B.rect(X + 9, y0 + 12, 6, 6, hx('#a8764c')); } } } }
        return; }
      if (this.yard === 'desert') { const p = (t * 24) % (WW + 500) - 60 - WX - this.ox, y = -10 - Math.abs(Math.sin(t * 3)) * 5 - this.oy, a = t * 5; if (p > -12 && p < this.W + 12) { B.ellipse(p, -8 - this.oy, 6, 2.4, Art.pack(18, 8, 30), 0.3); for (let i = 0; i < 26; i++) { const q = a + i * 2.4, R = 3 + (i * 7 % 5); B.set(p + Math.cos(q) * R, y + Math.sin(q) * R, hx(i & 1 ? '#8a5a30' : '#b8844a')); } } return; }
      if (this.yard === 'snow') { for (let i = 0; i < 7; i++) { const u = (t * 0.22 + i / 7) % 1, x = 340 + Math.sin(u * 5 + i) * 3 + u * 12 - WX - this.ox, y = 22 - u * 24 - WT - this.oy, R = 2 + u * 4; B.ellipse(x, y, R, R * 0.8, Art.pack(240, 244, 250), 0.5 * (1 - u)); } return; }
      if (this.yard === 'beach') { const w = hx('#ffffff'), l = hx('#a8e8f0'); for (let i = 0; i < 26; i++) { const x = ((i * 83 + t * (5 + i % 4)) % (WW + 40)) - 20 - WX - this.ox, y = 24 + (i * 7) % 25 - WT - this.oy; if (y < -2 || x < -24 || x > this.W) continue; B.rect(x, y, 9 + i % 7, 1, i % 3 ? l : w); } }
      else if (this.lampMap && this.wx === 'clear') for (let i = 0; i < 10; i++) { const q = t * (1.4 + i % 3 * 0.5) + i * 2.1, lx = [30, cw / 2, cw - 30][i % 3]; B.set(lx + Math.cos(q) * (12 + i * 2) - this.ox, -46 + Math.sin(q * 1.7) * 9 - this.oy, hx('#ffe9a8')); }
    }
  });
}
