'use strict';
/* Shared helpers, court geometry, ball physics, ratings, teams and names.
   Everything here is free of the DOM so it can also run in Node for testing. */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const hyp = Math.hypot;
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.28318 * Math.random());
const weighted = (list, w) => {
  let s = 0; for (const x of list) s += w(x);
  let r = Math.random() * s;
  for (const x of list) { r -= w(x); if (r <= 0) return x; }
  return list[list.length - 1];
};

/* ---------- Court (feet) ---------- */
const CL = 94, CW = 50, BR = 0.39, RIM = 0.75, RIMZ = 10;
const LEVELS = [[0, 'Rookie'], [1, 'Pro'], [2, 'Legend'], [3, 'Hall of Fame']];
let G = 32;                                              // gravity: crazy mode turns it down (see Match.tick)
const HOOPX = [5.25, 88.75], BOARDX = [4, 90];

function isThree(x, y, hx) {
  const base = hx > 47 ? 94 - x : x;
  if (base <= 14) return Math.abs(y - 25) >= 22;
  return hyp(x - hx, y - 25) >= 23.75;
}

/* One physics step. `ev` collects what the ball touched. */
function stepBall(b, dt, ev) {
  const pz = b.z;
  b.vz -= G * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;

  if (b.z < BR) {
    b.z = BR;
    if (b.vz < 0) {
      if (b.vz < -2) ev.floor = Math.max(ev.floor || 0, -b.vz);
      b.vz = b.vz < -2 ? -b.vz * 0.7 : 0;
      b.vx *= 0.84; b.vy *= 0.84;
    }
  }

  const s = b.x < 47 ? 0 : 1, hx = HOOPX[s], bx = BOARDX[s], out = s ? 1 : -1;

  // backboard, 6 ft wide and 3.5 ft tall
  if (b.y > 21.8 && b.y < 28.2 && b.z > 8.8 && b.z < 12.8) {
    const d = (bx - b.x) * out;
    if (d < BR && d > -0.25 && b.vx * out > 0) { b.x = bx - out * BR; b.vx *= -0.66; ev.board = 1; }
    else if (d <= -0.25 && d > -BR && b.vx * out < 0) { b.x = bx + out * BR; b.vx *= -0.5; ev.board = 1; }
  }

  // rim, a thin ring: push away from the closest point on it
  const dx = b.x - hx, dy = b.y - 25, h = hyp(dx, dy);
  if (h > 0.01 && h < 2 && Math.abs(b.z - RIMZ) < 1) {
    const k = RIM / h, nx = b.x - (hx + dx * k), ny = b.y - (25 + dy * k), nz = b.z - RIMZ;
    const d = hyp(nx, ny, nz) || 1e-6, R = BR + 0.05;
    if (d < R) {
      const ux = nx / d, uy = ny / d, uz = nz / d;
      b.x += ux * (R - d); b.y += uy * (R - d); b.z += uz * (R - d);
      const vn = b.vx * ux + b.vy * uy + b.vz * uz;
      if (vn < 0) {
        b.vx -= 1.52 * vn * ux; b.vy -= 1.52 * vn * uy; b.vz -= 1.52 * vn * uz;
        ev.rim = Math.max(ev.rim || 0, -vn);
      }
    }
    // wedged between rim and board
    if (b.z > 9.3 && hyp(b.vx, b.vy, b.vz) < 1.4) { b.vx -= out * 3; b.vz += 2; }
  }

  if (pz >= RIMZ && b.z < RIMZ && h < RIM - 0.08) ev.score = s + 1;

  // net slows the ball
  if (h < RIM && b.z < RIMZ && b.z > 8.3 && b.vz < 0) {
    b.vx *= 0.86; b.vy *= 0.86; b.x += (hx - b.x) * 0.03; b.y += (25 - b.y) * 0.03; if (b.vz < -11) b.vz = -11;
  }
}

/* Fly a copy of the ball ahead of time and report what happens to it. */
function flight(b) {
  const c = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz };
  let t = 0, hit = false;
  const dt = 1 / 240;
  while (t < 6) {
    const ev = {};
    stepBall(c, dt, ev); t += dt;
    if (ev.score) return { made: true, hit, t, x: c.x, y: c.y };
    if (ev.rim || ev.board) hit = true;
    if (c.z < 7.6 && c.vz < 0) break;
  }
  return { made: false, hit, t, x: c.x, y: c.y };
}

