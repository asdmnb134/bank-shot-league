'use strict';
/* The arena, the camera and every move on the floor. Flat top-down view, whole pixels only. */

const SX = 6, SY = 4, SZ = 4.47;                       // pixels per foot: along the court, across it, up
const WX = 124, WT = 104, WB = 62, WW = CL * SX + WX * 2, WH = CW * SY + WT + WB;   // world size around the court
const HAIRS = ['bald', 'buzz', 'caesar', 'fade', 'flattop', 'afro', 'minifro', 'curly', 'cornrows', 'braids', 'dreads', 'longdreads', 'topdreads', 'bun', 'ponytail', 'long', 'part', 'spiky', 'mohawk', 'twists', 'shag', 'balding', 'longcurly'];
const BEARDS = ['', 'stubble', 'full', 'long', 'goatee', 'mustache', 'strap'];
const SKINS = ['#f0c49c', '#dca579', '#bd7f4e', '#976033', '#6f4329', '#4f2f1e'], HAIRC = ['#2a2230', '#1c1820', '#241c26', '#4a2c1c', '#74492a', '#cf9a44', '#9a4220'];
const SHOES = ['#f4f4f8', '#24222e', '#d8323a', '#ffce3a', '#3aa0e8'];
const luma = c => Art.lum(c) * 255;
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const dir8 = (dx, dy) => Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) & 7;
const buildOf = p => (p.ht <= 76 ? 'S' : p.ht <= 80 ? 'M' : 'L');

/* what a player looks like, from the small numbers kept in the save */
function lookOf(p, kit) {
  const l = p.look, h = p.id * 7 + 3, band = l.hb ? (h % 3 ? kit.sec : '#ffffff') : null, sl = l.sl ? (h % 2 ? kit.acc : '#f4f4f8') : null;
  const o = { skin: SKINS[l.s % 6], hair: HAIRC[l.hc % 7], style: HAIRS[l.h % HAIRS.length], beard: BEARDS[(l.b || 0) % 7], band, shoe: SHOES[l.sh % 5], sole: l.sh % 5 ? '#ffffff' : '#dcdce6', gear: l.g ? 'glasses' : null };
  if (o.style === 'bald') o.style = null;
  if (sl) { if (h % 5 === 0) o.armL = o.armR = sl; else if (h % 5 < 3) o.armR = sl; else o.armL = sl; }
  if (h % 6 === 1) o.wrist = kit.sec; if (h % 7 === 2) o.legR = kit.acc; if (h % 11 === 4) { o.legL = o.legR = '#24222e'; } if (h % 4 === 1) o.sock = '#24222e';
  return o;
}
/* a team's jerseys: its real white, main and alternate ones, or two made from its colours */
const real = T => !T.custom && typeof T.logo === 'string' && T.logo.length < 5 && KITS[T.logo];
function teamKits(T) {
  if (T.kits) return T.kits;
  if (real(T)) return KITS[T.logo];
  const ink = '#1c1a28', on = Art.lum(T.c1) > 0.55 ? ink : '#ffffff', w = '#f2f2f7', num = Art.lum(T.c1) > 0.6 ? ink : T.c1;
  return [{ main: w, sec: T.c1, acc: T.c1, num, stripe: T.c1, trim: T.c1, side: '#dcdce8', hem: T.c1 }, { main: T.c1, sec: T.c2, acc: T.c2, num: on, stripe: T.c2, trim: T.c2, side: Art.mixh(T.c1, '#000000', 0.25), hem: T.c2 }, { main: '#26262c', sec: T.c1, acc: T.c1, num: w, stripe: T.c1, trim: T.c1, side: '#1c1a22', hem: T.c1 }];
}
const apart = (a, b) => { const x = Art.rgb(a.main), y = Art.rgb(b.main); return hyp(x[0] - y[0], (x[1] - y[1]) * 1.25, x[2] - y[2]) / 441; };
/* the home side wears its main jersey unless told otherwise; the visitors change into whatever stands out */
function kitsFor(home, away) {
  const H = teamKits(home), A = teamKits(away), far = (K, o, order) => K[order.find(i => apart(K[i], o) > 0.42) ?? order.slice().sort((i, j) => apart(K[j], o) - apart(K[i], o))[0]];
  if (away.kit != null && home.kit == null && home !== away) { const a = A[away.kit]; return [far(H, a, [1, 0, 2]), a]; }
  const h = H[home.kit ?? 1]; return [h, away.kit != null && home !== away && apart(A[away.kit], h) > 0.3 ? A[away.kit] : far(A, h, [0, 1, 2])];
}
/* street clothes: { top: 'jersey' | 'tank' | 'tee' | 'hoodie', bot: 'shorts' | 'sweats', hat, c: colour of the top, c2: colour of the rest } */
const STREETC = ['#26262e', '#f2f2f7', '#d8323a', '#2f62c8', '#2f9c6a', '#8a4fb0', '#e8763a', '#f2c14a', '#7c8494', '#e87aa8'], SMALLHAIR = new Set([null, 'buzz', 'caesar', 'fade', 'cornrows', 'balding']);
function dress(p, kit, fit) {
  const L = lookOf(p, kit); if (!fit) return { look: L, kit, num: p.n };
  const c = STREETC[fit.c % 10], c2 = STREETC[fit.c2 % 10], on = fit.top !== 'jersey', K = on ? { main: c, sec: c2, acc: c2, trim: fit.top === 'hoodie' ? Art.mixh(c, '#000000', 0.2) : c2, side: c, shorts: c2, stripe: fit.bot === 'sweats' ? c2 : c, hem: Art.mixh(c2, '#ffffff', Art.lum(c2) < 0.3 ? 0.18 : 0), num: c2, street: 1, pat: fit.top === 'tee' ? [p.id % 2 ? ['band', c2, c2, -1, 1] : ['disc', c2, 3.2]] : fit.top === 'tank' ? [['chev', c2]] : [] } : Object.assign({}, kit);
  if (on) { L.armL = L.armR = L.legL = L.legR = null; L.wrist = null; if (fit.top === 'tee') L.tee = c; if (fit.top === 'hoodie') { L.armL = L.armR = c; L.hood = fit.hat !== 'hood'; } L.band = fit.hat === 'band' ? c2 : null; } if (fit.bot === 'sweats') { L.long = true; if (!on) K.stripe = K.sec; }
  L.hat = fit.hat && fit.hat !== 'band' ? fit.hat : null; if (fit.hat === 'band') L.band = on ? c2 : kit.sec; if (L.hat && L.hat !== 'crown') { L.band = null; if (!SMALLHAIR.has(L.style)) L.style = /long|dread|braid|pony|shag/.test(L.style) && L.hat !== 'hood' ? 'cornrows' : 'fade'; }
  L.hatc = L.hat === 'crown' ? '#f2c14a' : L.hat === 'hood' || L.hood ? c : on ? (c2 === c ? '#26262e' : c2) : kit.main; L.hatc2 = L.hat === 'crown' ? '#d8323a' : on ? (L.hood ? c2 : c) : kit.sec; if (!on && L.hat === 'hood') L.hat = 'beanie';
  return { look: L, kit: K, num: on ? null : p.n };
}
/* the ball everybody knows; the street court has others to win */
const BALLC = ['#ee7a2e', '#5f2716'];
const actorOf = (p, kit, fit) => new Art.Actor(Object.assign({ build: buildOf(p), big: Art.big }, dress(p, kit, fit)));

/* logos are 12x12 maps; smooth them up so they hold their shape at any size */
const LOGOS = {};
function logoGrid(map, n = 3) {
  const key = map + n; if (LOGOS[key]) return LOGOS[key];
  let w = 12, a = [...map].map(c => (c === '.' ? 0 : c === 'b' ? 1 : c === 'w' ? 2 : 3));
  for (let s = 0; s < n; s++) {
    const o = new Uint8Array(w * w * 4), g = (x, y) => (x < 0 || y < 0 || x >= w || y >= w ? 0 : a[y * w + x]);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const p = g(x, y), A = g(x, y - 1), B = g(x + 1, y), C = g(x - 1, y), D = g(x, y + 1), i = y * 2 * w * 2 + x * 2;
      o[i] = C === A && C !== D && A !== B ? A : p; o[i + 1] = A === B && A !== C && B !== D ? B : p; o[i + w * 2] = D === C && D !== B && C !== A ? C : p; o[i + w * 2 + 1] = B === D && B !== A && D !== C ? D : p;
    }
    a = o; w *= 2;
  }
  return (LOGOS[key] = { w, a });
}
const logoCols = (c1, c2) => [Art.hex(c1), Art.hex(c2), Art.hex('#ffffff'), Art.hex('#1c1624')];
/* a dark logo would sink into the dark panels, so it gets a one-pixel white edge there; its own pixels stay as they are */
function keyline(map) {
  const n = 62, L = Logos.get(map, n), o = new Uint32Array(64 * 64), at = (x, y) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : L.px[y * n + x]); let all = 0, dark = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = at(x, y); if (!v) continue; o[(y + 1) * 64 + x + 1] = v; if (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)) { all++; if ((v & 255) * 0.3 + (v >> 8 & 255) * 0.59 + (v >> 16 & 255) * 0.11 < 72) dark++; } }
  if (dark > all * 0.3) for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) o[(y + 1) * 64 + x + 1] = Art.hex('#ffffff');
  return { w: 64, px: o };
}
function drawLogo(cv, map, c1, c2) {
  if (Logos.has(map)) { const L = Logos.isOwn(map) ? keyline(map) : Logos.get(map, 64); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.putImageData(new ImageData(new Uint8ClampedArray(L.px.buffer.slice(0)), 64, 64), 0, 0); return; }
  const L = logoGrid(map, 2), C = logoCols(c1, c2), w = L.w + 8; cv.width = cv.height = w; const g = cv.getContext('2d'), im = g.createImageData(w, w), px = new Uint32Array(im.data.buffer);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(x, w - 1 - x) + Math.min(y, w - 1 - y); if (e < 4) continue; const edge = e < 6 || x < 2 || y < 2 || x >= w - 2 || y >= w - 2;
    const lx = x - 4, ly = y - 4, v = lx >= 0 && ly >= 0 && lx < L.w && ly < L.w ? L.a[ly * L.w + lx] : 0; px[y * w + x] = edge ? C[3] : C[v];
  }
  g.putImageData(im, 0, 0);
}
function drawBust(cv, p, T, away) { const k = kitsFor(T, T)[away ? 1 : 0], s = Art.bust(k, lookOf(p, k)), c = Art.canvas(s); cv.width = 62; cv.height = 62; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 62, 62); g.drawImage(c, Math.round(31 - s.w / 2), 62 - s.h + 1); }

const WOODS = [
  { a: '#dfa763', b: '#d79c58', s: '#c48a49', in: '#e6b271' }, { a: '#e9bd80', b: '#e2b374', s: '#d09f60', in: '#e2b072' }, { a: '#c98f55', b: '#c1864d', s: '#a9723e', in: '#d59d62' },
  { a: '#dcae78', b: '#cf9d66', s: '#b98853', in: '#dcae78', parquet: 1 }, { a: '#d8a873', b: '#cf9e6a', s: '#bb8a57', in: '#c79361' }, { a: '#bdaea0', b: '#b4a596', s: '#9d8e80', in: '#c9bbac' }
];

/* special floors for a one-off game: the city's own, one for Christmas Day, and one like the seventies. floor() recolours the court, over() paints on the boards */
const THEMES = {
  city: { n: 'City', say: T => T.city.toUpperCase() + ' CITY EDITION', floor: (T, F, dk) => { const ink = Art.lum(T.c2) - Art.lum(dk) > 0.16 ? T.c2 : '#ffffff'; return { wood: 'night', key: dk, ap: Art.mixh(dk, '#08060f', 0.62), ink, l: T.city, r: T.city, line: '#f4f0e8', edge: ink, check: 0 }; },
    over: (T, F) => { let s = T.city.length * 7919 + T.city.charCodeAt(0) * 31; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), H = Array.from({ length: 34 }, () => [3 + r() * 9, r() < 0.3 ? 1 + r() * 3 : 0, r()]), c = Art.rgb(F.key), lit = Art.hex(Art.mixh(F.ink, '#ffcf6a', 0.4)); // a skyline along both sidelines, growing in towards the middle
      return (x, y, v) => { const t = y < 25 ? y : 50 - y, i = Math.floor(x / 2.8), [h, spire, w] = H[y < 25 ? i % 34 : (i * 5 + 11) % 34], u = (x / 2.8) % 1, mid = clamp(1 - Math.abs(x - 47) / 33, 0, 1), top = h * (0.45 + mid * 0.6) + (spire && Math.abs(u - 0.5) < 0.09 ? spire : 0); if (t > top || (u > 0.93 && t > 1)) return v; if (t < top - 1.2 && u > 0.14 && u < 0.86 && ((x * 2 | 0) & 1) && ((y * 1.5 | 0) & 1) && ((i * 7 + (x * 2 | 0) * 13 + (y * 1.5 | 0) * 29) % 5) < 2) return lit; const k = 0.62; return Art.pack((v & 255) * (1 - k) + c[0] * k, (v >> 8 & 255) * (1 - k) + c[1] * k, (v >> 16 & 255) * (1 - k) + c[2] * k); }; } },
  xmas: { n: 'Christmas', say: () => 'CHRISTMAS DAY', floor: (T, F) => ({ wood: 'maple', key: '#b3242e', bar: '#f4f4f8', ap: '#12573a', ink: '#ffffff', l: F.l, r: F.r, line: '#ffffff', edge: '#f2c14a' }),
    over: () => { const S = []; let s = 77; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let n = 0; n < 400 && S.length < 46; n++) { const f = [4 + r() * 86, 3 + r() * 44, 1.5 + r() * 1.9, r() * 1.05]; if (S.every(o => hyp(o[0] - f[0], o[1] - f[1]) > (o[2] + f[2]) * 1.15)) S.push(f); } // snowflakes
      return (x, y, v) => { for (const [a, b, R, q] of S) { const dx = x - a, dy = y - b, d = hyp(dx, dy); if (d > R) continue; const t = ((Math.atan2(dy, dx) + q + 12.566) % 1.0472), k = Math.min(t, 1.0472 - t) * d, arm = k < 0.17, twig = Math.abs(k - Math.abs((d % 1.1) - 0.55) * 0.8) < 0.13 && d > R * 0.35 && d < R * 0.9; if (arm || twig) return Art.pack((v & 255) * 0.25 + 191, (v >> 8 & 255) * 0.25 + 191, (v >> 16 & 255) * 0.25 + 191); } return v; }; } },
  retro: { n: 'Throwback', say: T => 'HOME OF THE ' + T.name.toUpperCase(), floor: (T, F, dk) => ({ wood: 'old', key: null, ap: Art.mixh(dk, '#5a4430', 0.25), ink: '#f6ead0', l: T.name, r: T.name, line: '#f6ead0', check: 0 }), over: () => (x, y, v, r) => { const k = 0.95 + r() * 0.05 - (Math.abs(x - 47) > 40 || y < 3 || y > 47 ? 0.05 : 0); return Art.pack((v & 255) * k, (v >> 8 & 255) * k, (v >> 16 & 255) * k); } }
};
const WOOD = {
  night: { a: '#6f6474', b: '#675c6d', s: '#544a5c', in: '#7c7082' }, old: { a: '#c99456', b: '#b98046', s: '#986433', in: '#c99456', parquet: 1 },
  maple: { a: '#ebcb95', b: '#e5c38b', s: '#d2ab73', in: '#ebcb95' }, honey: { a: '#dcae74', b: '#d3a368', s: '#bd8d54', in: '#dcae74' }, grey: { a: '#a39b92', b: '#9b9389', s: '#857d74', in: '#a39b92' }, silver: { a: '#bcbec4', b: '#b3b5bc', s: '#9da0a8', in: '#bcbec4' },
  checker: { a: '#ebcb95', b: '#e5c38b', s: '#d2ab73', in: '#ebcb95', checker: 1 }, parquet: { a: '#dba968', b: '#cd9854', s: '#b17e40', in: '#dba968', parquet: 1 }, basket: { a: '#e9c890', b: '#dfbb80', s: '#caa268', in: '#e9c890', parquet: 1 }
};

