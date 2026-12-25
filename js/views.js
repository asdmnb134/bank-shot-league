'use strict';
/* The arena seen from behind your player: the same floor stood on its end, with the stands, the benches and the hoops set around it to match. The picture itself is a render, see real.js. */
{
  const VX = 176, X0 = VX, Y0 = WT, cw = CW * SX, ch = CL * SY, VW = cw + VX * 2, VH = ch + WT + 78, hx = c => Art.hex(c), mix = (a, b, k) => Art.mixh(a, b, k);
  Object.assign(Renderer.prototype, {
    makeV() {
      const T = this.home, V = (this.V = { bg: { w: VW, h: VH }, x: VX }), P = this.pals;
      // the crowd: rows behind the far basket, rows down both sides, and the backs of heads at the near end
      const all = [], add = (x, y, d, row) => all.push({ x: Math.round(x), y: Math.round(y), d, row, a: pick(P), ph: rnd(10), th: rnd(0.12, 1), sp: rnd(0.8, 1.25), up: 0, it: this.item ? this.item() : null });
      for (let q = 3; q >= 0; q--) for (let x = -VX + 6 + (q % 2) * 7; x < cw + VX - 4; x += 15) { if (Math.random() < 0.05 || (q < 1 && Math.abs(x - cw / 2) < 26)) continue; add(x, -44 - q * 16, 0, 'top'); }
      for (let q = 5; q >= 0; q--) for (let y = 4; y < ch + 10; y += 18) { add(-68 - q * 17, y - q * RISE, 2, 'side'); add(cw + 58 + q * 17, y - q * RISE, 6, 'side'); }
      for (let q = 0; q < 2; q++) for (let x = -VX + 6 + (q % 2) * 7; x < cw + VX - 4; x += 15) { if (Math.random() < 0.05) continue; add(x, ch + 58 + q * 16, 4, 'low'); }
      all.sort((a, b) => a.y - b.y); V.low = all.filter(f => f.row === 'low'); V.fans = all.filter(f => f.row !== 'low'); V.cams = this.cams.length ? [[34, -20, 0], [cw - 34, -20, 0]].map(([x, y, d], i) => ({ x, y, d, a: this.cams[i].a })) : [];
      V.seats = [0, 1].map(t => Array.from({ length: 7 }, (_, i) => [-26, t ? 28 + i * 17 : 236 + i * 17]));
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
      const o = this.refs[0], b = m.b; if (o) { const w = clamp(b.x - (m.pos != null ? m.dir(m.pos) : 1) * 9, 24, 70), dx = w - o.x, v = clamp(dx * 1.4, -17, 17); if (Math.abs(dx) > 40) o.x = w; else o.x += v * dt; o.ph += Math.abs(v) * dt * 0.95; const mv = Math.abs(v) > 2.6, up = m.ph === 'live' && b.k === 'shot' && b.shot && b.shot.val === 3, a = mv && !up ? (Math.abs(v) > 12 ? 'sprint' : 'run') : up ? 'refup' : this.refT > t ? 'ref3' : 'idle', k = a === 'run' || a === 'sprint' ? Math.floor(o.ph * 1.15) % 8 : Math.floor(t * 4) % (a === 'idle' ? 4 : 2), x = cw + 7, y = this.PY(o.x, 25); const s = o.a.frame(a, k, a === 'run' || a === 'sprint' ? this.D8(v, 0) : 6); this.stood.push([s, x, y]); B.blit(s, x - ox, y - oy); }
    }
  });
}
