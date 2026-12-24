'use strict';
/* Your own team logos: picture files the player loads are cut down to pixels in their browser and kept on that device.
   A picture becomes a 256 by 256 map of a few flat colours; Logos.get() then picks the commonest colour under every
   game pixel, so shapes and colours stay exactly those of the picture and nothing blurs. */
const MyLogos = (() => {
  const N = 256, IDS = 'ATL BOS CLE NOP CHI DAL DEN GSW HOU LAC LAL MIA MIL MIN BKN NYK ORL IND PHI PHX POR SAC SAS OKC TOR UTA MEM WAS DET CHA'.split(' ');
  const ALSO = { gs: 'GSW', no: 'NOP', ny: 'NYK', sa: 'SAS', utah: 'UTA', wsh: 'WAS', pho: 'PHX', brk: 'BKN', cho: 'CHA', sixers: 'PHI', blazers: 'POR', wolves: 'MIN', mavs: 'DAL', cavs: 'CLE', okc: 'OKC', warrior: 'GSW' };
  let own = {};

  /* which team a file is for, from its name: team name first, then short code, then city */
  function match(file) {
    const raw = String(file).replace(/\.[a-z0-9]+$/i, '').toLowerCase(), t = raw.replace(/[^a-z0-9]/g, ''), words = raw.split(/[^a-z0-9]+/).filter(Boolean), id = raw.match(/16106127(\d\d)/);
    if (id && IDS[id[1] - 37]) return IDS[id[1] - 37];
    for (const T of TEAMS.slice().sort((a, b) => b[1].length - a[1].length)) if (t.includes(T[1].toLowerCase().replace(/[^a-z0-9]/g, ''))) return T[2];
    for (const w of words) if (ALSO[w] || TEAMS.some(T => T[2].toLowerCase() === w)) return ALSO[w] || w.toUpperCase();
    for (const T of TEAMS) if (T[0].length > 2 && T[0] !== 'Los Angeles' && t.includes(T[0].toLowerCase().replace(/[^a-z0-9]/g, ''))) return T[2];
    return null;
  }

  /* picture -> { p: colours, r: runs } */
  function load(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), im = new Image(); im.onerror = () => { URL.revokeObjectURL(url); no(Error('not a picture')); };
      im.onload = () => { try { ok(cut(im)); } catch (e) { no(e); } finally { URL.revokeObjectURL(url); } }; im.src = url;
    });
  }
  function shrink(im, sx, sy, sw, sh, w, h, dx = 0, dy = 0, W = w, H = h) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, sx, sy, sw, sh, dx, dy, w, h); return g.getImageData(0, 0, W, H).data; }
  function cut(im) {
    const iw = im.naturalWidth || 512, ih = im.naturalHeight || 512, big = Math.min(4, Math.max(1, 768 / Math.max(iw, ih))) > 1 || Math.max(iw, ih) > 1024 ? 768 / Math.max(iw, ih) : 1, w = Math.max(1, Math.round(iw * big)), h = Math.max(1, Math.round(ih * big));
    const base = document.createElement('canvas'); base.width = w; base.height = h; const g = base.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h); const D = g.getImageData(0, 0, w, h), d = D.data;
    // a flat backdrop round the logo is cleared from the edges in; the same colour inside the logo stays
    const at = i => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], cor = [0, w - 1, (h - 1) * w, h * w - 1], c0 = at(0), near = (i, c, t) => Math.abs(d[i * 4] - c[0]) + Math.abs(d[i * 4 + 1] - c[1]) + Math.abs(d[i * 4 + 2] - c[2]) < t;
    if (cor.every(i => d[i * 4 + 3] > 250 && near(i, c0, 24))) {
      const st = [], seen = new Uint8Array(w * h), add = i => { if (!seen[i] && near(i, c0, 60)) { seen[i] = 1; st.push(i); } }; for (let x = 0; x < w; x++) { add(x); add((h - 1) * w + x); } for (let y = 0; y < h; y++) { add(y * w); add(y * w + w - 1); }
      while (st.length) { const i = st.pop(), x = i % w; d[i * 4 + 3] = 0; if (x) add(i - 1); if (x < w - 1) add(i + 1); if (i >= w) add(i - w); if (i < w * (h - 1)) add(i + w); } g.putImageData(D, 0, 0);
    }
    let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 - x0 < 8 || y1 - y0 < 8) throw Error('empty picture');
    // trimmed and centred, never stretched
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = (N - 4) / Math.max(bw, bh), tw = bw * k, th = bh * k, px = shrink(base, x0, y0, bw, bh, tw, th, (N - tw) / 2, (N - th) / 2, N, N);
    // the picture's own flat colours: the commonest ones away from soft edges, a clear step apart
    const cnt = new Map(), col = i => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], far = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.25, a[2] - b[2]);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (px[i * 4 + 3] < 250) continue; const c = col(i); if (far(c, col(i + 1)) > 14 || far(c, col(i - 1)) > 14 || far(c, col(i + N)) > 14 || far(c, col(i - N)) > 14) continue; const key = (c[0] >> 3) << 10 | (c[1] >> 3) << 5 | c[2] >> 3, q = cnt.get(key) || [0, 0, 0, 0]; q[0]++; for (let m = 0; m < 3; m++) q[m + 1] += c[m]; cnt.set(key, q); }
    const all = [...cnt.values()].sort((a, b) => b[0] - a[0]).map(q => [q[0], [q[1] / q[0], q[2] / q[0], q[3] / q[0]]]), tot = all.reduce((s, q) => s + q[0], 0) || 1, P = [];
    for (const [n, c] of all) { if (P.length >= 14) break; if (n / tot > 0.0012 && P.every(p => far(p, c) > 30)) P.push(c.map(Math.round)); }
    if (!P.length) { const c = [0, 0, 0]; let n = 0; for (let i = 0; i < N * N; i++) if (px[i * 4 + 3] > 200) { n++; for (let m = 0; m < 3; m++) c[m] += px[i * 4 + m]; } P.push(c.map(v => Math.round(v / n))); }
    let r = '', last = -1, run = 0; const put = () => { if (run) r += String.fromCharCode(65 + last) + (run > 1 ? run.toString(36) : ''); };
    for (let i = 0; i < N * N; i++) { let v = 0; if (px[i * 4 + 3] >= 128) { const c = col(i); let b = 1e9; for (let j = 0; j < P.length; j++) { const f = far(P[j], c); if (f < b) { b = f; v = j + 1; } } } if (v !== last) { put(); last = v; run = 0; } run++; } put();
    return { p: P.map(c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('')), r };
  }

  /* a stored logo, checked before it is trusted */
  function unpack(o) {
    if (!o || !Array.isArray(o.p) || !o.p.length || o.p.length > 14 || !o.p.every(c => /^#[0-9a-f]{6}$/.test(c)) || typeof o.r !== 'string' || !/^(?:[A-O][0-9a-z]*)+$/.test(o.r)) return null;
    const m = new Uint8Array(N * N); let i = 0; for (const [, c, n] of o.r.matchAll(/([A-O])([0-9a-z]*)/g)) { const k = n ? parseInt(n, 36) : 1, v = c.charCodeAt(0) - 65; if (v > o.p.length || i + k > N * N) return null; m.fill(v, i, i + k); i += k; } return i === N * N ? { n: N, m, p: o.p } : null;
  }
  const set = (key, o) => { const u = KITS[key] && unpack(o); if (!u) return false; own[key] = o; Logos.own(key, u); return true; };
  const drop = key => { delete own[key]; Logos.own(key, null); };
  const start = saved => { for (const k in saved || {}) set(k, saved[k]); };
  return { match, load, set, drop, start, all: () => own, has: k => !!own[k], count: () => Object.keys(own).length };
})();