/* ---------- the hoop, the shot meter and celebrations: shapes and colours ---------- */
const RIMC = ['#ff9150', '#f4652a', '#b8411a'].map(h => Art.hex(h)), NETC = ['#ffffff', '#b4bdd6'].map(h => Art.hex(h)), PCOL = ['#ffe14d', '#ff7ad9', '#5fe0ff', '#8dff8a'];
const MC = { back: '#2b2740', fill: '#ffffff', fillD: '#cfd6ea', go: '#2fc95c', goD: '#1f9a45', go2: '#5ef08a', flash: '#d8ffe2', glow: '#0f5a2a', early: '#ffb53a', earlyD: '#d98a1a', late: '#ff5a4d', lateD: '#c8362e', tip: '#ffe14d' };
for (const k in MC) MC[k] = Art.hex(MC[k]);
const METER = (() => {
  const h = 42, cx = u => 1 + 11 * Math.pow(u, 1.7), hw = u => 0.55 + 3.1 * Math.pow(u, 0.85), body = [], edge = [], rows = Array.from({ length: h + 1 }, () => []), key = new Set();
  const at = (x, y) => { let best = 9, bu = 0; for (let i = 0; i <= 84; i++) { const u = i / 84, r = hw(u), d = hyp(x - cx(u), y - u * h) / r; if (d < best) { best = d; bu = u; } } return [best, bu]; };
  for (let y = -2; y <= h + 6; y++) for (let x = -3; x <= 20; x++) { const [d, u] = at(x, y); if (d <= 1.04) { const v = clamp(y / (h + 2.6), 0, 1); body.push([x, y, v, (x - cx(u)) / hw(u)]); key.add(x + ',' + y); rows[Math.round(v * h)].push([x, y]); } }
  for (const [x, y] of body) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = x + a + ',' + (y + b); if (!key.has(k)) { key.add(k); edge.push([x + a, y + b]); } }
  return { w: 17, h: h + 5, body, edge, rows: rows.filter(r => r.length) };
})();
/* everyone has their own way to enjoy a big shot: a = after a three, d = after a dunk, g = the picture over the head */
const CELEBS = { fingers: { a: 'three', d: 'flex', g: 'three' }, sleep: { a: 'tired', d: 'roar', g: 'zzz' }, ice: { a: 'flex', d: 'flex', g: 'ice' }, flame: { a: 'fist', d: 'roar', g: 'flame' }, stomp: { a: 'roar', d: 'roar', g: 'boom', hop: 1 }, crown: { a: 'flex', d: 'fist', g: 'crown' }, clock: { a: 'fist', d: 'flex', g: 'clock' }, star: { a: 'three', d: 'roar', g: 'star', hop: 1 } };
const CELN = Object.keys(CELEBS), CELSTAR = { Curry: 'sleep', James: 'stomp', Harden: 'ice', Edwards: 'flame', 'Gilgeous-Alexander': 'crown', Antetokounmpo: 'stomp', Lillard: 'clock', Tatum: 'crown', Doncic: 'fingers', Durant: 'ice', Wembanyama: 'star', Morant: 'flame', Booker: 'ice', Irving: 'clock' };
const celOf = p => p.cel || CELSTAR[p.ln] || CELN[(p.id * 5 + 3) % CELN.length];
const EMOTE = {
  three: { c: { g: '#ffe14d' }, m: ['.#.#.#.', '#g#g#g#', '#g#g#g#', '#g#g#g#', '#ggggg#', '#ggggg#', '.#####.'] },
  ice: { c: { b: '#8fe6ff', w: '#ffffff' }, m: ['....#....', '.#.#b#.#.', '#b##w##b#', '.#bbwbb#.', '#wwwwwww#', '.#bbwbb#.', '#b##w##b#', '.#.#b#.#.', '....#....'] },
  flame: { c: { r: '#ff5a1e', o: '#ff9a2e', y: '#ffe14d' }, m: ['...#....', '..#r#...', '..#rr#.#', '.#rrr##r#', '.#roorrr#', '#rooyorr#', '#royyyor#', '.#oyyyo#.', '..#####..'] },
  crown: { c: { y: '#ffd23a', d: '#c98f16', r: '#ff5a4d' }, m: ['.#...#...#.', '#y#.#y#.#y#', '#yy#yyy#yy#', '#yyyyyyyyy#', '#yryyryyry#', '#ddddddddd#', '.#########.'] },
  clock: { c: { w: '#ffffff', r: '#ff5a4d', g: '#c4c8da' }, m: ['..#####..', '.#wwgww#.', '#wwwrwww#', '#wwwrwww#', '#gwwrrrw#', '#wwwwwww#', '#wwwwwww#', '.#wwgww#.', '..#####..'] },
  boom: { c: { y: '#ffe14d', o: '#ff9a2e', w: '#ffffff' }, m: ['.#..#..#.', '#y##y##y#', '.#yoooy#.', '#yoowooy#', '##owwwo##', '#yoowooy#', '.#yoooy#.', '#y##y##y#', '.#..#..#.'] },
  star: { c: { y: '#ffe14d', o: '#ffb02e' }, m: ['....#....', '...#y#...', '...#y#...', '####y####', '#yyyyyyy#', '.#yyyyy#.', '..#yyy#..', '.#yy#oy#.', '#oo#.#oo#', '.##...##.'] }
};

/* drawings with ten beats: five or six up to the release, then the follow through and the landing */
const JFORM = new Set(['shoot', 'fade', 'high', 'quick', 'kick', 'sideset', 'sling']), RUNNER = new Set(['euro', 'reverse', 'scoop', 'floater', 'hook']);

