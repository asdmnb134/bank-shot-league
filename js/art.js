'use strict';
/* Sprites: unpacks the Blender renders, dresses every player from a palette and draws into a plain pixel buffer. */
const Art = (() => {
  const A = { ready: false }, M = ART_META;
  let RAW, orientAt;
  const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, c => c + c); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
  const pack = (r, g, b) => (255 << 24 | clamp(b | 0, 0, 255) << 16 | clamp(g | 0, 0, 255) << 8 | clamp(r | 0, 0, 255)) >>> 0;
  const hex = h => pack(...rgb(h));
  const mixh = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lum = h => { const c = rgb(h); return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; };
  const INK = pack(5, 3, 4);
  Object.assign(A, { rgb, pack, hex, mixh, lum, INK });
  A.ballC = ['#ee7a2e', '#5f2716'];                       // the ball everybody plays with: leather and seams

  A.load = async () => {
    const s = atob(ART_DATA), z = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
    const buf = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
    RAW = new Uint8Array(buf);
    const set = o => { // work out where every cell starts
      const box = RAW.subarray(o.box[0], o.box[0] + o.box[1]), n = box.length / 4, off = new Uint32Array(n + 1), zo = new Uint32Array(n + 1), px = RAW.subarray(o.px[0], o.px[0] + o.px[1]);
      let p = 0, q = 0; for (let i = 0; i < n; i++) { off[i] = p; zo[i] = q; const e = p + box[i * 4 + 2] * box[i * 4 + 3]; for (; p < e; p++) if (px[p]) q++; }
      return { box, off, zo, px, dz: RAW.subarray(o.dz[0], o.dz[0] + o.dz[1]) };
    };
    A.body = {}; for (const b in M.body) { A.body[b] = set(M.body[b]); A.body[b].fr = new Int16Array(buf, M.body[b].fr[0], M.body[b].fr[1] / 2); A.body[b].table = M.body[b].table; A.body[b].nf = M.body[b].nf; }
    A.heads = M.head.sets.map(set); A.bustS = set(M.bust); A.heroS = set(M.hero); A.propS = set(M.props);
    orientAt = new Map(M.head.orients.map((o, i) => [o.join(), i])); A.ready = true;
  };

  /* ---------- colours ---------- */
  const ramp = (P, id, h, f = [0.44, 0.74, 0.98, 1.12]) => {
    const c = rgb(h), d = [30, 12, 34];
    for (let s = 0; s < 4; s++) { const k = f[s], t = s === 0 ? 0.2 : s === 1 ? 0.06 : 0, a = s === 3 ? 16 : 0; for (let j = 0; j < 3; j++) P[(id * 4 + s) * 3 + j] = clamp(c[j] * k + d[j] * t + a, 0, 255); }
  };
  const flat = (P, id, h) => { const c = rgb(h); for (let s = 0; s < 4; s++) for (let j = 0; j < 3; j++) P[(id * 4 + s) * 3 + j] = c[j]; };
  /* kit: { main, sec, acc, shorts, shoe }, look: { skin, hair, band, sleeve, ... } */
  A.palette = (k, l) => {
    const P = new Uint8Array(64 * 12), r = (i, h) => ramp(P, i, h), sk = l.skin;
    for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 9, 16, 17, 18, 19, 30, 35]) r(i, sk);
    ramp(P, 36, mixh(sk, '#000000', 0.14));
    r(10, k.main); r(11, k.trim || k.sec); r(12, k.side || k.acc); r(13, k.shorts || k.main); r(14, k.stripe || k.sec); r(15, k.hem || k.acc);
    r(20, l.sock || '#f2f2f6'); r(21, l.sock || '#f2f2f6'); r(22, l.shoe || '#f4f4f8'); r(23, l.sole || '#ffffff'); r(24, l.swoosh || k.main);
    if (l.armL) for (const i of [1, 3, 5]) r(i, l.armL); if (l.armR) for (const i of [2, 4, 6]) r(i, l.armR);
    if (l.tee) { r(1, l.tee); r(2, l.tee); }                       // short sleeves
    if (l.wrist) { r(5, l.wrist); r(6, l.wrist); }
    if (l.legL) for (const i of [16, 18]) r(i, l.legL); if (l.legR) for (const i of [17, 19]) r(i, l.legR);
    if (l.long) for (const i of [16, 17, 18, 19, 20, 21]) r(i, k.shorts || k.main);
    flat(P, 31, '#ffffff'); flat(P, 32, l.eye || '#1a1420'); flat(P, 33, mixh(l.hair, '#000000', 0.25)); flat(P, 34, mixh(sk, '#2a0a10', 0.72)); flat(P, 45, '#ffffff');
    r(37, l.hair); r(40, l.hair); r(46, mixh(l.hair, '#ffffff', lum(l.hair) < 0.25 ? 0.2 : 0.16)); const st = mixh(sk, l.hair, 0.5); r(38, st); r(41, st);
    r(39, l.band || '#ffffff'); flat(P, 42, '#16141c'); r(43, '#8fd0ee'); r(44, k.main); r(50, A.ballC[0]); r(51, A.ballC[1]); r(47, l.hatc || k.main); r(48, l.hatc2 || k.sec || '#ffffff'); r(52, '#30303c'); r(53, '#6fa8d8');
    let n = 54; k.ids = []; for (const p of k.pat || []) k.ids.push(p.slice(1).map(v => (typeof v === 'string' ? (r(n, v), n++) : v))); if (k.word) r(59, k.word);
    return P;
  };

  /* ---------- putting a player together ---------- */
  let bigB = null;
  const W = M.W + 2, H = M.H + 2, bufI = new Uint8Array(W * H), bufZ = new Uint8Array(W * H);
  function layer(set, cell, dx, dy, dz, W, H, I, Z, flip, cw) {
    const b = cell * 4, x0 = set.box[b], y0 = set.box[b + 1], w = set.box[b + 2], h = set.box[b + 3]; let p = set.off[cell], q = set.zo[cell];
    for (let y = 0; y < h; y++) {
      const Y = y0 + y + dy;
      for (let x = 0; x < w; x++, p++) {
        const v = set.px[p]; if (!v) continue; const z = set.dz[q++] + dz, X = (flip ? cw - 1 - (x0 + x) : x0 + x) + dx;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = Y * W + X;
        if (z < Z[i]) { Z[i] = z < 0 ? 0 : z; I[i] = v; }
      }
    }
  }
  /* Light falls in from the upper left, as it does in the hall: edges that face it are bright, the ones that look away are dark. Hair is mottled in little blocks that move with the head */
  const HAIR = new Uint8Array(64), LITE = new Uint8Array(64).fill(1); for (const i of [33, 37, 40, 46]) HAIR[i] = 1; for (const i of [31, 32, 34, 45, 49]) LITE[i] = 0;
  let nx = 0, ny = 0; const spot = (x, y) => { x = (x - nx + 64) >> 1; y = (y - ny + 64) >> 1; const h = Math.imul(x * 73 + y * 151 + (x ^ y) * 37, 2654435761) >>> 24; return h < 70 ? 0.72 : h < 120 ? 0.88 : h > 218 ? 1.34 : h > 170 ? 1.14 : 1; };
  /* turns ids and depth into a trimmed, outlined sprite: { w, h, x, y, px } with x,y relative to the anchor */
  function finish(I, Z, W, H, P, ax, ay, edge = 9, ink = INK, rim = true) {
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (I[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return { w: 0, h: 0, x: 0, y: 0, px: new Uint32Array(0) };
    x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(W - 1, x1 + 1); y1 = Math.min(H - 1, y1 + 1);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, px = new Uint32Array(w * h), ir = ink & 255, ig = ink >> 8 & 255, ib = ink >> 16 & 255;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, v = I[i], l = x > 0 ? i - 1 : i, r = x < W - 1 ? i + 1 : i, u = y > 0 ? i - W : i, d = y < H - 1 ? i + W : i;
      if (v) {
        const z = Z[i] - edge, c = v * 3; let R = P[c], G = P[c + 1], B = P[c + 2]; const id = v >> 2;
        if (LITE[id]) { const far = Z[i] + edge; let k = 1, w = 0; if (HAIR[id]) { k = spot(x, y); w = (k - 1) * 9; } const rt = !I[l] || Z[l] > far, up = !I[u] || Z[u] > far; if (rt) { k *= 1.2; w += 13; } if (up) { k *= 1.1; w += 8; } if (!rt && (!I[r] || Z[r] > far)) k *= 0.74; if (!up && (!I[d] || Z[d] > far)) k *= 0.84; R = Math.min(255, Math.max(0, R * k + w)); G = Math.min(255, Math.max(0, G * k + w)); B = Math.min(255, Math.max(0, B * k + w)); }
        if ((I[l] && Z[l] < z) || (I[r] && Z[r] < z) || (I[u] && Z[u] < z) || (I[d] && Z[d] < z)) { R = R * 0.1 + ir * 0.9; G = G * 0.1 + ig * 0.9; B = B * 0.1 + ib * 0.9; }
        px[(y - y0) * w + x - x0] = (255 << 24 | B << 16 | G << 8 | R) >>> 0;
      } else if (rim && (I[l] || I[r] || I[u] || I[d])) px[(y - y0) * w + x - x0] = ink;
    }
    return { w, h, x: x0 - ax, y: y0 - ay, px };
  }
  const D3 = ['757', '262', '717', '317', '551', '747', '467', '711', '757', '751'];
  const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001010010', '111101111101111', '111101111001111'];
  const SEEN = [0];
  A.INFO = { hx: 0, hy: 1, hz: 2, yaw: 3, pitch: 4, roll: 5, bx: 6, by: 7, bz: 8, nx: 9, ny: 10, nf: 11, rx: 12, ry: 13, lx: 14, ly: 15 };

  class Actor {
    /* o: { build, look, kit, num } */
    constructor(o) { Object.assign(this, o); this.S = A.body[o.build]; this.P = A.palette(o.kit, o.look); { const l = o.look; if (l.armL !== l.armR || l.legL !== l.legR) this.P2 = A.palette(o.kit, Object.assign({}, l, { armL: l.armR, armR: l.armL, legL: l.legR, legR: l.legL })); } this.cache = new Map(); this.numc = A.hex(o.kit.num || o.kit.sec); }
    cell(anim, f, d) { return (this.S.table[anim] + f) * 8 + d; }
    info(c, k) { return this.S.fr[c * this.S.nf + k]; }
    frame(anim, f, d, flip, ball, hot) {
      const c = this.cell(anim, f, flip ? (8 - d) & 7 : d), key = c * 16 + (flip ? 1 : 0) + (ball ? 2 : 0) + (hot === 2 ? 8 : hot ? 4 : 0);
      let s = this.cache.get(key); if (!s) this.cache.set(key, (s = this.make(c, flip, ball, hot, f))); return s;
    }
    /* where the ball sits in this frame, in sprite pixels from the feet, or null */
    ballAt(anim, f, d, flip) { const c = this.cell(anim, f, flip ? (8 - d) & 7 : d); if (this.info(c, 8) < 0) return null; const x = this.info(c, 6) / 4 - M.W / 2; return [flip ? -x : x, this.info(c, 7) / 4 - (M.H - M.pad)]; }
    make(c, flip, ball, hot, f) {
      if (this.big) return this.makeBig(c, flip, ball, hot, f);
      const L = this.look, I = bufI, Z = bufZ; I.fill(0); Z.fill(255);
      layer(this.S, c, 1, 1, 0, W, H, I, Z, flip, M.W);
      const o = orientAt.get([((this.info(c, 3) + 8 & 15) + 16) % 16 - 8, this.info(c, 4), this.info(c, 5)].join()) || 0, hx = this.info(c, 0) - M.head.W / 2, hy = this.info(c, 1) - (M.head.H - M.head.pad), hz = this.info(c, 2) - 120;
      nx = (flip ? M.W - M.head.W - hx : hx) + 1; ny = hy + 1; const put = n => { const a = M.head.layers[n]; if (a) layer(A.heads[a[0]], a[1] + o, (flip ? M.W - M.head.W - hx : hx) + 1, hy + 1, hz, W, H, I, Z, flip, M.head.W); };
      put('head'); if (L.beard) put('beard:' + L.beard); if (L.style) put('hair:' + L.style); if (L.band) put('gear:band'); if (L.gear) put('gear:' + L.gear); if (L.hood) put('gear:hoodd'); if (L.hat) put('gear:' + L.hat);
      if ((this.num != null || this.kit.street) && (this.kit.pat || this.kit.word)) this.pattern(I, c, flip);
      if (this.num != null && Math.abs(this.info(c, 11)) > 84) this.number(I, c, flip);
      if (ball && this.info(c, 8) >= 0) { const s = M.props.sprites.ball, bx = Math.round(this.info(c, 6) / 4), by = Math.round(this.info(c, 7) / 4); layer(A.propS, s.i + (f % s.n), (flip ? M.W - 1 - bx : bx) - s.W / 2 + 1, by - (s.H - s.pad) + 1, this.info(c, 8) - 120, W, H, I, Z, false, s.W); }
      return finish(I, Z, W, H, flip && this.P2 ? this.P2 : this.P, M.W / 2 + 1, M.H - M.pad + 1, 9, hot === 2 ? AURA : hot ? HOT : INK);
    }
    /* the same player with a head twice the size and a ball to match. The head is put together on its own, doubled with its edges kept clean, and set back on the neck */
    makeBig(c, flip, ball, hot, f) {
      const L = this.look, I = bufI, Z = bufZ, hd = M.head, HW = hd.W + 8, HH = hd.H + 8; I.fill(0); Z.fill(255); layer(this.S, c, 1, 1, 0, W, H, I, Z, flip, M.W);
      if ((this.num != null || this.kit.street) && (this.kit.pat || this.kit.word)) this.pattern(I, c, flip); if (this.num != null && Math.abs(this.info(c, 11)) > 84) this.number(I, c, flip);
      const ex = 16, ey = 30, W2 = W + ex * 2, H2 = H + ey + 8, B = bigB || (bigB = [new Uint8Array(W2 * H2), new Uint8Array(W2 * H2), new Uint8Array(HW * HH), new Uint8Array(HW * HH)]), [I2, Z2, hI, hZ] = B; I2.fill(0); Z2.fill(255); hI.fill(0); hZ.fill(255);
      for (let y = 0; y < H; y++) { I2.set(I.subarray(y * W, y * W + W), (y + ey) * W2 + ex); Z2.set(Z.subarray(y * W, y * W + W), (y + ey) * W2 + ex); }
      const o = orientAt.get([((this.info(c, 3) + 8 & 15) + 16) % 16 - 8, this.info(c, 4), this.info(c, 5)].join()) || 0, hz = this.info(c, 2) - 120, put = n => { const a = hd.layers[n]; if (a) layer(A.heads[a[0]], a[1] + o, 4, 4, hz, HW, HH, hI, hZ, flip, hd.W); };
      put('head'); if (L.beard) put('beard:' + L.beard); if (L.style) put('hair:' + L.style); if (L.band) put('gear:band'); if (L.gear) put('gear:' + L.gear); if (L.hood) put('gear:hoodd'); if (L.hat) put('gear:' + L.hat);
      const ax = 4 + hd.W / 2, ay = 4 + hd.H - hd.pad, bx0 = (flip ? M.W - this.info(c, 0) : this.info(c, 0)) + 1 + ex, by0 = this.info(c, 1) + 1 + ey, g = (x, y) => (x < 0 || y < 0 || x >= HW || y >= HH ? 0 : hI[y * HW + x]);
      for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
        const p = hI[y * HW + x], a = g(x, y - 1), b = g(x + 1, y), l = g(x - 1, y), d = g(x, y + 1), z = hZ[y * HW + x]; if (!p && !a && !b && !l && !d) continue;
        const q = [l === a && l !== d && a !== b ? a : p, a === b && a !== l && b !== d ? b : p, d === l && d !== b && l !== a ? l : p, b === d && b !== a && d !== l ? d : p];
        for (let k = 0; k < 4; k++) { if (!q[k]) continue; const X = bx0 + (x - ax) * 2 + (k & 1), Y = by0 + (y - ay) * 2 + (k >> 1) - 7, i = Y * W2 + X; if (X < 0 || Y < 0 || X >= W2 || Y >= H2) continue; const zz = p ? z : hz + 120; if (zz - 4 < Z2[i]) { Z2[i] = zz; I2[i] = q[k]; } }
      }
      nx = bx0; ny = by0; if (ball && this.info(c, 8) >= 0) { const s = M.props.sprites.midball, bx = Math.round(this.info(c, 6) / 4), by = Math.round(this.info(c, 7) / 4); layer(A.propS, s.i + (f % s.n), (flip ? M.W - 1 - bx : bx) - s.W / 2 + 1 + ex, by - (s.H - s.pad) + ey - 1, this.info(c, 8) - 126, W2, H2, I2, Z2, false, s.W); }
      return finish(I2, Z2, W2, H2, flip && this.P2 ? this.P2 : this.P, M.W / 2 + 1 + ex, M.H - M.pad + 1 + ey, 9, hot === 2 ? AURA : hot ? HOT : INK);
    }
    /* stripes, sashes and the rest, painted over the plain front and back of the jersey */
    pattern(I, c, flip) {
      const nf = this.info(c, 11), front = nf > 30, k = this.kit; let cx = this.info(c, 9) / 2; if (flip) cx = M.W - cx; cx = Math.round(cx) + 1; const cy = Math.round(this.info(c, 10) / 2) + 1;
      const all = f => { for (let y = Math.max(0, cy - 14); y < Math.min(H, cy + 16); y++) for (let x = Math.max(0, cx - 14); x < Math.min(W, cx + 15); x++) { const i = y * W + x; if (I[i] >> 2 === 10) { const v = f(x - cx, y - cy); if (v) I[i] = v * 4 + (I[i] & 3); } } };
      (k.pat || []).forEach((p, n) => {
        const [a, b, c, d] = k.ids[n], t = p[0];
        if (t === 'pins') all((x, y) => (m0(x, b) === 0 ? a : 0));
        else if (t === 'yoke') all((x, y) => (y < b ? a : 0));
        else if (t === 'band') all((x, y) => (y >= c && y < c + d ? a : y >= c + d && y < c + d * 2 ? b : 0));
        else if (t === 'peaks') all((x, y) => { const e = -3 + Math.abs(m0(x + 2, 6) - 3); return y < e ? a : y < e + 1 ? b : 0; });
        else if (!front) return;
        else if (t === 'sash') all((x, y) => { const e = y - x * 0.55 - 2; return e >= 0 && e < 2 ? a : e >= 2 && e < 4 ? b : 0; });
        else if (t === 'chev') all((x, y) => { const e = y + 6 - Math.abs(x) * 0.6; return e >= 0 && e < 3 ? a : 0; });
        else if (t === 'rays') all((x, y) => { const e = y + 5 + x * 0.25; return e >= 0 && e < 1 ? a : e >= 2 && e < 3 ? b : 0; });
        else if (t === 'half') all((x, y) => (x > 0 ? a : 0));
        else if (t === 'disc') all((x, y) => (Math.hypot(x, y) < b ? a : 0));
        else if (t === 'ring') all((x, y) => { const e = Math.hypot(x, y); return e < b && e > b - 1.1 ? a : 0; });
      });
      if (front && k.word && !(k.pat || []).some(p => p[0] === 'disc' || p[0] === 'ring')) { const y = (cy - 5) * W; for (let x = -4; x <= 4; x++) if (x !== -2 && x !== 1) { const i = y + cx + x, d = I[i] >> 2; if (d === 10 || (d >= 54 && d < 59)) I[i] = 59 * 4 + 2; } }
    }
    number(I, c, flip) {
      const t = String(this.num), n = t.length, wd = n * 4 - 1; let cx = this.info(c, 9) / 2; if (flip) cx = M.W - cx; const x0 = Math.round(cx - wd / 2) + 1, y0 = Math.round(this.info(c, 10) / 2) - 2;
      for (let k = 0; k < n; k++) for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) if (DIG[+t[k]][y * 3 + x] === '1') { const i = (y0 + y) * W + x0 + k * 4 + x, id = I[i] >> 2; if (id === 10 || id === 12 || id === 11 || (id >= 54 && id <= 59)) I[i] = NUMID; }
    }
  }
  const m0 = (v, n) => ((v % n) + n) % n;
  const HOT = pack(255, 122, 20), AURA = pack(255, 236, 120), NUMID = 49 * 4 + 2;
  const mk = Actor.prototype.make; Actor.prototype.make = function (...a) { const c = this.numc; for (const p of [this.P, this.P2]) if (p) { p[NUMID * 3] = c & 255; p[NUMID * 3 + 1] = c >> 8 & 255; p[NUMID * 3 + 2] = c >> 16 & 255; } return mk.apply(this, a); };
  A.Actor = Actor;

  /* big head and shoulders for menus */
  const BW = M.bust.W + 2, BH = M.bust.H + 2, bI = new Uint8Array(BW * BH), bZ = new Uint8Array(BW * BH);
  A.bust = (kit, look) => {
    bI.fill(0); bZ.fill(255); nx = ny = 0; const P = A.palette(kit, look), put = n => { const i = M.bust.layers.indexOf(n); if (i >= 0) layer(A.bustS, i, 1, 1, 0, BW, BH, bI, bZ, false, M.bust.W); };
    put('body'); put('head'); if (look.beard) put('beard:' + look.beard); if (look.style) put('hair:' + look.style); if (look.band) put('gear:band'); if (look.gear) put('gear:' + look.gear); if (look.hood) put('gear:hoodd'); if (look.hat) put('gear:' + look.hat);
    return finish(bI, bZ, BW, BH, P, 0, 0, 12);
  };
  /* a head for the figure on the main menu, seen from behind and turned to the side: one pixel here is one block there */
  A.heroHead = (look, kit) => {
    const h = M.hero, w = h.W + 2, H2 = h.H + 2, I = new Uint8Array(w * H2), Z = new Uint8Array(w * H2).fill(255), put = k => { const i = h.layers.indexOf(k); if (i >= 0) layer(A.heroS, i, 1, 1, 0, w, H2, I, Z, false, h.W); }; nx = ny = 0;
    put('head'); if (look.beard) put('beard:' + look.beard); if (look.style) put('hair:' + look.style); if (look.band) put('gear:band'); if (look.gear) put('gear:' + look.gear); if (look.hood) put('gear:hoodd'); if (look.hat) put('gear:' + look.hat);
    return finish(I, Z, w, H2, A.palette(kit, look), h.W / 2 + 1, h.H - h.pad + 1, 8);
  };
  /* a prop with its own colours: cols maps id -> hex */
  A.prop = (name, i, cols, o = {}) => {
    const s = M.props.sprites[name], w = s.W + 2, h = s.H + 2, I = new Uint8Array(w * h), Z = new Uint8Array(w * h).fill(255), P = new Uint8Array(64 * 12);
    for (const k in cols) ramp(P, +k, cols[k], o.ramp); layer(A.propS, s.i + i, 1, 1, 0, w, h, I, Z, !!o.flip, s.W);
    return finish(I, Z, w, h, P, s.W / 2 + (o.flip ? 0 : 1), s.H - s.pad + 1, o.edge || 9, INK, o.rim !== false);
  };
  A.actN = n => M.anims[n].n;
  A.canvas = (s, k = 1) => { const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const g = c.getContext('2d'); g.putImageData(new ImageData(new Uint8ClampedArray(s.px.buffer, s.px.byteOffset, s.px.byteLength), s.w, s.h), 0, 0); if (k !== 1) { c.style.width = s.w * k + 'px'; c.style.height = s.h * k + 'px'; } c.style.imageRendering = 'pixelated'; return c; };

  /* ---------- pixel buffer ---------- */
  /* a colour at strength a laid over a pixel that may be see-through itself */
  const laid = (d, r, g, b, a) => { const q = (d >>> 24) / 255 * (1 - a), o = a + q; if (o < 0.004) return 0; return (o * 255 << 24 | ((d >> 16 & 255) * q + b * a) / o << 16 | ((d >> 8 & 255) * q + g * a) / o << 8 | ((d & 255) * q + r * a) / o) >>> 0; };
  class Buf {
    constructor(w, h) { this.w = w; this.h = h; this.px = new Uint32Array(w * h); }
    rect(x, y, w, h, c) { x = Math.round(x); y = Math.round(y); const x1 = Math.min(this.w, x + w), y1 = Math.min(this.h, y + h); x = Math.max(0, x); y = Math.max(0, y); if (x1 <= x) return; for (; y < y1; y++) this.px.fill(c, y * this.w + x, y * this.w + x1); }
    set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
    blend(x, y, c, a) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x, d = this.px[i], b = 1 - a; if (d >>> 24 < 255) { this.px[i] = laid(d, c & 255, c >> 8 & 255, c >> 16 & 255, a); return; } this.px[i] = (255 << 24 | ((d >> 16 & 255) * b + (c >> 16 & 255) * a) << 16 | ((d >> 8 & 255) * b + (c >> 8 & 255) * a) << 8 | ((d & 255) * b + (c & 255) * a)) >>> 0; }
    blit(s, x, y) {
      x = Math.round(x + s.x); y = Math.round(y + s.y); const x0 = Math.max(0, -x), x1 = Math.min(s.w, this.w - x), y0 = Math.max(0, -y), y1 = Math.min(s.h, this.h - y), P = this.px, S = s.px;
      for (let j = y0; j < y1; j++) { let a = j * s.w + x0, b = (y + j) * this.w + x + x0; for (let i = x0; i < x1; i++, a++, b++) { const v = S[a]; if (v) P[b] = v; } }
    }
    /* like blit, but mixed with a colour (shade) or see-through (alpha) */
    tint(s, x, y, c, k, alpha = 1) {
      x = Math.round(x + s.x); y = Math.round(y + s.y); const x0 = Math.max(0, -x), x1 = Math.min(s.w, this.w - x), y0 = Math.max(0, -y), y1 = Math.min(s.h, this.h - y), P = this.px, S = s.px, cr = c & 255, cg = c >> 8 & 255, cb = c >> 16 & 255, q = 1 - k;
      for (let j = y0; j < y1; j++) { let a = j * s.w + x0, b = (y + j) * this.w + x + x0; for (let i = x0; i < x1; i++, a++, b++) { const v = S[a]; if (!v) continue; let r = (v & 255) * q + cr * k, g = (v >> 8 & 255) * q + cg * k, l = (v >> 16 & 255) * q + cb * k; if (alpha < 1) { const d = P[b], n = 1 - alpha; if (d >>> 24 < 255) { P[b] = laid(d, r, g, l, alpha); continue; } r = r * alpha + (d & 255) * n; g = g * alpha + (d >> 8 & 255) * n; l = l * alpha + (d >> 16 & 255) * n; } P[b] = (255 << 24 | l << 16 | g << 8 | r) >>> 0; } }
    }
    /* the same sprite upside down, fading with distance: a reflection in a polished floor. y is the ground line, up how far the feet are above it */
    mirror(s, x, y, up, alpha, x0, y0, x1, y1) {
      x = Math.round(x + s.x); x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(this.w, x1); y1 = Math.min(this.h, y1); const P = this.px, S = s.px;
      for (let j = 0; j < s.h; j++) { const d = -(s.y + j) + up, Y = Math.round(y + d * 0.92); if (d < 0 || Y < y0 || Y >= y1) continue; const k = alpha * (1 - d / 58); if (k <= 0.02) continue; const q = 1 - k;
        for (let i = 0, a = j * s.w; i < s.w; i++, a++) { const v = S[a]; if (!v) continue; const X = x + i; if (X < x0 || X >= x1) continue; const b = Y * this.w + X, e = P[b]; if (e >>> 24 < 255) { P[b] = laid(e, v & 255, v >> 8 & 255, v >> 16 & 255, k); continue; } P[b] = (255 << 24 | ((e >> 16 & 255) * q + (v >> 16 & 255) * k) << 16 | ((e >> 8 & 255) * q + (v >> 8 & 255) * k) << 8 | ((e & 255) * q + (v & 255) * k)) >>> 0; } }
    }
    line(x0, y0, x1, y1, c) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) return; const f = 2 * e; if (f >= dy) { e += dy; x0 += sx; } if (f <= dx) { e += dx; y0 += sy; } } }
    /* a long shadow thrown by a low sun: the sprite laid down on the floor. kx, ky: how far it leans for every pixel of height */
    cast(s, x, y, up, kx, ky, c, a) {
      x = Math.round(x + s.x); const top = -s.y, P = this.px, n = Math.floor((top + up) * ky), cr = (c & 255) * a, cg = (c >> 8 & 255) * a, cb = (c >> 16 & 255) * a, q = 1 - a;
      for (let t = Math.ceil(up * ky); t <= n; t++) { const d = t / ky, j = Math.round(top - (d - up)), Y = Math.round(y + t); if (j < 0 || j >= s.h || Y < 0 || Y >= this.h) continue; const X = x + Math.round(d * kx); for (let i = 0, k = j * s.w; i < s.w; i++, k++) { if (!s.px[k]) continue; const u = X + i; if (u < 0 || u >= this.w) continue; const b = Y * this.w + u, v = P[b]; P[b] = (0xff000000 | ((v >> 16 & 255) * q + cb) << 16 | ((v >> 8 & 255) * q + cg) << 8 | ((v & 255) * q + cr)) >>> 0; } }
    }
    ellipse(cx, cy, rx, ry, c, a) { for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) { const k = Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)) * rx; for (let x = Math.ceil(cx - k); x <= cx + k; x++) this.blend(x, y, c, a); } }
    text(t, x, y, c, o = {}) { // o: scale k, shadow, bold, sx/sy
      const kx = o.kx || o.k || 1, ky = o.ky || o.k || 1, bold = o.bold ? 1 : 0; let cx = x;
      for (const ch of String(t).toUpperCase()) { const g = FONT[ch] || FONT['?'];
        for (let i = 0; i < 5; i++) for (let j = 0; j < 8; j++) if (g[i] >> j & 1) { if (o.shadow != null) this.rect(cx + i * kx + (o.off || 1) * kx, y + j * ky + (o.off || 1) * ky, kx * (1 + bold), ky, o.shadow); }
        cx += (6 + bold) * kx - (ch === ' ' ? 2 * kx : 0); }
      cx = x;
      for (const ch of String(t).toUpperCase()) { const g = FONT[ch] || FONT['?'];
        for (let i = 0; i < 5; i++) for (let j = 0; j < 8; j++) if (g[i] >> j & 1) this.rect(cx + i * kx, y + j * ky, kx * (1 + bold), ky, c);
        cx += (6 + bold) * kx - (ch === ' ' ? 2 * kx : 0); }
      return cx - x;
    }
  }
  A.Buf = Buf;
  A.textW = (t, o = {}) => { let w = 0; for (const ch of String(t)) w += (6 + (o.bold ? 1 : 0) - (ch === ' ' ? 2 : 0)) * (o.kx || o.k || 1); return w - (o.kx || o.k || 1); };
  const FONT = {}; ("A7C1211127C B7F49494936 C3E41414122 D7F4141413E E7F49494941 F7F09090901 G3E41415173 H7F0808087F I00417F4100 J2040413F01 K7F08142241 L7F40404040 M7F021C027F N7F0408107F O3E4141413E P7F09090906 Q3E4151215E R7F09192946 S2649494932 T03017F0103 U3F4040403F V1F2040201F W3F4038403F X6314081463 Y0304780403 Z6159494D43 " +
    "03E5149453E 100427F4000 27249494946 32141494D33 41814127F10 52745454539 63C4A494931 74121110907 83649494936 9464949291E !00005F0000 +08083E0808 -0808080808 .0000606000 ,0080703000 /2010080402 :0000140000 ?0201590906 '0008070300 (001C224100 )0041221C00 &3649562050 %2313086462 #147F147F14 *2A1C7F1C2A").split(' ').forEach(s => (FONT[s[0]] = s.slice(1).match(/../g).map(h => parseInt(h, 16)))); FONT[' '] = [0, 0, 0, 0, 0];
  A.FONT = FONT;
  return A;
})();
