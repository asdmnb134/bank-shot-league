'use strict';
/* Pictures for the menus: badge medals, the trophy, player cards. */
const Screens = (() => {
  const ICON = {
    dead: ['..##.##..', '.#.....#.', '#..###..#', '..#...#..', '..#.#.#..', '..#...#..', '#..###..#', '.#.....#.', '..##.##..'], range: ['....#....', '...###...', '..#.#.#..', '....#....', '....#....', '....#....', '..#####..', '.#.....#.', '#.......#'], ankle: ['.##......', '.##......', '.###.....', '..###....', '..####...', '..######.', '.########', '.########', '#.#.#.#..'],
    poster: ['....##...', '...####..', '...####..', '#...##...', '##.####..', '.######..', '...###...', '..##.##..', '.##...##.'], acro: ['..##.....', '..##...#.', '.####.##.', '#.####...', '..##.....', '..###....', '.##.##...', '##...##..', '.......#.'], pick: ['.#.#.#...', '.#.#.#.#.', '.#.#.#.#.', '.#######.', '#.######.', '########.', '.#######.', '..#####..', '..####...'],
    wall: ['#########', '#..#..#.#', '#########', '#.#..#..#', '#########', '#..#..#.#', '#########', '#.#..#..#', '#########'], clutch: ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....'], heat: ['....#....', '...##....', '...###.#.', '.#.####..', '.##.####.', '######.##', '##..#..##', '.##...##.', '..#####..']
  };
  const TONE = [['#8a5a34', '#c98a54', '#5a3418'], ['#9aa4c0', '#dfe6f6', '#5a6484'], ['#d99a1e', '#ffe07a', '#8a5a0c'], ['#59b8e8', '#d6f6ff', '#2a6a9a']], GREY = ['#2e2b31', '#4a474f', '#1a191c'];
  /* a small coin with the badge's picture on it: bronze, silver or gold, grey if not earned yet */
  function coin(cv, k, l) {
    const n = 19, B = new Art.Buf(n, n), T = l ? TONE[l - 1] : GREY, c = T.map(h => Art.hex(h)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = Math.abs(x - 9), dy = Math.abs(y - 9), d = Math.max(dx + dy * 0.5, dy * 1.06); if (d < 9.6) B.set(x, y, d > 8.5 ? Art.INK : d > 7.3 ? (x + y < 18 ? c[1] : c[2]) : c[0]); }
    const I = ICON[k]; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (I[y][x] === '#') { B.set(5 + x, 6 + y, c[2]); } for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (I[y][x] === '#') B.set(5 + x, 5 + y, l ? Art.hex('#ffffff') : Art.hex('#87838d'));
    cv.width = cv.height = n; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(B.px.buffer), n, n), 0, 0);
  }
  /* the big gold trophy, with a glint that crosses it now and then */
  let cim; function cup(cv, t = 0) {
    if (!cv) return; if (!cim) { cim = new Image(); cim.src = 'img/cup.webp'; cim.onload = () => { cim.ok = 1; document.querySelectorAll('canvas[data-cup]').forEach(c => cup(c, t)); }; } if (!cim.ok) return; const W = 480, H = 792, g = cv.getContext('2d'); if (cv.width !== W) { cv.width = W; cv.height = H; }
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.drawImage(cim, 0, 0, W, H); const x = (t * 330) % 2600 - 500; if (x < W + 60) { g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(x, 0, x + 150, 90); l.addColorStop(0, 'rgba(255,244,205,0)'); l.addColorStop(0.5, 'rgba(255,248,222,.62)'); l.addColorStop(1, 'rgba(255,244,205,0)'); g.fillStyle = l; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  }
  const medal = (k, l) => `<canvas class="bdg" data-bdg="${k}" data-l="${l}"></canvas>`;
  const icons = el => el.querySelectorAll('canvas[data-bdg]').forEach(c => coin(c, c.dataset.bdg, +c.dataset.l));
  return { ICON, TONE, coin, cup, medal, icons };
})();
