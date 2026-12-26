// Who comes when: the ways of everything that swims in the sea part of The Salmon Run, as marks relative to the viewer (seconds, metres to his right, height, metres ahead)
// or fixed to the place. Used by life.js (which draws them) and by salmon.js (whose fish give way to them).
//   seconds   what                                                                        where
//   5..12     cow orca and her young overtake him on the left                             4 m
//   13..22    old bull comes towards him and passes on the right                          3.5 m
//   18..25    a cow drives the salmon across his way                                      9 m
//   23..35    humpback rises past him on the left; sea lions play round him               6 m, 2 m
//   37..43    two humpbacks lunge through a ball of fish                                  17 m
//   44..49    humpback shows its flukes and dives                                         9 m
//   46..58    the pod breathes beside him on the right                                    6 m
//   53..57    a breach                                                                    27 m
import { keys, Way, leaping, dist, mid, surface, cl, ease, mix, TAU, eye } from './life-kit.js';

// marks relative to him -> way. fast changes are evened out over `soft` seconds
export const rel = (K, soft = .5) => { const f = keys(K), o = [], a = K[0][0], b = K[K.length - 1][0]; return new Way(a, b, (t, p) => { f(t, o); const z = dist(t) + o[2]; p[0] = mid(z) + o[0]; p[1] = o[1]; p[2] = z; return p; }, soft); };
export const abs = (K, soft = .5) => { const f = keys(K); return new Way(K[0][0], K[K.length - 1][0], (t, p) => { f(t, p); return p; }, soft); };
export const beside = (w, dt, dx, dy, dz, t0 = w.a - 2, t1 = w.b) => new Way(t0, t1, (t, p) => { w.at(cl(t - dt, w.a, w.b), p); if (t - dt < w.a) { const q = w.at(w.a + .1, []), r = w.at(w.a, []), k = (t - dt - w.a) * 10; for (let i = 0; i < 3; i++) p[i] += (q[i] - r[i]) * k; } p[0] += dx + .3 * Math.sin(t * .7 + dx); p[1] += dy + .25 * Math.sin(t * .9 + dz); p[2] += dz; return p; }, .6);

// ---- orcas: { way, bull, scale, seed, blows: seconds at which the back breaks the surface }
const cow = rel([[4, -7, -6.4, -20], [6.5, -4.8, -5.8, -7], [8.5, -4.1, -5.3, 1], [10, -3.2, -5.0, 6.5], [12, .5, -4.4, 14], [14.5, 7, -4.6, 25], [16, 13, -5, 34]]);
const bull = rel([[11.5, 10, -6.4, 32], [14, 5.6, -6.2, 19], [16.4, 3.7, -5.5, 6], [17.6, 3.6, -5.1, 0], [19.4, 4.4, -4.7, -8.5], [22, 11, -4.4, -21], [24, 19, -4.6, -30]]);
const drive = rel([[16.5, -22, -6.6, 19], [18.5, -12, -5.8, 14.5], [20, -5, -4.8, 8.8], [21, .2, -4.3, 6.9], [22.2, 6.5, -4.5, 7.6], [24, 14, -5.6, 14], [26, 20, -6.5, 23]]);
// at the surface the back comes up every few seconds; b = [second, second, ...]
const breathing = (K, B, deep, up) => { const f = keys(K), o = []; return new Way(K[0][0], K[K.length - 1][0], (t, p) => { f(t, o); const z = dist(t) + o[1]; p[0] = mid(z) + o[0]; p[2] = z; let h = 0; for (const b of B) h = Math.max(h, Math.exp(-(((t - b) / .85) ** 2))); p[1] = mix(deep - 5 * ease(B[B.length - 1] + .8, K[K.length - 1][0], t), up, h); return p; }, .3); };
const pod = [
  { K: [[42, 10, -26], [46, 7.4, -12], [49, 6.4, .5], [52, 6.4, 8], [54.5, 8, 10], [57, 14, 6], [61, 30, -10]], B: [45.4, 49.6, 53.4], bull: 1, scale: 1.02, seed: .35 },
  { K: [[42, 13, -20], [46, 10.6, -7], [49, 9.8, 5], [52, 10, 12], [54.5, 12.5, 13], [57, 19, 9], [61, 36, -7]], B: [44.8, 48.6, 52.4, 55.6], bull: 0, scale: .84, seed: .62 },
  { K: [[42, 14.5, -22], [46, 12, -9], [49, 11.4, 3], [52, 11.6, 10], [54.5, 14.3, 11], [57, 21, 1], [61, 30, -24]], B: [45.0, 48.9, 52.7, 55.8], bull: 0, scale: .46, seed: .84 },
  { K: [[42, 19, -30], [46, 15.5, -16], [49, 14.5, -4], [52, 14.7, 4], [54.5, 18, 5], [57, 25, 1], [61, 42, -15]], B: [47.2, 51.3, 55.2], bull: 0, scale: .82, seed: .18 },
  { K: [[42, 24, -14], [46, 20, -1], [49, 18.5, 11], [52, 18.6, 16], [54.5, 22, 16], [57, 29, 14], [61, 40, 6]], B: [43.8, 47.9, 51.9, 55.7], bull: 1, scale: .96, seed: .71 }];