class Renderer {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.t = 0; this.cx = 47 * SX; this.cy = 60; this.shake = 0; this.crowd = 0.1; this.pops = []; this.parts = []; this.net = [9, 9]; this.rimT = [9, 9]; this.shk = [{ t: 9, a: 0 }, { t: 9, a: 0 }]; this.aims = []; this.mts = []; this.stage = 0; this.rival = false; this.trail = []; this.flash = []; this.act = new Map(); this.v = 0; this.wx = 'clear'; this.time = 'noon'; this.tone = null; this.net1 = 'chain'; this.fits = {}; this.resize(480, 270); }
  /* where a spot on the floor lands in the picture. v: 0 from the side, 1 or -1 from behind, with the right or the left basket at the top */
  PX(x, y) { const v = this.v; return v ? (v > 0 ? y : CW - y) * SX : x * SX; }
  PY(x, y) { const v = this.v; return v ? (v > 0 ? CL - x : x) * SY : y * SY; }
  D8(dx, dy) { const v = this.v; return v ? (v > 0 ? dir8(dy, -dx) : dir8(-dy, dx)) : dir8(dx, dy); }
  V2(dx, dy) { const v = this.v; return v ? (v > 0 ? [dy, -dx] : [-dy, dx]) : [dx, dy]; }
  /* how near the viewer something is, in feet, for drawing back to front */
  near(x, y) { return this.PY(x, y) / SY; }
  resize(w, h) {
    this.W = w; this.H = h; this.cv.width = w; this.cv.height = h; this.im = this.g.createImageData(w, h);
    this.b = new Art.Buf(1, 1); this.b.w = w; this.b.h = h; this.b.px = new Uint32Array(this.im.data.buffer);
  }

  /* ---------- building the arena ---------- */
  setTeams(home, away, o = {}) {
    this.stage = o.stage || 0; this.yard = o.yard || null; this.rival = !!o.rival; this.sign = o.sign || null; this.show = null; this.theme = this.yard ? null : o.theme || null; this.v = 0; this.V = null; this.time = o.time || 'noon'; this.wx = this.yard && this.yard !== 'gym' && !YARDS[this.yard].in ? o.wx || 'clear' : 'clear'; this.own = o.own || null; this.net1 = o.net || 'chain'; this.fits = o.fits || {}; Art.ballC = o.ball || BALLC; Art.big = !!o.crazy; this.tone = null; this.lampMap = null; this.sunS = null; this.mts = []; this.aims = []; this.shk = [{ t: 9, a: 0 }, { t: 9, a: 0 }];
    this.home = home; this.away = away; this.kits = kitsFor(home, away); this.act.clear(); this.parts = []; this.trail = []; this.flash = []; this.bo = null;
    if (!Art.ready) return;
    this.makeProps(); if (this.yard) { this.cams = []; this.refs = []; this.seats = [[], []]; this.makeGang(this.yard); if (this.yard === 'gym') { this.makeCourt(); this.gymWalls(); } else this.makeYard(this.yard); return; }
    this.makeCrowd(); this.makeCourt();
  }
  makeProps() {
    const c = { 54: this.home.c1, 55: '#c6cad8', 56: '#767e98', 57: '#d3e4f4', 58: '#f4652a', 59: '#ffffff', 60: '#ffffff', 61: '#2a2a38' };
    if (Art.lum(this.home.c1) < 0.12) c[54] = '#3a3f58'; if (this.yard && this.yard !== 'gym') Object.assign(c, { 54: YARDS[this.yard].pad, 55: '#aeb4c6', 56: '#6d7388' });
    // the glass and its arm shake on their own, so they are cut from the padded base; the lit one is for when time runs out
    const cut = (s, a, b) => ({ w: s.w, h: b - a, x: s.x, y: s.y + a, px: s.px.subarray(a * s.w, b * s.w) }), parts = c => [0, 1].map(f => { const s = Art.prop('hoop', 0, c, { flip: f }), y = -27 - s.y; return [cut(s, 0, y), cut(s, y, s.h)]; });
    this.hoop = parts(c); this.hoopLit = parts(Object.assign({}, c, { 55: '#ff5a4d', 56: '#e02a2a' }));
    const s = { 62: '#2e3a68', 63: '#5a6080' }, bs = { 62: Art.mixh(this.home.c1, '#10102a', 0.35), 63: '#8a90a8' };
    this.chair = [0, 1, 2, 3].map(i => Art.prop('chair', i, s)); this.bchair = Art.prop('chair', 0, bs);
    const bn = Art.big ? 'midball' : 'ball'; this.balls = Array.from({ length: 8 }, (_, i) => Art.prop(bn, i, { 50: Art.ballC[0], 51: Art.ballC[1] })); this.fballs = Array.from({ length: 8 }, (_, i) => Art.prop(bn, i, { 50: '#ffb02e', 51: '#d8441a' }));
  }
  makeCrowd() {
    const H = this.home, V = this.away, big = this.stage > 0, loud = big || this.rival, tee = big ? (Art.lum(H.c1) < 0.16 ? '#f2f2f7' : H.c1) : null, mute = ['#5a6a9a', '#8a5a6a', '#6a8a7a', '#c8c8d8', '#3a3a50', '#a88a5a', '#7a5a9a', '#4a7aa0'], P = [];
    const mk = (o) => { const a = new Art.Actor(o); if (o.dim) for (let i = 0; i < a.P.length; i += 3) { a.P[i] = a.P[i] * 0.74 + 8; a.P[i + 1] = a.P[i + 1] * 0.72 + 6; a.P[i + 2] = a.P[i + 2] * 0.78 + 18; } return a; };
    for (let i = 0; i < 52; i++) {
      const r = Math.random(), c = big && r < 0.86 ? tee : r < 0.5 ? H.c1 : r < 0.68 ? H.c2 : r < 0.76 ? '#f2f2f7' : r < (this.rival ? 0.87 : 0.81) ? V.c1 : pick(mute), leg = pick(['#2c3150', '#3a3a48', '#5a5044', '#26242e', '#48506a']), sk = rint(0, 5), long = Math.random() < 0.6;
      P.push(mk({ dim: 1, build: pick(['S', 'M', 'M', 'L']), num: null, kit: { main: c, sec: Art.mixh(c, '#ffffff', 0.3), acc: Art.mixh(c, '#000000', 0.2), shorts: leg, stripe: leg, hem: leg }, look: { skin: SKINS[sk], hair: pick(HAIRC), style: pick(HAIRS.slice(1)), beard: Math.random() < 0.3 ? pick(BEARDS) : '', band: null, gear: Math.random() < 0.14 ? 'glasses' : null, armL: long ? c : null, armR: long ? c : null, long: true, shoe: '#d8d8e4', sock: leg } }));
    }
    // what they brought along: signs, foam fingers and, in the playoffs, towels to wave
    const ab = H.abbr || 'BSL', on = c => (Art.lum(c) > 0.55 ? '#1c1a28' : '#ffffff'), words = [...new Set([ab, 'MVP', 'DEFENSE', 'NO. 1', '3!', 'GO ' + ab, 'LOUD!', big ? 'WIN IT' : 'HI MOM', this.stage === 2 ? 'ONE MORE' : 'DUNK IT'])]; if (this.sign) { const n = this.sign.ln.toUpperCase().slice(0, 12), k = '#' + this.sign.n; words.push(n, n, k, k, 'WE LOVE ' + k); }
    const signs = Array.from({ length: 12 }, () => { const t = pick(words), bg = pick(['#f4f4f8', '#f4f4f8', H.c1, H.c2, '#ffe14d']), w = Art.textW(t) + 6; return { t, w, bg: Art.hex(bg), ink: Art.hex(bg === '#f4f4f8' ? (Art.lum(H.c1) > 0.6 ? '#1c1a28' : H.c1) : on(bg)) }; });
    const fc = Art.lum(H.c1) < 0.14 ? H.c2 : H.c1, FC = [Art.hex(fc), Art.hex(Art.mixh(fc, '#000000', 0.3))], TW = [Art.hex(big ? '#ffffff' : Art.lum(H.c2) > 0.4 ? H.c2 : '#ffffff'), Art.hex('#c4c8da')];
    const item = () => { const r = Math.random(); return r < (loud ? 0.06 : 0.045) ? { k: 'sign', s: pick(signs) } : r < (loud ? 0.15 : 0.11) ? { k: 'foam', c: FC } : big && r < 0.72 ? { k: 'towel', c: TW } : null; };
    this.pals = P; this.item = item; const F = (this.fans = []), add = (x, y, d, row) => F.push({ x: Math.round(x), y: Math.round(y), d, row, a: pick(P), ph: rnd(10), th: rnd(0.12, 1), sp: rnd(0.8, 1.25), up: 0, it: item() });
    for (let r = 3; r >= 0; r--) for (let x = -WX + 6 + (r % 2) * 7, i = 0; x < CL * SX + WX - 4; x += 15, i++) { if ((i + 3) % 17 < 1 || Math.random() < 0.05) continue; add(x, -42 - r * 16, 0, 'top'); }
    for (let r = 2; r >= 0; r--) for (let y = 4; y < 208; y += 18) { if (Math.abs(y - 100) < 12 && r === 0) continue; add(-68 - r * 17, y, 2, 'side'); add(CL * SX + 68 + r * 17, y, 6, 'side'); }
    for (let r = 0; r < 2; r++) for (let x = -WX + 6 + (r % 2) * 7, i = 0; x < CL * SX + WX - 4; x += 15, i++) { if ((i + 6) % 19 < 1 || Math.random() < 0.04) continue; add(x, 251 + r * 16, 4, 'low'); }
    F.sort((a, b) => a.y - b.y); this.low = F.filter(f => f.row === 'low'); this.fans = F.filter(f => f.row !== 'low');
    const suit = (c, sk, st, hc, bd, g) => new Art.Actor({ build: 'M', num: null, kit: { main: c, sec: '#f2f2f7', acc: c, shorts: c, stripe: c, hem: c, trim: '#f2f2f7' }, look: { skin: SKINS[sk], hair: hc, style: st, beard: bd, gear: g, armL: c, armR: c, long: true, shoe: '#2a2030', sole: '#1a141e', sock: c } });
    this.coach = [suit('#2f3a5e', 3, 'fade', '#2a2230', 'goatee', null), suit('#4a4a58', 0, 'part', '#a8a8b4', '', 'glasses')];
    const ref = i => new Art.Actor({ build: 'M', num: null, kit: { main: '#5a5e70', sec: '#26242e', acc: '#3e4150', shorts: '#23222c', stripe: '#23222c', hem: '#23222c' }, look: { skin: SKINS[i ? 4 : 1], hair: '#241c26', style: i ? null : 'caesar', beard: i ? 'strap' : '', shoe: '#1c1a24', sole: '#3a3846', long: true, sock: '#23222c' } });
    this.refs = [{ a: ref(0), x: 47, y: -0.7, d: 0, ph: 0 }, { a: ref(1), x: 47, y: 51.6, d: 4, ph: 0 }];
    const cam = i => new Art.Actor({ build: 'M', num: null, kit: { main: '#34323f', sec: '#34323f', acc: '#34323f', shorts: '#4a4c5e', stripe: '#4a4c5e', hem: '#4a4c5e' }, look: { skin: SKINS[(i * 2 + 1) % 6], hair: pick(HAIRC), style: pick(['buzz', 'shag', 'part', 'bun']), gear: 'headset', armL: '#34323f', armR: '#34323f', long: true, shoe: '#d8d8e4', sock: '#4a4c5e' } });
    this.cams = [[-34, 34, 2], [-34, 168, 2], [CL * SX + 34, 34, 6], [CL * SX + 34, 168, 6]].map(([x, y, d], i) => ({ x, y, d, a: cam(i) }));
  }
  makeCourt() {
    const T = this.home, B = (this.bg = new Art.Buf(WW, WH)), hx = Art.hex, X0 = WX, Y0 = WT, cw = CL * SX, ch = CW * SY, dk = Art.lum(T.c1) < 0.13 ? Art.mixh(T.c1, '#ffffff', 0.1) : T.c1;
    const o = real(T) && TEAMS.find(t => t[6] === T.logo); let F = o ? (o[0] === T.city && o[1] === T.name ? FLOOR[T.logo] : Object.assign({}, FLOOR[T.logo], { l: T.city, r: T.name })) : { old: 1, key: dk, ap: Art.mixh(dk, '#0c0a1c', 0.22), ink: Art.lum(T.c2) - Art.lum(dk) > 0.12 ? T.c2 : '#ffffff', l: T.name, r: T.name, line: '#fbf6ee' }; if (THEMES[this.theme]) F = THEMES[this.theme].floor(T, F, dk, o); const W = F.wood && WOOD[F.wood] ? WOOD[F.wood] : WOODS[(T.id || 0) % WOODS.length];
    const st = this.stage, gold = '#f2c14a', dark = F.ap, ap = hx(F.ap), ap2 = hx(st ? '#c99a2e' : Art.mixh(F.ap, '#0c0a1c', 0.24)), paint = F.key && hx(Art.mixh(F.key, '#ffffff', 0.05)), paint2 = F.key && hx(Art.mixh(F.key, '#000000', 0.08)), line = hx(F.line === '#f4f4f8' ? '#fbf6ee' : F.line), rim = st ? hx(gold) : F.edge ? hx(F.edge) : line, ink = F.ink, bar = F.bar && hx(F.bar);
    const over = THEMES[this.theme] && THEMES[this.theme].over ? THEMES[this.theme].over(T, F) : null; this.floor = { W, ap2, apc: ap, in: F.in, paint, paint2, bar, old: F.old || F.check, line, rim, ink, dark, l: F.l, r: F.r, over };
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), jit = (h, k) => { const c = Art.rgb(h), v = 1 + (r() - 0.5) * k; return Art.pack(c[0] * v, c[1] * v, c[2] * v); };
    // stands
    B.px.fill(hx('#1b1830')); for (let y = 0; y < WH; y++) if (y % 16 === 6 && (y < Y0 - 30 || y > Y0 + ch + 20)) B.rect(0, y, WW, 1, hx('#2a2646'));
    for (let x = 0; x < WX - 54; x += 17) { B.rect(x + 1, Y0 - 10, 1, ch + 30, hx('#2a2646')); B.rect(WW - 2 - x, Y0 - 10, 1, ch + 30, hx('#2a2646')); }
    // aprons
    B.rect(X0 - 58, Y0 - 34, cw + 116, ch + 54, hx('#37304c')); B.rect(X0 - 56, Y0 - 32, cw + 112, ch + 50, ap2); B.rect(X0 - 54, Y0 - 24, cw + 108, ch + 40, ap);
    // boards of wood, then the lines and the paint on top
    const wood = new Uint32Array(cw * ch), inn = new Uint32Array(cw * ch);
    if (W.parquet) { for (let y = 0; y < ch; y += 12) for (let x = 0; x < cw; x += 18) { const v = ((x / 18 + y / 12) & 1) === 1; for (let j = 0; j < 12; j++) for (let i = 0; i < 18; i++) { const k = v ? (i / 3 | 0) : (j / 2 | 0), c = k & 1 ? W.a : W.b, s = (v ? i % 9 === 8 : j % 6 === 5) || (i === 17 || j === 11); if (y + j < ch) wood[(y + j) * cw + x + i] = inn[(y + j) * cw + x + i] = hx(s && ((i === 17 || j === 11)) ? W.s : c); } } }
    else for (let y = 0; y < ch; y += 4) { let x = -Math.floor(r() * 50); while (x < cw) { const L = 34 + Math.floor(r() * 46), c = jit(r() < 0.5 ? W.a : W.b, 0.05), d = jit(W.in, 0.05); for (let j = 0; j < 4; j++) for (let i = Math.max(0, x); i < Math.min(cw, x + L); i++) { const q = (y + j) * cw + i, e = i === x + L - 1; wood[q] = e ? hx(W.s) : j === 3 ? jit(Art.mixh(W.b, W.s, 0.28), 0) : c; inn[q] = e ? hx(W.s) : j === 3 ? jit(Art.mixh(W.in, W.s, 0.24), 0) : d; } x += L; } }
    if (F.in) for (let i = 0; i < inn.length; i++) { const c = Art.rgb(F.in), d = Art.rgb(W.a), v = wood[i]; inn[i] = Art.pack((v & 255) * c[0] / d[0], (v >> 8 & 255) * c[1] / d[1], (v >> 16 & 255) * c[2] / d[2]); }
    if (W.checker) for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (((x / 12 | 0) + (y / 8 | 0)) & 1) { const q = y * cw + x, v = wood[q]; wood[q] = Art.pack((v & 255) * 0.93, (v >> 8 & 255) * 0.9, (v >> 16 & 255) * 0.84); }
    const three = (x, y) => !isThree(x, y, x < 47 ? HOOPX[0] : HOOPX[1]) && (x < 47 ? x : 94 - x) < 33, key = (x, y) => { const a = x < 47 ? x : 94 - x; return a < 19 && Math.abs(y - 25) < 8; }, fc = (x, y) => hyp((x < 47 ? x : 94 - x) - 19, y - 25) < 6, cc = (x, y) => hyp(x - 47, y - 25) < 6.6, ra = (x, y) => { const a = (x < 47 ? x : 94 - x) - 5.25; return a > -1.2 && hyp(Math.max(0, a), y - 25) < 4; }, half = x => x < 47;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const x = (i + 0.5) / SX, y = (j + 0.5) / SY, x1 = x + 1.6 / SX, y1 = y + 1.01 / SY, q = j * cw + i, k = key(x, y); let c = three(x, y) ? inn[q] : wood[q]; if (over) c = over(x, y, c, r);
      if (k && paint) c = bar && Math.abs(y - 25) > 6.4 ? bar : F.old || F.check ? (((i >> 2) + (j >> 2)) & 1 ? paint : paint2) : paint;
      const ed = f => { const v = f(x, y); return v !== f(x1, y) || v !== f(x, y1); };
      const a = x < 47 ? x : 94 - x; let ln = ed(three) || ed(key) || ed(cc) || half(x) !== half(x1) || (ed(ra) && a > 4);
      if (!ln && ed(fc)) ln = a > 19 || (j >> 2) & 1;
      if (!ln && a < 15 && a > 6 && (Math.abs(Math.abs(y - 25) - 8.5) < 0.5)) ln = Math.abs((a - 7) % 3.1) < 0.25;
      if (ln) c = line; B.px[(Y0 + j) * WW + X0 + i] = c;
    }
    B.rect(X0 - 2, Y0 - 2, cw + 4, 2, rim); B.rect(X0 - 2, Y0 + ch, cw + 4, 2, rim); B.rect(X0 - 2, Y0, 2, ch, rim); B.rect(X0 + cw, Y0, 2, ch, rim);
    // the playoffs get gold trim; the finals get trophies in the paint and a gold ring at centre court
    if (st) { const g1 = hx(gold), g2 = hx('#8f6516'); B.rect(X0 - 5, Y0 - 5, cw + 10, 1, g2); B.rect(X0 - 5, Y0 + ch + 4, cw + 10, 1, g2); B.rect(X0 - 5, Y0 - 5, 1, ch + 10, g2); B.rect(X0 + cw + 4, Y0 - 5, 1, ch + 10, g2); B.rect(X0 - 4, Y0 - 4, cw + 8, 2, g1); B.rect(X0 - 4, Y0 + ch + 2, cw + 8, 2, g1); B.rect(X0 - 4, Y0 - 4, 2, ch + 8, g1); B.rect(X0 + cw + 2, Y0 - 4, 2, ch + 8, g1); }
    if (st >= 2) {
      for (let a = 0; a < 1400; a++) { const q = a / 1400 * 6.2832; for (const r of [6.62, 6.8, 6.98]) B.set(X0 + (47 + Math.cos(q) * r) * SX, Y0 + (25 + Math.sin(q) * r) * SY, hx(r === 6.8 ? '#ffe9a0' : gold)); }
      const cup = [Art.prop('bigtrophy', 0, { 50: '#f2c14a', 51: '#a8741a', 52: '#5a3a2a' })]; for (const s of [-1, 1]) { const c = cup[0], x = X0 + cw / 2 + s * 104 - (c.w >> 1), y = Y0 + ch / 2 - 30; for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { const v = c.px[j * c.w + i]; if (v) B.blend(x + i, y + Math.round(j * 0.86), v, 0.72); } }
    }
    // centre logo, painted on flat
    if (Logos.has(T.logo)) { const n = 126, L = Logos.get(T.logo, n), a = X0 + cw / 2 - n / 2, b = Y0 + ch / 2 - 42; for (let y = 0; y < 84; y++) for (let x = 0; x < n; x++) { const v = L.px[Math.floor((y + 0.5) * 1.5) * n + x]; if (v) B.set(a + x, b + y, v); } }
    else {
    const L = logoGrid(T.logo, 3), C = logoCols(T.c1, T.c2), sz = L.w; const at = (x, y) => (x < 0 || y < 0 || x >= sz || y >= sz ? 0 : L.a[y * sz + x]), ox = X0 + cw / 2 - sz / 2, oy = Y0 + ch / 2 - Math.round(sz / 3), G = (x, y) => at(x, Math.floor(y * 1.5));
    const fill = T.logo.split('.').length < 32;
    if (!fill) for (let y = -40; y <= 40; y++) for (let x = -60; x <= 60; x++) { const d = hyp(x / 59.5, y / 39.6); if (d < 1) B.set(X0 + cw / 2 + x, Y0 + ch / 2 + y, d > 0.965 ? C[3] : d > 0.92 ? C[1] : ((x >> 2) + (y >> 2)) & 1 ? paint : paint2); }
    for (let y = -1; y <= sz / 1.5; y++) for (let x = -1; x <= sz; x++) { const v = G(x, y); if (v) B.set(ox + x, oy + y, C[v]); else if ((G(x - 1, y) || G(x + 1, y) || G(x, y - 1) || G(x, y + 1))) B.set(ox + x, oy + y, C[3]); }
    }
    // a name up each baseline, city and arena along the near side
    const cut = (s, f) => { [...s].forEach((c, n) => { const g = Art.FONT[c] || Art.FONT[' ']; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) if (g[i] >> j & 1) f(n * 6 + i, j); }); };
    [F.l, F.r].forEach((s, side) => {
      const nm = s.toUpperCase(), kk = Math.min(5, Math.floor(184 / (nm.length * 6 - 1)) || 1), len = nm.length * 6 * kk - kk, w = kk < 3 ? 4 : 5, o = kk < 3 ? 3 : 0;
      for (const [dx, dy, col] of [[2, 2, hx(Art.mixh(dark, '#0c0a1c', Art.lum(dark) > 0.5 ? 0.25 : 0.6))], [0, 0, hx(ink)]]) cut(nm, (u, v) => { if (!side) B.rect(X0 - 46 + o + v * w + dx, Y0 + ch / 2 + len / 2 - (u + 1) * kk + dy, w, kk, col); else B.rect(X0 + cw + 46 - o - (v + 1) * w + dx, Y0 + ch / 2 - len / 2 + u * kk + dy, w, kk, col); });
    });
    const say = (t, x, c) => B.text(t, X0 + Math.round(x - Art.textW(t, { bold: 1 }) / 2), Y0 + ch + 5, c, { bold: 1 }), city = T.city.toUpperCase(), hall = F.old || !ARENA[T.logo] ? city : ARENA[T.logo].toUpperCase();
    say(hall, cw * 0.2, hx(ink)); say(hall, cw * 0.8, hx(ink));
    if (THEMES[this.theme]) say(THEMES[this.theme].say(T), cw / 2, hx(ink)); else if (st) say(st === 3 ? 'ALL-STAR WEEKEND' : st === 2 ? 'THE FINALS' : 'PLAYOFFS', cw / 2, hx('#ffe08a'));
    else if (F.star) for (let i = 0; i < 4; i++) { const x = X0 + cw / 2 - 45 + i * 30, y = Y0 + ch + 9; for (let v = -5; v <= 5; v++) for (let u = -7; u <= 7; u++) { const a = Math.atan2(v * 1.4, u), d = hyp(u, v * 1.4); if (d < 4 + 3.4 * Math.abs(Math.cos(a * 3))) B.set(x + u, y + v, hx(F.star)); } }
    else say(F.old ? 'BANK SHOT LEAGUE' : city + ' ' + T.name.toUpperCase(), cw / 2, F.old ? line : hx(ink));
    if (this.yard) return;
    // seats nobody can hide, benches and the scorer's table
    for (const f of this.fans) if (f.row === 'top') B.blit(this.chair[0], X0 + f.x, Y0 + f.y); else B.blit(this.chair[f.d === 2 ? 1 : 3], X0 + f.x, Y0 + f.y);
    this.seats = [0, 1].map(t => Array.from({ length: 7 }, (_, i) => [t ? 366 + i * 19 : 84 + i * 19, -15])); for (const s of this.seats.flat()) B.blit(this.bchair, X0 + s[0], Y0 + s[1]);
    const tx = X0 + 224, ty = Y0 - 27; B.rect(tx, ty - 7, 116, 26, Art.INK); B.rect(tx + 1, ty - 6, 114, 6, hx('#4a4668')); B.rect(tx + 1, ty, 114, 18, hx(Art.mixh(dark, '#0a0818', 0.45))); B.rect(tx + 1, ty, 114, 1, hx('#8f8ab8'));
    for (let i = 0; i < 4; i++) { B.rect(tx + 10 + i * 28, ty - 13, 12, 8, Art.INK); B.rect(tx + 11 + i * 28, ty - 12, 10, 6, hx('#6fb6e8')); }
    { const t = F.old ? T.abbr + ' HOOPS' : T.name.toUpperCase(); B.text(t, tx + 58 - Math.round(Art.textW(t) / 2), ty + 6, hx(Art.lum(ink) < 0.4 ? '#ffffff' : ink)); }
    // soft light falling off towards the stands
    for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) { const dx = Math.max(0, X0 - 20 - x, x - X0 - cw - 20) / 104, dy = Math.max(0, Y0 - 24 - y, y - Y0 - ch - 14) / 84, d = Math.min(1, hyp(dx, dy)); if (d > 0.02) { const q = Math.floor((d * 0.62 + ((x + y) & 1) * 0.03) * 12) / 12; B.blend(x, y, Art.pack(8, 6, 24), q); } }
  }

  /* ---------- camera ---------- */
  follow(m, snap) {
    if (this.v) { this.behind(m, snap); return; }
    const b = m.b, h = b.h, d = m.pos == null ? 0 : m.dir(m.pos), fx = h ? h.x : b.x, lead = m.ph === 'live' ? Math.min(m.front ? 7 : 11, this.W / SX * 0.14 - 1) * d : 0, q = clamp(440 / this.W, 1, 1.7);
    let tx = (fx + lead) * SX, ty = (h ? h.y : b.y) * SY; if (m.ph === 'ft') tx = m.hx(m.pos) * SX - d * 90; if (m.brk) { tx = 47 * SX; ty = -40 * SY; } if (m.solo) { tx = m.log ? (HOOPX[1] - 8) * SX : (Math.max(m.e.x, 60) + 9) * SX; ty = m.yard ? lerp(24, m.e.y, 0.6) * SY : m.log ? 25 * SY : 24 * SY; if (m.yard) tx = (Math.max(m.e.x, 60) + 9) * SX; }
    const minX = -92 + this.W / 2, maxX = CL * SX + 92 - this.W / 2; tx = minX > maxX ? 47 * SX : clamp(tx, minX, maxX);
    const lo = (this.yard ? -88 : -62) + this.H / 2, hi = CW * SY + 14 + Math.max(16, this.pad || 0) - this.H / 2; if (this.yard) ty -= this.yard === 'gym' ? (m.camp ? 0 : 8) : 26; ty = lo > hi ? (lo + hi) / 2 : clamp(lerp((lo + hi) / 2, ty, 0.55), lo, hi); if (m.camp) { const l = m.lift || 0; ty = lerp(100, lerp(m.g ? m.g.y : m.cm.home[1], m.e.y, 0.62) * SY - 20, clamp((236 - this.H + l * 2) / 60, 0, 1)) - l; } // the coach and you, below the panel
    if (snap) { this.cx = tx; this.cy = ty; this.cvx = 0; return; }
    this.cx += (tx - this.cx) * 0.062 * q; this.cy += (ty - this.cy) * 0.05;
  }
  /* behind whoever you control, looking up the floor at the basket you attack */
  behind(m, snap) {
    const b = m.b, me = m.U.length && m.U[0].ctl, off = m.pos === (m.U[0] ? m.U[0].team : 0), h = b.h || b, py = this.PY(h.x, h.y), my = me ? this.PY(me.x, me.y) : py, H = this.H, W = this.W, w = CW * SX;
    let ty = off ? Math.min(py, lerp(py, my, 0.35)) - H * 0.2 : lerp(py, my, 0.5) + H * 0.04; const lo = -92 + H / 2, hi = CL * SY + 34 + Math.max(16, this.pad || 0) - H / 2; ty = lo > hi ? (lo + hi) / 2 : clamp(ty, lo, hi); if (m.ph === 'ft') ty = clamp(py + (this.PY(m.hx(m.pos), 25) < CL * SY / 2 ? -H * 0.16 : H * 0.16), Math.min(lo, hi), Math.max(lo, hi));
    const x0 = -84 + W / 2, x1 = w + 84 - W / 2, tx = x0 > x1 ? w / 2 : clamp(lerp(w / 2, this.PX(h.x, h.y), 0.8), x0, x1); if (snap) { this.cx = tx; this.cy = ty; return; } this.cx += (tx - this.cx) * 0.06; this.cy += (ty - this.cy) * 0.055;
  }
  /* turn the picture: 0 is the side of the court */
  turnTo(v) { if (this.v === v) return false; this.v = v; if (v && !this.V) this.makeV(); this.parts = []; this.pops = []; this.trail = []; this.flash = []; this.bo = null; this.held = null; return true; }
  /* point the camera at a spot in the world, for replays */
  look(x, y, snap) {
    const minX = -92 + this.W / 2, maxX = CL * SX + 92 - this.W / 2, lo = -62 + this.H / 2, hi = CW * SY + 30 - this.H / 2, tx = minX > maxX ? 47 * SX : clamp(x, minX, maxX), ty = lo > hi ? (lo + hi) / 2 : clamp(y, lo, hi);
    if (snap) { this.cx = tx; this.cy = ty; } else { this.cx += (tx - this.cx) * 0.09; this.cy += (ty - this.cy) * 0.09; }
  }
  /* head and shoulders of somebody on the floor, in what they are wearing */
  bust(p, i) { const D = dress(p, this.kits[i], this.fits[p.id]); return Art.bust(D.kit, D.look); }
  addPop(e) { if (e.cls === 'score') this.pops = this.pops.filter(p => p.cls !== 'score'); this.pops = this.pops.filter(p => p.cls === 'score' || Math.abs(p.x - e.x) > 8 || p.t > 0.5); this.pops.push({ text: e.text, x: e.x, y: e.y, z: e.z, cls: e.cls, team: e.team, t: 0 }); }
  part(x, y, z, vx, vy, vz, life, c, o = {}) { if (this.parts.length < 260) this.parts.push({ x, y, z, vx, vy, vz, t: 0, life, c, s: o.s || 1, g: o.g ?? 60, k: o.k || 0 }); }

  /* ---------- one frame ---------- */
  draw(m, dt, hud) {
    if (!this.bg) return; this.t += dt; const B = this.b, W = this.W, H = this.H, b = m.b; let sx = 0, sy = 0;
    this.shake = Math.max(0, this.shake - dt * 9); if (this.shake > 0.2) { sx = Math.round((Math.random() - 0.5) * this.shake * 2); sy = Math.round((Math.random() - 0.5) * this.shake * 2); }
    const ox = (this.ox = Math.round(this.cx - W / 2) + sx), oy = (this.oy = Math.round(this.cy - H / 2) + sy);
    // floor
    const V = this.v ? this.V : null, bg = (V ? V.bg : this.bg).px, WW1 = V ? V.bg.w : WW, WH1 = V ? V.bg.h : WH, gx = ox + (V ? V.x : WX), gy = oy + WT, void_ = Art.pack(12, 10, 28); this.cw = (V ? CW : CL) * SX; this.ch = V ? CL * SY : CW * SY;
    for (let y = 0; y < H; y++) { const wy = gy + y; if (wy < 0 || wy >= WH1) { B.px.fill(void_, y * W, y * W + W); continue; } const x0 = Math.max(0, -gx), x1 = Math.min(W, WW1 - gx); if (x0 > 0) B.px.fill(void_, y * W, y * W + x0); if (x1 < W) B.px.fill(void_, y * W + x1, y * W + W); if (x1 > x0) B.px.set(bg.subarray(wy * WW1 + gx + x0, wy * WW1 + gx + x1), y * W + x0); }
    if (!this.yard || this.yard === 'gym') this.shine(); else this.yardLife(dt);
    this.crowd = Math.max(this.stage || this.rival ? 0.2 : 0.05, this.crowd - dt * 0.22);
    if (this.yard) for (const f of this.fans) this.gang(f, dt); else { for (const f of V ? V.fans : this.fans) this.fan(f, dt); if (V) this.sidelineV(m, dt); else this.sideline(m, dt); }
    // everyone on the floor, back to front
    const S = [], step = dt > 0;
    const gone = this.gone(m); for (const e of gone ? [] : m.P) { const q = m.clip ? e.q : (e.q = this.pose(m, e, dt)); S.push([q.sy ?? this.near(e.x, e.y), () => this.player(m, e, q, hud), e, q]); }
    if (m.ph === 'tip') S.push([V ? 46 : 25.01, () => this.tipRef(m)]);
    for (const c of V ? V.cams : this.cams) S.push([c.y / SY, () => B.blit(c.a.frame('film', Math.floor(this.t * 1.3 + c.y) % 2, c.d), c.x - ox, c.y - oy)]);
    if (m.deco) m.deco(this, S, dt);
    if (!this.yard || this.yard === 'gym' || this.wx === 'rain') for (const q of S) if (q[2]) this.reflect(q[2], q[3]);
    for (const q of m.balls || []) if (hyp(q.x - HOOPX[1], q.y - 25) < 1.3 && q.z < 10.7 && q.z > 6.6 && (q.k === 'dead' || (q.shot && q.shot.make))) this.nb = q; else S.push([q.z > 9.4 && Math.abs(q.x - HOOPX[1]) < 5 ? Math.max(q.y, 25.2) : q.y, () => { const p = this.ballXY(q, 1), k = clamp(1 - q.z / 26, 0.4, 1); B.ellipse(this.PX(q.x, q.y) - ox, this.PY(q.x, q.y) - oy, 4 * k, 2.2 * k, Art.pack(18, 8, 30), 0.5 * k + 0.05); B.blit(this.balls[Math.floor(this.t * 15) & 7], p[0] - ox, p[1] - oy + 3); }]);
    const near = [0, 1].map(s => !b.h && hyp(b.x - HOOPX[s], b.y - 25) < 1.3 && b.z < 10.7 && b.z > 6.6 && (b.k === 'dead' || (b.shot && b.shot.make)));
    const nb = this.nb; this.nb = null; const HK = [0, 1].map(s => this.near(HOOPX[s], 25)); for (const s of [0, 1]) S.push([HK[s], () => { const q = s && !near[s] ? nb : null; this.drawHoop(m, s, near[s] || !!q, q); }]);
    this.shadows(m, S);
    if (!b.h && !m.brk && !near[0] && !near[1] && !(b.k === 'dead' && m.ph === 'ft')) { const high = b.z > 9.4 && Math.min(Math.abs(b.x - HOOPX[0]), Math.abs(b.x - HOOPX[1])) < 5, k = b.x > 47 ? 1 : 0, by = this.near(b.x, b.y); S.push([high ? (V && HK[k] > 47 ? Math.min(by, HK[k] - 0.2) : Math.max(by, HK[k] + 0.2)) : by, () => this.ball(m)]); }
    this.markers(m, hud);
    S.sort((p, q) => p[0] - q[0]); for (const s of S) s[1]();
    if (step) { this.ballTrail(m, dt); }
    this.particles(dt);
    for (const f of V ? V.low : this.low) this.fan(f, dt);
    if (this.show) this.lights();
    this.flashes(dt);
    if (this.yard && this.yard !== 'gym') { this.grade(); this.weather(dt); }
    if (this.burst) this.streaks(m);
    if (hud) this.overlay(m);
    this.drawPops(dt);
    for (const s of [0, 1]) { this.net[s] += dt; this.rimT[s] += dt; this.shk[s].t += dt; }
    this.g.putImageData(this.im, 0, 0);
  }

  /* house lights down, spotlights up. Each spot is a pool on the floor and a beam coming down to it */
  lights() {
    const S = this.show, d = S.dark; if (!(d > 0.01)) return; const W = this.W, H = this.H, P = this.b.px, L = S.spots.map(s => { const c = Art.rgb(s.c || '#ffffff'); return { x: s.x - this.ox, y: s.y - this.oy, rx: s.r, ry: s.r * 0.52, k: s.soft ? 0.55 : 1, c, up: s.y - this.oy + 10 }; });
    for (let y = 0; y < H; y++) {
      const A = []; for (const s of L) { const dy = (y - s.y) / s.ry, h = s.y - y; let w = 0, m = 0; if (Math.abs(dy) < 1) { w = Math.sqrt(1 - dy * dy) * s.rx; m = 1; } if (h > 0 && h < 190) { const b = s.rx * (0.94 - h / 190 * 0.62); if (b > w) { w = b; m = 2; } } if (w > 0) A.push([s, w, m, dy, 1 - h / 210]); }
      let q = y * W; for (let x = 0; x < W; x++, q++) {
        let k = 1 - d, r = 0, g = 0, b = 0; for (const [s, w, m, dy, f] of A) { const u = Math.abs(x - s.x); if (u > w) continue; const dx = u / s.rx, i = 1 - dx * dx - dy * dy, on = i > 0 ? (i > 0.5 ? 1 : i > 0.2 ? 0.86 : 0.68) : 0, bm = m === 2 ? (u > w * 0.8 ? 0.3 : 0.5) * Math.max(0, f) : 0, a = Math.max(on, bm) * s.k; k += d * a; const e = (on * 13 + bm * 26) * d * s.k / 255; r += s.c[0] * e; g += s.c[1] * e; b += s.c[2] * e; }
        if (k > 1) k = 1; const c = P[q]; P[q] = (255 << 24 | Math.min(255, (c >> 16 & 255) * Math.min(1, k + 0.07 * d) + b) << 16 | Math.min(255, (c >> 8 & 255) * k + g) << 8 | Math.min(255, (c & 255) * k + r)) >>> 0;
      }
    }
  }
  fan(f, dt) {
    const x = f.x - this.ox, y = f.y - this.oy; if (x < -20 || x > this.W + 20 || y < -4 || y > this.H + 50) return;
    const c = this.crowd, hot = c > f.th; if (hot) f.up = Math.min(1, f.up + dt * 4); else f.up = Math.max(0, f.up - dt * 1.6);
    let a = 'sit', k = Math.floor(this.t * 0.7 * f.sp + f.ph) % 3, z = 0;
    if (f.up > 0.3) { const big = c > 0.72 && f.th < 0.6, q = this.t * f.sp; if (big) { a = 'jumpjoy'; k = 1 + Math.floor(q * 8 + f.ph) % 3; z = Math.abs(Math.sin(q * 7 + f.ph)) * 5; } else if ((f.ph * 7 | 0) % 2) { a = 'sitcheer'; k = Math.floor(q * 7 + f.ph) % 2; } else { a = 'sitclap'; k = Math.floor(q * 8 + f.ph) % 2; } }
    if (f.d === 4) { this.b.blit(f.a.frame(a, k, 4), x, y - z); this.b.blit(this.chair[2], x, y); } else this.b.blit(f.a.frame(a, k, f.d), x, y - z);
    if (f.it && (hot || f.it.k !== 'towel' || (f.ph * 5 | 0) % 3 === 0)) this.carry(f, x, y - z, hot);
    if (dt > 0 && this.flash.length < 14 && Math.random() < 0.00016 + Math.max(0, c - 0.45) * 0.004) this.flash.push({ x: f.x + rint(-3, 3), y: f.y - rint(14, 22), t: 0 });
  }
  /* a sign, a foam finger or a towel, held over a fan's head */
  carry(f, x, y, hot) {
    const B = this.b, t = this.t * f.sp + f.ph, i = f.it; x = Math.round(x);
    if (i.k === 'sign') { const s = i.s, w = s.w, up = Math.round(hot ? 4 + Math.abs(Math.sin(t * 6)) * 3 : 0), Y = Math.round(y) - 38 - up, X = x - (w >> 1) + (hot ? Math.round(Math.sin(t * 5)) : 0); B.rect(X - 1, Y - 1, w + 2, 13, Art.INK); B.rect(X, Y, w, 11, s.bg); B.text(s.t, X + 3, Y + 2, s.ink); return; }
    if (i.k === 'foam') { const sw = Math.round(Math.sin(t * (hot ? 9 : 2)) * (hot ? 2 : 1)), X = x + 6 + sw, Y = Math.round(y) - 27 - (hot ? 6 : 0), [c, d] = i.c; B.rect(X - 1, Y - 1, 9, 10, Art.INK); B.rect(X + 1, Y - 9, 4, 9, Art.INK); B.rect(X, Y, 7, 8, c); B.rect(X + 2, Y - 8, 2, 9, c); B.rect(X, Y + 6, 7, 2, d); B.rect(X + 4, Y + 1, 1, 3, d); return; }
    const k = Math.floor(t * (hot ? 13 : 5)) % 4, [c, d] = i.c, Y = Math.round(y) - 28; if (!hot && k > 1) return;
    [[[5, 0], [7, -2], [9, -4], [11, -4], [13, -3]], [[4, -2], [4, -5], [5, -7], [7, -9], [9, -9]], [[2, -2], [0, -5], [-2, -7], [-4, -8], [-6, -7]], [[4, -2], [5, -5], [4, -8], [6, -10], [5, -12]]][k].forEach(([a, b], n) => { B.rect(x + a, Y + b, 3, 3, n % 2 ? d : c); });
  }
  /* a polished floor: the arena lights slide across it as the camera moves, and players stand on their own reflections */
  shine() {
    const B = this.b, x0 = Math.max(0, -this.ox), y0 = Math.max(0, -this.oy), x1 = Math.min(this.W, this.cw - this.ox), y1 = Math.min(this.H, this.ch - this.oy), P = B.px;
    for (let i = 0; i < 7; i++) {
      const v = this.v, cx = v ? (i % 2 ? 84 : 208) + this.cx * 0.1 - this.ox : (i - 0.5) * 104 + this.cx * 0.42 - 60 - this.ox, cy = v ? (i - 0.5) * 66 + this.cy * 0.42 - 40 - this.oy : (i % 2 ? 62 : 128) + this.cy * 0.16 - this.oy, rx = 30, ry = 21;
      for (let y = Math.max(y0, Math.ceil(cy - ry)); y < Math.min(y1, cy + ry); y++) { const v = (y - cy) / ry, w = Math.sqrt(1 - v * v) * rx; for (let x = Math.max(x0, Math.ceil(cx - w)); x < Math.min(x1, cx + w); x++) { const u = (x - cx) / rx, d = 1 - u * u - v * v, k = d > 0.72 ? 30 : d > 0.42 ? 19 : 9; if (d < 0.14 && (x + y & 1)) continue; const q = y * this.W + x, c = P[q]; P[q] = (255 << 24 | Math.min(255, (c >> 16 & 255) + k * 0.8) << 16 | Math.min(255, (c >> 8 & 255) + k) << 8 | Math.min(255, (c & 255) + k)) >>> 0; } }
    }
  }
  reflect(e, q) { const s = this.actor(e).frame(q.a, q.f, q.d, q.fl, q.ball); if (this.wx === 'rain') { this.b.mirror(s, q.x - this.ox, q.gy - this.oy, q.gy - q.y, 0.3, 0, 0, this.W, this.H); return; } this.b.mirror(s, q.x - this.ox, q.gy - this.oy, q.gy - q.y, 0.24, -this.ox, -this.oy, this.cw - this.ox, this.ch - this.oy); }
  /* speed lines around a player while the play is frozen */
  streaks(m) {
    const S = this.burst, t = (performance.now() - S.t0) / 1000; if (t > S.d) { this.burst = null; return; } const B = this.b, x = S.e.q ? S.e.q.x - this.ox : this.W / 2, y = S.e.q ? S.e.q.y - this.oy - 20 : this.H / 2, n = 46, f = Math.floor(t * 18), cs = [Art.pack(255, 255, 255), Art.hex('#ffe14d'), Art.hex(S.c || '#ff9a2e')], a = Math.min(1, (S.d - t) / 0.16);
    for (let i = 0; i < n; i++) { const h = Math.sin((i + f * 7) * 91.7) * 0.5 + 0.5, an = (i + h) / n * 6.2832, r0 = 62 + h * 46 + (1 - a) * 90, c = Math.cos(an), s = Math.sin(an); for (let r = r0; r < 420; r += 1) { const px = Math.round(x + c * r), py = Math.round(y + s * r * 0.8); if (px < -4 || py < -4 || px > this.W + 4 || py > this.H + 4) break; const w = r > r0 + 70 ? 3 : r > r0 + 24 ? 2 : 1; B.rect(px, py, w, w, cs[i % 3]); } }
  }
  flashes(dt) {
    const w = Art.pack(255, 255, 255), v = Art.pack(190, 220, 255);
    for (const f of this.flash) { f.t += dt; const x = f.x - this.ox, y = f.y - this.oy, r = f.t < 0.04 ? 2 : f.t < 0.1 ? 4 : f.t < 0.15 ? 2 : 1; this.b.rect(x - r, y, r * 2 + 1, 1, v); this.b.rect(x, y - r, 1, r * 2 + 1, v); this.b.rect(x - 1, y - 1, 3, 3, w); }
    this.flash = this.flash.filter(f => f.t < 0.19);
  }
  /* at half-time both teams are in the locker room */
  gone(m) { return !!(this.empty && m.brk); }
  /* benches, coaches and officials */
  sideline(m, dt) {
    const B = this.b, ox = this.ox, oy = this.oy, t = this.t;
    for (const T of this.gone(m) ? [] : m.T) {
      const bench = T.all.filter(e => !T.on.includes(e)), joy = this.benchJoy && this.benchJoy.i === T.i && t - this.benchJoy.t < 2.2, over = m.over || (m.ph === 'wait' && m.q >= 4 && m.clock <= 0), won = over && T.score > m.T[1 - T.i].score;
      bench.slice(0, 7).forEach((e, i) => { const s = this.seats[T.i][T.i ? i : 6 - i], q = t * 7 + e.p.id; let a = 'sit', k = Math.floor(t * 0.6 + e.p.id * 1.7) % 3, z = 0; if (won || (joy && this.benchJoy.big && (e.p.id % 3))) { a = 'jumpjoy'; k = 1 + Math.floor(q) % 3; z = Math.abs(Math.sin(q * 0.8)) * 5; } else if (joy) { a = e.p.id % 2 ? 'sitcheer' : 'sitclap'; k = Math.floor(q) % 2; } B.blit(this.actor(e).frame(a, k, 0), s[0] - ox, s[1] - oy - z); });
      const cx = T.i ? 350 : 214, sad = this.benchJoy && this.benchJoy.i !== T.i && t - this.benchJoy.t < 1.6 && this.benchJoy.big, c = this.coach[T.i], w = m.brk ? 0 : Math.sin(t * 0.3 + T.i * 2) * 5, talk = m.brk && !(won || joy || sad);
      B.blit(talk ? c.frame(...(m.brk.t < 2.5 ? ['clap', Math.floor(t * 8) % 2] : ['intro', Math.floor(t * 3.2 + T.i * 1.6) % 4]), 0) : c.frame(won ? 'fist' : joy ? 'clap' : sad ? 'sad' : 'intro', won ? Math.floor(t * 8) % 5 : joy ? Math.floor(t * 8) % 2 : sad ? Math.floor(t * 3) % 3 : t * 0.4 % 1 < 0.75 ? 0 : 1 + Math.floor(t * 5) % 3, won || joy || sad ? 0 : T.i ? 7 : 1), cx + w - ox, -11 - oy);
    }
    const b = m.b, r = this.refs;
    r.forEach((o, i) => {
      const want = i ? clamp(b.x + (m.pos != null ? m.dir(m.pos) : 1) * 16, 5, 89) : clamp(b.x - (m.pos != null ? m.dir(m.pos) : 1) * 9, 24, 70), dx = want - o.x, v = clamp(dx * 1.4, -17, 17); if (Math.abs(dx) > 40 || !dt) { if (dt) o.x = want; } else o.x += v * dt; const mv = Math.abs(v) > 2.6; o.ph += Math.abs(v) * dt * 0.95;
      const up = m.ph === 'live' && b.k === 'shot' && b.shot && b.shot.val === 3, a = mv && !up ? (Math.abs(v) > 12 ? 'sprint' : 'run') : up ? 'refup' : this.refT > t ? 'ref3' : 'idle', k = a === 'run' || a === 'sprint' ? Math.floor(o.ph * 1.15) % 8 : Math.floor(t * 4) % (a === 'idle' ? 4 : 2), d = a === 'run' || a === 'sprint' ? (v > 0 ? 2 : 6) : i ? 4 : 0;
      if (i) return; B.ellipse(this.PX(o.x, o.y) - ox, this.PY(o.x, o.y) - oy, 7, 3, Art.pack(10, 6, 24), 0.4); B.blit(o.a.frame(a, k, d), this.PX(o.x, o.y) - ox, this.PY(o.x, o.y) - oy);
    });
  }
  tipRef(m) { const r = this.refs[1], x = this.PX(47, 21.4) - this.ox, y = this.PY(47, 21.4) - this.oy; this.b.blit(r.a.frame('refup', Math.floor(this.t * 4) % 2, 0), x, y); }

  /* the glass shakes, the ring bends down at the front and springs back, and the net is string you can see through */
  drawHoop(m, s, inside, nb) {
    if (this.v) { this.drawHoopV(m, s, inside, nb); return; }
    const B = this.b, x = Math.round(this.PX(HOOPX[s], 25) - this.ox), y = Math.round(25 * SY - this.oy), hang = m.P.some(e => e.st === 'hang' && m.hx(e.team) === HOOPX[s]), K = this.shk[s], rt = this.rimT[s];
    const wob = Math.sin(K.t * 46) * K.a * Math.exp(-K.t * 4.4), jx = Math.round(wob), jy = hang ? 1 : Math.round(Math.abs(wob) * 0.4), out = s ? -1 : 1;
    const bend = hang ? 3.2 + Math.sin(this.t * 24) * 0.5 : K.t < 1.6 ? Math.cos(K.t * 30) * K.a * 1.1 * Math.exp(-K.t * 4) : rt < 0.3 ? Math.sin(rt * 60) * 0.9 * (1 - rt / 0.3) : 0;
    const lit = !m.demo && (m.clock <= 0 || m.sc <= 0) && (m.ph === 'live' ? m.clock <= 0 : m.pt < 1.6 && !m.brk), H = (lit ? this.hoopLit : this.hoop)[s];
    B.blit(H[1], x, y); B.blit(H[0], x + jx, y + jy);
    const cx = x + jx - 0.5, cy = y - 45 + jy, ring = (a0, a1) => { const n = 34, P = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, u = Math.cos(a), px = Math.round(cx + u * 6.6), py = Math.round(cy + Math.sin(a) * 3.5 + bend * (u * out + 1) / 2 * (0.5 + 0.5 * Math.max(0, u * out))); P.push([px, py, Math.sin(a)]); } for (const [a, b] of P) B.rect(a - 1, b - 1, 3, 4, Art.INK); return P; };
    const paint = P => { for (const [a, b, q] of P) { B.set(a, b, q > 0 ? RIMC[0] : RIMC[1]); B.set(a, b + 1, q > 0 ? RIMC[1] : RIMC[2]); } };
    const N = this.netShape(s, inside, hang, cx, cy, bend, out);
    const nc = this.yard && this.yard !== 'gym' && this.net1 === 'chain' ? this.netc || (this.netc = {}) : null; if (nc && nc.k !== this.yard) { nc.k = this.yard; nc.c = YARDS[this.yard].chain.map(Art.hex); } const NC = nc ? nc.c : NETC;
    this.chn = nc ? NC : null; this.strings(N, Math.PI, Math.PI * 2, NC[1], 0.2); const b = ring(Math.PI, Math.PI * 2); paint(b); if (inside) this.ball(m, nb); this.strings(N, 0, Math.PI, NC[0], 0.42); paint(ring(0, Math.PI));
  }
  /* the same hoops from behind the play: one faces you, the other stands with its back to you and you look through the glass */
  drawHoopV(m, s, inside, nb) {
    const V = this.V, B = this.b, x = Math.round(this.PX(HOOPX[s], 25) - this.ox), y = Math.round(this.PY(HOOPX[s], 25) - this.oy), far = y + this.oy < this.ch / 2, hang = m.P.some(e => e.st === 'hang' && m.hx(e.team) === HOOPX[s]), K = this.shk[s], rt = this.rimT[s], wob = Math.sin(K.t * 46) * K.a * Math.exp(-K.t * 4.4), jx = Math.round(wob), jy = hang ? 1 : Math.round(Math.abs(wob) * 0.4);
    const bend = hang ? 2.4 + Math.sin(this.t * 24) * 0.5 : K.t < 1.6 ? Math.cos(K.t * 30) * K.a * 0.9 * Math.exp(-K.t * 4) : rt < 0.3 ? Math.sin(rt * 60) * 0.8 * (1 - rt / 0.3) : 0, lit = !m.demo && (m.clock <= 0 || m.sc <= 0) && (m.ph === 'live' ? m.clock <= 0 : m.pt < 1.6 && !m.brk), H = V.hoop[lit ? 1 : 0], f = far ? 1 : -1;
    const cx = x + jx, cy = y - 45 + jy, ring = (a0, a1) => { const P = []; for (let i = 0; i <= 34; i++) { const a = a0 + (a1 - a0) * i / 34, u = Math.sin(a); P.push([Math.round(cx + Math.cos(a) * 6.6), Math.round(cy + u * 3.5 + bend * Math.max(0, u * f)), u]); } for (const [a, b] of P) B.rect(a - 1, b - 1, 3, 4, Art.INK); return P; }, paint = P => { for (const [a, b, q] of P) { B.set(a, b, q > 0 ? RIMC[0] : RIMC[1]); B.set(a, b + 1, q > 0 ? RIMC[1] : RIMC[2]); } };
    if (far) B.blit(H.f, x + jx, y); const N = this.netShape(s, inside, hang, cx, cy, bend * 0.5, 0); this.chn = null; this.strings(N, Math.PI, Math.PI * 2, NETC[1], 0.2); const b = ring(Math.PI, Math.PI * 2); paint(b); if (inside) this.ball(m, nb); this.strings(N, 0, Math.PI, NETC[0], 0.42); paint(ring(0, Math.PI));
    if (!far) { const c = Art.hex('#dcecfa'), g = H.g; for (let i = 0; i < g.length; i += 2) B.blend(x + jx + g[i], y + g[i + 1], c, (g[i] + g[i + 1] * 2 + 400) % 34 < 5 ? 0.34 : 0.16); B.blit(H.n, x + jx, y); }
  }
  /* four rings of knots under the rim. A made shot pulls the net down, whips it up and open, then it swings to rest */
  netShape(s, inside, hang, cx, cy, bend, out) {
    const n = this.net[s], rt = this.rimT[s]; let len = 13.6, flare = 0, sway = 0, bulge = -1; const S = Math.max(0, n - 0.2), e = Math.exp(-S * 3.4);
    if (inside) { len = 15.4; bulge = clamp(n / 0.1, 0, 1) * 3; flare = 0.6; }
    else if (n < 0.2) { const k = n / 0.2; len = lerp(15.4, 7.6, k * k); flare = lerp(0.6, 4, k); bulge = k < 0.4 ? 3 : -1; }
    else if (n < 1.7) { len = 13.6 - 6 * Math.cos(S * 14) * e; flare = 4 * Math.cos(S * 12) * e; sway = Math.sin(S * 10) * 3 * e; }
    if (n > 0.5 && rt < 0.8) sway += Math.sin(rt * 22) * 1.3 * (1 - rt / 0.8); if (hang) { sway += Math.sin(this.t * 13) * 1.8; flare += 0.7; }
    if (this.yard && this.yard !== 'gym' && this.net1 === 'chain') { flare *= 0.55; sway *= 0.7; len = lerp(len, 13, 0.4) + 2; if (n > 0.2 && n < 1.1) sway += Math.sin(n * 70) * 0.9 * (1.1 - n); }      // steel is heavy: it drops back fast and rattles
    const K = this.shk[s]; if (K.t < 1.2 && !hang) sway += Math.sin(K.t * 17) * K.a * 0.9 * Math.exp(-K.t * 3);
    return [0, 1, 2, 3].map(r => { const k = r / 3, R = [6.4, 5.7, 4.9, 4.7][r] + flare * k * k + (bulge >= 0 ? 1.5 * Math.max(0, 1 - Math.abs(bulge - r)) : 0); return { x: cx + sway * k * k, y: cy + 0.8 + len * k, R, r: R * 0.5, bend: bend * (1 - k * 0.55), out }; });
  }
  strings(N, a0, a1, c, dark) {
    const B = this.b, M = 3, at = (r, i) => { const a = a0 + (a1 - a0) * (i + (r & 1 ? 0.5 : 0)) / M, o = N[r], u = Math.cos(a); return [o.x + u * o.R, o.y + Math.sin(a) * o.r + o.bend * (u * o.out + 1) / 2]; }, sh = Art.pack(20, 14, 40);
    const seg = (p, q) => { const x0 = Math.round(p[0]), y0 = Math.round(p[1]), x1 = Math.round(q[0]), y1 = Math.round(q[1]), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) L.push([Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)]); }, L = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i <= M; i++) { const o = r & 1, p = at(r, i); if (o && i === M) continue; for (const j of o ? [i, i + 1] : [i - 1, i]) if (j >= 0 && j <= M - (o ? 0 : 1)) seg(p, at(r + 1, j)); }
    for (const [x, y] of L) { B.blend(x + 1, y, sh, dark); B.blend(x, y + 1, sh, dark); } if (this.chn) { // steel links: every third pixel is the gap between two of them, and light runs along the chain
      const [a, b] = this.chn, f = a === c, s = Math.floor(this.t * 5), d = Art.hex(f ? '#4c5370' : '#343a54'), k = Art.pack(255, 255, 255), m = f ? a : b; L.forEach(([x, y], n) => { B.set(x, y, n % 3 === 2 ? d : (n + s) % 19 < 2 ? k : m); if (n % 3 === 0) B.set(x + 1, y, f ? b : d); }); return;
    }
    for (const [x, y] of L) B.set(x, y, c);
  }
  shadows(m, S) {
    const c = Art.pack(18, 8, 30), B = this.b;
    const cs = this.sunS; for (const s of [0, 1]) { const o = s ? 1 : -1, hx = this.PX(HOOPX[s], 25) - this.ox, hy = this.PY(HOOPX[s], 25) - this.oy; B.ellipse(hx, hy, 6, 3.2, c, 0.26); if (this.v) { const f = hy + this.oy < this.ch / 2 ? -1 : 1; for (let y = 0; y < 3; y++) for (let x = -11; x < 11; x++) B.blend(hx + x, hy + f * 5 + y, c, 0.26); continue; } if (cs) { B.cast(this.hoop[s][0], hx, hy, 0, cs[0], cs[1], c, 0.2); B.cast(this.hoop[s][1], hx, hy, 0, cs[0], cs[1], c, 0.2); } const bx = Math.round(this.PX(HOOPX[s], 25) + o * 7 - (o < 0 ? 4 : 0) - this.ox), by = Math.round(25 * SY - 11 - this.oy); for (let y = 0; y < 22; y++) for (let x = 0; x < 4; x++) B.blend(bx + x, by + y, c, 0.26); }
    for (const q of S) { const e = q[2]; if (!e) continue; if (cs) { const p = q[3]; B.cast(this.actor(e).frame(p.a, p.f, p.d, p.fl, p.ball), p.x - this.ox, p.gy - this.oy, Math.max(0, p.gy - p.y), cs[0], cs[1], c, 0.3); } const k = clamp(1 - (q[3].h || 0) / 46, 0.45, 1); B.ellipse(q[3].gx - this.ox, q[3].gy - this.oy, 8.6 * k, 4.2 * k, c, 0.42 * k + 0.06); }
    const b = m.b; if (!b.h && !m.brk && !(b.k === 'dead' && m.ph === 'ft')) { const k = clamp(1 - b.z / 26, 0.4, 1); B.ellipse(this.PX(b.x, b.y) - this.ox, this.PY(b.x, b.y) - this.oy, 4 * k, 2.2 * k, c, 0.5 * k + 0.05); }
  }
  ball(m, nb) {
    const b = nb || m.b, hot = b.shot && b.shot.by && b.shot.by.hot >= 3 && b.shot.kind !== 'ft', p = this.ballXY(b, nb); this.b.blit((hot ? this.fballs : this.balls)[Math.floor(this.t * (b.k === 'dead' ? 6 : 15)) & 7], p[0] - this.ox, p[1] - this.oy + 3);
  }
  ballXY(b, raw) { if (b.xy) return b.xy; let x = this.PX(b.x, b.y), y = this.PY(b.x, b.y) - b.z * SZ; const o = this.bo; if (o && !raw) { const k = clamp(1 - o.t / o.d, 0, 1); x += o.x * k; y += o.y * k; } return [x, y]; }
  ballTrail(m, dt) {
    const b = m.b; if (b.h) { this.bo = null; return; } if (this.bo) this.bo.t += dt;
    if (b.k === 'shot' && b.shot) { const [x, y] = this.ballXY(b), s = b.shot; if (s.by.hot >= 3 && s.kind !== 'ft') { for (let i = 0; i < 2; i++) this.part(x + rnd(-3, 3), y + rnd(-3, 3), 0, rnd(-8, 8), rnd(-14, 4), 0, rnd(0.25, 0.5), pick(['#ffd23a', '#ff8a1e', '#ff4a1a', '#fff2b0']), { g: 0, s: rint(1, 2) }); } else if (s.q === 'PERFECT') for (let i = 0; i < 2; i++) this.part(x + rnd(-2.5, 2.5), y + rnd(-2.5, 2.5), 0, rnd(-3, 3), 6, 0, rnd(0.25, 0.42), pick(['#aef7c0', '#ffffff', '#53e07a', '#2fc95c']), { g: 0, s: rint(1, 2) }); }
  }
  particles(dt) {
    for (const p of this.parts) { p.t += dt; p.vz -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0, p.z + p.vz * dt); if (p.k === 2 && p.z === 0) { p.vx = 0; p.vy = 0; } if (p.k === 1 && p.t > p.life * 0.5 && ((p.t * 30) & 1)) continue; const c = p.col || (p.col = Art.hex(p.c)), x = Math.round(p.x - this.ox), y = Math.round(p.y - p.z - this.oy); if (p.s === 3) { this.b.rect(x - 1, y, 3, 1, c); this.b.rect(x, y - 1, 1, 3, c); } else this.b.rect(x, y, p.s, p.s, c); }
    if (this.parts.length) this.parts = this.parts.filter(p => p.t < p.life);
  }
  confetti(c) { for (let i = 0; i < 90; i++) this.part(rnd(this.ox, this.ox + this.W), rnd(this.oy + 20, this.oy + this.H), rnd(60, 190), rnd(-8, 8), rnd(-3, 3), rnd(-30, -10), rnd(2, 4), pick(c), { g: 6, s: rint(1, 2), k: 2 }); }

  /* ---------- choosing the pose ---------- */
  actor(e) { let a = this.act.get(e.p.id); if (!a) this.act.set(e.p.id, (a = actorOf(e.p, this.kits[e.team], this.fits[e.p.id]))); return a; }
  turn(v, d, dt, fast) { if (v.d === d) { v.dt = 0; return; } v.dt += dt; const w = fast ? 0.018 : 0.036; while (v.dt >= w && v.d !== d) { v.dt -= w; const k = (d - v.d + 8) & 7; v.d = (v.d + (k <= 4 ? 1 : 7)) & 7; } }
  /* returns { a: animation, f: frame, d: direction, fl: mirrored, ball, x, y (feet on screen), gx, gy (shadow), h } */
  pose(m, e, dt) {
    const v = e.v || (e.v = { d: e.f > 0 ? 2 : 6, dt: 0, hand: 1, sa: null, rel: 0, lt: 9, ct: 9, jk: 'rebound', id: e.p.id, st: '', swap: 9 }), b = m.b, has = b.h === e, sp = hyp(e.vx, e.vy), hx = m.hx(e.team), dr = m.dir(e.team), lefty = v.id % 9 === 4, t = this.t + v.id * 0.37;
    const to = (x, y, fast) => this.turn(v, this.D8(x - e.x, y - e.y), dt, fast), cyc = Math.floor(e.ph * 1.15) & 7, F = (a, f, fl, ball) => { q.a = a; q.f = f; q.fl = !!fl; q.ball = !!ball; };
    const q = { a: 'idle', f: 0, fl: false, ball: false, gx: this.PX(e.x, e.y), gy: this.PY(e.x, e.y), h: e.z * SZ * 1.12 }; let ax = 0, ay = 0;
    if (v.st !== e.st) { // a new state begins
      if (e.st === 'shot') { const mv = e.sh.mv || ''; v.sa = mv === 'floater' || mv === 'hook' ? mv : e.sk === 'jump' ? ((e.vx * (hx - e.x) + e.vy * (25 - e.y)) / (m.dh(e) || 1) < -3 || mv === 'fade' || m.time - (e.stepT || -9) < 0.35 ? 'fade' : e.fm.k) : e.sk === 'lay' ? (mv === 'tip' || RUNNER.has(mv) ? mv : mv === 'drop' ? 'scoop' : 'layup') : 'dunk'; v.rel = 0; v.fl = e.sk === 'jump' ? lefty : (e.y - 25) * dr < (lefty ? 1.5 : -1.5);
        if (mv === 'euro') v.fl = e.sh.py * (hx - e.x) - e.sh.px * (25 - e.y) < 0;                                       // the first step goes to the side the path does
        if (mv === 'hook') { const h = this.D8(hx - e.x, 25 - e.y), n = k => Math.min(k & 7, 8 - (k & 7)); v.fl = n(h + 2) < n(h - 2) || (n(h + 2) === n(h - 2) && lefty); v.hd = (h + (v.fl ? 2 : 6)) & 7; } if (e.sk === 'dunk') { const g = m.nearDef(e).d; v.dk = e.sh.pb ? 'dunk2' : e.dkf ? e.dkf : g > 7 && e.p.r.fin > 72 && Math.random() < 0.55 ? 'windmill' : Math.random() < (e.p.ht > 81 ? 0.6 : 0.35) ? 'dunk2' : 'dunk1'; } }
      if (e.st === 'jump') { const h = b.h || (b.shot && b.shot.by); v.jk = e.chase ? 'chase' : m.ph !== 'tip' && h && h.team !== e.team && hyp(h.x - e.x, h.y - e.y) < 9 && (b.h || (b.shot && b.shot.t < 0.3)) ? 'block' : 'rebound'; v.fl = Math.random() < 0.5; }
      if (e.st === 'oop') { v.sa = 'oop'; v.dk = 'oop'; v.fl = false; v.rel = 0; } if (e.st === 'dm') { v.mv = { cross: 'cross', legs: 'btl', behind: 'behind', step: 'stepback', spin: 'spin', hesi: 'hesi' }[e.dk]; v.mfl = v.hand < 0; }
      if (v.st === 'dm' && (v.mv === 'cross' || v.mv === 'btl' || v.mv === 'behind' || v.mv === 'spin')) { v.hand = -v.hand; v.swap = 0; }
      if (v.st === 'jump' && e.st === 'run') { v.lt = 0; } if (e.st === 'run' && v.sa) v.lt = 0; v.st = e.st;
    }
    v.lt += dt; v.ct += dt; v.swap += dt; if (has && !v.had) { v.ct = 0; v.hand = lefty ? -1 : 1; } v.had = has;
    const dunkFix = (k, a, f, hand) => { // put the hand on the rim, whatever the size of the player
      const A = this.actor(e), c = A.cell(a, f, q.fl ? (8 - v.d) & 7 : v.d); let px, py; if (hand) { px = A.info(c, 12) - ART_META.W / 2; py = A.info(c, 13) - (ART_META.H - ART_META.pad); } else { const n = A.ballAt(a, f, v.d, q.fl) || [0, -40]; px = n[0]; py = n[1]; return [this.PX(HOOPX[dr > 0 ? 1 : 0] - dr * 0.55, 25) - px, this.PY(hx, 25) - 10 * SZ - 5 - py]; } if (q.fl) px = -px; return [this.PX(HOOPX[dr > 0 ? 1 : 0] - dr * 0.95, 25) - px, this.PY(hx, 25) - 10 * SZ - py + 1]; }, hk = this.near(hx, 25), front = !this.v || hk < 47, KY = hk + (front ? 0.1 : -0.1);       // KY: just in front of the rim, or just behind the glass when it has its back to you
    switch (e.st) {
      case 'shot': {
        const s = e.sh; if (v.sa === 'hook') this.turn(v, v.hd, dt, true); else if (v.sa === 'reverse' && s.m > 0.5) to(s.tx + dr * 2, s.ty + (s.ty - s.y0) * 0.6, true); else if (!e.back) to(hx + (e.sk === 'dunk' ? dr * 2 : 0), 25, true);
        if (RUNNER.has(v.sa)) F(v.sa, Math.min(5, Math.floor(s.m / 0.92 * 6)), v.fl, has);
        else if (v.sa === 'tip') F('tip', Math.min(1, Math.floor(s.m * 2.4)), v.fl, has);
        else if (e.sk === 'jump') F(v.sa, Math.min(4, Math.floor(s.m / IDEAL.jump * 5)), v.fl, has);
        else if (e.sk === 'lay') F('layup', Math.min(3, Math.floor(s.m * 4.8)), v.fl, has);
        else { const u = clamp(e.t / s.dur, 0, 1); F(v.dk, s.pb ? Math.min(5, 3 + Math.floor(u * 3.2)) : Math.min(v.dk === 'windmill' ? 7 : 5, Math.floor(u * (v.dk === 'windmill' ? 8.6 : 6.4))), v.dk !== 'dunk2' && v.fl, has); if (e.spin === 0.5) v.d = (v.d + 4) & 7; const g = dunkFix(u, v.dk, v.dk === 'windmill' ? 7 : 5, false); if (e.spin === 0.5) v.d = (v.d + 4) & 7; const top = Math.max(1.6, 10.9 - m.reach(e) + e.z), w = Math.pow(u, 1.4); if (e.spin === 0.5 && u > 0.96) { v.d = (v.d + 4) & 7; e.spin = 0; e.back = 1; } if (e.spin) q.spin = Math.round(u * 8 * e.spin); v.off = [g[0] - this.PX(s.tx, s.ty), g[1] - (this.PY(s.tx, s.ty) - top * SZ * 1.12), top]; ax = v.off[0] * w; ay = v.off[1] * w - Math.sin(u * 3.14) * 5; q.sy = KY; }
        break;
      }
      case 'oop': { to(hx, 25, true); const s = e.sh; if (s.run && e.t < s.run) { F(e.t < 0.14 && s.glass ? 'pass' : 'sprint', e.t < 0.14 && s.glass ? 3 : Math.floor(e.t * 14) & 7, false, false); break; } const u = clamp((e.t - (s.run || 0)) / (s.dur - (s.run || 0)), 0, 1); F('oop', Math.min(3, Math.floor(u * 4)), false, has); const g = dunkFix(u, 'oop', 3, false), w = u * u; v.off = [g[0] - this.PX(s.tx, s.ty), g[1] - 4 - (this.PY(s.tx, s.ty) - s.h * SZ * 1.12), s.h]; ax = v.off[0] * w; ay = v.off[1] * w; q.sy = KY; break; }
      case 'hang': {
        const two = v.dk !== 'dunk1' && v.dk !== 'windmill', n = v.dk === 'windmill' ? 8 : v.dk === 'oop' ? 5 : 6; q.sy = KY; q.fl = !two && v.fl;
        if (e.t < 0.09) { F(v.dk, n, q.fl, false); if (v.off) { ax = v.off[0]; ay = v.off[1] + 2; } } else { const f = Math.floor((e.t - 0.09) * 11) % 4, a = two ? 'hang2' : 'hang1'; F(a, f, q.fl, false); const g = dunkFix(1, a, f, true); ax = g[0] - this.PX(e.x, e.y); ay = g[1] - (this.PY(e.x, e.y) - e.z * SZ * 1.12) + 2; v.off = [ax, ay, e.z || 1]; } break;
      }
      case 'land': {
        e.back = 0; v.rel += dt; if (v.sa === 'layup') F('layup', Math.min(5, 4 + Math.floor(v.rel / 0.13)), v.fl, has); else if (RUNNER.has(v.sa)) F(v.sa, Math.min(7, 6 + Math.floor(v.rel / 0.11)), v.fl, has); else if (v.sa === 'tip') F('tip', Math.min(3, 2 + Math.floor(v.rel / 0.1)), v.fl, has); else if (v.sa === 'dunk' || v.sa === 'oop') { F('rebound', 4, false, false); if (v.off) { const w = clamp(e.z / v.off[2], 0, 1); ax = v.off[0] * w; ay = v.off[1] * w; } q.sy = front ? Math.max(this.near(e.x, e.y), KY) : Math.min(this.near(e.x, e.y), KY); } else if (v.sa) F(v.sa, Math.min(7, 5 + Math.floor(v.rel / 0.09)), v.fl, false); else F('rebound', 4, false, has); break;
      }
      case 'jump': {
        const h = b.h || b; if (!has) to(h.x, h.y, true); const vz = e.vz, up = e.t < 0.05 ? 0 : vz > 6 ? 1 : 2;
        if (v.jk === 'chase') { if (sp > 2) { this.turn(v, this.D8(e.vx, e.vy), dt, true); } const w = m.time - (e.swat || -9); F('chase', w < 0.16 ? 3 : w < 0.6 ? 4 : e.t < 0.05 ? 0 : e.t < 0.15 ? 1 : e.t < 0.36 ? 2 : e.t < 0.46 ? 3 : 4, v.fl, has); break; }
        if (v.jk === 'block') F('block', m.time - (e.swat || -9) < 0.25 ? 3 : vz < -7 ? 4 : up, v.fl, has); else F('rebound', has ? (vz > -7 ? 3 : 4) : vz < -9 ? 4 : up, false, has); break;
      }
      case 'dm': { const n = Art.actN(v.mv); if (e.dk === 'cross' || e.dk === 'hesi' || e.dk === 'legs' || e.dk === 'behind') to(e.x + (hx - e.x) + e.vx * 0.6, 25 + (e.y - 25) * 0.4 + e.vy * 0.4); else if (e.dk === 'step') to(hx, 25, true); else if (sp > 2) to(e.x + e.vx, e.y + e.vy); F(v.mv, Math.min(n - 1, Math.floor(e.t / 0.25 * n)), v.mfl, has); break; }
      case 'steal': { const h = b.h || b; to(h.x, h.y, true); F('steal', Math.min(3, Math.floor(e.t / 0.28 * 4)), v.id & 1, has); break; }
      case 'pass': { if (b.to) to(b.to.x, b.to.y, true); const far = b.T > 0.55 || e.oob; F(far ? 'passover' : 'pass', Math.min(far ? 3 : 4, 2 + Math.floor(e.t / 0.1)), false, false); break; }
      case 'fake': to(hx, 25, true); F(e.fm.k, [0, 1, 2, 2, 1][Math.min(4, Math.floor(e.t / 0.06))], lefty, has); break;
      case 'dive': { const mv = hyp(e.vx, e.vy) > 1; if (e.t < 0.08 || mv) to(e.x + e.vx, e.y + e.vy, true); F('dive', Math.min(7, Math.floor(e.t * 11)), false, has); break; }
      case 'stun': { const h = b.h || b; to(h.x, h.y, true); F('stumble', Math.min(3, Math.floor(e.t / 0.65 * 4)), v.id & 1, false); break; }
      case 'fall': { const h = b.h || b; if (e.t < 0.1) to(h.x, h.y, true); F('fall', e.t < 1.1 ? Math.min(5, Math.floor(e.t / 0.11)) : e.t < 1.24 ? 6 : 7, false, false); if (e.t > 0.55 && e.t < 1.1) q.f = 3 + Math.floor(e.t * 4) % 3; break; }
      default: this.stand(m, e, v, q, { has, sp, hx, dr, to, cyc, F, t, lefty, dt });
    }
    q.d = q.spin ? (v.d + q.spin) & 7 : v.d; q.x = this.PX(e.x, e.y) + ax; q.y = this.PY(e.x, e.y) - e.z * SZ * 1.12 + ay; if (ax || ay) { q.gx = q.x; q.h = this.PY(e.x, e.y) - q.y; } if (q.up) { q.y -= q.up; q.h = q.up; }
    return q;
  }
  /* on the ground and free to move */
  stand(m, e, v, q, o) {
    const { has, sp, hx, dr, to, cyc, F, t, lefty, dt } = o, b = m.b, idle = Math.floor(t * 5) & 3, mvx = e.x + e.vx, mvy = e.y + e.vy, live = m.ph === 'live' || m.ph === 'inb';
    if (v.sa && v.lt < 0.2 && sp < 5) { const s = v.sa; if (JFORM.has(s) || RUNNER.has(s)) return F(s, v.lt < 0.1 ? 8 : 9, v.fl, has); if (s === 'tip') return F('tip', 4, v.fl, has); if (s === 'layup') return F('layup', v.lt < 0.1 ? 6 : 7, v.fl, has); return F('rebound', 5, false, has); }
    if (v.lt > 0.2) v.sa = null;
    if (e.tnt && sp < 5) { const C = CELEBS[celOf(e.p)], k = e.tnt.k === 'mine' ? C.a : e.tnt.k, n = Art.actN(k), o = m.nearDef(e).e; if (e.tnt.k === 'mine' || !o) this.turn(v, 0, dt, true); else { const d = this.D8(o.x - e.x, o.y - e.y); this.turn(v, d > 2 && d < 6 ? (d < 4 ? 1 : d > 4 ? 7 : 0) : d, dt, true); } return F(k, Math.floor(e.tnt.t * (k === 'tired' ? 2 : 7)) % n, v.id & 1); }
    if (m.ph === 'ft' && m.ft) {
      const f = m.ft; if (f.e === e && sp < 3) { to(hx, 25, true); if (f.st === 'aim') return f.m > 0 ? F('ftshot', Math.min(4, Math.floor(f.m / IDEAL.ft * 5)), lefty, true) : F('hold', idle, lefty, true); const r = m.time - (e.shT || -9); if (r < 0.75) return F('ftshot', Math.min(9, 5 + Math.floor(r / 0.15)), lefty, false); return F('idle', idle); }
      if (sp < 1.5) { to(hx, 25); return e.team !== f.e.team || Math.abs(e.x - hx) < 12 ? F('ready', idle) : F('idle', idle); }
    }
    if (has) {
      const inb = m.ph === 'inb' && m.in && m.in.e === e; if (inb) { to(m.in.to.x, m.in.to.y); return F('hold', idle, false, true); }
      if (m.ph !== 'live') return F('hold', idle, lefty, true);
      if (v.ct < 0.13 && sp < 6) return F('catch', v.ct < 0.06 ? 1 : 2, false, true);
      if (v.lt < 0.24 && v.jk === 'rebound' && sp < 7) return F('rebound', 5, false, true);
      const ph = ((b.dp % 1) + 1) % 1, f = Math.floor(ph * 8); // keep the ball away from the nearest defender, changing hands on the bounce
      const n = m.nearDef(e); if (n.e && n.d < 7 && v.swap > 0.9 && f === 4) { const a = (v.d * Math.PI) / 4, rx = -Math.cos(a), ry = Math.sin(a), dv = this.V2(n.e.x - e.x, n.e.y - e.y), side = dv[0] * rx + dv[1] * ry; if (side * v.hand > 1.1) { v.hand = -v.hand; v.swap = 0; } }
      if (e.post) { // back to the basket, the ball on the far side
        to(e.x * 2 - hx, e.y * 2 - 25); return F('backdown', f, v.hand < 0, true); }
      if (sp < 2.4) { to(hx, 25); return F('drib', f, v.hand < 0, true); }
      to(mvx, mvy); return F(sp > 14.5 ? 'dribsprint' : 'dribrun', f, v.hand < 0, true);
    }
    if (m.ph === 'brk') { // in the huddle, eyes on the coach, hands in at the end
      if (sp >= 1.4) { to(mvx, mvy); return F(sp > 14 ? 'sprint' : 'run', cyc); } to(e.team ? 58.4 : 35.6, -3); if (m.brk.t < 2.5) return F('clap', Math.floor(t * 8) % 2); return e.en < 45 && v.id % 2 ? F('tired', Math.floor(t * 3) & 1) : F('idle', idle);
    }
    if (live && e.a.m === 'scr' && e.a.set && sp < 4) { const g = b.h && m.guardOf(b.h); if (g) to(g.x, g.y); return F('screen', idle, v.id & 1); }
    const tgt = b.h || b, D = m.pos !== null && e.team !== m.pos, run = () => { to(mvx, mvy); F(sp > 14 ? 'sprint' : 'run', cyc); };
    if (e.joy > 0 && sp < 4 && (m.ph === 'wait' || m.over)) {
      this.turn(v, 0, dt); const end = m.over || m.clock <= 0, C = CELEBS[celOf(e.p)], k = end ? ['jumpjoy', 'roar', 'flex', 'trophy', 'fist'][v.id % 5] : e.jt === 'and1' ? ((e.joy * 1.4 | 0) % 2 ? 'roar' : 'flex') : e.jt === 'tough' ? 'flex' : e.jt === 3 ? C.a : e.jt === 'dunk' ? C.d : ['fist', 'flex', 'fist'][v.id % 3], n = Art.actN(k);
      if (k === 'jumpjoy') q.h = 0; else if (e.jt === 'dunk' && C.hop && !end) { const u = clamp((1.4 - e.joy) / 0.42, 0, 1); q.up = Math.sin(u * 3.14) * 11; if (u >= 1 && !v.stomp) { v.stomp = this.t; for (let i = 0; i < 12; i++) this.part(q.gx + rnd(-5, 5), q.gy, 0, rnd(-46, 46), rnd(-8, 8), 0, rnd(0.2, 0.4), pick(['#f2dcc0', '#ffffff', '#d8bd98']), { g: 0, s: rint(1, 2) }); this.shake = Math.max(this.shake, 1.4); } } else v.stomp = 0;
      return F(k, Math.floor(t * (k === 'jumpjoy' ? 8 : k === 'tired' ? 1.6 : 6)) % n, v.id & 1);
    }
    if (b.k === 'pass' && b.to === e && sp < 9 && b.T - b.pt < 0.2) { to(b.x, b.y, true); return F('catch', 0); }
    if (D && live) {
      const h = b.h, near = h ? hyp(h.x - e.x, h.y - e.y) : 99;
      if (h && h.st === 'shot' && near < 6 && sp < 9) { to(h.x, h.y, true); return F('contest', Math.min(2, Math.floor(h.t / 0.08)), v.id & 1); }
      const fx = tgt.x - e.x, fy = tgt.y - e.y, L = hyp(fx, fy) || 1, along = sp > 0.5 ? (e.vx * fx + e.vy * fy) / L / sp : 0;
      if (sp < 1.4) { to(tgt.x, tgt.y); return near < 16 || L < 16 ? F('def', idle) : F('ready', idle); }
      if (sp < 11 && L < 18 && along < 0.75) { to(tgt.x, tgt.y); return F('slide', Math.floor(e.ph * 1.1) % 6); }
      return run();
    }
    if (sp >= 1.4) return run();
    if (live) { to(tgt.x, tgt.y); return F('ready', idle); }
    if (m.ph === 'tip') { to(47, 25); return F('ready', idle); }
    if ((m.over || (m.clock <= 0 && m.q >= 4)) && m.T[e.team].score < m.T[1 - e.team].score) { this.turn(v, 0, dt); return F('sad', Math.floor(t * 3) % 3); }
    if (e.en < 38) { this.turn(v, 1, dt); return F('tired', Math.floor(t * 3) & 1); }
    return F('idle', idle);
  }

  player(m, e, q, hud) {
    const A = this.actor(e), hot = e.hot >= 3, tk = e.tkT > 0, x = q.x - this.ox, y = q.y - this.oy, s = A.frame(q.a, q.f, q.d, q.fl, q.ball, tk ? 2 : hot && (this.t * 6 & 1));
    if (tk) { // a taking-over player glows and leaves a trace
      const k = 0.5 + 0.5 * Math.sin(this.t * 9), c = Art.hex(['#ffd23a', '#59e0ff'][e.team === 0 ? 0 : 1]); this.b.ellipse(q.gx - this.ox, q.gy - this.oy, 13 + k * 2, 6 + k, c, 0.28); this.b.ellipse(q.gx - this.ox, q.gy - this.oy, 9, 4, Art.pack(255, 255, 255), 0.2);
      if (hyp(e.vx, e.vy) > 9 || e.st === 'shot') { const [a, b] = this.V2(e.vx, e.vy); this.b.tint(s, x - a * 0.32, y - b * 0.22, c, 0.75, 0.24); this.b.tint(s, x - a * 0.18, y - b * 0.12, c, 0.6, 0.34); }
      if (Math.random() < 0.6) this.part(q.gx + rnd(-10, 10), q.gy + rnd(-3, 3), rnd(0, 6), 0, 0, rnd(26, 52), rnd(0.35, 0.7), pick(e.team === 0 ? ['#ffd23a', '#fff2b0', '#ff9a2e'] : ['#59e0ff', '#d6f7ff', '#5a9cff']), { g: 0, s: Math.random() < 0.25 ? 3 : rint(1, 2) });
    }
    if (m.T[e.team] && m.T[e.team].fire > 0 && !tk) this.heatOf(m, e, q, s, x, y);
    this.b.blit(s, x, y); if (e.tnt) this.talk(e, x, y);
    if (e.joy > 0 && !m.over && (e.jt === 3 || e.jt === 'dunk') && e.joy > 0.2) this.emote(CELEBS[celOf(e.p)].g, x, y - 47, 1.4 - e.joy);
    if (q.ball) { const p = A.ballAt(q.a, q.f, q.d, q.fl); if (p) this.held = [q.x + p[0], q.y + p[1]]; this.heldId = m.b.id; this.heldBy = e; }
    if (hot && Math.random() < 0.28) this.part(q.x + rnd(-8, 8), q.y - rnd(0, 34), 0, rnd(-3, 3), -rnd(8, 20), 0, rnd(0.3, 0.6), pick(['#ffe14d', '#ffb02e', '#ff7a1e', '#fffbe0']), { g: 0, s: Math.random() < 0.3 ? 3 : 1, k: 1 });
    if (e.en < 26 && Math.random() < 0.02) this.part(q.x + rnd(-6, 6), q.y - 24, 0, rnd(-8, 8), 10, 0, 0.4, '#a8e0ff', { g: 0, s: 1 });
    if (e.v.st === 'run' && hyp(e.vx, e.vy) > 15 && Math.random() < 0.035) this.part(q.gx, q.gy - 1, 0, -this.V2(e.vx, e.vy)[0], -4, 0, 0.25, '#f2dcc0', { g: 0 });
  }
  /* the whole team is on a run: embers at their heels and a warm edge when they move */
  heatOf(m, e, q, s, x, y) {
    const f = Math.min(1, m.T[e.team].fire / 3), [a, b] = this.V2(e.vx, e.vy); if (hyp(a, b) > 11) this.b.tint(s, x - a * 0.2, y - b * 0.13, Art.hex('#ff7a1e'), 0.8, 0.26 * f);
    this.b.ellipse(q.gx - this.ox, q.gy - this.oy, 9, 4.2, Art.hex('#ff8a1e'), (0.24 + 0.08 * Math.sin(this.t * 11 + e.p.id)) * f); if (Math.random() < 0.3 * f) this.part(q.gx + rnd(-7, 7), q.gy + rnd(-2, 2), rnd(0, 5), rnd(-4, 4), 0, rnd(20, 44), rnd(0.25, 0.5), pick(['#ffd23a', '#ff8a1e', '#ff4a1a']), { g: 0, s: rint(1, 2) });
  }
  /* what a player has to say about it, in a small speech bubble (or their own picture) */
  talk(e, x, y) {
    const T = e.tnt, top = { S: 40, M: 43, L: 47 }[buildOf(e.p)] + (Art.big ? 12 : 0), k = clamp(T.t / 0.12, 0, 1); if (T.k === 'mine') { this.emote(CELEBS[celOf(e.p)].g, x, y - top - 2, T.t); return; }
    const t = { shrug: 'EASY', wrist: 'ICE', shush: 'SHH!', wave: 'BYE BYE', hype: "LET'S GO!", small: 'TOO SMALL' }[T.k]; if (!t || k < 0.5) return; const w = Art.textW(t) + 7, X = clamp(Math.round(x + 6 - w * 0.3), 2, this.W - w - 2), Y = Math.max(2, Math.round(y - top - 14 - k * 3)), B = this.b, W1 = Art.hex('#ffffff');
    B.rect(X + 1, Y - 1, w - 2, 13, Art.INK); B.rect(X, Y, w, 11, Art.INK); B.rect(X + 1, Y, w - 2, 11, W1); for (let i = 0; i < 4; i++) { B.rect(Math.round(x + 2) - 1, Y + 11 + i, 6 - i, 1, Art.INK); B.rect(Math.round(x + 2), Y + 10 + i, 4 - i, 1, W1); } B.text(t, X + 4, Y + 2, Art.hex('#1c1624'));
  }
  /* the ball leaves from where the hand was drawn, then settles on its true path */
  freed(m) { const b = m.b; if (this.held && this.heldBy) { const x = this.PX(b.x, b.y), y = this.PY(b.x, b.y) - b.z * SZ; if (hyp(this.held[0] - x, this.held[1] - y) < 60) this.bo = { x: this.held[0] - x, y: this.held[1] - y, t: 0, d: 0.24 }; } this.held = null; this.heldBy = null; }

  /* ---------- markers and meters ---------- */
  ring(x, y, rx, ry, c) { const n = Math.ceil(rx * 7); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; this.b.set(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), c); } }
  markers(m, hud) {
    if (!hud) return; const k = 0.4 * Math.sin(this.t * 6);
    m.U.forEach((u, i) => {
      const e = u.ctl; if (!e) return; const c = Art.hex(PCOL[i]), x = this.PX(e.x, e.y) - this.ox, y = this.PY(e.x, e.y) - this.oy;
      this.ring(x, y, 11 + k, 5.4 + k / 2, Art.INK); this.ring(x, y, 10 + k, 4.8 + k / 2, c); this.ring(x, y, 9.3 + k, 4.4 + k / 2, c);
      if (m.b.h === e && this.aims[i] && m.ph === 'live') { const a = this.aims[i]; this.ring(this.PX(a.x, a.y) - this.ox, this.PY(a.x, a.y) - this.oy, 9.4, 4.5, Art.hex('#59e0d0')); }
    });
  }
  tri(x, y, c, up) { for (let i = 0; i < 4; i++) { const w = up ? i : 3 - i; this.b.rect(x - w - 1, y + i, w * 2 + 3, 1, Art.INK); } this.b.rect(x - 4, y - 1, 9, 1, Art.INK); for (let i = 0; i < 3; i++) { const w = up ? i : 2 - i; this.b.rect(x - w, y + i, w * 2 + 1, 1, c); } }
  overlay(m) { m.U.forEach((u, i) => { if (u.ctl) this.hudOf(m, u.ctl, i); }); }
  hudOf(m, e, i) {
    const B = this.b, W = this.W, H = this.H, y0 = Art.hex(PCOL[i]), aim = this.aims[i];
    const x = Math.round(this.PX(e.x, e.y) - this.ox), y = Math.round(this.PY(e.x, e.y) - e.z * SZ - this.oy), cx = clamp(x, 8, W - 8), cy = clamp(y, 40, H - 8), top = { S: 36, M: 39, L: 43 }[buildOf(e.p)];
    if (cx !== x || cy !== y) this.tri(cx, cy - 6, y0); else if (e.st !== 'shot' && e.st !== 'hang') this.tri(x, y - top - 6 + Math.round(Math.sin(this.t * 5)), y0);
    if (m.U.length > 1 && cx === x && cy === y && e.st !== 'shot') this.label('P' + (i + 1), x, y - top - 15 + Math.round(Math.sin(this.t * 5)), y0);
    if (m.b.h === e && aim && m.ph === 'live' && e.st !== 'shot') { const a = aim, ax = clamp(Math.round(this.PX(a.x, a.y) - this.ox), 8, W - 8), ay = Math.round(this.PY(a.x, a.y) - this.oy) - 46; this.tri(ax, clamp(ay, 6, H - 10), Art.hex('#59e0d0')); }
    // shot meter
    let mt = null; const s = e.sh, F = m.ft;
    if (e.st === 'shot' && s && s.user && !s.done && !s.tim) mt = this.mts[i] = { v: s.m, w: m.green(e), t: this.t, e, sh: s };
    else if (m.ph === 'ft' && F && F.e === e && F.st === 'aim') mt = this.mts[i] = { v: F.m, w: m.ftW(e), t: this.t, e, ft: F };
    else if (this.mts[i] && this.mts[i].e === e && this.t - this.mts[i].t < 0.6 && !(e.st === 'fake')) { mt = this.mts[i]; if (!mt.done) { mt.done = 1; if (mt.sh) { mt.v = mt.sh.m; mt.w = mt.sh.w ?? mt.w; } else if (mt.ft) { mt.v = mt.ft.m; mt.w = mt.ft.w ?? mt.w; } } }
    if (mt) this.meter(mt, x, y, e);
    // energy, under the feet
    if (e.en < 70 && e.z === 0) { B.rect(x - 9, y + 7, 19, 4, Art.INK); B.rect(x - 8, y + 8, Math.round(17 * e.en / 100), 2, Art.hex(e.en < 30 ? '#ff5a4d' : e.en < 50 ? '#ffb53a' : '#59e06e')); }
  }
  /* a curved bar that starts as a point at the hip and swells to a rounded top. It fills to the top, and the green is the very end */
  meter(mt, x, y, e) {
    const B = this.b, S = METER, up = { S: 0, M: 3, L: 6 }[buildOf(e.p)], fl = x + 13 + S.w > this.W - 3, bx = Math.round(fl ? x - 13 : x + 13), by = clamp(y - 2 - up, S.h + 4, this.H - 4), g0 = 1 - Math.max(mt.w, 0.045), v = clamp(mt.v, 0, 1), inG = mt.v >= 1 - mt.w - 1e-6 && mt.v <= 1.004, age = this.t - mt.t, late = mt.v > 1.004;
    if (mt.done && age > 0.42 && (age * 30 & 1)) return;
    const full = mt.done ? (inG ? (age * 16 & 1 && age < 0.3 ? MC.flash : MC.go2) : late ? MC.late : MC.early) : late ? MC.late : MC.fill, side = mt.done ? (inG ? MC.go : late ? MC.lateD : MC.earlyD) : late ? MC.lateD : MC.fillD;
    for (const [px, py] of S.edge) B.set(bx + (fl ? -px : px), by - py, inG && mt.done ? MC.glow : Art.INK);
    for (const [px, py, u, k] of S.body) { const on = u <= v, green = u >= g0; B.set(bx + (fl ? -px : px), by - py, on ? (green && !mt.done ? MC.go2 : k > 0.35 ? side : full) : green ? (k > 0.35 ? MC.goD : MC.go) : MC.back); }
    for (const [px, py] of S.rows[Math.min(S.rows.length - 1, Math.round(v * (S.rows.length - 1)))]) B.set(bx + (fl ? -px : px), by - py, inG ? MC.flash : MC.tip);
    if (mt.done && inG && age < 0.12) for (let n = 0; n < 5; n++) { const q = S.body[rint(0, S.body.length - 1)]; this.part(bx + (fl ? -q[0] : q[0]) + this.ox, by - q[1] + this.oy, 0, rnd(-30, 30), rnd(-40, 10), 0, rnd(0.2, 0.45), pick(['#8dffab', '#ffffff', '#2fc95c']), { g: 0, s: rint(1, 2) }); }
  }
  /* little pictures over a player's head after a big shot */
  emote(g, x, y, t) {
    const B = this.b, a = clamp(t / 0.14, 0, 1), Y = Math.round(y - a * 4 - Math.sin(t * 6)), X = Math.round(x), c = h => Art.hex(h);
    if (g === 'zzz') { for (let i = 0; i < 3; i++) { const k = (t * 1.3 + i / 3) % 1; if (t > i * 0.16) this.label('Z', X + 5 + i * 5 + k * 4, Y + 6 - i * 6 - Math.round(k * 5), c('#bfe6ff'), i === 2 ? 2 : 1); } return; }
    const M = EMOTE[g]; if (!M) return; const w = M.m[0].length, h = M.m.length, x0 = X - (w >> 1), y0 = Y - h + 6; M.m.forEach((r, j) => [...r].forEach((q, i) => { if (q !== '.') B.set(x0 + i, y0 + j, q === '#' ? Art.INK : c(M.c[q])); }));
  }
  label(t, x, y, c, k = 1, bold = true) { const o = { k, bold }, w = Art.textW(t, o), B = this.b, x0 = clamp(Math.round(x - w / 2), 3, this.W - w - 5); for (let a = -1; a < 2; a++) for (let d = -1; d < 2; d++) if (a || d) B.text(t, x0 + a * k, y + d * k, Art.INK, o); B.text(t, x0, y + k, Art.pack(20, 14, 26), o); B.text(t, x0, y, c, o); }
  drawPops(dt) {
    const C = { good: '#ffe14d', bad: '#ff6a5a', info: '#ffffff', hot: '#ff9a2e', score: '#ffffff' };
    for (const p of this.pops) {
      p.t += dt; const big = p.cls === 'score' || /!$/.test(p.text), x = this.PX(p.x, p.y) - this.ox, a = Math.min(1, p.t / 0.12), y = this.PY(p.x, p.y) - (p.z || 9) * SZ - this.oy - 10 - (1 - (1 - a) ** 2) * 6 - p.t * 5; if (p.t > 0.95 && ((p.t * 24) & 1)) continue;
      const col = p.cls === 'score' ? Art.hex(p.text === '+3' ? '#ffe14d' : '#ffffff') : p.cls === 'hot' ? (this.t * 10 & 1 ? Art.hex('#ffe14d') : Art.hex('#ff8a2e')) : p.text === 'PERFECT' ? Art.hex('#7dffa0') : Art.hex(C[p.cls] || '#ffffff');
      this.label(p.text, x, Math.max(24, Math.round(y)), col, big || p.text === 'PERFECT' ? 2 : 1);
    }
    this.pops = this.pops.filter(p => p.t < 1.25);
  }

  /* things the match says have happened */
  event(e, m) {
    if (e.k === 'swish') { this.net[e.side] = 0; if (e.clean || e.sure) for (let i = 0; i < (e.sure ? 16 : 9); i++) this.part(this.PX(HOOPX[e.side], 25) + rnd(-5, 5), this.PY(HOOPX[e.side], 25) - rnd(30, 36), 0, rnd(-34, 34), rnd(-52, 6), 0, rnd(0.18, 0.4), pick(['#ffffff', '#ffffff', '#d6ecff']), { g: 0 }); const T = m.T[e.side === (m.dir(0) > 0 ? 1 : 0) ? 0 : 1]; this.benchJoy = { i: T.i, t: this.t, big: e.dunk || e.v3 }; if (e.v3) this.refT = this.t + 1.1; }
    else if (e.k === 'rim' || e.k === 'board') this.rimT[m.b.x > 47 ? 1 : 0] = 0;
    else if (e.k === 'takeover') { const q = e.e.q; if (q) for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28; this.part(q.gx, q.gy, 4, Math.cos(a) * 120, Math.sin(a) * 62, rnd(0, 30), rnd(0.3, 0.6), pick(['#ffd23a', '#ffffff', '#ff9a2e']), { g: 0, s: rint(1, 2) }); } }
    else if (e.k === 'dive') { const q = e.e.q; if (q) for (let i = 0; i < 9; i++) this.part(q.gx + rnd(-6, 6), q.gy, 0, rnd(-40, 40), rnd(-10, 10), 0, rnd(0.2, 0.4), pick(this.wx === 'rain' ? ['#cfe4ff', '#ffffff'] : ['#f2dcc0', '#ffffff', '#d8bd98']), { g: 0, s: rint(1, 2) }); }
    else if (e.k === 'run') { this.shake = Math.max(this.shake, 1.6); for (const o of m.T[e.team].on) if (o.q) for (let i = 0; i < 16; i++) this.part(o.q.gx, o.q.gy, 3, rnd(-60, 60), rnd(-26, 26), rnd(10, 60), rnd(0.3, 0.6), pick(['#ffd23a', '#ff8a1e', '#ff4a1a']), { g: 0, s: rint(1, 2) }); }
    else if (e.k === 'dunk') { const s = e.side ?? (m.b.x > 47 ? 1 : 0); this.shk[s] = { t: 0, a: e.make === false ? 1.4 : e.big ? 3 : 1.7 }; for (let i = 0; i < (e.big ? 34 : 16); i++) this.part(this.PX(HOOPX[s], 25), this.PY(HOOPX[s], 25) - 44, 0, rnd(-70, 70), rnd(-50, 40), 0, rnd(0.2, 0.45), pick(['#ffffff', '#ffe14d', '#ffb02e']), { g: 0, s: rint(1, 2) }); }
    else if (e.k === 'block') for (let i = 0; i < 12; i++) this.part(this.PX(m.b.x, m.b.y), this.PY(m.b.x, m.b.y) - m.b.z * SZ, 0, rnd(-60, 60), rnd(-60, 60), 0, rnd(0.15, 0.35), pick(['#ffffff', '#8fe0ff']), { g: 0, s: rint(1, 2) });
  }
}

