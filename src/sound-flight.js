// The sound of The Flight (stop 17): wind on the summit, the fall, the rush of a wingsuit, the stillness under the canopy, the lake, and the score. Tools and instruments: sound-kit.js.
// Speed, height over the tops and the pull of the turns come from the way he really flies (flight-data.js), so wind and trees follow the picture.
import { SPEED, OVER, SIDE } from './flight-data.js';
import { TAU, R, up, smooth, lin, ping, ring, noise, svf, add, fresh, finish, BAND, stage } from './sound-kit.js';
const { sin, exp, min, max, abs, round } = Math, LEN = 150, GO = 11.9, OPEN = 88.2, LAND = 148.6;
const at = (A, t) => { t = max(0, min(A.length - 1.001, t * 10)); const i = t | 0; return A[i] + (A[i + 1] - A[i]) * (t - i); };
const clank = (f, d) => [1, 1.5, function* (x, y, r) { for (const [k, a, q] of [[1, 1, 1], [1.52, .7, .8], [2.31, .5, .5], [3.07, .35, .35], [4.6, .2, .2], [6.1, .12, .1]]) ring(x, r, .002, a * R(.8, 1.1), f * k * R(.98, 1.02), d * q, 0, .0006); finish(.5, r, .2, x); yield; }]; // a cow bell: a bent sheet, no clean partials
export const MAKE = {
  fbell0: clank(610, .16), fbell1: clank(480, .22), fbell2: clank(820, .12),
  tower: [1, 6, function* (x, y, r) { for (const [k, a, d] of [[.5, .7, 3], [1, 1, 2.2], [1.19, .8, 1.6], [1.5, .35, 1.2], [2, .8, 1.1], [2.52, .3, .7], [3, .25, .5], [4.1, .15, .3]]) { ring(x, r, .003, a, 262 * k, d / 1.6, 0, .003); ring(x, r, .003, a * .5, 262 * k * 1.0018, d / 1.6, 0, .003); } finish(.5, r, 1, x); yield; }], // a church bell in the valley: hum, prime, minor third, fifth, octave
  flap: [2, 3.7, function* (x, y, r, N) { // cloth that beats in a gale: dull claps, about twenty a second, never even
    for (const z of [x, y]) { for (let t = 0; t < 3.7;) { const i0 = t * r | 0, g = R(.25, 1), f = R(150, 420), d = R(.006, .016); let u = 0; for (let j = 0; j < r * .06; j++) { u += (R(-1) - u) * (TAU * f * 3 / r); z[(i0 + j) % N] += u * g * min(1, j / r / .0015) * exp(-j / r / d); } t += R(.025, .075); } yield; svf(z, r, 90, .6, 2, true); yield; }
  }],
  fill: [2, 1.4, function* (x, y, r) { for (const z of [x, y]) { const a = svf(fresh(z), r, (t) => 160 + 900 * smooth(t / .25) * exp(-t / .3), .8, 0), b = svf(fresh(z), r, 1900, .6, 1); add(z, a, (i) => { const t = i / r; return 1.3 * smooth(t / .22) * exp(-max(0, t - .2) / .16); }); add(z, b, (i) => { const t = i / r; return .25 * smooth(t / .1) * exp(-t / .16); }); } finish(.7, r, .3, x, y); yield; }], // the suit takes the air
  crack: [2, 3.4, function* (x, y, r) { // the canopy: cloth streams out, cells knock open one after another, then the lines take the weight
    for (const z of [x, y]) { const s = svf(fresh(z), r, (t) => 900 + 2200 * smooth(t / .6), .7, 1); add(z, s, (i) => { const t = i / r; return .55 * smooth(t / .35) * smooth((1.5 - t) / .7); }); yield;
      for (let k = 0; k < 11; k++) { const t0 = .62 + .11 * k * (1 - k * .02) + R(0, .04), g = .35 + .6 * (k == 4) + .3 * R(), n = svf(new Float32Array(r * .12 | 0).map(() => R(-1)), r, 700, .7, 0), i0 = t0 * r | 0; for (let j = 0; j < n.length; j++) z[i0 + j] += n[j] * g * 1.6 * min(1, j / r / .0012) * exp(-j / r / .02); ring(z, r, t0, g * .6, R(70, 110), .05, -.8, .002); yield; } }
    finish(.8, r, .5, x, y);
  }],
  plash: [2, 2.6, function* (x, y, r) { for (const z of [x, y]) { const a = svf(fresh(z), r, (t) => 500 + 1500 * exp(-t / .2), .6, 0), b = svf(fresh(z), r, 4200, .5, 1); add(z, a, (i) => { const t = i / r; return 1.2 * min(1, t / .01) * exp(-t / .16); }); add(z, b, (i) => { const t = i / r; return .5 * smooth(t / .08) * exp(-t / .5); }); for (let k = 0; k < 60; k++) ring(z, r, .15 + 1.9 * R() ** 1.5, .12 * R(), R(700, 2600), R(.006, .02), 6); yield; } finish(.6, r, .5, x, y); }],
  lap: [2, 6.1, function* (x, y, r, N) { for (let k = 0; k < 210; k++) { const t = R(0, 6.1), f = R(380, 1500), a = .1 * R() ** 2, p = R(); yield* ping(x, r, t, a * p, f, R(.012, .04), R(1, 5)); yield* ping(y, r, t, a * (1 - p), f, R(.012, .04), R(1, 5)); } }], // small waves on stones
  thump: [1, .5, function* (x, y, r) { for (const [t, a] of [[.005, 1], [.19, .7]]) ring(x, r, t, a, 47, .045, -.6, .006); finish(.6, r, .1, x); yield; }]
};
export const NEED = ['p', 't', 'w', 'c', 'g', 'l', 'f', ...Object.keys(BAND), 'valley', 'inn', 'outt', 'yelp', 'wings', ...Object.keys(MAKE)];