/* Pick a launch that really goes in, or really misses, under the physics above. */
function aimShot(x0, y0, z0, hx, make, sig) {
  const dx = hx - x0, dy = 25 - y0, d = hyp(dx, dy) || 0.01, ux = dx / d, uy = dy / d;
  const apex = Math.max(z0 + 0.8, RIMZ + 1.5 + d * 0.19);
  const T = Math.sqrt(2 * (apex - z0) / G) + Math.sqrt(2 * (apex - RIMZ) / G), vz = Math.sqrt(2 * G * (apex - z0));
  let last = null;
  for (let i = 0; i < 70; i++) {
    const s = make ? sig * Math.max(0, 1 - i * 0.02) : sig * (1 + i * 0.03);
    const a = gauss() * s, l = gauss() * s * 0.6;
    const v = { x: x0, y: y0, z: z0, vx: (hx + ux * a - uy * l - x0) / T, vy: (25 + uy * a + ux * l - y0) / T, vz };
    const f = flight(v);
    last = { vx: v.vx, vy: v.vy, vz, f };
    if (f.made === make) return last;
  }
  if (make) for (let k = 1; k < 9; k++) { // boxed in by the glass: go over the top of it
    const up = apex + k * 1.5, T2 = Math.sqrt(2 * (up - z0) / G) + Math.sqrt(2 * (up - RIMZ) / G), v = { x: x0, y: y0, z: z0, vx: dx / T2, vy: dy / T2, vz: Math.sqrt(2 * G * (up - z0)) }, f = flight(v);
    if (f.made) return { vx: v.vx, vy: v.vy, vz: v.vz, f };
  }
  return last;
}

/* ---------- Ratings ---------- */
const RK = ['fin', 'mid', 'tre', 'han', 'pas', 'reb', 'def', 'stl', 'blk', 'spd'];
const RN = { fin: 'Finishing', mid: 'Mid-range', tre: 'Three-point', han: 'Handles', pas: 'Passing', reb: 'Rebounding', def: 'Defense', stl: 'Steals', blk: 'Blocks', spd: 'Speed' };
const POS = ['PG', 'SG', 'SF', 'PF', 'C'];
const OFF = {
  PG: { fin: -4, mid: 2, tre: 4, han: 12, pas: 12, reb: -18, def: 0, stl: 6, blk: -28, spd: 12 },
  SG: { fin: 0, mid: 5, tre: 8, han: 4, pas: 2, reb: -12, def: 2, stl: 4, blk: -20, spd: 7 },
  SF: { fin: 4, mid: 3, tre: 2, han: -1, pas: -2, reb: -2, def: 4, stl: 0, blk: -8, spd: 3 },
  PF: { fin: 6, mid: -2, tre: -8, han: -12, pas: -8, reb: 9, def: 3, stl: -6, blk: 6, spd: -6 },
  C: { fin: 8, mid: -10, tre: -24, han: -22, pas: -12, reb: 14, def: 4, stl: -12, blk: 14, spd: -14 }
};
const WGT = {
  PG: { fin: 11, mid: 11, tre: 16, han: 17, pas: 17, reb: 2, def: 9, stl: 5, blk: 1, spd: 11 },
  SG: { fin: 13, mid: 14, tre: 20, han: 11, pas: 8, reb: 3, def: 13, stl: 6, blk: 2, spd: 10 },
  SF: { fin: 16, mid: 13, tre: 15, han: 8, pas: 7, reb: 8, def: 15, stl: 5, blk: 4, spd: 9 },
  PF: { fin: 20, mid: 11, tre: 8, han: 4, pas: 5, reb: 18, def: 15, stl: 3, blk: 10, spd: 6 },
  C: { fin: 23, mid: 6, tre: 3, han: 2, pas: 5, reb: 22, def: 15, stl: 2, blk: 17, spd: 5 }
};
const HTS = { PG: [72, 77], SG: [75, 79], SF: [78, 81], PF: [80, 83], C: [82, 87] };