/* a strip of hardwood with real players on it, for the menus */
function drawStrip(cv, list, T, t, k) {
  const w = Math.max(60, Math.round(cv.clientWidth / k)), h = Math.max(30, Math.round(cv.clientHeight / k)); if (cv.width !== w || cv.height !== h || !cv._b) { cv.width = w; cv.height = h; cv._g = cv.getContext('2d'); cv._im = cv._g.createImageData(w, h); cv._b = new Art.Buf(1, 1); Object.assign(cv._b, { w, h, px: new Uint32Array(cv._im.data.buffer) }); cv._a = null; }
  const B = cv._b, nba = real(T), W = nba ? WOOD[FLOOR[T.logo].wood] : WOODS[T.id % WOODS.length], fl = h - 22, c1 = Art.lum(T.c1) < 0.13 ? Art.mixh(T.c1, '#ffffff', 0.12) : T.c1; if (!cv._a || cv._k !== list.map(p => p.id + JSON.stringify(p.look) + p.n).join() + T.c1 + T.c2 + T.logo + T.kit) { cv._k = list.map(p => p.id + JSON.stringify(p.look) + p.n).join() + T.c1 + T.c2 + T.logo + T.kit; const kit = kitsFor(T, T)[0]; cv._a = list.map(p => actorOf(p, kit)); }
  B.px.fill(Art.hex(Art.mixh(c1, '#0c0a1c', 0.35))); const lc = Art.hex(Art.mixh(c1, '#0c0a1c', 0.2)), em = Logos.has(T.logo) && Logos.get(T.logo, 110), g = em ? { w: 110, a: em.px } : logoGrid(T.logo, 3); if (em) { const mid = w >> 1; for (let y = 0; y < fl; y++) for (let x = 0; x < 110; x++) { const v = em.px[clamp(y + (110 - fl >> 1), 0, 109) * 110 + x]; if (v) B.blend(x + mid - 55, y, v, 0.3); } } else for (let y = 0; y < h; y++) for (let x = 0; x < g.w; x++) if (g.a[clamp(y + (g.w - fl >> 1), 0, g.w - 1) * g.w + x]) { B.set(x + (w - g.w >> 1), y, lc); }
  B.rect(0, fl, w, 1, Art.INK); for (let y = fl + 1; y < h; y++) B.rect(0, y, w, 1, Art.hex((y - fl) % 5 === 0 ? W.s : (y - fl) % 10 < 5 ? W.a : W.b)); B.rect(0, h - 5, w, 2, Art.hex('#fbf6ee'));
  const n = list.length, gap = Math.min(46, Math.floor((w - 20) / n));
  list.forEach((p, i) => { const x = Math.round(w / 2 + (i - (n - 1) / 2) * gap), y = fl + 11 + (i % 2) * 3, a = cv._a[i], q = t + i * 0.7, me = i === (n > 1 ? Math.floor(t / 2.6) % n : 0), an = me ? (n > 1 ? 'drib' : ['drib', 'flex', 'drib', 'intro'][Math.floor(t / 2.6) % 4]) : 'idle', f = Math.floor(q * (an === 'drib' ? 14 : an === 'flex' ? 6 : 5)) % Art.actN(an); B.ellipse(x, y, 8, 3.6, Art.pack(18, 8, 30), 0.4); B.blit(a.frame(an, f, n > 1 ? [1, 1, 0, 7, 7][i] ?? 0 : 1, false, an === 'drib'), x, y); });
  cv._g.putImageData(cv._im, 0, 0);
}