export const flight = (K) => {
  const { cue, auto, tone, hit, pluck, sweep, pan, room, bus } = stage(K), { on, to, gain, filt, link, bed, run, call, drift, bell } = K, fx = bus('fx'), mu = bus('music', .5), wall = room('valley', fx, .7);
  // ---- the air. Its loudness grows with the square of the speed, its brightness too; close over the tops it comes back from below
  let v = 0, h = 99, s = 0, can = 0, sum = 0; on(() => { const t = K.age; v = at(SPEED, t) / 47; h = at(OVER, t); s = at(SIDE, t); can = smooth((t - OPEN - 1) / 2.5); sum = smooth((GO + .4 - t) / .8); });
  const w1 = K.noise, w2 = run('p', .83), w3 = run('p', .61), beat = run('flap'), l = pan(-.7, fx), r = pan(.7, fx), low = pan(0, fx), rush = () => smooth(v * .9) ** 1.6 * (1 - .55 * can), calm = () => 1 - .45 * smooth((K.age - 44) / 2) * smooth((60 - K.age) / 3);
  bed(w1, 420, -4, l, () => .12 * sum * (.5 + drift(1.1)) + .55 * rush() * calm() * (.85 + .3 * drift(3)) * (1 + max(0, -s) * .02), .12, () => 260 + 900 * v * v);
  bed(w2, 420, -4, r, () => .12 * sum * (.5 + drift(1.3)) + .55 * rush() * calm() * (.85 + .3 * drift(3.4)) * (1 + max(0, s) * .02), .12, () => 260 + 900 * v * v);
  bed(w2, 2600, .5, low, () => .035 * sum + .20 * rush() * v * calm(), .1, () => 1500 + 2100 * v); bed(w3, 95, -3, low, () => .7 * rush() * (.7 + .6 * drift(5)), .08);
  bed(beat, 900, -2, low, () => .5 * rush() * (.35 + .5 * drift(2.3)) * (K.age < OPEN ? 1 : 0), .1); bed(w3, 700, .5, low, () => .95 * rush() * smooth((46 - h) / 36), .08, () => 520 + 700 * smooth((30 - h) / 24)); // the ground answers
  bed(w1, 900, .4, low, () => .16 * can * smooth((LAND - K.age) / 1.5) * (.6 + .7 * drift(.9)), .4, () => 700 + 500 * drift(.6)); bed(run('l'), 3200, 0, pan(.1, fx), () => .22 * can * smooth((LAND + 1 - K.age) / 1.5) * (.3 + drift(1.2)), .3); // under the canopy: a whisper, and cloth
  // tree tops and rock edges that shoot by
  for (let t = 24; t < 87; t += .1) { const a = at(OVER, t), d = a - at(OVER, t - .35); if (a < 40 && d < -5 && !(t < (cue.last || 0) + .5)) { cue.last = t; const g = min(.55, .9 * (1 - a / 46)), p = R(-.6, .6); cue(t - .25, (q) => sweep(q, .62, 380, 1500, .7, g, pan(p, fx), .45)); } }
  // ---- the summit
  const birds = pan(.4, fx), birds2 = pan(-.5, fx), far = filt(1900); link(far, pan(-.2, fx)); link(far, wall);
  for (const [t, p, n, q] of [[1.2, 0, 3, 8.1], [3.6, 1, 2, 7.6], [6.1, 0, 4, 8.4], [9.2, 1, 2, 7.9], [14.2, 0, 2, 8.2], [97.5, 1, 3, 8], [103, 0, 3, 7.7], [110, 1, 2, 8.3], [117, 0, 2, 7.8]]) for (let i = 0; i < n; i++) cue(t + i * R(.55, .85), (d) => { const w = R() < .5; call(0, d, .4, R(.025, .045), w ? 'SVT' : 'XYQ', p ? birds2 : birds, q * R(.97, 1.03), w * .07); }); // choughs
  const cows = (a, b, g, gap) => { for (let t = a; t < b; t += R(.3, 1.4) * gap) { const k = R(0, 3) | 0, q = R(.94, 1.06), e = g * R(.3, 1); cue(t, (d) => hit('fbell' + k, d, e, q, far)); } }; cows(.4, 11, .10, 1.1); cows(33.4, 39.5, .22, .35); cows(71, 81.5, .22, .4); cows(94, 137, .09, 1);
  for (let i = 0; i < 9; i++) cue(8 + i * .43 * (i < 1 ? 1 : 1), (d) => hit('f', d, .16, R(.95, 1.15), i < 3 ? birds2 : low, (i % 4) * .5, .45)); // steps: the friend, then he himself
  for (let i = 0; i < 6; i++) cue(7.4 + i * .82 - i * i * .012, (d) => hit('thump', d, .22 + .06 * i, 1 + .02 * i, low));
  cue(5.6, (d) => hit('inn', d, .12, .9, low)); cue(7.3, (d) => hit('outt', d, .14, .9, low)); cue(10.3, (d) => hit('inn', d, .34, 1, low)); cue(8.5, (d) => sweep(d, 1.6, 900, 240, .6, .3, birds2, .25)); cue(13.7, (d) => sweep(d, 1.4, 900, 260, .6, .16, birds, .25));
  // ---- the fall, the eagle, the canopy, the lake
  cue(GO + 2.9, (d) => hit('fill', d, .75, .9, fx)); cue(GO + 3.15, (d) => hit('fill', d, .4, 1.3, fx)); for (const [t, q, p] of [[49.2, 1, -.7], [49.75, .96, -.7], [50.2, .93, -.65], [55.4, .98, -.6], [56, .94, -.6], [59.6, .9, -.8]]) cue(t, (d) => { const o = pan(p, fx); link(o, wall); hit('yelp', d, .30, q * .8, o); });
  for (const [a, b] of [[47.6, 49.4], [58.9, 62]]) cue(a, (d) => sweep(d, b - a, 240, 420, .8, .3, pan(-.7, fx), .4)); cue(84.6, (d) => sweep(d, 3.2, 1500, 260, .5, .6, fx, .15));
  cue(OPEN, (d) => { hit('crack', d, .95, 1, fx); hit('boom', d + 1.05, .5, 1.25, fx); }); cue(OPEN + 2.6, (d) => hit('outt', d, .3, .95, low)); cue(OPEN + 5.2, (d) => hit('inn', d, .14, .9, low)); cue(OPEN + 7, (d) => hit('outt', d, .16, .9, low));
  [106, 109.4, 112.8, 116.2, 119.6].forEach((t, i) => cue(t, (d) => hit('tower', d, .07 + .008 * i, 1, far))); bed(run('lap'), 2600, -1, low, () => .85 * smooth((K.age - 128) / 18), .5); cue(146.2, (d) => sweep(d, 2.6, 260, 900, .6, .4, fx, .6)); cue(LAND, (d) => hit('plash', d, .75, 1, fx)); cue(LAND + .55, (d) => hit('plash', d, .3, 1.25, fx));

  // ---- the score: D major. The motif A D E F# is asked on the summit, taken up in the dive, sung by all over the gorge, and comes home on the lake
  const warm = filt(2600), M = gain(1), high = pan(.25, mu), left = pan(-.2, mu); link(warm, M); link(M, mu); auto(warm.frequency, [[0, 700], [GO, 900], [20, 1500], [45, 2600], [47, 3600], [57, 3000], [66, 2200], [86, 3800], [89, 900], [104, 1400], [140, 2600], [LEN, 1200]], .5);
  const D = [-12, [0, 7, 12, 16]], AC = [-13, [-1, 7, 14, 19]], Bm = [-15, [4, 9, 12, 16]], G = [-19, [5, 9, 12, 17]], Em = [-10, [2, 5, 9, 14]], AA = [-17, [7, 11, 14, 19]], DF = [-8, [4, 7, 12, 16]], As = [-17, [7, 12, 14, 19]], G9 = [-19, [5, 9, 14, 19]];
  const bars = (a, b, T, f) => { const n = max(1, round((b - a) / T)), t = (b - a) / n; for (let i = 0; i < n; i++) f(i, a + i * t, t, n); };
  const pads = (t, T, [b, N], g, names, rise = .25) => cue(t, (d) => { names.forEach((nm) => N.forEach((n) => tone(nm, n, d + R(0, .03), T * .96, g * (nm == 'c' ? .6 : nm == 'brass' ? .4 : .42) * up(-n * .2), warm, rise, .6))); tone('w', b + 12, d, T * .96, g * .5, warm, .12, .5); tone('strings', b, d, T * .96, g * .55, warm, .12, .5); });
  const roll = (t, T, [, N], steps, pat, g, inst = 'spic') => pat.forEach((k, i) => { if (k >= 0) cue(t + i * T / steps, (d) => pluck(inst, N[k % N.length] + 12 * (k / N.length | 0), d, g * (i % 4 ? .62 : 1) * R(.85, 1.1), i % 2 ? high : left)); });
  const drum = (t, g, q = 1) => cue(t, (d) => hit('taiko', d, g, q * R(.985, 1.015), mu)), tune = (L, g, names) => L.forEach(([t, n, l]) => cue(t, (d) => names.forEach((nm) => (nm == 'g' ? bell(n, g * .5, high) : nm[0] == 'f' ? pluck(n > 13 ? 'felt2' : 'felt', n, d, g, M) : tone(nm, n, d, l, g * (nm == 'brass' ? .5 : .6), M, .12, .8)))));
  // summit: one low fifth, a question
  cue(.8, (d) => { tone('w', -12, d, 10.4, .2, warm, 5, .8); tone('w', -5, d, 10.4, .15, warm, 6, .8); }); cue(5.5, (d) => { tone('strings', 7, d, 6, .1, warm, 4, .5); tone('c', 12, d, 6, .12, warm, 4, .5); }); tune([[2.6, 7, 3], [4.4, 12, 3], [6.2, 14, 5]], .4, ['felt']); for (let i = 0; i < 7; i++) drum(10 + 1.75 * (i / 7) ** .8, .1 + .045 * i, 1.2);
  // the fall: nothing but one high thread; then the suit bears
  cue(GO + .15, (d) => { tone('sing', 16, d, 2.7, .12, M, .4, .4); tone('c', 28, d, 2.7, .08, M, .6, .4); pluck('felt2', 28, d + .1, .4, M); }); cue(GO + 3, (d) => hit('boom', d, .9, 1, mu)); drum(GO + 3, .55); cue(GO, (d) => sweep(d, 3, 240, 4600, .6, .45, mu, .97));
  pads(GO + 3, 3.6, D, .46, ['c', 'strings', 'brass'], .06); tune([[GO + 3, 28, 3]], .4, ['g', 'felt']); pads(GO + 6.6, 3.4, G9, .34, ['c', 'strings'], .3);
  bars(21.9, 45.1, 2.32, (i, t, T, n) => { const u = i / (n - 1), X = [D, AC, Bm, G, D, DF, G, Em, Bm, AA][min(9, i)]; pads(t, T, X, .2 + .14 * u, u > .4 ? ['c', 'strings'] : ['strings']); roll(t, T, X, 16, [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 3, 4, 3, 2], .26 + .14 * u); drum(t, .42 + .2 * u); drum(t + T * .5, .22 + .16 * u, 1.18); if (u > .3) { drum(t + T * .375, .2, 1.3); drum(t + T * .875, .24, 1.3); } if (u > .55) roll(t, T, X, 8, [4, -1, 6, 5, 4, -1, 6, 7], .15, 'spic2'); });
  { const T = 2.32; tune([[21.9 + 2 * T, 7, T], [21.9 + 3 * T, 12, T], [21.9 + 3.75 * T, 14, T * .7], [21.9 + 4 * T, 16, T * 1.9], [21.9 + 6 * T, 19, T], [21.9 + 7 * T, 14, T], [21.9 + 7.75 * T, 16, T * .7], [21.9 + 8 * T, 12, T], [21.9 + 9 * T, 19, T]], .33, ['brass', 'c']); }
  // the ground falls away: the widest place of the film, the eagle beside him
  cue(43, (d) => sweep(d, 2.1, 260, 5200, .6, .6, mu, .97)); cue(45.1, (d) => hit('boom', d, .85, .95, mu)); bars(45.1, 58.5, 3.35, (i, t, T) => { const X = [D, G9, Bm, G][i]; pads(t, T, X, [.46, .4, .36, .4][i], ['c', 'strings', 'brass'], i ? .5 : .06); drum(t, .5, .84); for (let k = 0; k < 12; k++) cue(t + k * T / 12, (d) => pluck('harp', [0, 7, 12, 16, 19, 24, 28, 24, 19, 16, 12, 7][k] + (i % 2 ? 5 * !(k % 3) : 0), d, .2, high)); });
  tune([[45.1, 19, 1.6], [46.8, 24, 1.6], [48.45, 26, 3.2], [51.8, 28, 3.3], [55.1, 31, 1.6], [56.8, 28, 1.8]], .42, ['strings', 'c', 'g']);
  // down through the gorge: darker, faster
  bars(58.5, 70, 1.92, (i, t, T, n) => { const u = i / (n - 1), X = [Bm, Bm, G, Em, Bm, AA][i % 6]; pads(t, T, X, .24 + .12 * u, ['strings', 'brass']); roll(t, T, X, 16, [0, 0, 2, 0, 1, 0, 3, 0, 0, 0, 2, 0, 1, 3, 2, 1], .3 + .1 * u); [0, 3, 6, 8, 11, 14].forEach((k) => drum(t + k * T / 16, (k % 8 ? .18 : .42) * (.8 + .4 * u), k % 8 ? 1.22 : .95)); });
  // over the tree tops: everything
  bars(70, 84, 2.0, (i, t, T, n) => { const u = i / (n - 1), X = [D, AC, Bm, G, D, G, AA][i % 7]; pads(t, T, X, .36 + .1 * u, ['c', 'strings', 'brass']); roll(t, T, X, 16, [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 3, 4, 3, 2], .36); roll(t, T, X, 8, [4, -1, 6, 5, 4, -1, 6, 7], .2, 'spic2'); drum(t, .6); drum(t + T * .5, .42, 1.18); drum(t + T * .375, .24, 1.3); drum(t + T * .875, .3, 1.3); });
  tune([[70, 19, 2], [72, 24, 1.5], [73.5, 26, .5], [74, 28, 3.6], [78, 31, 1.9], [80, 28, 1], [81, 26, 1], [82, 26, 2]], .4, ['brass', 'c', 'strings']); pads(84, 4.1, As, .4, ['c', 'strings'], .2); tune([[84, 24, 1.3], [85.4, 26, 1.3], [86.8, 28, 1.4]], .3, ['strings', 'g']); cue(85.2, (d) => sweep(d, 3, 300, 5200, .6, .5, mu, .97));
  // the canopy is open: silence, then a piano that takes its time
  cue(95, (d) => { tone('w', -12, d, 9, .13, warm, 4, 2); tone('c', 12, d + 2, 7, .1, warm, 3, 2); }); bars(103, 143, 5, (i, t, T, n) => { const u = i / (n - 1), X = [D, G9, Bm, As, D, Em, G, As][i % 8]; pads(t, T, X, .13 + .16 * u, u > .45 ? ['c', 'strings'] : ['c'], 1.8); roll(t, T, X, 12, [0, 1, 2, 3, 2, 1, 4, 2, 3, 2, 1, 2], .2 + .06 * u, 'felt'); if (u > .5) for (let k = 0; k < 6; k++) cue(t + (k + .5) * T / 6, (d) => pluck('harp', X[1][(k * 3) % 4] + 12, d, .1, high)); });
  tune([[104.2, 19, 3], [108, 24, 1.8], [109.9, 26, 3], [113, 28, 4], [118, 26, 2], [120.5, 24, 2.4], [123, 19, 2.4], [125.5, 21, 2.4], [128, 19, 2.4], [130.5, 24, 2.4], [133, 26, 2.4], [135.5, 28, 4]], .3, ['felt', 'strings']); cue(143, (d) => sweep(d, 5.5, 300, 3000, .6, .25, mu, .95));
  pads(143, 5.5, As, .3, ['c', 'strings'], .8); pads(LAND - .1, 3, D, .4, ['c', 'strings', 'brass'], .1); tune([[138.5, 7, 2], [140.8, 12, 2], [143, 14, 2.5], [146, 14, 2], [LAND - .1, 16, 3], [LAND - .1, 28, 3]], .36, ['felt', 'g']); drum(LAND - .1, .3, .84);
  auto(mu.gain, [[0, .8], [GO, .8], [GO + 3, 1], [84, 1], [88, .85], [95, .7], [103, .8], [140, 1], [LEN, 1]].map(([t, g]) => [t, 2.1 * g]), .2);
};