/* the shown rating: stars pull away from the pack, since nobody is great at everything */
const scale = s => (s > 66 ? s + (s - 66) * 0.55 : s);
function rawOvr(p) { const w = WGT[p.pos], o = OFF[p.pos]; let s = 0; for (const k of RK) s += w[k] * (p.r[k] - o[k]); return s / 100; }
const ovr = p => Math.round(clamp(scale(rawOvr(p)), 25, 99));

function makeP(p, kind, dist, contest, en = 100) {
  const r = k => p.r[k] / 99;
  let b;
  if (kind === 'ft') return clamp(0.48 + 0.46 * r('mid'), 0.3, 0.95);
  if (kind === 'rim') b = 0.43 + 0.44 * r('fin') - contest * 0.3;
  else if (kind === 'mid') b = 0.22 + 0.42 * r('mid') - contest * 0.2 - Math.max(0, dist - 14) * 0.004;
  else b = 0.1 + 0.42 * r('tre') - contest * 0.18 - Math.max(0, dist - 24.5) * 0.022;
  return clamp(b * (0.88 + 0.12 * en / 100), 0.02, 0.96);
}

const FIRST = 'Andre,Marcus,Theo,Darius,Luka,Mateo,Kofi,Jalen,Tariq,Elias,Omar,Malik,Nico,Rashad,Dante,Isaiah,Ty,Cedric,Emeka,Jonas,Milos,Pavel,Xavier,Quincy,Desmond,Rafael,Hugo,Amir,Caleb,Trey,Felix,Sekou,Bruno,Kenji,Leon,Marquis,Noah,Oscar,Reggie,Silas,Tobias,Vince,Wes,Zeke,Alonzo,Boris,Cole,Dre,Enzo,Femi,Gabe,Hassan,Ivan,Jamal,Kai,Lamont,Moses,Nate,Otis,Percy,Rico,Shane,Terrell,Uri,Victor'.split(',');
const LAST = 'Okafor,Reyes,Bennett,Coleman,Diallo,Novak,Santos,Whitfield,Banks,Mercer,Petrov,Adeyemi,Holloway,Grant,Ibarra,Jennings,Kowalski,Lindqvist,Mbeki,Nakamura,Osei,Pruitt,Quarles,Rollins,Sato,Tillman,Underwood,Vance,Watkins,Yates,Zubair,Archer,Boone,Castillo,Dawson,Ellison,Fontaine,Gaines,Hargrove,Ivey,Jeffers,Knox,Lomax,Marsh,Nwosu,Ortega,Pope,Radic,Sterling,Traore,Upshaw,Vega,Wilder,Yoon,Abara,Bishop,Crowder,Duval,Eze,Foster,Greer,Hines,Judge,Keita,Lowry,Moss,Ndiaye,Oduya,Parrish,Rhodes,Sharpe,Toure,Voss,Winslow'.split(',');

let nextPid = 1;
function genPlayer(pos, talent, age, pot) {
  const r = {};
  const spec = pick(RK);
  for (const k of RK) r[k] = Math.round(clamp(talent + OFF[pos][k] + gauss() * 5 + (k === spec ? 6 : 0), 20, 99));
  const h = HTS[pos];
  const p = {
    id: nextPid++, fn: pick(FIRST), ln: pick(LAST), pos, ht: rint(h[0], h[1]), age, r, n: rint(0, 55),
    look: { s: rint(0, 5), h: rint(0, 22), hc: rint(0, 6), b: Math.random() < 0.5 ? rint(1, 6) : 0, hb: Math.random() < 0.25 ? 1 : 0, sl: Math.random() < 0.25 ? 1 : 0, sh: rint(0, 4), g: Math.random() < 0.05 ? 1 : 0 }
  };
  p.pot = Math.round(clamp(pot === undefined ? Math.max(ovr(p), talent + Math.max(0, 27 - age) * rnd(0.2, 2.2)) : pot, ovr(p), 99));
  return p;
}
const newLine = () => ({ min: 0, pts: 0, reb: 0, orb: 0, ast: 0, stl: 0, blk: 0, to: 0, pf: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, pm: 0 });
const fmtHt = h => Math.floor(h / 12) + "'" + (h % 12) + '"';
