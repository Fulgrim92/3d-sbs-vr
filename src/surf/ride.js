// The Wave: what happens when, and the surfer's way. One unit = one metre, y up, mean sea level y = 0. +z = along the wave, the way he rides; the waves
// travel towards +x (the shore). The picture's frame stands still while he waits, then it travels with the wave, so land and sea floor slide past.
//   ride(t, V)        place of the surfer's EYES t seconds after arrival, into V[0..2]. The heading of the picture never turns (yaw 0 = along the wave, no roll)
//   shore(t)          metres the frame has travelled towards +x so far: subtract it from the x of everything that stands still in the world (island, sea floor, birds).
//                     z is the world's own z all the time
//   surface(x, z, t)  height of the water there, in the frame (the upper sheet where the lip hangs over). About 20 microseconds near the wave, less elsewhere
//   crest(t)          x of the crest line of the big wave in the frame: far on the left while he waits, close to 0 from 21 s to 90 s, then it rolls away to the right.
//                     Other waves of the set run at crest(t) + TRAIN[i][0] metres, crest height about TRAIN[i][1]
//   breaking(t)       z where the lip of the big wave begins to fall now. Smaller z = broken (tube, then whitewater), greater z = open green shoulder
//   board(t, V)       where his board touches the water, into V[0..2]; under(t) 0 in the air, 1 when his eyes are under water (from T_IN on)
// The way: waits at (0, z 0), rides along +z at 8 to 10.5 m/s, comes to rest under water near z = END[2], world X = shore(104) + END[0], eyes 4.6 m deep.
// Advice for the sea floor: about 5 to 7 m deep under the ride, deepening to 9 to 12 m from z = END[2] - 40 on (he needs clear water below him at the end).
import { sect, WALL, TROUGH, CORE, rest, NC } from './wave-shape.js';
export const LEN = 104, SPEED = 9, T_IN = 89.45; // the waves run at 9 m/s
export const ACTS = { waiting: [0, 13], takeOff: [13, 22], face: [22, 58], barrel: [58, 88], plunge: [88, 104] }; // seconds
export { TRAIN } from './wave-shape.js';

// a curve through [time, value] marks that never overshoots, then softened with a bell of s seconds, so that speed and its change are smooth too
const DT = .05, N = Math.round((LEN + 30) / DT) + 1; // the clock may run a little past the end
export function track(keys, s) {
  const n = keys.length, m = keys.map((k, i) => { if (!i || i == n - 1) return 0; const l = (k[1] - keys[i - 1][1]) / (k[0] - keys[i - 1][0]), r = (keys[i + 1][1] - k[1]) / (keys[i + 1][0] - k[0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); });
  const raw = (t) => { if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1]; let i = 0; while (t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], T = b[0] - a[0], u = (t - a[0]) / T, v = u * u, w = v * u; return a[1] * (1 - 3 * v + 2 * w) + b[1] * (3 * v - 2 * w) + T * (m[i] * (w - 2 * v + u) + m[i + 1] * (w - v)); };
  return soft(Float64Array.from({ length: N }, (_, i) => raw(i * DT)), s);
}
function soft(R, s) { const O = new Float64Array(N), h = Math.ceil(s * 3 / DT); let w = 0; const W = []; for (let j = -h; j <= h; j++) { const q = Math.exp(-((j * DT / s) ** 2) / 2); W.push(q); w += q; } for (let i = 0; i < N; i++) { let a = 0; for (let j = -h; j <= h; j++) a += R[Math.min(N - 1, Math.max(0, i + j))] * W[j + h]; O[i] = a / w; } return O; }
const sum = (V) => { const O = new Float64Array(N); for (let i = 1; i < N; i++) O[i] = O[i - 1] + (V[i] + V[i - 1]) * DT / 2; return O; };
export function at(A, t) { const x = Math.min(N - 1.001, Math.max(0, t / DT)), i = x | 0, f = x - i, a = A[Math.max(0, i - 1)], b = A[i], c = A[i + 1], d = A[Math.min(N - 1, i + 2)]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }

// the frame's speed towards the shore, and his speed along the wave
const X = sum(track([[0, 0], [10.5, 0], [13, 1.7], [15, 4.6], [17, 7.0], [19.5, 8.6], [22, 9], [89, 9], [91, 5.6], [94, 1], [96, 0]], .5));
const VZ = track([[0, 0], [15, 0], [18, 2.6], [20.5, 6.6], [23, 8.8], [28, 9.6], [33, 8.6], [38, 10.2], [43, 8.8], [48, 10.4], [53, 8.8], [58, 9], [64, 8.6], [72, 9.4], [80, 8.6], [87, 9], [89.5, 7], [92, 2.2], [95, .5], [104, .25]], .6), Z = sum(VZ);
// how far the falling lip is ahead of him: negative = he rides in front of it on the open face, positive = he is that deep inside the barrel
const DEEP = track([[0, -190], [8, -130], [13, -92], [17, -52], [20, -26], [22, -17], [26, -11], [31, -7.5], [36, -12], [41, -6.5], [46, -13], [51, -7], [55, -4], [58, .5], [60.5, 5], [63, 8], [67, 10.6], [71, 7.4], [75, 10], [79.5, 12.6], [83, 8], [86, 9.6], [88, 11], [90, 15], [92, 26], [95, 48], [104, 110]], .5);
// height of his board on the face
const UP = track([[18, 3.1], [19, 2.9], [22.6, -.3], [25.8, 1.75], [30.2, -.45], [34.8, 2.05], [39.5, -.45], [44.2, 2.15], [49, -.4], [53.2, 1.55], [57.2, -.1], [60, .0], [66, .2], [72, -.15], [78, .25], [84, -.1], [88, .1]], .55);
// how the tube breathes: seconds and metres are made up so that the shining exit shrinks and grows. OPEN = metres behind the breaking point where the lip lands; LONG = how far
// the tube stays open behind that; SHUT = 1 when it has closed on him
const OPEN = track([[0, 9], [58, 9], [66, 9.6], [72, 11], [78, 8.6], [84, 10.5], [88, 9]], .6), LONG = track([[0, 1], [80, 1], [87, 1.6], [92, 4.5], [104, 4.5]], .6), SHUT = track([[0, 0], [87.2, 0], [89.2, .62], [91.5, .9], [96, 1], [104, 1]], .35);
const C0 = X[Math.round(24 / DT)] - 9 * 24;
export const shore = (t) => at(X, t), crest = (t) => 9 * t + C0 - at(X, t), breaking = (t) => at(Z, t) + at(DEEP, t), deep = (t) => at(DEEP, t);
export const shape = (t, S) => { S.open = at(OPEN, t); S.long = at(LONG, t); S.shut = at(SHUT, t); S.t = t; S.world = at(X, t); S.cx = crest(t); S.bz = breaking(t); return S; };
export const under = (t) => (t > T_IN ? 1 : 0), speed = (t) => at(VZ, t);

