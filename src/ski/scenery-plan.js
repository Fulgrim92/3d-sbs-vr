// Where everything stands along The Descent. Needs no ctx, so animals can plan their ways round it (life.js), and it follows ride.js if the run changes.
//   ROCKS, SERACS, TREES = [{ k: kind, x, z, s: size, yaw, lx, lz: lean, id: 0..1 }, ...]
//   TRUNKS = [[x, z, radius], ...]  every trunk, rock and tower of ice within 25 m of the middle of the run, seen from above
// Lanes kept free for animals (s = metres along z, off = metres right of the middle): KEEP.
import { rng } from '../ocean/core.js';
import { mid, swing, dist, SHORE } from './ride.js';
export const KEEP = [[150, 330, -9.3, -4.8], [270, 450, 5.8, 14.3], [dist(41.6) - 5, dist(41.6) + 5, -11.5, -4.8], [830, 960, 5.8, 11.2], [830, 960, -9.6, -5.6], [940, 1080, -12.3, -5.8], [dist(100.4) - 5, dist(100.4) + 5, 4.8, 8.5], [dist(99) - 2, dist(107) + 2, -4.5, 4.5], [1250, 1500, -10.8, -4.8], [1250, 1500, 4.8, 10.8]];
const free = (z, off, r) => { for (const [a, b, l, h] of KEEP) if (z > a - r && z < b + r && off > l - r && off < h + r) return false; return true; };
// kinds: [seed, half width, height, options]  (scenery-rock.js)
export const ISLE = [[1, 3.2, 3.4], [2, 4.2, 2.8], [3, 2.4, 3.8, { tall: .5 }], [4, 5.4, 5.2, { cap: .5 }], [5, 2.0, 1.7], [6, 3.4, 5.6, { tall: .8 }], [7, 1.5, 1.1, { cap: .28 }], [8, 6.8, 6.6, { cap: .6 }], [11, 4.6, 13, { tall: 1, cap: .3, from: .6 }], [12, 3.6, 17, { tall: 1.3, cap: .25, from: .7 }], [13, 6.4, 11, { tall: .7, cap: .4, from: .5 }], [14, 9, 22, { tall: 1.1, cap: .4, from: .55 }]];
// [seed, half width, half depth, height, lean]  (scenery-ice.js)
export const TOWERS = [[21, 2.6, 3.4, 12, 1.2], [22, 3.6, 2.6, 16, 2.4], [23, 2.0, 2.4, 9, .8], [24, 4.4, 3.4, 19, 1.6], [25, 3.0, 5.0, 10, -1.4], [26, 2.2, 3.0, 14, 3.0], [27, 5.2, 4.2, 23, 2], [28, 1.7, 2.0, 6, 1], [29, 4.8, 2.6, 13, 2.6], [30, 2.9, 2.9, 18, -2.2]];
export const ROCKS = [], SERACS = [], TREES = [];
const R = rng(90210), lean = (m) => (R() - .5) * m, add = (L, k, x, z, s, m = .16) => L.push({ k, x, z, s, yaw: R() * 6.283, lx: lean(m), lz: lean(m), id: R() });
// the ridge he leaves
for (const [k, x, z, s] of [[0, -15, 7, .8], [1, -23, 17, .8], [2, -31, -4, 1], [3, -52, 24, 1], [0, 17.5, -9, .7], [2, 27, -22, .8], [1, -11, -19, .62], [3, -44, -40, 1.1], [2, 12, -34, .7], [0, 34, 6, .55], [2, -36, 44, .9], [1, -47, 60, .9]]) add(ROCKS, 8 + k, x, z, s);
// islands in the powder: [s, side, metres between his track and the rock, kind]; pushed out where a lane is
for (const [z, side, d, k] of [[34, 1, 6, 4], [48, -1, 5, 0], [66, 1, 8, 1], [78, -1, 9, 3], [96, -1, 4.2, 4], [104, 1, 5, 2], [122, 1, 11, 7], [135, -1, 5.5, 0], [150, 1, 4, 6], [163, -1, 12, 5], [178, 1, 6, 0], [192, 1, 4.5, 4], [205, -1, 8, 7], [221, 1, 5, 5], [237, -1, 5, 1], [246, 1, 9, 3], [262, -1, 5, 6], [271, 1, 4.5, 2], [290, -1, 6, 3], [301, 1, 9, 7], [318, 1, 4.2, 0], [337, -1, 7, 5], [346, -1, 4, 4], [355, 1, 6.5, 1], [371, -1, 5, 2], [380, 1, 8, 3], [396, -1, 5, 6]]) {
  const r = ISLE[k][1], s = .85 + .3 * R(); let o = swing(z) + side * (d + r * s); for (let i = 0; i < 60 && !free(z, o, r * s * .9); i++) o += side * .5; add(ROCKS, k, mid(z) + o, z, s); }
