'use strict';
/* Keyboard, touch and controllers, for one to four people. read(k, off) gives the match what player k is pressing.
   off = that player's team has the ball, which decides what the shoot / steal button means on a controller. */
const Input = (() => {
  const ONE = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', Space: 'shoot', KeyL: 'shoot', KeyJ: 'pass', KeyF: 'pass', KeyK: 'move', KeyG: 'move', KeyE: 'tk', KeyI: 'tk', KeyQ: 'sp', KeyU: 'sp', KeyR: 'pl', KeyO: 'pl', KeyC: 'ta' };
  const TWO = [{ KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r', ShiftLeft: 'run', Space: 'shoot', KeyF: 'pass', KeyG: 'move', KeyE: 'tk', KeyQ: 'sp', KeyR: 'pl', KeyC: 'ta' }, { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', ShiftRight: 'run', Enter: 'shoot', NumpadEnter: 'shoot', Period: 'pass', Slash: 'move', Comma: 'tk', KeyM: 'sp', KeyN: 'pl', KeyL: 'ta', Numpad6: 'ta', Numpad4: 'sp', Numpad5: 'pl', Numpad0: 'shoot', Numpad1: 'pass', Numpad2: 'move', Numpad3: 'tk', NumpadDecimal: 'run' }];
  const mk = () => ({ key: {}, edge: {}, num: -1, pad: null }), P = [mk(), mk(), mk(), mk()], S = { two: false, n: 1, stick: { x: 0, y: 0, on: false }, btn: {}, last: 'keys', nav: [], seen: 0 };
  const find = c => { if (!S.two) return ONE[c] ? [0, ONE[c]] : null; for (const i of [0, 1]) if (TWO[i][c]) return [i, TWO[i][c]]; return null; };
  function down(e) { const f = find(e.code); if (!f) return false; const p = P[f[0]]; if (!p.key[f[1]]) p.edge[f[1]] = true; p.key[f[1]] = true; S.last = 'keys'; return true; }
  function up(e) { for (const i of [0, 1]) { const k = (S.two ? TWO[i] : i ? {} : ONE)[e.code]; if (k) P[i].key[k] = false; } }
  function clear() { for (const p of P) { p.key = {}; p.edge = {}; p.num = -1; if (p.pad) p.pad.edge = {}; } S.btn = {}; S.stick.x = S.stick.y = 0; S.stick.on = false; }

  /* ---------- controllers ---------- */
  const list = () => { try { return [...navigator.getGamepads()].filter(g => g && g.connected && g.buttons.length > 9); } catch (e) { return []; } };
  const held = (g, i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.4));
  let was = [], rep = {};
  /* read every controller once a frame. Alone, any of them is player 1. With more people the controllers go to the last ones in line, and whoever is left over has the keyboard:
     two people and one controller means player 2 holds it, four people and two controllers means players 3 and 4 do */
  const whoOf = (n, have) => (S.n < 2 ? 0 : Math.max(0, S.n - have) + n);
  function poll(now) {
    const G = list(); S.seen = G.length; S.nav = []; for (const p of P) if (p.pad) p.pad.on = false;
    G.slice(0, Math.max(2, S.n)).forEach((g, n) => {
      const who = whoOf(n, G.length); if (who > 3 || (S.n > 1 && who >= S.n)) return; const p = P[who], w = was[g.index] || {}, b = {}; for (let i = 0; i < 16; i++) b[i] = held(g, i);
      let x = g.axes[0] || 0, y = g.axes[1] || 0; const d = hyp(x, y); if (d < 0.24) x = y = 0; else { const k = Math.min(1, (d - 0.2) / 0.7) / d; x *= k; y *= k; } if (b[14]) x = -1; if (b[15]) x = 1; if (b[12]) y = -1; if (b[13]) y = 1; if ((b[12] || b[13]) && (b[14] || b[15])) { x *= 0.707; y *= 0.707; }
      const rx = g.axes[2] || 0, ry = g.axes[3] || 0, rd = hyp(rx, ry), q = p.pad && p.pad.on !== undefined ? p.pad : { edge: {} }, press = i => b[i] && !w[i]; for (const i in b) if (press(i)) { q.edge[i] = true; S.last = 'pad'; }
      // a shoulder button on its own counts when it is let go, because both together are the takeover
      if (press(4)) q.l = true; if (press(5)) q.r = true; if (b[4] && b[5]) q.l = q.r = false; if (w[4] && !b[4] && q.l) { q.l = false; q.edge.sp = true; } if (w[5] && !b[5] && q.r) { q.r = false; q.edge.pl = true; }
      if (d > 0.5) S.last = 'pad'; if (rd > 0.62 && !(w.rd > 0.62)) q.flick = [rx / rd, ry / rd]; Object.assign(q, { on: true, g, x, y, b }); p.pad = q; was[g.index] = Object.assign({}, b, { rd });
      // moving through menus: the first press counts at once, then it repeats
      const dx = x > 0.55 ? 1 : x < -0.55 ? -1 : 0, dy = y > 0.55 ? 1 : y < -0.55 ? -1 : 0, r = rep[g.index] || (rep[g.index] = { k: '', t: 0 }), k = dx + ',' + dy; if (k !== r.k) { r.k = k; r.t = now + 0.36; if (dx || dy) S.nav.push({ dx: dy ? 0 : dx, dy }); } else if ((dx || dy) && now > r.t) { r.t = now + 0.13; S.nav.push({ dx: dy ? 0 : dx, dy }); }
      if (press(0)) S.nav.push({ ok: 1 }); if (press(1)) S.nav.push({ back: 1 }); if (press(9)) S.nav.push({ start: 1 }); if (press(8)) S.nav.push({ sel: 1 }); if (press(4)) S.nav.push({ tab: -1 }); if (press(5)) S.nav.push({ tab: 1 });
    });
  }
  function rumble(k, big, small, ms) { const p = P[k] && P[k].pad; try { const v = p && p.on && p.g.vibrationActuator; if (v) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: big, weakMagnitude: small }).catch(() => {}); } catch (e) { /* no motor */ } }

  function read(k, off) {
    const p = P[k], K = p.key, E = p.edge, q = p.pad && p.pad.on ? p.pad : null; let x = (K.r ? 1 : 0) - (K.l ? 1 : 0), y = (K.d ? 1 : 0) - (K.u ? 1 : 0); const d = hyp(x, y); if (d) { x /= d; y /= d; }
    let run = !!K.run, shoot = !!K.shoot, shootP = !!E.shoot, passP = !!E.pass, moveP = !!E.move, tkP = !!E.tk, spP = !!E.sp, plP = !!E.pl, taP = !!E.ta;
    if (!k) { const s = S.stick, B = S.btn; if (s.on) { const h = hyp(s.x, s.y); if (h > 0.22) { x = s.x / h * Math.min(1, h * 1.3); y = s.y / h * Math.min(1, h * 1.3); run = h > 0.82; } } shoot = shoot || !!B.shoot; }
    if (q) {
      if (q.x || q.y) { x = q.x; y = q.y; } const b = q.b, e = q.edge; run = run || b[7] || b[6]; shoot = shoot || b[3] || (b[2] && off); shootP = shootP || !!e[3] || !!(e[2] && off); passP = passP || !!e[0]; moveP = moveP || !!e[1] || !!(e[2] && !off); taP = taP || !!e[10]; tkP = tkP || !!e[11] || !!(e[4] && b[5]) || !!(e[5] && b[4]);
      spP = spP || !!e.sp; plP = plP || !!e.pl;
      if (q.flick) { moveP = true; if (off) { x = q.flick[0]; y = q.flick[1]; } q.flick = null; } q.edge = {};
    }
    const i = { mx: x, my: y, sprint: run, shoot, shootP, passP, moveP, tkP, spP, plP, taP, passTo: p.num }; p.edge = {}; p.num = -1; return i;
  }
  return { S, P, down, up, clear, poll, read, rumble, find, get pads() { return S.seen; }, set two(v) { this.people = v ? 2 : 1; }, get two() { return S.two; }, set people(n) { S.n = n; S.two = n > 1; clear(); }, get people() { return S.n; },
    /* what person k is holding: a controller, or one half of the keyboard. null: nothing left for them */
    has(k) { const g = Math.min(S.seen, S.n), first = S.n - g; return k >= first ? 'pad' : k < 2 ? 'keys' : null; }, press(k) { S.btn[k] = true; P[0].edge[k] = true; }, lift(k) { S.btn[k] = false; }, slot(n) { P[0].num = n; } };
})();