export const ORCAS = [
  { way: cow, bull: 0, scale: .86, seed: .42 }, { way: beside(cow, .55, -1.2, 1.5, -.6, 4), bull: 0, scale: .44, seed: .77 }, { way: beside(cow, 1.7, -4.5, -1.2, -3, 4.4), bull: 0, scale: .80, seed: .13 },
  { way: bull, bull: 1, scale: 1.04, seed: .55 }, { way: beside(bull, 1.6, 4.6, -1.6, 4, 12), bull: 0, scale: .82, seed: .91 },
  { way: drive, bull: 0, scale: .85, seed: .27, quick: 1 }, { way: beside(drive, .9, 1, -2.2, 4.5, 16.8), bull: 0, scale: .78, seed: .66, quick: 1 },
  ...pod.map((p) => ({ way: breathing(p.K, p.B, -2.6 * Math.max(.6, p.scale), -.40 * p.scale), blows: p.B, bull: p.bull, scale: p.scale, seed: p.seed }))];

// ---- humpbacks: { way, aim(t) direction and weight, mouth(t), throat(t), spin, seed .25 | 1.25, blows }
export const LUNGE = { t: 39.6, x: mid(77) - 9.5, z: 77 }, FLUKE = { t: 46.4, x: mid(91) - 7.5, z: 91 }, BREACH = { t0: 54.0, t1: 56.3, x: mid(117) - 25, z: 117 };
const lunge = (dx, dz, dt, lean, E) => { const L = LUNGE, T = L.t + dt, X = L.x + dx, Z = L.z + dz; return { way: abs([[T - 9, X - 14 + dx * 3, -17, Z - 14 + dz * 2.5], [T - 6, X - 6 + dx * 2, -21, Z - 5 + dz * 1.6], [T - 3.6, X - .6 + dx * .7, -20, Z - .6 + dz * .7], [T - 1.9, X - .3, -13, Z], [T - .8, X, -6.0, Z], [T, X, -2.4, Z], [T + .7, X + .1, -2.0, Z + .1], [T + 1.7, X + .5, -4.2, Z + .5], [T + 3.4, X + .6 + dx * .6, -8.5, Z + 2 + dz * .5], [T + 7, X + E[0], E[1], Z + E[2]], [T + 11, X + E[0] * 2.6, E[1] - 1, Z + E[2] * 2.6]], .3),
  aim: (t) => { const k = ease(T - 3.2, T - 1.6, t) * ease(T + 2.6, T + .9, t), l = .30 + 1.1 * ease(T + .5, T + 2.4, t); return [lean[0] * l, 1 - .5 * ease(T + .7, T + 2.4, t), lean[1] * l, k]; }, mouth: (t) => 1.18 * ease(T - 1.9, T - .75, t) * ease(T + 1.9, T + .3, t), throat: (t) => ease(T - 1.4, T - .2, t) * ease(T + 6, T + 1.6, t), splash: [[T - .35, 6], [T + 1.5, 4.5]] }; };
