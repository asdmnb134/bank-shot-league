'use strict';
/* The arena seen from behind your player: the same floor stood on its end, with the stands, the benches and the hoops set around it to match. Built the first time somebody picks that camera. */
{
  const VX = 176, X0 = VX, Y0 = WT, cw = CW * SX, ch = CL * SY, VW = cw + VX * 2, VH = ch + WT + 78, hx = c => Art.hex(c), mix = (a, b, k) => Art.mixh(a, b, k);
  Object.assign(Renderer.prototype, {
    makeV() {
      const T = this.home, B = new Art.Buf(VW, VH), V = (this.V = { bg: B, x: VX }), P = this.pals, F = this.floor, W = F.W, r = (s => () => ((s = (s * 16807) % 2147483647) / 2147483647))(19), jit = (h, k) => { const c = Art.rgb(h), v = 1 + (r() - 0.5) * k; return Art.pack(c[0] * v, c[1] * v, c[2] * v); };
      // the crowd: rows behind the far basket, rows down both sides, and the backs of heads at the near end
      const all = [], add = (x, y, d, row) => all.push({ x: Math.round(x), y: Math.round(y), d, row, a: pick(P), ph: rnd(10), th: rnd(0.12, 1), sp: rnd(0.8, 1.25), up: 0, it: this.item ? this.item() : null });
      for (let q = 3; q >= 0; q--) for (let x = -VX + 6 + (q % 2) * 7; x < cw + VX - 4; x += 15) { if (Math.random() < 0.05 || (q < 1 && Math.abs(x - cw / 2) < 26)) continue; add(x, -44 - q * 16, 0, 'top'); }
      for (let q = 5; q >= 0; q--) for (let y = 4; y < ch + 10; y += 18) { add(-68 - q * 17, y, 2, 'side'); add(cw + 58 + q * 17, y, 6, 'side'); }
      for (let q = 0; q < 2; q++) for (let x = -VX + 6 + (q % 2) * 7; x < cw + VX - 4; x += 15) { if (Math.random() < 0.05) continue; add(x, ch + 58 + q * 16, 4, 'low'); }
      all.sort((a, b) => a.y - b.y); V.low = all.filter(f => f.row === 'low'); V.fans = all.filter(f => f.row !== 'low'); V.cams = this.cams.length ? [[34, -20, 0], [cw - 34, -20, 0]].map(([x, y, d], i) => ({ x, y, d, a: this.cams[i].a })) : [];
      // stands and aprons
      B.px.fill(hx('#1b1830')); for (let y = 0; y < VH; y++) if (y % 16 === 6 && (y < Y0 - 30 || y > Y0 + ch + 30)) B.rect(0, y, VW, 1, hx('#2a2646')); for (let x = 0; x < VX - 50; x += 17) { B.rect(x + 1, Y0 - 10, 1, ch + 40, hx('#2a2646')); B.rect(VW - 2 - x, Y0 - 10, 1, ch + 40, hx('#2a2646')); }
      B.rect(X0 - 60, Y0 - 36, cw + 112, ch + 78, hx('#37304c')); B.rect(X0 - 58, Y0 - 34, cw + 108, ch + 74, F.ap2); B.rect(X0 - 50, Y0 - 32, cw + 92, ch + 68, F.apc);
      // the boards run away from you
      const wood = new Uint32Array(cw * ch), inn = new Uint32Array(cw * ch);
      if (W.parquet) { for (let y = 0; y < ch; y += 12) for (let x = 0; x < cw; x += 18) { const v = ((x / 18 + y / 12) & 1) === 1; for (let j = 0; j < 12; j++) for (let i = 0; i < 18; i++) { const k = v ? (i / 3 | 0) : (j / 2 | 0); if (y + j < ch && x + i < cw) wood[(y + j) * cw + x + i] = inn[(y + j) * cw + x + i] = hx(i === 17 || j === 11 ? W.s : k & 1 ? W.a : W.b); } } }
      else for (let x = 0; x < cw; x += 5) { let y = -Math.floor(r() * 36); while (y < ch) { const L = 26 + Math.floor(r() * 32), c = jit(r() < 0.5 ? W.a : W.b, 0.05), d = jit(W.in, 0.05); for (let j = Math.max(0, y); j < Math.min(ch, y + L); j++) for (let i = 0; i < 5; i++) { const q = j * cw + x + i, e = j === y + L - 1; wood[q] = e ? hx(W.s) : i === 4 ? jit(mix(W.b, W.s, 0.28), 0) : c; inn[q] = e ? hx(W.s) : i === 4 ? jit(mix(W.in, W.s, 0.24), 0) : d; } y += L; } }
      if (F.in) for (let i = 0; i < inn.length; i++) { const c = Art.rgb(F.in), d = Art.rgb(W.a), v = wood[i]; inn[i] = Art.pack((v & 255) * c[0] / d[0], (v >> 8 & 255) * c[1] / d[1], (v >> 16 & 255) * c[2] / d[2]); }
      if (W.checker) for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (((x / 12 | 0) + (y / 8 | 0)) & 1) { const q = y * cw + x, v = wood[q]; wood[q] = Art.pack((v & 255) * 0.93, (v >> 8 & 255) * 0.9, (v >> 16 & 255) * 0.84); }
      const three = (x, y) => !isThree(x, y, x < 47 ? HOOPX[0] : HOOPX[1]) && (x < 47 ? x : 94 - x) < 33, key = (x, y) => { const a = x < 47 ? x : 94 - x; return a < 19 && Math.abs(y - 25) < 8; }, fc = (x, y) => hyp((x < 47 ? x : 94 - x) - 19, y - 25) < 6, cc = (x, y) => hyp(x - 47, y - 25) < 6.6, ra = (x, y) => { const a = (x < 47 ? x : 94 - x) - 5.25; return a > -1.2 && hyp(Math.max(0, a), y - 25) < 4; }, half = x => x < 47;
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const x = CL - (j + 0.5) / SY, y = (i + 0.5) / SX, x1 = x - 1.01 / SY, y1 = y + 1.6 / SX, q = j * cw + i, k = key(x, y), a = x < 47 ? x : 94 - x, ed = f => { const v = f(x, y); return v !== f(x1, y) || v !== f(x, y1); }; let c = three(x, y) ? inn[q] : wood[q]; if (F.over) c = F.over(x, y, c, r);
        if (k && F.paint) c = F.bar && Math.abs(y - 25) > 6.4 ? F.bar : F.old ? (((i >> 2) + (j >> 2)) & 1 ? F.paint : F.paint2) : F.paint;
        let ln = ed(three) || ed(key) || ed(cc) || half(x) !== half(x1) || (ed(ra) && a > 4); if (!ln && ed(fc)) ln = a > 19 || (i >> 2) & 1; if (!ln && a < 15 && a > 6 && Math.abs(Math.abs(y - 25) - 8.5) < 0.5) ln = Math.abs((a - 7) % 3.1) < 0.25; B.px[(Y0 + j) * VW + X0 + i] = ln ? F.line : c;
      }
      const e = F.rim; B.rect(X0 - 2, Y0 - 2, cw + 4, 2, e); B.rect(X0 - 2, Y0 + ch, cw + 4, 2, e); B.rect(X0 - 2, Y0, 2, ch, e); B.rect(X0 + cw, Y0, 2, ch, e); if (this.stage) { const g = hx('#f2c14a'); B.rect(X0 - 5, Y0 - 5, cw + 10, 2, g); B.rect(X0 - 5, Y0 + ch + 3, cw + 10, 2, g); B.rect(X0 - 5, Y0 - 5, 2, ch + 10, g); B.rect(X0 + cw + 3, Y0 - 5, 2, ch + 10, g); }
      if (Logos.has(T.logo)) { const n = 126, L = Logos.get(T.logo, n), a = X0 + cw / 2 - n / 2, b = Y0 + ch / 2 - 42; for (let y = 0; y < 84; y++) for (let x = 0; x < n; x++) { const v = L.px[Math.floor((y + 0.5) * 1.5) * n + x]; if (v) B.set(a + x, b + y, v); } }
      else { const L = logoGrid(T.logo, 3), C = logoCols(T.c1, T.c2), sz = L.w, at = (x, y) => (x < 0 || y < 0 || x >= sz || y >= sz ? 0 : L.a[y * sz + x]), ox = X0 + cw / 2 - sz / 2, oy = Y0 + ch / 2 - Math.round(sz / 3); for (let y = 0; y <= sz / 1.5; y++) for (let x = 0; x <= sz; x++) { const v = at(x, Math.floor(y * 1.5)); if (v) B.set(ox + x, oy + y, C[v]); } }
      // names along both baselines
      [[F.l, Y0 - 29], [F.r, Y0 + ch + 9]].forEach(([s, y]) => { const t = s.toUpperCase(), k = Math.min(3, Math.floor((cw - 10) / Art.textW(t, { bold: 1 })) || 1), w = Art.textW(t, { k, bold: 1 }), x = X0 + Math.round((cw - w) / 2); B.text(t, x + 2, y + 2 + (3 - k) * 4, hx(mix(F.dark, '#0c0a1c', Art.lum(F.dark) > 0.5 ? 0.25 : 0.6)), { k, bold: 1 }); B.text(t, x, y + (3 - k) * 4, hx(F.ink), { k, bold: 1 }); });
      // seats, both benches down the left side and the scorer's table between them
      for (const f of V.fans) B.blit(this.chair[f.row === 'top' ? 0 : f.d === 2 ? 1 : 3], X0 + f.x, Y0 + f.y); const bc = Art.prop('chair', 1, { 62: mix(T.c1, '#10102a', 0.35), 63: '#8a90a8' });
      V.seats = [0, 1].map(t => Array.from({ length: 7 }, (_, i) => [-26, t ? 28 + i * 17 : 236 + i * 17])); for (const s of V.seats.flat()) B.blit(bc, X0 + s[0], Y0 + s[1]);
      { const x = X0 - 38, y = Y0 + ch / 2 - 34; B.rect(x - 1, y - 1, 22, 76, Art.INK); B.rect(x, y, 13, 74, hx('#4a4668')); B.rect(x + 13, y, 7, 74, hx(mix(F.dark, '#0a0818', 0.45))); for (let i = 0; i < 4; i++) { B.rect(x + 3, y + 7 + i * 17, 8, 9, Art.INK); B.rect(x + 4, y + 8 + i * 17, 6, 7, hx('#6fb6e8')); } }
      for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) { const dx = Math.max(0, X0 - 20 - x, x - X0 - cw - 20) / 150, dy = Math.max(0, Y0 - 24 - y, y - Y0 - ch - 24) / 84, d = Math.min(1, hyp(dx, dy)); if (d > 0.02) B.blend(x, y, Art.pack(8, 6, 24), Math.floor((d * 0.62 + ((x + y) & 1) * 0.03) * 12) / 12); }
      // both hoops. The one with its back to you is a frame with glass you can see through
      const c = { 54: Art.lum(T.c1) < 0.12 ? '#3a3f58' : T.c1, 55: '#c6cad8', 56: '#767e98', 58: '#f4652a', 60: '#ffffff', 61: '#2a2a38' }, make = o => { const f = Art.prop('hoopf', 0, Object.assign({ 57: '#d3e4f4' }, c, o)), n = Art.prop('hoopn', 0, Object.assign({ 57: '#ff00ff' }, c, o), { edge: 60 }), g = []; for (let i = 0; i < n.px.length; i++) { const v = n.px[i]; if (v && (v & 255) > 60 && (v >> 8 & 255) < 40 && (v >> 16 & 255) > 60) { n.px[i] = 0; g.push(n.x + i % n.w, n.y + Math.floor(i / n.w)); } } return { f, n, g }; };
      V.hoop = [make({}), make({ 55: '#ff5a4d', 56: '#e02a2a' })];
    },
    sidelineV(m, dt) {
      const B = this.b, V = this.V, ox = this.ox, oy = this.oy, t = this.t;
      for (const T of m.T) {
        const bench = T.all.filter(e => !T.on.includes(e)), joy = this.benchJoy && this.benchJoy.i === T.i && t - this.benchJoy.t < 2.2, over = m.over || (m.ph === 'wait' && m.q >= 4 && m.clock <= 0), won = over && T.score > m.T[1 - T.i].score, sad = this.benchJoy && this.benchJoy.i !== T.i && t - this.benchJoy.t < 1.6 && this.benchJoy.big;
        bench.slice(0, 7).forEach((e, i) => { const s = V.seats[T.i][i], q = t * 7 + e.p.id; let a = 'sit', k = Math.floor(t * 0.6 + e.p.id * 1.7) % 3, z = 0; if (won || (joy && this.benchJoy.big && (e.p.id % 3))) { a = 'jumpjoy'; k = 1 + Math.floor(q) % 3; z = Math.abs(Math.sin(q * 0.8)) * 5; } else if (joy) { a = e.p.id % 2 ? 'sitcheer' : 'sitclap'; k = Math.floor(q) % 2; } B.blit(this.actor(e).frame(a, k, 2), s[0] - ox, s[1] - oy - z); });
        const c = this.coach[T.i], y = (T.i ? 158 : 226) + Math.sin(t * 0.3 + T.i * 2) * 5; B.blit(c.frame(won ? 'fist' : joy ? 'clap' : sad ? 'sad' : 'intro', won ? Math.floor(t * 8) % 5 : joy ? Math.floor(t * 8) % 2 : sad ? Math.floor(t * 3) % 3 : t * 0.4 % 1 < 0.75 ? 0 : 1 + Math.floor(t * 5) % 3, 2), -13 - ox, y - oy);
      }
      const o = this.refs[0], b = m.b; if (o) { const w = clamp(b.x - (m.pos != null ? m.dir(m.pos) : 1) * 9, 24, 70), dx = w - o.x, v = clamp(dx * 1.4, -17, 17); if (Math.abs(dx) > 40) o.x = w; else o.x += v * dt; o.ph += Math.abs(v) * dt * 0.95; const mv = Math.abs(v) > 2.6, up = m.ph === 'live' && b.k === 'shot' && b.shot && b.shot.val === 3, a = mv && !up ? (Math.abs(v) > 12 ? 'sprint' : 'run') : up ? 'refup' : this.refT > t ? 'ref3' : 'idle', k = a === 'run' || a === 'sprint' ? Math.floor(o.ph * 1.15) % 8 : Math.floor(t * 4) % (a === 'idle' ? 4 : 2), x = cw + 7, y = this.PY(o.x, 25); B.ellipse(x - ox, y - oy, 7, 3, Art.pack(10, 6, 24), 0.4); B.blit(o.a.frame(a, k, a === 'run' || a === 'sprint' ? this.D8(v, 0) : 6), x - ox, y - oy); }
    }
  });
}