for (let i = 0; i < 34; i++) { const z = 20 + 370 * R(), side = R() < .62 ? -1 : 1, o = side < 0 ? -(24 + 110 * R()) : 24 + 26 * R(); add(ROCKS, R() * 8 | 0, mid(z) + o, z, .8 + 1.5 * R() * R()); }
for (let i = 0; i < 26; i++) { const z = 30 + 1180 * (i + R()) / 26, o = -62 - 75 * R(), k = 8 + (R() * 4 | 0), s = .7 + .7 * R(); if (z < 560 || z > 780) add(ROCKS, k, mid(z) + o, z, s); } // crags in the flank
for (const [z, o, k, s] of [[738, -13, 3, .8], [744, 15, 1, .9], [748, -21, 7, .9], [742, 27, 3, 1.1], [806, -11.5, 1, .9], [812, 13, 5, .9], [821, -17, 3, 1]]) add(ROCKS, k, mid(z) + o, z, s);
for (let i = 0; i < 26; i++) { const z = 850 + 690 * R(), side = R() < .5 ? -1 : 1, k = [0, 1, 4, 6, 4, 6][R() * 6 | 0], s = .5 + .8 * R(); let o = side * (9 + 40 * R()); for (let i = 0; i < 40 && !free(z, o, ISLE[k][1] * s); i++) o += side * .5; add(ROCKS, k, mid(z) + o, z, s); }
for (let i = 0; i < 30; i++) { const a = R() * 6.283, x = SHORE[0] + Math.cos(a) * SHORE[2] * (1 + .06 * R()), z = SHORE[1] + Math.sin(a) * SHORE[3] * (1 + .06 * R()), k = [0, 1, 4, 6, 3][R() * 5 | 0], s = .5 + R(); if (Math.abs(x - mid(z)) > 14) add(ROCKS, k, x, z, s); }
// the ice fall: tall towers left and right of the slalom, their near walls about 9 m from the middle, lower blocks closer in
for (const [z, side, d, k, s] of [[398, 1, 15, 7, 1], [407, -1, 9.5, 2, .9], [418, 1, 15, 0, .9], [428, -1, 12.5, 1, .9], [441, 1, 15, 5, .95], [449, -1, 9.4, 3, .85], [459, 1, 9.5, 8, 1], [467, -1, 9.2, 4, 1], [476, 1, 8.8, 9, .85], [486, -1, 9.4, 6, .8], [497, 1, 9.0, 3, .9], [505, -1, 10, 0, 1], [513, 1, 9, 1, 1], [523, -1, 8.6, 9, .95], [532, 1, 9.5, 4, 1.1], [540, -1, 8.6, 5, 1.05], [550, 1, 8.8, 6, .85], [559, -1, 8.6, 8, 1], [568, 1, 8.8, 0, 1.15], [574, -1, 9, 1, .9], [582, 1, 10, 2, 1.2], [585, -1, 10, 7, 1.2]]) add(SERACS, k, mid(z) + side * (d + Math.max(TOWERS[k][1], TOWERS[k][2]) * s), z, s, .14);
for (let i = 0; i < 46; i++) { const z = 408 + 176 * R(), side = R() < .55 ? -1 : 1, o = side < 0 ? -(24 + 47 * R()) : 24 + 24 * R(); add(SERACS, R() * 10 | 0, mid(z) + o, z, .75 + .6 * R(), .14); }
for (let i = 0; i < 70; i++) { const z = 400 + 186 * R(), side = R() < .5 ? -1 : 1, k = [2, 7, 4, 0][R() * 4 | 0], s = .10 + .20 * R(), o = swing(z) + side * (4.6 + 16 * R() * R()); if (free(z, o, 1)) add(SERACS, k, mid(z) + o, z, s, .3); }