/* the title, cut from the same pixel letters as the floor */
function drawTitle(cv) {
  const up = (a, w, h) => { const o = new Uint8Array(w * h * 4), g = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : a[y * w + x]); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = g(x, y), A = g(x, y - 1), B = g(x + 1, y), C = g(x - 1, y), D = g(x, y + 1), i = y * 4 * w + x * 2; o[i] = C === A && C !== D && A !== B ? A : p; o[i + 1] = A === B && A !== C && B !== D ? B : p; o[i + w * 2] = D === C && D !== B && C !== A ? C : p; o[i + w * 2 + 1] = B === D && B !== A && D !== C ? D : p; } return o; };
  const mask = (t, n) => { let w = t.length * 7, h = 9, a = new Uint8Array(w * h); [...t].forEach((c, k) => { const g = Art.FONT[c]; if (g) for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) if (g[i] >> j & 1) a[(j + 1) * w + k * 7 + i] = a[(j + 1) * w + k * 7 + i + 1] = 1; }); while (n--) { a = up(a, w, h); w *= 2; h *= 2; } return { a, w, h }; };
  const W = 248, H = 62, B = new Art.Buf(W, H), I = Art.INK, big = mask('BANK SH T', 2), sm = mask('LEAGUE', 1), put = (m, x0, y0, f) => { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.a[y * m.w + x]) f(x0 + x, y0 + y, y / m.h); };
  const bx = Math.round((W - big.w) / 2) + 2, by = 1; put(big, bx, by, (x, y) => B.rect(x - 2, y - 2, 5, 10, I)); put(big, bx, by + 3, (x, y) => B.set(x, y, Art.hex('#a8391a'))); const G = ['#fff6c8', '#ffe57a', '#ffcf3a', '#ffb02e', '#ff8f2e']; put(big, bx, by, (x, y, v) => B.set(x, y, Art.hex(G[clamp(Math.floor((v - 0.1) * 6.2), 0, 4)])));
  const o = Art.prop('bigball', 1, { 50: '#f47a2c', 51: '#4d1f12' }), k = 1.32, ox = bx + 7 * 28 + 12, oy = by + 18, w = Math.round(o.w * k), h = Math.round(o.h * k); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = o.px[Math.floor(y / k) * o.w + Math.floor(x / k)]; if (c) B.set(ox - (w >> 1) + x, oy - (h >> 1) + y, c); }
  const sx = Math.round((W - sm.w) / 2), sy = 42; B.rect(sx - 12, sy - 1, sm.w + 22, 19, I); B.rect(sx - 10, sy + 1, sm.w + 18, 15, Art.hex('#2146c7')); B.rect(sx - 10, sy + 1, sm.w + 18, 1, Art.hex('#7f98f0')); B.rect(sx - 10, sy + 14, sm.w + 18, 2, Art.hex('#16308f')); put(sm, sx, sy, (x, y) => B.set(x, y + 1, I)); put(sm, sx, sy, (x, y) => B.set(x, y, Art.hex('#ffffff')));
  cv.width = W; cv.height = H; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(B.px.buffer), W, H), 0, 0);
}
