'use strict';
/* The lit arena. The stands, the light on the floor and the reflections in it are Blender renders seen from exactly the angle the game is played at;
   the floor between them is painted here, sharp, in each team's own colours. Pixel players then stand on top, with soft shadows and a mirror image under their feet.
   Built by blender/court_art.py: <view>_stand (everything but the floor) and <view>_light (how bright each spot of it is). */
const Real = (() => {
  const IMG = {}, WAIT = {}, HS = 3, hx = c => c, mix = (a, b, k) => Art.mixh(a, b, k), css = v => (typeof v === 'string' ? v : `rgb(${v & 255},${v >> 8 & 255},${v >> 16 & 255})`);
  const load = n => WAIT[n] || (WAIT[n] = new Promise(ok => { const im = new Image(); im.onload = () => { IMG[n] = im; ok(im); }; im.onerror = () => ok(null); im.src = 'img/' + n + '.webp'; }));
  const pic = n => { load(n); return IMG[n]; };
  const set = v => ['stand', 'light'].map(k => v + '_' + k), have = v => set(v).every(n => IMG[n]);
  const ready = v => Promise.all(set(v).map(load));
  const FONT = 'Saira, "Saira Condensed", "Barlow Condensed", Impact, sans-serif', HEAD = 'italic 800', font = (px, st = HEAD) => `${st} ${px}px ${FONT}`;
  /* narrow letters, like the rest of the game */
  const wide = (g, w = 'condensed') => { try { g.fontStretch = w; } catch (e) { /* older browsers use the normal width */ } };

  /* ---------- wood: a grey picture of the boards, laid over any colour ---------- */
  const TEX = {};
  function boards(kind) {
    if (TEX[kind]) return TEX[kind]; const S = 16, w = CL * S, h = CW * S, c = mkCanvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), P = new Uint32Array(im.data.buffer); let s = 91; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), put = (i, v) => { v = v < 0 ? 0 : v > 255 ? 255 : v | 0; P[i] = (255 << 24 | v << 16 | v << 8 | v) >>> 0; };
    const grain = new Float32Array(w); const line = () => { let q = 0, z = 0; for (let x = 0; x < w; x++) { if (!(x & 3)) z = (r() - 0.5) * 5; q = q * 0.94 + z * 0.6; grain[x] = q; } };
    if (kind === 'parquet') { // squares of short boards, turned every other time
      const W = 5 * S, B = Math.round(W / 6); const tone = {}; for (let y = 0; y < h; y++) { line(); const o = Math.floor(r() * w); for (let x = 0; x < w; x++) { const a = x / W | 0, b = y / W | 0, v = a + b & 1, u = v ? x % W : y % W, t = v ? y % W : x % W, n = u / B | 0, k = a * 977 + b * 131 + n; const e = u % B < 1 || t < 1; put(y * w + x, e ? 176 : (tone[k] ?? (tone[k] = 214 + r() * 36)) + grain[(x + o) % w] * (v ? 0.5 : 1)); } }
    } else { const B = 8; for (let y = 0; y < h; y += B) { let x = -Math.floor(r() * 120); const T = []; while (x < w) { const L = 46 + r() * 96 | 0, t = 226 + (r() - 0.5) * 32; for (let i = Math.max(0, x); i < Math.min(w, x + L); i++) T[i] = i === x + L - 1 ? -1 : t; x += L; } for (let j = 0; j < B && y + j < h; j++) { line(); for (let i = 0; i < w; i++) put((y + j) * w + i, T[i] < 0 ? 168 : j === B - 1 ? T[i] - 34 : T[i] + grain[i]); } } }
    g.putImageData(im, 0, 0); return (TEX[kind] = c);
  }

  /* ---------- the painted floor. Everything is in feet; at(g) sets the view up ---------- */
  function floor(g, F, T, o) {
    const { v, s } = o, X = o.x, Y = o.y, court = () => { if (v) g.setTransform(0, -4 * s, 6 * s, 0, X * s, (Y + CL * 4) * s); else g.setTransform(6 * s, 0, 0, 4 * s, X * s, Y * s); };
    // upright to the viewer, wherever on the floor it is
    const face = (x, y) => { const px = v ? y * 6 : x * 6, py = v ? (CL - x) * 4 : y * 4; g.setTransform(6 * s, 0, 0, 4 * s, (X + px) * s, (Y + py) * s); };
    const rect = (x, y, w, h, c) => { g.fillStyle = css(c); g.fillRect(x, y, w, h); }, W = F.W, half = (f) => { for (const m of [0, 1]) { g.save(); if (m) { g.translate(CL, 0); g.scale(-1, 1); } f(m); g.restore(); } };
    const px = (x, y, w, h, c) => { g.setTransform(s, 0, 0, s, 0, 0); g.fillStyle = css(c); g.fillRect(X + x, Y + y, w, h); };
    const [fx0, fy0, fx1, fy1] = o.sheet; px(fx0, fy0, fx1 - fx0, fy1 - fy0, F.ap2); if (v) px(-50, -32, 392, 444, F.apc); else px(-54, -24, CL * 6 + 108, CW * 4 + 40, F.apc);
    court(); const base = mix(W.a, '#ffffff', 0.10), inn = mix(F.in || W.in || W.a, '#ffffff', 0.10), H0 = HOOPX[0], R3 = 23.75, CY = 25;
    rect(0, 0, CL, CW, base);
    const arc = () => { const a = Math.asin((CY - 3) / R3), xs = H0 + Math.cos(a) * R3; g.beginPath(); g.moveTo(0, 3); g.lineTo(xs, 3); g.arc(H0, CY, R3, -a, a); g.lineTo(0, CW - 3); };
    if (inn !== base) half(() => { arc(); g.closePath(); g.fillStyle = css(inn); g.fill(); });
    if (W.checker) { g.fillStyle = 'rgba(90,40,0,.10)'; for (let y = 0; y < CW; y += 2) for (let x = 0; x < CL; x += 2) if ((x + y) / 2 & 1) g.fillRect(x, y, 2, 2); }
    g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(boards(W.parquet ? 'parquet' : 'strip'), 0, 0, CL, CW); g.globalCompositeOperation = 'source-over';
    if (F.over && o.theme !== 'retro') { const q = 8, c = mkCanvas(CL * q, CW * q), h = c.getContext('2d'), im = h.createImageData(c.width, c.height), P = new Uint32Array(im.data.buffer), b = Art.hex(W.a); for (let j = 0, i = 0; j < c.height; j++) for (let x = 0; x < c.width; x++, i++) { const n = F.over((x + 0.5) / q, (j + 0.5) / q, b, () => 0.5); if (n !== b) P[i] = n; } h.putImageData(im, 0, 0); g.globalAlpha = 0.9; g.drawImage(c, 0, 0, CL, CW); g.globalAlpha = 1; }
    // paint in the lanes
    half(() => { if (!F.paint) return; rect(0, 17, 19, 16, F.paint); if (F.bar) { rect(0, 17, 19, 1.6, F.bar); rect(0, 31.4, 19, 1.6, F.bar); } });
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.45; half(() => { if (F.paint) g.drawImage(boards('strip'), 0, 17 * 16, 19 * 16, 256, 0, 17, 19, 16); }); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (o.stage >= 2) { court(); g.lineWidth = 0.5; g.strokeStyle = '#f2c14a'; g.beginPath(); g.arc(47, 25, 6.9, 0, 7); g.stroke(); }
    // lines
    court(); const ln = css(F.line); g.strokeStyle = ln; g.lineWidth = 0.27; g.lineJoin = 'round';
    half(m => {
      arc(); g.stroke(); g.strokeRect(-0.2, 17, 19.2, 16); g.beginPath(); g.arc(19, 25, 6, -Math.PI / 2, Math.PI / 2); g.stroke();
      g.save(); g.setLineDash([1.15, 1.15]); g.beginPath(); g.arc(19, 25, 6, Math.PI / 2, Math.PI * 1.5); g.stroke(); g.restore();
      g.beginPath(); g.moveTo(4, 21); g.lineTo(H0, 21); g.arc(H0, 25, 4, -Math.PI / 2, Math.PI / 2); g.lineTo(4, 29); g.stroke();
      g.fillStyle = ln; for (const y of [16.35, 33.05]) { g.fillRect(6.9, y, 0.9, 0.65); for (const x of [10.6, 13.7, 16.6]) g.fillRect(x, y, 0.27, 0.65); } if (!m) { g.beginPath(); g.moveTo(47, 0); g.lineTo(47, CW); g.stroke(); g.beginPath(); g.arc(47, 25, 6, 0, 7); g.stroke(); }
    });
    // the logo in the middle
    { const n = 21, c = o.logo; face(47, 25); if (c) { g.globalAlpha = 0.95; g.drawImage(c, -n / 2, -n / 2, n, n); g.globalAlpha = 1; } }
    court(); g.strokeStyle = ln; g.lineWidth = 0.42; g.strokeStyle = css(F.rim); g.strokeRect(-0.2, -0.2, CL + 0.4, CW + 0.4);
    if (o.stage) { g.lineWidth = 0.34; g.strokeStyle = '#f2c14a'; g.strokeRect(-0.75, -0.75, CL + 1.5, CW + 1.5); }
    // names. The colour has to stand out from the apron
    const ink = F.ink, sh = mix(F.dark, '#0c0a1c', Art.lum(F.dark) > 0.5 ? 0.3 : 0.6), write = (t, size, max, dy = 0) => { t = t.toUpperCase(); wide(g); g.font = font(size, '800'); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const w = g.measureText(t).width, k = Math.min(1, max / w); g.scale(k, 1); g.fillStyle = sh; g.fillText(t, 0.28, dy + 0.3); g.fillStyle = css(ink); g.fillText(t, 0, dy); };
    g.save();
    if (v) { for (const [t, x, d] of [[F.l, CL + 5.2, 1], [F.r, -5.2, -1]]) { face(x, 25); write(t, 7.4, 44, 2.6); } }
    else for (const [t, x, a] of [[F.l, -4.7, -Math.PI / 2], [F.r, CL + 4.7, Math.PI / 2]]) { face(x, 25); g.rotate(a); write(t, 7.6, 47, 2.65); }
    g.restore();
    if (!v) { const say = (t, x, c) => { face(x, 52.35); wide(g); g.font = font(2.7, '800'); g.textAlign = 'center'; g.fillStyle = css(c || ink); g.fillText(t, 0, 0.85); }; say(o.hall, 19); say(o.hall, 75); if (o.mid) say(o.mid, 47, o.midc); }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* a team's emblem, sharp enough for the floor */
  function emblem(T) {
    if (Logos.has(T.logo)) { const n = 504, L = Logos.get(T.logo, n), c = mkCanvas(n, n); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(L.px.buffer.slice(0)), n, n), 0, 0); return c; }
    const L = logoGrid(T.logo, 5), C = logoCols(T.c1, T.c2), n = L.w, m = n * 1.16 | 0, c = mkCanvas(m, m), g = c.getContext('2d'), im = g.createImageData(m, m), P = new Uint32Array(im.data.buffer), q = (m - n) / 2 | 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = L.a[y * n + x]; if (v) P[(y + q) * m + x + q] = C[v]; } g.putImageData(im, 0, 0); return c;
  }

  /* ---------- putting it together ---------- */
  /* view: side, end (from behind the play) or gym. Returns { c: picture, s: its scale, x: where the court starts in it, gloss, sheet } */
  function arena(R, view) {
    const v = view === 'end' ? 1 : 0, x0 = v ? 176 : WX, w = v ? 652 : WW, h = v ? CL * 4 + WT + 78 : WH, s = HS, c = mkCanvas(w * s, h * s), g = c.getContext('2d'), T = R.home, F = R.floor, sheet = v ? [-58, -34, 350, 416] : view === 'gym' ? [-58, -30, 622, 220] : [-56, -32, 620, 218];
    g.fillStyle = '#08070c'; g.fillRect(0, 0, c.width, c.height); floor(g, F, T, { v, s, x: x0, y: WT, sheet, stage: R.stage, theme: R.theme, logo: emblem(T), hall: F.hall, mid: F.mid, midc: F.midc });
    if (have(view)) {
      const [st, li] = set(view).map(n => IMG[n]); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.globalCompositeOperation = 'multiply'; g.drawImage(li, 0, 0, c.width, c.height); g.fillStyle = view === 'gym' ? '#dcd6d4' : '#ab9a96'; g.fillRect((x0 + sheet[0]) * s, (WT + sheet[1]) * s, (sheet[2] - sheet[0]) * s, (sheet[3] - sheet[1]) * s); g.globalCompositeOperation = 'source-over'; g.drawImage(st, 0, 0, c.width, c.height);
      if (view === 'gym') hall(g, T, s, x0); else table(g, T, F, s, x0, v);
      return { c, s, x: x0, gloss: streaks(sheet[2] - sheet[0] + 68, sheet[3] - sheet[1] + (v ? 52 : 0), v ? 5 : 1), sheet, lit: true, gym: view === 'gym' };
    }
    return { c, s, x: x0, sheet, lit: true };
  }
  /* the name on the front of the scorer's table glows like any other screen */
  function table(g, T, F, s, x0, v) {
    const t = (F.old ? T.abbr + ' HOOPS' : T.name).toUpperCase(), c = Art.lum(T.c1) < 0.2 ? (Art.lum(T.c2) > 0.3 ? T.c2 : '#ffffff') : T.c1, lit = mix(c, '#ffffff', 0.35); g.save(); g.setTransform(s, 0, 0, s, 0, 0); g.translate(v ? x0 - 14.5 : x0 + 282, v ? WT + CL * 2 + 3 : WT - 12.6); if (v) { g.rotate(Math.PI / 2); g.translate(0, 0); g.scale(1, 0.62); }
    wide(g); g.font = font(8.6); g.textAlign = 'center'; const w = g.measureText(t).width; if (w > (v ? 66 : 104)) g.scale((v ? 66 : 104) / w, 1); g.shadowColor = c; g.shadowBlur = 5 * s; g.fillStyle = lit; g.fillText(t, 0, 0); g.shadowBlur = 0; g.fillText(t, 0, 0); g.restore();
  }
  /* banners on the wall of the practice hall, and the pads in the team's colour */
  function hall(g, T, s, x0) {
    const c1 = Art.lum(T.c1) < 0.13 ? mix(T.c1, '#ffffff', 0.12) : T.c1; g.save(); g.setTransform(s, 0, 0, s, 0, 0); g.globalCompositeOperation = 'color'; g.fillStyle = c1; g.fillRect(0, WT - 61.5, WW, 30); g.globalCompositeOperation = 'source-over';
    const say = (t, x, c) => { wide(g); g.font = font(15); g.textAlign = 'center'; const w = g.measureText(t).width + 22; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x - w / 2 + 1, WT - 87, w, 20); g.fillStyle = mix(c, '#0a0a10', 0.35); g.fillRect(x - w / 2, WT - 88, w, 20); g.fillStyle = Art.lum(c) > 0.55 ? '#1c1a22' : '#e9e9ef'; g.fillText(t, x, WT - 72.6); };
    say(T.name.toUpperCase(), WW / 2, T.c2 && T.c2 !== T.c1 ? T.c2 : '#e8e8ee'); say('PRACTICE', WW / 2 - 236, '#c4142a'); say('PRACTICE', WW / 2 + 236, '#c4142a'); g.restore();
  }
  /* the lamps of the hall in the polish of the floor: upright bars of light, broken up by the boards, a few of them red */
  function streaks(w, h, n = 1) {
    const c = mkCanvas(w, h), g = c.getContext('2d'); let s = n * 7919 + 17; const R = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 1013 >>> 0) >>> 8) / 16777216; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let x = 4, i = 0; x < w; x += 9 + R() * 21, i++) {
      const red = i % 9 === 4, bw = [2, 3, 4, 5, 7, 11, 15][Math.floor(R() * 7)], base = red ? 0.62 : bw > 9 ? 0.16 + R() * 0.12 : bw > 4 ? 0.24 + R() * 0.2 : 0.4 + R() * 0.45, from = R() < 0.55 ? 0 : R() * h * 0.5, to = R() < 0.5 ? h : h * (0.55 + R() * 0.45);
      for (let y = from; y < to;) { const bh = 5 + R() * 20, k = base * (R() < 0.16 ? 0.15 : 0.5 + R() * 0.5) * Math.min(1, (y - from + 14) / 30, (to - y + 10) / 40); g.fillStyle = red ? `rgba(214,30,52,${k})` : `rgba(250,232,234,${k})`; g.fillRect(x, y, bw, Math.min(bh, to - y)); if (R() < 0.3) { g.fillStyle = `rgba(250,232,234,${k * 0.45})`; g.fillRect(x + (R() < 0.5 ? -bw * 0.8 : bw), y, bw * 0.8, bh * 0.6); } y += bh; }
    }
    return c;
  }
  /* ---------- street courts: real asphalt, worn paint and the light of the hour ---------- */
  const GR = {};
  /* noise that repeats at its edges, from 0 to 1 */
  function cloud(n, cell, seed) { let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), O = [[cell, 0.55], [cell / 2, 0.28], [cell / 4, 0.17]].map(([c, k]) => { const m = Math.round(n / c); return { c: n / m, k, m, g: Float32Array.from({ length: m * m }, r) }; }), a = new Float32Array(n * n); for (const { c, k, m, g } of O) for (let y = 0, i = 0; y < n; y++) { const v = y / c, j = v | 0, q = (v - j) * (v - j) * (3 - 2 * (v - j)), J = j % m * m, J1 = (j + 1) % m * m; for (let x = 0; x < n; x++, i++) { const u = x / c, e = u | 0, p = (u - e) * (u - e) * (3 - 2 * (u - e)), E = e % m, E1 = (e + 1) % m, t = g[J + E] + (g[J + E1] - g[J + E]) * p, b = g[J1 + E] + (g[J1 + E1] - g[J1 + E]) * p; a[i] += (t + (b - t) * q) * k; } } return a; }
  function grain(kind) {
    if (GR[kind]) return GR[kind]; const n = 512, c = mkCanvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), P = new Uint32Array(im.data.buffer), big = cloud(n, 128, 77), mid = cloud(n, 32, 191); let s = 4242; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n * n; i++) { const q = r(), b = big[i] - 0.5, m = mid[i] - 0.5, y = i / n | 0; let v, al = 255;
      if (kind === 'wear') { const e = (big[i] * 0.55 + mid[i] * 0.45 - 0.54) / 0.13; al = clamp(e, 0, 1) * 62 + (q < 0.018 ? 80 : 0) + (r() - 0.5) * 22 * (e > 0 ? 1 : 0); P[i] = (clamp(al, 0, 255) << 24) >>> 0; continue; }
      if (kind === 'sand') v = 236 + b * 34 + Math.sin(y * 0.24 + big[i] * 16) * 5 + (r() - 0.5) * 24 - (q < 0.01 ? 40 : 0); else if (kind === 'snow') v = 243 + b * 26 + m * 12 + (r() - 0.5) * 7; else if (kind === 'concrete') v = 232 + b * 44 + m * 22 + (r() - 0.5) * 15 - (q < 0.004 ? 46 : 0);
      else v = 226 + b * 48 + m * 18 + (r() - 0.5) * 36 - (q < 0.035 ? 58 : 0) + (q > 0.985 ? 22 : 0); v = clamp(v, 0, 255) | 0; P[i] = (255 << 24 | v << 16 | v << 8 | v) >>> 0; }
    g.putImageData(im, 0, 0); return (GR[kind] = c);
  }
  function yard(R) {
    const S = R.cv.width < 420 ? 1.5 : 3, k = R.yard, Y = YARDS[k], Z = R.hour, B = R.bg, M = R.ym, w = Math.round(WW * S), h = Math.round(WH * S), c = mkCanvas(w, h), g = c.getContext('2d'), kind = { beach: 'sand', desert: 'sand', snow: 'snow', roof: 'concrete', subway: 'concrete' }[k] || 'asphalt', wx = WEATHER[R.wx] || WEATHER.clear, wm = wx.mul || [1, 1, 1];
    const pat = (n, z = 1) => { const p = g.createPattern(grain(n), 'repeat'); p.setTransform(new DOMMatrix([z, 0, 0, z * 0.8, 0, 0])); return p; }, full = () => g.setTransform(1, 0, 0, 1, 0, 0), court = () => g.setTransform(6 * S, 0, 0, 4 * S, WX * S, WT * S);
    const layer = f => { const o = mkCanvas(WW, WH), q = o.getContext('2d'), im = q.createImageData(WW, WH), P = new Uint32Array(im.data.buffer); let any = 0; for (let i = 0; i < P.length; i++) if (f(M[i], B.px[i])) { P[i] = (B.px[i] | 0xff000000) >>> 0; any = 1; } if (!any) return null; q.putImageData(im, 0, 0); return o; };
    const lay = (o, smooth) => { if (!o) return; full(); g.imageSmoothingEnabled = smooth; g.imageSmoothingQuality = 'high'; g.drawImage(o, 0, 0, w, h); };
    // the ground, and whatever stands on it
    g.fillStyle = mix(Y.apron, '#ffffff', 0.1); g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'multiply'; g.fillStyle = pat(kind, S / 3); g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; lay(layer(m => m === 1), false);
    // the paint, drawn sharp on a sheet of its own so it can wear away
    const pw = Math.round(CL * 6 * S), ph = Math.round(CW * 4 * S), pc = mkCanvas(pw, ph), q = pc.getContext('2d'); { const im = q.createImageData(pw, ph), P = new Uint32Array(im.data.buffer), f = R.ypat, A = Art.hex(mix(Y.a, '#ffffff', 0.05)), D = Art.hex(mix(Y.b, '#ffffff', 0.05)), ex = CL / pw, ey = CW / ph; for (let j = 0, i = 0; j < ph; j++) for (let x = 0; x < pw; x++, i++) P[i] = f((x + 0.5) * ex, (j + 0.5) * ey) ? A : D; q.putImageData(im, 0, 0); }
    q.setTransform(6 * S, 0, 0, 4 * S, 0, 0); const H0 = HOOPX[0], R3 = 23.75, up = v => mix(v, '#ffffff', 0.05), half = f => { for (const m of [0, 1]) { q.save(); if (m) { q.translate(CL, 0); q.scale(-1, 1); } f(m); q.restore(); } }, arc = () => { const a = Math.asin(22 / R3); q.beginPath(); q.moveTo(0, 3); q.lineTo(H0 + Math.cos(a) * R3, 3); q.arc(H0, 25, R3, -a, a); q.lineTo(0, CW - 3); };
    half(() => { q.save(); arc(); q.closePath(); q.clip(); q.fillStyle = up(Y.arc); q.fillRect(0, 0, 47, CW); q.fillStyle = up(Y.arc2); for (let i = 0; i < 24; i += 2) { const a = i * 0.26; q.beginPath(); q.moveTo(H0, 25); q.arc(H0, 25, 60, a, a + 0.26); q.fill(); } q.restore(); q.fillStyle = up(Y.key); q.fillRect(0, 17, 19, 16); q.save(); q.beginPath(); q.rect(0, 17, 19, 16); q.clip(); q.fillStyle = 'rgba(0,0,0,.07)'; for (let x = -20; x < 24; x += 8) { q.beginPath(); q.moveTo(x, 33); q.lineTo(x + 4, 33); q.lineTo(x + 16, 17); q.lineTo(x + 12, 17); q.fill(); } q.restore(); });
    q.fillStyle = up(Y.arc); q.beginPath(); q.arc(47, 25, 6.6, 0, 7); q.fill(); q.fillStyle = up(Y.key); q.beginPath(); q.arc(47, 25, 4.4, 0, 7); q.fill();
    q.strokeStyle = q.fillStyle = Y.line; q.lineWidth = 0.3; q.lineJoin = 'round'; half(m => { arc(); q.stroke(); q.strokeRect(-0.2, 17, 19.2, 16); q.beginPath(); q.arc(19, 25, 6, -Math.PI / 2, Math.PI / 2); q.stroke(); q.save(); q.setLineDash([1.15, 1.15]); q.beginPath(); q.arc(19, 25, 6, Math.PI / 2, Math.PI * 1.5); q.stroke(); q.restore(); for (const y of [16.35, 33.05]) for (const x of [6.9, 10.6, 13.7, 16.6]) q.fillRect(x, y, 0.3, 0.65); if (!m) { q.beginPath(); q.moveTo(47, 0); q.lineTo(47, CW); q.stroke(); q.beginPath(); q.arc(47, 25, 6.6, 0, 7); q.stroke(); } });
    q.lineWidth = 0.8; q.strokeRect(0, 0, CL, CW); q.setTransform(1, 0, 0, 1, 0, 0);
    q.globalCompositeOperation = 'destination-out'; { const p = q.createPattern(grain('wear'), 'repeat'); p.setTransform(new DOMMatrix([S / 2, 0, 0, S / 2.5, 60, 20])); q.fillStyle = p; q.fillRect(0, 0, pw, ph); }
    q.globalCompositeOperation = 'source-atop'; q.globalAlpha = 0.75; q.globalCompositeOperation = 'multiply'; { const p = q.createPattern(grain(kind === 'snow' || kind === 'sand' ? 'concrete' : kind), 'repeat'); p.setTransform(new DOMMatrix([S / 3, 0, 0, S / 3.75, 0, 0])); q.globalCompositeOperation = 'source-atop'; const t = mkCanvas(pw, ph), z = t.getContext('2d'); z.drawImage(pc, 0, 0); z.globalCompositeOperation = 'multiply'; z.globalAlpha = 0.8; z.fillStyle = p; z.fillRect(0, 0, pw, ph); z.globalAlpha = 1; z.globalCompositeOperation = 'destination-in'; z.drawImage(pc, 0, 0); full(); g.drawImage(t, WX * S, WT * S); }
    lay(layer(m => m === 2), true); lay(layer(m => m === 3), false);
    // the light: one small picture of how bright and how warm every spot is, laid over everything softly
    { const n = 6, lw = Math.ceil(WW / n), lh = Math.ceil(WH / n), t = mkCanvas(lw, lh), z = t.getContext('2d'), im = z.createImageData(lw, lh), D = im.data, u = mkCanvas(lw, lh), zu = u.getContext('2d'), iu = zu.createImageData(lw, lh), U = iu.data, L = R.lamps && Z.lamp && !Y.in ? R.lamps : null, sh = Z.sh || [-0.55, 0.4], cl = cloud(256, 32, 9), dap = !Y.in && !Z.lamp && R.wx === 'clear' ? { city: 0.34, beach: 0.3, snow: 0.16, roof: 0.12, desert: 0.1 }[k] || 0.16 : 0;
      for (let y = 0, i = 0; y < lh; y++) for (let x = 0; x < lw; x++, i += 4) { const X = x * n, V = y * n, fx = X / WW, fy = V / WH; let m = Z.mul, l = 0, f = 1, warm = 0; if (L) { for (const [p, e] of L) l += Math.exp(-(((X - p) / 118) ** 2 + ((V - e) / 76) ** 2)); l = Math.min(1, l * 0.95); m = [0, 1, 2].map(j => Z.mul[j] * 0.86 + ([1.1, 1.03, 0.9][j] - Z.mul[j] * 0.86) * l); }
        else if (Y.in) { const p = 0.5 + 0.5 * Math.cos((X - WW / 2) / 118 * Math.PI * 2), e = Math.exp(-(((V - 215) / 120) ** 2)); l = p * e; f = 0.52 + 0.5 * l; m = [0.96 + 0.06 * l, 1.0, 0.95 + 0.02 * l]; }
        else { const side = sh[0] < 0 ? 1 - fx : fx, d = Math.hypot(fx - 0.5 + (sh[0] < 0 ? -0.14 : 0.14), (fy - 0.44) * 0.8); f = 1.06 - side * (Z.sh ? 0.32 : 0.16) - d * d * 0.62; warm = (0.5 - side) * (Z.sh ? 0.16 : 0.07); if (dap) { const e = cl[(y * 3 & 255) * 256 + (x * 3 & 255)], o = clamp((e - 0.5) / 0.09, 0, 1); f *= 1 - dap * o * clamp(1.5 - Math.hypot(fx - (sh[0] < 0 ? 0.92 : 0.08), fy - 0.2) * 1.7, 0.15, 1); } }
        if (V < 92) f *= 0.56 + 0.44 * clamp(V / 74, 0, 1); f *= 1 - 0.34 * Math.exp(-(((V - 90) / 7) ** 2)); D[i] = clamp(m[0] * wm[0] * (f + warm) * 246, 0, 255); D[i + 1] = clamp(m[1] * wm[1] * (f + warm * 0.3) * 246, 0, 255); D[i + 2] = clamp(m[2] * wm[2] * (f - warm * 0.7) * 246, 0, 255); D[i + 3] = 255; for (let j = 0; j < 3; j++) U[i + j] = Z.add[j] * (1 - l); U[i + 3] = 255; }
      z.putImageData(im, 0, 0); zu.putImageData(iu, 0, 0); full(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = 'multiply'; g.drawImage(t, 0, 0, w, h); if (Z.add.some(v => v)) { g.globalCompositeOperation = 'lighter'; g.drawImage(u, 0, 0, w, h); }
      // lamps shine on the paint, and a wet floor holds them as long streaks
      g.globalCompositeOperation = 'screen'; const wet = R.wx === 'rain'; if (L || wet) for (const [p, e] of L || [[X0Y + 60, 0], [WW / 2, 0], [WW - X0Y - 60, 0]]) { if (L) { g.setTransform(S, 0, 0, S * 0.5, p * S, (Math.max(e, 112) + 34) * S); const G = g.createRadialGradient(0, 0, 0, 0, 0, 92); G.addColorStop(0, 'rgba(255,238,204,.26)'); G.addColorStop(1, 'rgba(255,238,204,0)'); g.fillStyle = G; g.fillRect(-92, -92, 184, 184); } if (wet) { full(); const G = g.createLinearGradient(0, 100 * S, 0, (WH - 40) * S); G.addColorStop(0, 'rgba(236,240,255,.34)'); G.addColorStop(0.5, 'rgba(210,220,255,.14)'); G.addColorStop(1, 'rgba(200,214,255,0)'); g.fillStyle = G; for (const [d, b] of [[-9, 4], [0, 9], [12, 3]]) g.fillRect((p + d) * S, 100 * S, b * S, (WH - 130) * S); } }
      full(); g.globalCompositeOperation = 'source-over'; }
    // what shines by itself keeps its own light, with a glow around it
    const em = layer((m, v) => v >>> 24 === 254); if (em) { const sky = k !== 'subway' && !!(Z.sky), t = mkCanvas(Math.ceil(WW / 5), Math.ceil(WH / 5)), z = t.getContext('2d'); z.imageSmoothingEnabled = true; z.drawImage(em, 0, 0, t.width, t.height); lay(em, false); full(); g.globalCompositeOperation = 'screen'; g.globalAlpha = Z.lit ? 0.5 : 0.16; g.imageSmoothingEnabled = true; g.drawImage(t, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    return { c, s: S, x: WX, lit: true };
  }
  const X0Y = WX;

  return { pic, yard, load, ready, have, streaks, arena, floor, boards, emblem, font, wide, IMG, FONT, HS };
})();

{
  const css3 = c => `rgb(${c & 255},${c >> 8 & 255},${c >> 16 & 255})`;
  Object.assign(Renderer.prototype, {
    /* the picture on screen is as sharp as the screen; everything made of pixels is drawn small first and then blown up without blur */
    resize(w, h, k = 1) {
      this.W = w; this.H = h; this.k = k; const K = (this.K = w * k > 3000 ? k / 2 : k), W = Math.round(w * K), H = Math.round(h * K); this.cv.width = W; this.cv.height = H;
      const layer = () => { const c = mkCanvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), b = new Art.Buf(1, 1); b.w = w; b.h = h; b.px = new Uint32Array(im.data.buffer); return { c, g, im, b }; };
      this.top = layer(); this.und = layer(); this.im = this.top.im; this.b = this.top.b; this.u = this.und.b; this.sh = new Uint8ClampedArray(w * h); this.sh2 = new Uint8ClampedArray(w * h); this.vig = null; this.lm = null;
    },
    /* which background goes with the way we are looking. The pictures for the other camera and the gym arrive when they are first needed */
    backOf() {
      const V = this.v ? this.V : null, o = V || this; if (o.back) return o.back; const view = V ? 'end' : this.yard === 'gym' ? 'gym' : this.yard ? null : 'side';
      if (!view) return (o.back = this.yardBack()); o.back = Real.arena(this, view); if (!Real.have(view)) { const me = this.home; Real.ready(view).then(() => { if (this.home === me && Real.have(view)) o.back = null; }); } return o.back;
    },
    /* a street court: the fences and trees are pixels, the ground and the light are not */
    yardBack() { return Real.yard(this); },
    under() {
      const g = this.g, K = this.K, B = this.backOf(), ox = this.ox, oy = this.oy, W = this.W, H = this.H, sx = ox + B.x, sy = oy + WT, w = B.c.width / B.s, h = B.c.height / B.s; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      const x0 = Math.max(0, -sx), y0 = Math.max(0, -sy), x1 = Math.min(W, w - sx), y1 = Math.min(H, h - sy); if (x0 > 0 || y0 > 0 || x1 < W || y1 < H) { g.fillStyle = '#08070c'; g.fillRect(0, 0, this.cv.width, this.cv.height); }
      g.imageSmoothingEnabled = !!B.lit; g.imageSmoothingQuality = 'high'; if (x1 > x0 && y1 > y0) g.drawImage(B.c, (sx + x0) * B.s, (sy + y0) * B.s, (x1 - x0) * B.s, (y1 - y0) * B.s, x0 * K, y0 * K, (x1 - x0) * K, (y1 - y0) * K);
      this.B0 = B;
    },
    /* the lamps slide across the floor as the camera moves */
    sheen() {
      const B = this.B0; if (!B.gloss) return; const g = this.g, K = this.K, [a, b, c, d] = B.sheet, off = this.v ? 0 : clamp((this.cx - this.cw / 2) * 0.16, -30, 30), offy = this.v ? clamp((this.cy - this.ch / 2) * 0.12, -24, 24) : 0; g.save(); g.setTransform(K, 0, 0, K, -this.ox * K, -this.oy * K); g.beginPath(); g.rect(a, b, c - a, d - b); if (!B.gym && !this.v) { g.rect(224, -36, 116, 27); g.clip('evenodd'); } else g.clip();
      g.globalCompositeOperation = 'screen'; g.globalAlpha = B.gym ? 0.28 : 0.46; g.imageSmoothingEnabled = true; g.drawImage(B.gloss, a - 34 + off, b - (this.v ? 26 : 0) + offy, c - a + 68, d - b + (this.v ? 52 : 0)); g.restore();
    },
    /* where the shoes touch the floor, from the lowest pixels of the drawing: [middle, half width, how high] */
    feet(s) {
      if (s.ft) return s.ft; const L = [], at = x => { for (let j = s.h - 1; j >= Math.max(0, s.h - 7); j--) if (s.px[j * s.w + x]) return j; return -1; }; let a = -1, m = 0; for (let x = 0; x <= s.w; x++) { const j = x < s.w ? at(x) : -1; if (j >= 0) { if (a < 0) { a = x; m = j; } m = Math.max(m, j); } else if (a >= 0) { if (x - a > 2) L.push([(a + x - 1) / 2 + s.x, (x - a) / 2, m + s.y]); a = -1; } } return (s.ft = L);
    },
    /* shadows go into a map of their own, are softened there, and are laid on the floor in one go */
    dim(cx, cy, rx, ry, a) { const S = this.sh, W = this.W, H = this.H; for (let y = Math.max(0, Math.ceil(cy - ry)); y <= Math.min(H - 1, cy + ry); y++) { const v = (y - cy) / ry, k = Math.sqrt(1 - v * v) * rx; for (let x = Math.max(0, Math.ceil(cx - k)); x <= Math.min(W - 1, cx + k); x++) { const u = (x - cx) / rx, i = y * W + x, n = a * Math.min(1, (1 - u * u - v * v) * 2.2); S[i] += (255 - S[i]) * n; } } },
    lay(s, x, y, up, kx, ky, a) { const S = this.sh, W = this.W, H = this.H, top = -s.y; x = Math.round(x + s.x); for (let t = Math.ceil(up * ky), n = Math.floor((top + up) * Math.abs(ky)); t <= n; t++) { const d = t / Math.abs(ky), j = Math.round(top - (d - up)), Y = Math.round(y + (ky < 0 ? -t : t)); if (j < 0 || j >= s.h || Y < 0 || Y >= H) continue; const X = x + Math.round(d * kx), f = a * (1 - d / 74); if (f <= 0) break; for (let i = 0, k = j * s.w; i < s.w; i++, k++) if (s.px[k]) { const u = X + i; if (u >= 0 && u < W) { const q = Y * W + u; S[q] += (255 - S[q]) * f; } } } },
    settle() {
      const W = this.W, H = this.H, A = this.sh, B = this.sh2, U = this.u.px; for (let n = 0; n < 2; n++) { for (let y = 0; y < H; y++) { const r = y * W; let p = A[r], c = p; for (let x = 0; x < W; x++) { const d = x < W - 1 ? A[r + x + 1] : c; B[r + x] = (p + c + c + d) >> 2; p = c; c = d; } } for (let q = 0; q < W * H; q++) { const u = q >= W ? B[q - W] : B[q], d = q < W * (H - 1) ? B[q + W] : B[q]; A[q] = (u + B[q] + B[q] + d) >> 2; } }
      for (let q = 0; q < W * H; q++) { const s = A[q]; if (s < 3) continue; const v = U[q], a = v >>> 24; if (!a) { U[q] = (s << 24 | 0x0a0408) >>> 0; continue; } const k = 1 - s / 255, o = s + a * k; U[q] = (o << 24 | (v >> 16 & 255) * a * k / o << 16 | (v >> 8 & 255) * a * k / o << 8 | (v & 255) * a * k / o) >>> 0; }
    },
    /* everything that lies on the floor: mirror images first, then the shadows */
    ground(m, S) {
      const B = this.B0, wet = this.wx === 'rain', shiny = B.sheet || wet, ox = this.ox, oy = this.oy, c = B.sheet, C = c ? [c[0] - ox, c[1] - oy, c[2] - ox, c[3] - oy] : [0, 0, this.W, this.H], sun = this.sunS, k0 = B.gym ? 0.3 : wet ? 0.34 : 0.42; this.u.px.fill(0); this.sh.fill(0);
      if (shiny) { if (!this.yard || this.yard === 'gym') for (const s of [0, 1]) { const H = this.v ? null : this.hoop[s]; if (H) { const x = this.PX(HOOPX[s], 25) - ox, y = this.PY(HOOPX[s], 25) - oy; this.u.mirror(H[1], x, y, 0, k0 * 0.7, ...C); this.u.mirror(H[0], x, y, 0, k0 * 0.7, ...C); } } for (const [s, x, y, z] of this.stood) this.u.mirror(s, x - ox, y - oy, z || 0, k0 * 0.8, ...C); for (const q of S) if (q[2]) { const p = q[3]; this.u.mirror(this.actor(q[2]).frame(p.a, p.f, p.d, p.fl, p.ball), p.x - ox, p.gy - oy, p.gy - p.y, k0, ...C); } }
      this.shadows(m, S); this.settle(); const U = this.und; U.g.putImageData(U.im, 0, 0); const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.drawImage(U.c, 0, 0, this.cv.width, this.cv.height);
    },
    shadows(m, S) {
      const cs = this.sunS, ox = this.ox, oy = this.oy, day = this.yard && this.yard !== 'gym' && !this.lampMap, hall = !this.yard || this.yard === 'gym' || this.lampMap;
      for (const s of [0, 1]) { const o = s ? 1 : -1, hx = this.PX(HOOPX[s], 25) - ox, hy = this.PY(HOOPX[s], 25) - oy; this.dim(hx, hy, 7.5, 3.8, 0.3); if (this.v) { const f = hy + oy < this.ch / 2 ? -1 : 1; this.dim(hx, hy + f * 7, 13, 3, 0.34); continue; } if (cs) this.lay(this.hoop[s][0], hx, hy, 0, cs[0], cs[1], 0.4); else this.dim(hx + o * 7, hy + 1, 3.4, 9, 0.3); this.dim(hx + o * 26, hy + 2, 15, 5, 0.34); }
      for (const q of S) {
        const e = q[2]; if (!e) continue; const p = q[3], s = this.actor(e).frame(p.a, p.f, p.d, p.fl, p.ball), x = p.gx - ox, y = p.gy - oy, h = Math.max(0, p.h || 0), k = clamp(1 - h / 52, 0.4, 1), up = Math.max(0, p.gy - p.y);
        if (cs) this.lay(s, p.x - ox, y, up, cs[0], cs[1], 0.5); else if (hall) { this.lay(s, p.x - ox, y, up, 0.62, 0.30, 0.20); this.lay(s, p.x - ox, y, up, -0.62, 0.30, 0.20); this.lay(s, p.x - ox, y, up, 0.30, -0.16, 0.13); } else if (day) this.lay(s, p.x - ox, y, up, 0.5, 0.26, 0.42);
        this.dim(x, y, 10.5 * k, 4.8 * k, 0.42 * k + 0.06); if (h < 2.5) for (const [a, w, b] of this.feet(s)) this.dim(p.x - ox + a, y + Math.min(3, b) - 0.6, w + 1.4, 2.2, 0.62);
      }
      for (const [s, x, y, z] of this.stood) { if (cs) this.lay(s, x - ox, y - oy, z || 0, cs[0], cs[1], 0.45); else if (hall) this.lay(s, x - ox, y - oy, z || 0, 0.5, 0.28, 0.16); else if (day) this.lay(s, x - ox, y - oy, z || 0, 0.5, 0.26, 0.38); this.dim(x - ox, y - oy, 9, 4, 0.4); }
      const spare = m.balls ? (m.cm ? [...m.balls, m.cm.b, ...m.cm.balls] : m.balls) : []; for (const q of spare) if (!q.h) { const k = clamp(1 - q.z / 26, 0.4, 1); this.dim(this.PX(q.x, q.y) - ox, this.PY(q.x, q.y) - oy, 4.6 * k, 2.6 * k, 0.6 * k + 0.05); }
      const b = m.b; if (!b.h && !m.brk && !(b.k === 'dead' && m.ph === 'ft')) { const k = clamp(1 - b.z / 26, 0.4, 1); this.dim(this.PX(b.x, b.y) - ox, this.PY(b.x, b.y) - oy, 4.6 * k, 2.6 * k, 0.6 * k + 0.05); }
    },
    /* the pixels go on, then the air of the hall: darker corners and a little glare from the top */
    over() {
      const g = this.g, W = this.cv.width, H = this.cv.height; this.top.g.putImageData(this.im, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false; g.drawImage(this.top.c, 0, 0, W, H); if (!this.B0.lit) return;
      if (!this.vig) { const c = (this.vig = mkCanvas(Math.ceil(W / 4), Math.ceil(H / 4))), q = c.getContext('2d'), w = c.width, h = c.height, a = q.createRadialGradient(w / 2, h * 0.56, Math.min(w, h) * 0.38, w / 2, h * 0.56, Math.hypot(w, h) * 0.6); a.addColorStop(0, 'rgba(6,3,8,0)'); a.addColorStop(0.55, 'rgba(6,3,8,.16)'); a.addColorStop(1, 'rgba(6,3,8,.62)'); q.fillStyle = a; q.fillRect(0, 0, w, h); }
      g.imageSmoothingEnabled = true; g.drawImage(this.vig, 0, 0, W, H);
    },
    /* house lights down, spotlights up. Each one is a pool on the floor and a soft beam coming down to it */
    lights() {
      const S = this.show, d = S.dark; if (!(d > 0.01)) return; const w = Math.ceil(this.W / 2), h = Math.ceil(this.H / 2), mk = () => { const c = mkCanvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h); return { c, g, im, px: new Uint32Array(im.data.buffer) }; }; if (!this.lm || this.lm[0].c.width !== w || this.lm[0].c.height !== h) this.lm = [mk(), mk()];
      const [M, A] = this.lm, L = S.spots.map(s => { const c = Art.rgb(s.c || '#ffffff'); return { x: s.x - this.ox, y: s.y - this.oy, rx: s.r * 1.12, ry: s.r * 0.6, k: s.soft ? 0.5 : 1, c }; });
      for (let j = 0, q = 0; j < h; j++) { const y = j * 2 + 1, row = []; for (const s of L) { const dy = (y - s.y) / s.ry, up = s.y - y, b = up > -s.ry * 0.3 ? s.rx * Math.max(0.16, 0.98 - Math.max(0, up) / 230 * 0.8) : 0, f = clamp(1 - up / 260, 0, 1); if (Math.abs(dy) < 1.25 || b > 0) row.push([s, dy * dy, b, f]); }
        for (let i = 0; i < w; i++, q++) { const x = i * 2 + 1; let k = 1 - d, r = 0, g = 0, b = 0; for (const [s, dy, bw, f] of row) { const u = Math.abs(x - s.x); let on = 0, bm = 0; if (u < s.rx * 1.25) { const e = 1.3 - u * u / (s.rx * s.rx) - dy; on = e > 0 ? Math.min(1, e * 1.7) : 0; } if (u < bw) { const e = 1 - u / bw; bm = Math.min(1, e * 2.4) * f; } if (!on && !bm) continue; k += d * Math.max(on, bm * 0.42) * s.k; const e = (on * 20 + bm * 34) * d * s.k / 255; r += s.c[0] * e; g += s.c[1] * e; b += s.c[2] * e; }
          k = Math.min(1, k) * 255; M.px[q] = (255 << 24 | Math.min(255, k + 14 * d) << 16 | k << 8 | k) >>> 0; A.px[q] = (255 << 24 | Math.min(255, b) << 16 | Math.min(255, g) << 8 | Math.min(255, r)) >>> 0; } }
      const g = this.g, W = this.cv.width, H = this.cv.height; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; M.g.putImageData(M.im, 0, 0); A.g.putImageData(A.im, 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(M.c, 0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.drawImage(A.c, 0, 0, W, H); g.globalCompositeOperation = 'source-over';
    }
  });
}
