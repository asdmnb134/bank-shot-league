'use strict';
/* Pictures for the menus: badge medals, the trophy, player cards. */
const Screens = (() => {
  const ICON = {
    dead: ['..##.##..', '.#.....#.', '#..###..#', '..#...#..', '..#.#.#..', '..#...#..', '#..###..#', '.#.....#.', '..##.##..'], range: ['....#....', '...###...', '..#.#.#..', '....#....', '....#....', '....#....', '..#####..', '.#.....#.', '#.......#'], ankle: ['.##......', '.##......', '.###.....', '..###....', '..####...', '..######.', '.########', '.########', '#.#.#.#..'],
    poster: ['....##...', '...####..', '...####..', '#...##...', '##.####..', '.######..', '...###...', '..##.##..', '.##...##.'], acro: ['..##.....', '..##...#.', '.####.##.', '#.####...', '..##.....', '..###....', '.##.##...', '##...##..', '.......#.'], pick: ['.#.#.#...', '.#.#.#.#.', '.#.#.#.#.', '.#######.', '#.######.', '########.', '.#######.', '..#####..', '..####...'],
    wall: ['#########', '#..#..#.#', '#########', '#.#..#..#', '#########', '#..#..#.#', '#########', '#.#..#..#', '#########'], clutch: ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....'], heat: ['....#....', '...##....', '...###.#.', '.#.####..', '.##.####.', '######.##', '##..#..##', '.##...##.', '..#####..']
  };
  const TONE = [['#8a5a34', '#c98a54', '#5a3418'], ['#9aa4c0', '#dfe6f6', '#5a6484'], ['#d99a1e', '#ffe07a', '#8a5a0c'], ['#59b8e8', '#d6f6ff', '#2a6a9a']], GREY = ['#2a3568', '#3d4b8c', '#161f48'];
  /* a small coin with the badge's picture on it: bronze, silver or gold, grey if not earned yet */
  function coin(cv, k, l) {
    const n = 19, B = new Art.Buf(n, n), T = l ? TONE[l - 1] : GREY, c = T.map(h => Art.hex(h)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = Math.abs(x - 9), dy = Math.abs(y - 9), d = Math.max(dx + dy * 0.5, dy * 1.06); if (d < 9.6) B.set(x, y, d > 8.5 ? Art.INK : d > 7.3 ? (x + y < 18 ? c[1] : c[2]) : c[0]); }
    const I = ICON[k]; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (I[y][x] === '#') { B.set(5 + x, 6 + y, c[2]); } for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (I[y][x] === '#') B.set(5 + x, 5 + y, l ? Art.hex('#ffffff') : Art.hex('#6f7fc0'));
    cv.width = cv.height = n; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(B.px.buffer), n, n), 0, 0);
  }
  /* the big gold trophy, with a glint that crosses it now and then */
  function cup(cv, t = 0) {
    if (!cv) return; const c = Art.prop('bigtrophy', 0, { 50: '#f2c14a', 51: '#b07c1c', 52: '#5a3a2a' }), B = new Art.Buf(c.w, c.h), g = (t * 34) % 220 - 30; for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const v = c.px[y * c.w + x]; if (!v) continue; const d = Math.abs(x + y * 0.6 - g); B.px[y * c.w + x] = d < 2 ? Art.hex('#ffffff') : v; if (d >= 2 && d < 6) B.blend(x, y, Art.hex('#fff2b0'), 0.45); }
    if (cv.width !== c.w) { cv.width = c.w; cv.height = c.h; } cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(B.px.buffer), c.w, c.h), 0, 0);
  }
  const medal = (k, l) => `<canvas class="bdg" data-bdg="${k}" data-l="${l}"></canvas>`;
  const icons = el => el.querySelectorAll('canvas[data-bdg]').forEach(c => coin(c, c.dataset.bdg, +c.dataset.l));
  return { ICON, TONE, coin, cup, medal, icons };
})();