// a frozen stream beside the way: metres right of the middle, half width
export const STREAM = { z0: 968, z1: 1196, off: (z) => 12.6 + 1.6 * Math.sin(z * .047) + .9 * Math.sin(z * .13 + 1), half: (z) => 1.5 + .4 * Math.sin(z * .09) };
// the forest: single trees that crouch in the snow after the landing, then denser and taller, open again on the avalanche's side, a last belt before the lake
// kinds: 0-2 tall spruces, 3-4 broad firs, 5 young ones, 6 larch, bare with frost, 7 dead trunk, 8 bent under its load
const Q = rng(1848), ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, near = new Map(), key = (x, z) => Math.floor(x / 4) + 4096 * Math.floor(z / 4);
const room = (x, z, r) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const L = near.get(key(x + i * 4, z + j * 4)); if (L) for (const t of L) if (Math.hypot(t[0] - x, t[1] - z) < r + t[2]) return false; } return true; };
const tree = (k, x, z, s, r) => { TREES.push({ k, x, z, s, yaw: Q() * 6.283, lx: (Q() - .5) * .05, lz: (Q() - .5) * .05, id: Q() }); const K = key(x, z); if (!near.has(K)) near.set(K, []); near.get(K).push([x, z, r]); };
export const REACH = [2.0, 2.3, 1.7, 3.1, 2.8, 1.2, 2.2, .7, 1.7]; // how far the lowest branches reach at size 1
const thick = (z) => ease(815, 1000, z) * (1 - .75 * ease(1190, 1270, z)) + .25 * ease(1500, 1560, z);
for (const r of ROCKS) if (r.z > 800) { const K = key(r.x, r.z); if (!near.has(K)) near.set(K, []); near.get(K).push([r.x, r.z, ISLE[r.k][1] * r.s * .8]); }
// fallen trunks and stumps: [k: 0, 1 trunks, 2, 3 stumps]
export const LOGS = []; for (const [k, z, o, s, yaw] of [[0, 868, 9.5, 1, .5], [2, 902, -6.5, 1, 0], [1, 931, -10, .9, 1.9], [3, 946, 5, 1.1, 0], [0, 1012, 8, .9, 2.5], [2, 1031, 5.2, .9, 0], [1, 1066, -14, 1.1, .9], [3, 1093, -5.4, 1, 0], [0, 1109, 10.5, 1, 1.2], [2, 1128, 5.8, 1.2, 0], [1, 1151, -8.6, 1, 2.2], [3, 1180, 6, .9, 0], [0, 1204, -9.5, 1.1, .4], [2, 1222, -5.5, 1, 0], [1, 1240, 9, 1, 1.4]]) { LOGS.push({ k, x: mid(z) + o, z, s, yaw }); for (let i = -2; i < 3; i++) { const x = mid(z) + o + (k < 2 ? Math.sin(yaw) * i * 1.6 : 0), Z = z + (k < 2 ? Math.cos(yaw) * i * 1.6 : 0), K = key(x, Z); if (!near.has(K)) near.set(K, []); near.get(K).push([x, Z, .7]); } }
const one = (z, o, big) => { if (o < 0 && o > -11 && z > 828 && z < 962 && Q() < .6) return; if (z > STREAM.z0 && z < STREAM.z1 && Math.abs(o - STREAM.off(z)) < STREAM.half(z) + .5) return;
  const f = thick(z), u = Q(); let k = u < .22 ? 0 : u < .40 ? 1 : u < .58 ? 2 : u < .70 ? 3 : u < .78 ? 4 : u < .90 ? 5 : u < .93 ? 6 : u < .955 ? 7 : 8; if (f < .35 && k < 3 && Q() < .6) k = [5, 8, 2][Q() * 3 | 0];
  const s = (k == 5 ? .5 + .9 * Q() : (.62 + .5 * Q()) * (.72 + .42 * f)) * big, x = mid(z) + o, r = REACH[k] * s; if (z > 1545 && Math.hypot((x - SHORE[0]) / SHORE[2], (z - SHORE[1]) / SHORE[3]) < 1.03) return; const d = Math.abs(o - swing(z)) - r; if (d < 2.0 || Math.abs(o) - r < 2.6 && z > dist(98) && z < dist(108)) return; if (!free(z, o, .35)) return; if (room(x, z, r * .62)) tree(k, x, z, s, r * .62); };
for (let i = 0; i < 900; i++) { const z = 818 + 440 * Q(), side = Q() < .5 ? -1 : 1; if (Q() < thick(z) * 1.1 + .05) one(z, side * (4.6 + 13 * Q()), 1); } // close to his way
for (let i = 0; i < 5200; i++) { const z = 812 + 760 * Q(), side = Q() < .5 ? -1 : 1, a = 15 + 125 * Q() ** 1.25; if (side < 0 && z > 1225 && z < 1580) continue; if (Q() < thick(z) + .04) one(z, side * a, 1.05); }
for (let i = 0; i < 160; i++) { const z = 1255 + 250 * Q(), side = Q() < .35 ? -1 : 1; one(z, side * (11.5 + 7 * Q()), .8); } // a few on the edge of the avalanche's way
for (let i = 0; i < 900; i++) { const a = Q() * 6.283, q = 1.05 + .30 * Q(), x = SHORE[0] + Math.cos(a) * SHORE[2] * q, z = SHORE[1] + Math.sin(a) * SHORE[3] * q; if (z < 1575 && Math.abs(x - mid(z)) < 24) continue; if (Q() < .55) one(z, x - mid(z), 1.0); }

export const TRUNKS = [];
for (const r of LOGS) for (let i = -2; i < 3; i++) if (r.k < 2 || !i) TRUNKS.push([r.x + (r.k < 2 ? Math.sin(r.yaw) * i * 1.6 : 0), r.z + (r.k < 2 ? Math.cos(r.yaw) * i * 1.6 : 0), .7]);
for (const r of ROCKS) if (Math.abs(r.x - mid(r.z)) < 25) TRUNKS.push([r.x, r.z, ISLE[r.k][1] * r.s * 1.05]);
for (const r of SERACS) if (Math.abs(r.x - mid(r.z)) < 25) TRUNKS.push([r.x, r.z, Math.max(TOWERS[r.k][1], TOWERS[r.k][2]) * r.s * 1.1]);
for (const r of TREES) if (Math.abs(r.x - mid(r.z)) < 25) TRUNKS.push([r.x, r.z, r.k == 5 ? REACH[5] * r.s * .8 : .35 * r.s + .1]);