const br = BREACH, bw = leaping(keys([[47, br.x - 16, -9, br.z - 20], [50, br.x - 7, -14, br.z - 14], [52, br.x - 1, -13, br.z - 6], [60, br.x - 5, -5.5, br.z + 1], [66, br.x - 20, -9, br.z - 8]]), [{ t: [br.t0, br.t1], a: [br.x - .6, -4.6, br.z - 2.2], b: [br.x + 1.6, -3.2, br.z + 3.4], w: 1.7, w2: 1.8 }]);
export const HUMPS = [
  { way: rel([[21, -13, -5.9, -30], [25, -9.2, -7.0, -12], [28, -7.4, -6.9, 0], [31, -7.6, -5.4, 9], [34, -12, -5.6, 14], [38, -26, -8.5, 14]]), seed: .25 },
  { ...lunge(0, 0, 0, [.25, -.55], [4, -20, -9]), seed: .25 }, { ...lunge(-7.4, .8, .7, [-.12, -.6], [-13, -14, 0]), seed: 1.25 }, { ...lunge(-3.6, 11.5, 1.35, [-.1, .6], [-3, -12, 13]), seed: .25, scale: .92 },
  { way: abs([[38, FLUKE.x + 24, -11, FLUKE.z - 24], [41, FLUKE.x + 15, -7, FLUKE.z - 16], [42.8, FLUKE.x + 6.5, -3.2, FLUKE.z - 9.5], [44.2, FLUKE.x - .6, -1.25, FLUKE.z - 5.5], [45.3, FLUKE.x, -1.35, FLUKE.z - 1.6], [46.3, FLUKE.x + .1, -3.6, FLUKE.z + .8], [47.4, FLUKE.x + .2, -6.4, FLUKE.z + 1.8], [48.6, FLUKE.x + .3, -11, FLUKE.z + 3], [50.5, FLUKE.x + .5, -20, FLUKE.z + 6]], .3), aim: (t) => { const k = ease(44.9, 46.9, t); return [0, -k * 2.2, 1 - k * .55, ease(44.6, 45.6, t)]; }, arch: (t) => -.75 * ease(44.3, 45.4, t) * ease(47.0, 46.0, t), blows: [44.0], seed: 1.25 },
  { way: new Way(47, 66, bw, .12), aim: (t) => { const u = cl((t - br.t0) / (br.t1 - br.t0), 0, 1), k = ease(br.t0 - 1.5, br.t0 - .6, t) * ease(br.t1 + 1.6, br.t1 + .1, t); return [.12, mix(1.55, -.02, ease(.25, 1, u)), .75, k]; }, spin: [[br.t0 - .3, br.t1 + .1, .42]], splash: [[br.t0 - .1, 5]], breach: br.t1 - .15, seed: 1.25 }];

// ---- sea lions that play round him while he rises through the water
export const LIONS = [
  rel([[22, 9, -6, 18], [24.4, 3.4, -4.7, 7], [26, 1.9, -4.0, 2.6], [27.2, 2.5, -3.4, -1.5], [28.8, .3, -3.9, -4.2], [30.4, -2.6, -3.0, -1], [31.6, -2.0, -2.4, 3.2], [33, 1.4, -1.9, 5.4], [34.6, 5, -1.2, 8], [37, 9, -2, 16]], .35),
  rel([[23, -12, -6, 14], [25.4, -4.6, -5.4, 6.5], [27, -2.0, -4.6, 3.4], [28.3, .9, -4.0, 3.0], [29.6, 2.7, -3.0, .4], [31, 2.0, -3.4, -2.8], [32.6, -1.6, -2.8, -3.4], [34.2, -3.4, -1.6, 1], [36, -4, -1.2, 7], [38, -8, -2, 14]], .35),
  rel([[24, 14, -7, 8], [27, 7, -5.8, 7.8], [29, 4.0, -5.0, 7.0], [31, -.6, -3.8, 5.8], [33, -4.2, -2.6, 4.2], [35, -6.6, -1.6, 7], [38, -11, -2.5, 13]], .35),
  rel([[25, -16, -7, -4], [27.6, -5.0, -3.6, -6], [29.5, -3.6, -3.2, -3], [31, -3.4, -2.6, .5], [33.5, -4.2, -1.9, 5], [36, -1, -1.4, 10], [39, 5, -2, 18]], .35)];
// a harbour seal between the stalks of the kelp, early
export const KELPSEAL = rel([[1, 7, -6.8, 9], [3, 3.4, -5.7, 4.6], [4.6, 1.9, -5.0, 2.7], [6, 2.0, -4.6, .4], [7.4, 3.2, -4.8, -1.6], [9.5, 6, -6, -4], [12, 11, -7, -8]], .4);

// ---- how far a fish at x, y, z gives way at the time t: adds to o. Everything that hunts pushes the fish out of its way; each fish starts a little early
const hunters = [...ORCAS.slice(0, 7).map((o) => [o.way, 3.6 * o.scale ** .5, 4.2]), [HUMPS[0].way, 5.2, 4.6], ...LIONS.map((w) => [w, 1.7, 2.0])], q = [0, 0, 0];
export function shy(x, y, z, t, o) {
  for (const [w, R, F] of hunters) { if (t < w.a - 1 || t > w.b + .5) continue; w.at(cl(t + .35, w.a, w.b), q); const dx = x - q[0], dy = y - q[1], dz = z - q[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R * 5) continue; const d = Math.sqrt(d2) + .3, k = F * Math.exp(-d2 / (R * R)) / d; o[0] += dx * k; o[1] += dy * k * .7; o[2] += dz * k * .6; }
}