// his way: first he floats, then he slides down and climbs the face at the height wanted. Worked out once in small steps and softened
const EX = new Float64Array(N), EY = new Float64Array(N), BX = new Float64Array(N), BY = new Float64Array(N), LA = new Float64Array(N), S = {}, Q = new Float64Array(NC * 2);
{
  const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let i = 0; i < N; i++) {
    const t = i * DT; if (i % 2) continue; shape(t, S); const z = Z[i], cx = S.cx, k = ease(16.8, 19.4, t); sect(z, S, Q);
    let x = 0, y = 0, nx = 0, ny = 1;
    if (k < 1) y = top(Q, -cx, S, z); // floating
    if (k > 0) { let j = TROUGH; const h = UP[i]; while (j < WALL - 2 && Q[j * 2 + 1] < h) j++; j = Math.max(j, TROUGH + 1); const a = j * 2 - 2, f = Math.min(1, Math.max(0, (h - Q[a + 1]) / Math.max(1e-4, Q[a + 3] - Q[a + 1]))), px = Q[a] + (Q[a + 2] - Q[a]) * f, py = Q[a + 1] + (Q[a + 3] - Q[a + 1]) * f, dx = Q[a + 2] - Q[a], dy = Q[a + 3] - Q[a + 1], l = Math.hypot(dx, dy) || 1; x = (px + cx) * k; y += (py + rest(px + cx, z, S) - y) * k; nx = dy / l * k; ny = 1 + (-dx / l - 1) * k; let q = 0; for (let i = TROUGH + 1; i < j; i++) q += Math.hypot(Q[i * 2] - Q[i * 2 - 2], Q[i * 2 + 1] - Q[i * 2 - 1]); LA[i] = q + l * f; }
    BX[i] = x; BY[i] = y; const st = ease(19, 21.5, t), cr = ease(56, 60, t) * (1 - ease(88, 91, t)); // sits, stands, crouches
    const e = .88 + .62 * st - .30 * cr; EX[i] = x + nx * (.38 * st + .02 * cr); EY[i] = y + e;
  }
  for (const A of [EX, EY, BX, BY, LA]) for (let i = 1; i < N - 1; i += 2) A[i] = (A[i - 1] + A[i + 1]) / 2;
  EX.set(soft(EX, .3)); EY.set(soft(EY, .3)); BX.set(soft(BX, .22)); BY.set(soft(BY, .22)); LA.set(soft(LA, .22));
  // from 87.5 s on he lets go: the wall comes over him and he sinks
  const i0 = Math.round(87.4 / DT), dn = track([[0, 0], [87.4, 0], [89.4, .1], [91.5, 2.0], [94, 3.7], [98, 5.0], [104, 5.6], [110, 5.6]], .5); for (let i = i0; i < N; i++) { const k = ease(87.4, 90, i * DT); EX[i] += (-.1 - EX[i]) * k; EY[i] += (1.0 - EY[i]) * k; EY[i] -= dn[i]; }
}
// highest water over ξ = x - crest in a cross-section
function top(P, u, S, z) {
  if (u > P[0] || u < P[NC * 2 - 2]) return rest(u + S.cx, z, S); let y = -1e9;
  for (let i = 0; i < NC - 1; i++) { const a = P[i * 2], b = P[i * 2 + 2]; if ((a >= u && b < u) || (b >= u && a < u)) y = Math.max(y, P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * (u - a) / (b - a)); }
  return y + rest(u + S.cx, z, S);
}
const S2 = {}, Q2 = new Float64Array(NC * 2);
export function surface(x, z, t) { shape(t, S2); const u = x - S2.cx; if (u > CORE[0] || u < CORE[1]) return rest(x, z, S2); sect(z, S2, Q2); return top(Q2, u, S2, z); }
export function ride(t, V) { V[0] = at(EX, t); V[1] = at(EY, t); V[2] = at(Z, t); }
export function board(t, V) { V[0] = at(BX, t); V[1] = at(BY, t); V[2] = at(Z, t); }
// -1 .. 1: how hard he turns: + pressing up from the bottom of the face, - turning down from the top
export const turn = (t) => (at(BY, t + .15) + at(BY, t - .15) - 2 * at(BY, t)) / .0225 / 1.6;
export { LA as arcs }; // where the board is, in metres along the skin of the water from the trough
export const END = [at(EX, LEN), at(EY, LEN), at(Z, LEN)], EYE = 1.5;
