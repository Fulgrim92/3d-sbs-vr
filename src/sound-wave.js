// The sound of The Wave (scene 5): swell and birds at sunrise, the set, the drop, the open face, the inside of the barrel, and under water. Tools and instruments: sound-kit.js.
//
// Nothing here has times of its own: ACTS gives the acts; ride(), deep() and under() say how he moves, how near the falling lip is, and when his ears go under.
// What is real and what is guessed. Breaking waves are the sound of bubbles: each new one rings at 3.26 / radius (Minnaert 1933), so a crest is a dense rain of short tones from some 300 Hz up, over a low roar
//   of the falling water below 200 Hz (Deane and Stokes 2002, Nature 418, 839: the biggest bubbles of the plunging jet, some 1 mm and more, are made while the lip falls in). Inside the tube the walls keep the hiss of the
//   open sea out and the air column between them hums: resonances near c / 2D and its neighbours for a tube 4 to 5 m wide would be near 40 to 80 Hz; they are placed an octave higher here so that a headset can play them.
//   Under water the surf above is a dull rumble, highs are gone (water to air boundary, and how ears work there), and one hears oneself. The strengths are estimates.
import { ACTS, LEN, T_IN, ride, deep, crest } from './surf/ride.js';
import { NAMES } from './sound-sea.js';
import { TAU, R, up, smooth, lin, ping, ring, svf, add, fresh, finish, BAND, stage } from './sound-kit.js';
const { sin, exp, min, max, abs, hypot, round } = Math;

export const MAKE = {
  fizz: [2, 5.1, function* (x, y, r) { // foam: thousands of small bubbles, few big ones
    for (let i = 0; i < 9000; i++) { const f = 700 * 11 ** R(), a = .05 * (900 / f) ** .35 * R() ** 2, t = R(0, 5.1), p = R(); const d = 14 / f * .12 + .0006; yield* ping(x, r, t, a * p, f, d, 1); yield* ping(y, r, t, a * (1 - p), f, d, 1); }
  }],
  lap: [2, 8.2, function* (x, y, r) { // water that plays round a board: small slaps, each a knot of bubbles that rise in pitch, and a hollow knock now and then
    for (let k = 0; k < 15; k++) { const t0 = 8.2 * (k + R(-.3, .3)) / 15 + 8.2, n = R(8, 26) | 0, p = R(.15, .85), g = R(.4, 1);
      for (let i = 0; i < n; i++) { const t = t0 + .34 * R() ** 1.6, f = 330 * 5 ** R(), a = .09 * g * R() * (500 / f) ** .4, d = R(.006, .02); yield* ping(x, r, t % 8.2, a * p, f, d, R(2, 9)); yield* ping(y, r, t % 8.2, a * (1 - p), f, d, R(2, 9)); }
      if (k % 3 == 0) for (const [z, q] of [[x, p], [y, 1 - p]]) yield* ping(z, r, (t0 + .02) % 8.2, .12 * g * q, R(150, 210), .045, -1); }
  }],
  chop: [2, 3.7, function* (x, y, r, N) { // a hull that skips over ripples
    for (let k = 0; k < 40; k++) { const t = 3.7 * (k + R(-.35, .35)) / 40 + 3.7, g = R(.2, 1) ** 1.5, f = R(170, 420); for (const z of [x, y]) { yield* ping(z, r, t % 3.7, .12 * g, f, .014); const i0 = (t % 3.7) * r | 0; let u = 0; for (let j = 0; j < r * .09; j++) { const q = j / r; u += (R(-1) - u) * .28; z[(i0 + j) % N] += .16 * g * u * min(1, q / .004) * exp(-q / .02); } } yield; }
  }],
  stroke: [2, 1.5, function* (x, y, r) { // an arm goes in, pulls, bubbles follow it
    for (const z of [x, y]) { const a = svf(svf(fresh(z), r, (t) => 500 + 1500 * smooth(t / .4), .6, 1), r, 5000, .6, 0); add(z, a, (i) => { const t = i / r; return .55 * smooth(t / .07) * exp(-t / .16) + .5 * smooth((t - .3) / .25) * smooth((1.3 - t) / .7) * .6; }); for (let i = 0; i < 70; i++) { const t = .05 + .8 * R() ** 1.4; ring(z, r, t, .1 * R() ** 2, 400 * 4 ** R(), R(.005, .016), R(3, 9), .001); } yield; } finish(.5, r, .3, x, y);
  }],
  plunge: [2, 4.5, function* (x, y, r) { // tons of water: the blow, the cloud of air that is dragged down, and how it thins out
    for (const z of [x, y]) { let p = 0; for (let i = 0; i < z.length; i++) { const t = i / r; p += TAU * (34 + 44 * exp(-t / .16)) / r; z[i] = 1.0 * sin(p) * min(1, t / .02) * exp(-t / .55); }
      const a = svf(fresh(z), r, (t) => 130 + 1700 * exp(-t / .28), .6, 0); add(z, a, (i) => { const t = i / r; return 1.3 * min(1, t / .03) * exp(-t / .75); }); yield;
      for (let i = 0; i < 520; i++) { const t = .04 + 3.8 * R() ** 2.2, f = 170 * 7 ** R(); ring(z, r, t, .16 * R() ** 1.5 * (300 / f) ** .4 * exp(-t * .5), f, R(.008, .04), R(1, 6), .002); if (i % 60 == 0) yield; } }
    finish(.8, r, 1, x, y);
  }],
  heart: [1, .8, function* (x, y, r) { for (const [t, g, f, d] of [[.01, 1, 47, .06], [.28, .7, 58, .045]]) { ring(x, r, t, g, f, d, -1.2, .014); ring(x, r, t, g * .3, f * 2.1, d * .5, 0, .008); } finish(.7, r, .2, x); yield; }],
  tern: [1, .5, function* (x, y, r) { let p = 0, q = 0; const N = x.length; for (let i = 0; i < N; i++) { const t = i / r, f = 3300 - 900 * smooth(t / .4) + 500 * smooth(t / .06) - 500; p += TAU * f / r; q += TAU * 105 / r; x[i] = (sin(p) + .5 * sin(2 * p + .6 * sin(q))) * (.62 + .38 * sin(q)) * smooth(t / .03) * smooth((.42 - t) / .15); } finish(.4, r, .05, x); yield; }],
  tube: [2, 1.6, function* (x, y, r, N) { // the room: smooth water all round, echoes that come so close together that they make a tone
    for (const z of [x, y]) { for (let i = 0; i < N; i++) { const t = i / r; z[i] = R(-1) * .12 * min(1, t / .01) * exp(-t * 4.2) * smooth(1.6 - t); } svf(z, r, (t) => 500 + 2200 * exp(-t * 3), .6, 0); for (let k = 1; k < 42; k++) z[(k * .0128 * R(.985, 1.015)) * r | 0] += .9 * exp(-k * .075) * (k & 1 ? 1 : -.7); svf(z, r, (t) => 700 + 2600 * exp(-t * 3), .6, 0); yield; } finish(1, r, .1, x, y);
  }]
};
export const NEED = ['p', 't', 'w', 'c', 'g', 's', 'b', 'click0', 'click1', 'puff', ...Object.keys(BAND), ...Object.keys(MAKE)];

// whom he meets, in seconds since arrival: as in surf/life.js. Dolphins that leap: [out, in again, direction -1 left .. 1 right, how near]
export const MEET = { breach: [6.5, 8.12], leaps: [[13.05, 13.95, -.6, .5], [12.2, 13.1, -.6, .4], [14.7, 15.65, .55, .8], [15.1, 16, -.6, .6], [16.2, 17.1, .6, .7], [17, 18, .7, .5], [27.2, 28.5, .3, .8], [29.9, 31.15, .4, .9], [30.15, 31.6, .3, .5], [32.6, 33.85, .3, .7], [54.8, 56.15, .3, .8], [55.02, 56.37, .3, .7], [55.26, 56.6, .25, .6], [82.6, 83.95, 0, .25]], pod: [9.5, 21], flyingFish: [[5.4, 9], [36.4, 41]], greet: [89.6, 104.5] };
const P = new Float32Array(3), Q = new Float32Array(3), O = new Float32Array(3);
const move = (t, o) => { const h = .25; ride(t - h, P); ride(t, O); ride(t + h, Q); for (let i = 0; i < 3; i++) { o[i] = (Q[i] - P[i]) / h / 2; o[i + 3] = (P[i] - 2 * O[i] + Q[i]) / h / h; } return o; };

export const wave = (K) => {
  const S = stage(K), { cue, auto, within, tone, hit, pluck, sweep, pan, room, bus } = S, { on, to, gain, filt, link, bed, run, call, drift, bell } = K, A = ACTS, m = [0, 0, 0, 0, 0, 0];
  // when he falls fastest down the face, and how strong a strong turn is
  let drop = A.takeOff[0] + 5, low = 0, strong = [];
  for (let t = A.takeOff[0]; t < A.takeOff[1] + 1; t += .05) { move(t, m); if (m[1] < low) { low = m[1]; drop = t; } }
  for (let t = A.face[0]; t < A.face[1]; t += .1) { move(t, m); strong.push(hypot(m[3], m[4])); } strong.sort((a, b) => a - b); strong = max(.6, strong[strong.length * .85 | 0]);
  // everything above the water goes through one veil, which falls when his head goes under
  const mix = bus('fx'), mu = bus('music', .5), veil = filt(15000), veil2 = filt(15000), fx = gain(1), wet = gain(1), hush = gain(1); link(fx, hush, veil, veil2, mix); link(wet, mix); veil.Q.value = .5; veil2.Q.value = .5;
  auto(veil.frequency, [[0, 15000], [T_IN - .1, 15000], [T_IN + .25, 420], [T_IN + 4, 300], [LEN, 240]], .06); auto(veil2.frequency, [[0, 15000], [T_IN - .1, 15000], [T_IN + .3, 700], [LEN, 420]], .06);
  auto(hush.gain, [[A.barrel[0] - 1.5, 1], [A.barrel[0] + 1.2, .4], [A.barrel[0] + 4, .5], [A.barrel[0] + 16, .72], [T_IN - 4, .85], [T_IN - .3, 1.2]], .3); // as he slips in, the world holds its breath
  const tube = room('tube', fx, .8), hollow = gain(1), l = pan(-.7, fx), r = pan(.7, fx), c = pan(0, fx), back = pan(0, fx);

  let v = 0, load = 0, bob = 0, side = 0, near = 0, inn = 0, up1 = 0, dry = 1;
  on(() => { const t = K.age; move(t, m); v = hypot(m[0], m[2]); bob = abs(m[1]); load = min(1.3, hypot(m[3], m[4]) / strong); side = m[3]; const q = deep(t); near = 1 / (1 + (q / 7) ** 2); inn = smooth((q + 1) / 6) * within(A.barrel, 4, 1); up1 = smooth((t - drop + 1.5) / 2); dry = t < T_IN ? 1 : 0; });
  // ---- waiting: swell, small water at the board, the reef far away like thunder, terns
  const n1 = K.noise, n2 = run('p', .79), lap = run('lap'), still = () => within([0, drop - 2.5], 1, 2.5), foam = run('fizz'), foam2 = run('fizz', .73), roll = pan(.45, fx), surge = () => smooth(sin(K.age * .62 + 1.2) * .5 + .5) ** 2;
  bed(lap, 1500, 0, c, () => still() * (.55 + 1.1 * min(1.4, bob)), .2);
  bed(n1, 110, -2, roll, () => (.5 + 1.1 * surge()) * still(), .5); bed(n2, 420, .5, roll, () => (.05 + .22 * surge()) * still(), .7); bed(foam2, 1500, .5, roll, () => .16 * surge() * still(), .9); // the outer reef
  bed(n2, 300, .7, l, () => .16 * drift(1.3) * still(), .6);                                                                                                                            // trade wind
  for (const [u, g, q, p] of [[.1, .05, 1, .5], [.14, .04, 1.05, .55], [.34, .035, .94, -.4], [.4, .05, 1.02, -.3], [.43, .045, 1.02, -.25], [.66, .03, 1.1, .7], [.7, .03, 1.07, .65]]) { const w = pan(p, fx); cue(A.waiting[0] + u * A.waiting[1], (d) => hit('tern', d, g, q, w)); }
  // the big one comes from the left: first felt, then heard
  const come = () => { const d = abs(crest(K.age)); return 1 / (1 + (d / 26) ** 1.4); }, body = pan(-.5, fx); on(() => to(body.pan, -.55 * smooth(abs(crest(K.age)) / 60), .4));
  bed(n2, 95, -1, body, () => 2.6 * come() * (1 - up1) * dry, .4); bed(n1, 300, .5, body, () => .9 * come() ** 1.6 * (1 - up1), .4, () => 180 + 320 * come());
  for (let t = A.takeOff[0] - .6, k = 0; t < drop - 2.4; t += .78 - .012 * k, k++) { const w = pan(k % 2 ? .4 : -.4, fx), g = .2 + .02 * k; cue(t, (d) => hit('stroke', d, g, .92 + .02 * k, w)); }          // he paddles
  cue(drop - 1.2, (d) => sweep(d, 2.6, 260, 2300, .5, 1.5, fx, .62)); cue(drop + .35, (d) => hit('chop', d, .6, .8, c, 0, .5));
  // ---- the ride: board, spray and wind of his own, the lip that falls behind him
  const roar = () => up1 * dry, out = () => 1 - .75 * inn, spray = pan(0, fx), chop = run('chop'); on(() => { to(spray.pan, max(-.6, min(.6, -.16 * side)), .2); });
  bed(foam, 3000, .4, c, () => roar() * smooth(v / 9) * (.5 + .5 * load) * (1 - .3 * inn), .1, () => 2300 + 1500 * min(1, load)); bed(n1, 2100, .5, c, () => roar() * (.04 + .5 * load ** 1.5) * (1 - .4 * inn), .1, () => 1500 + 1200 * min(1, load)); // the rail bites
  bed(foam2, 4800, .4, spray, () => roar() * 2 * load ** 2 * out(), .3); bed(chop, 1300, 0, c, () => roar() * .5 * (1.15 - .5 * load), .1);
  bed(n2, 520, .45, r, () => roar() * .28 * (v / 9) ** 2 * out(), .3, () => 420 + 180 * drift(2)); bed(n1, 560, .45, l, () => roar() * .24 * (v / 9) ** 2 * out(), .3, () => 400 + 200 * drift(2.3));
  on(() => { const t = K.age; to(back.pan, -.35 * sin(t * .37), .4); });
  bed(n1, 170, -2, back, () => roar() * (.6 + 2.3 * near) * (.75 + .5 * drift(2.6)), .3, () => 120 + 130 * near); bed(n2, 520, .45, back, () => roar() * 1.5 * near ** 1.5 * out() * (.7 + .6 * drift(3.7)), .25, () => 340 + 380 * near); bed(foam2, 1900, .4, back, () => roar() * 1.5 * near ** 1.6 * out(), .3);
  // ---- inside: the hiss goes out, the hum of the tube comes up and breathes; the curtain pours at the right, the wall slides by at the left
  link(hollow, tube); const hum = [[88, 1], [147, .8], [220, .7], [330, .42], [494, .22]], swellIn = () => inn * dry * (.45 + .55 * smooth((K.age - A.barrel[0] - 2) / 9)) * (1 + .9 * smooth((K.age - T_IN + 5) / 5));
  hum.forEach(([f, g], i) => bed(i % 2 ? n2 : n1, f, 14, i % 2 ? r : l, () => 4.4 * g * swellIn() * (.55 + .9 * drift(1.5 + i * .4)), .3, () => f * (1 + .05 * sin(K.age * .5 + i) + .1 * smooth((K.age - T_IN + 4) / 4))));
  bed(n1, 240, -3, hollow, () => .5 * swellIn(), .3); bed(foam, 1500, .5, r, () => .9 * swellIn() * (.6 + .6 * drift(2.2)), .3, () => 1000 + 800 * drift(1.7)); bed(foam2, 2300, .6, l, () => .28 * inn * dry, .3); bed(foam, 1200, .7, hollow, () => .5 * swellIn(), .3);
  bed(n2, 760, 3.2, c, () => .55 * swellIn(), .3, () => 620 + 330 * sin(K.age * .33) ** 2);                                                                                              // the hush itself: a breath that wanders
  for (let t = A.barrel[0] + 2, i = 0; t < A.plunge[0] - 1; t += R(.35, 1.1), i++) { const g = R(.1, .3), q = R(1.1, 2), w = [l, r, hollow][i % 3]; cue(t, (d) => hit('lap', d, g, q, w, R(0, 7), .35)); }                                  // drops from the ceiling
  // ---- whom he meets
  { const M = MEET, far = pan(-.3, fx), bay = filt(1100); link(bay, far); cue(M.breach[0] + .3, (d) => hit('stroke', d, .1, .6, bay)); cue(M.breach[1] + .28, (d) => { hit('plunge', d, .34, 1.15, bay); sweep(d, 2.4, 900, 420, .5, .28, bay, .12); }); // fourteen metres of whale, a hundred metres off
    for (const [a, b, p, g] of M.leaps) { const w = pan(p, fx); cue(a, (d) => hit('stroke', d, .2 * g, 1.35, w, .28, .5)); cue(b, (d) => hit('stroke', d, .42 * g, 1.05, w)); if (g > .6) cue(a - .1, (d) => hit('puff', d, .16 * g, 1, w)); }
    for (const [a, b] of M.flyingFish) { const w = pan(a < 20 ? 0 : .3, fx), g = gain(0); link(run('chop', 2.6), filt(5200), g, w); auto(g.gain, [[a - .3, 0], [a + .8, .16], [b - .5, .12], [b + .8, 0]]); if (a < 20) auto(w.pan, [[a, -.7], [b, .7]]); }
    const low = filt(8000), g = gain(0); link(low, g, wet); auto(g.gain, [[M.pod[0], 0], [M.pod[0] + 4, .12], [M.pod[1] - 2, .12], [M.pod[1], 0], [M.greet[0] + 1.5, .1], [M.greet[0] + 4, .5], [M.greet[1] - 4, .4], [M.greet[1], .1]]); // whistles, thin through the board, then all round him
    for (const [a, b] of [M.pod, M.greet]) for (let t = a + 1.5, i = 0; t < b - 1; t += R(.9, 2), i++) { const w = pan(R(-.7, .7), low), q = R(.94, 1.06); if (i % 3 == 1) cue(t, (d) => hit(i & 1 ? 'click1' : 'click0', d, .5, q, w)); else cue(t, (d) => call(0, d, R(.5, .9), .1, NAMES[i % 4], w, q)); } }
  // ---- it closes: the blow, the cloud of bubbles, and quiet
  cue(T_IN - 2.4, (d) => sweep(d, 2.9, 300, 1700, .45, 2.3, fx, .85)); cue(T_IN - .05, (d) => hit('plunge', d, 1, 1, wet));
  const soft = filt(1900), bub = pan(0, soft); link(soft, wet); auto(soft.frequency, [[T_IN, 900], [T_IN + 6, 1900], [LEN, 2600]], .4);
  [[.3, .5, 1.2], [1.6, .62, .9], [3.6, .75, .6], [7.2, .85, .5], [11, .9, .4]].forEach(([t, q, g]) => cue(T_IN + t, (d) => hit('b', d, g, q, bub)));
  for (let t = T_IN + 1.6, k = 0; t < LEN - .5; k++) { const g = .85 * smooth((k + 2) / 4) * smooth((LEN + 1 - t) / 9); cue(t, (d) => hit('heart', d, g, 1, wet)); t += .92 + .05 * k; }                                                   // it slows down
  const over = () => 1 - dry; bed(n1, 130, -2, wet, () => over() * (.35 + 1.5 * exp(-(K.age - T_IN) * .5) + 1.0 * exp(-(((K.age - T_IN - 6) / 1.6) ** 2))), .3);                                                  // the wave rolls on above him, another one follows
  { const near2 = [[T_IN + 4, 0], [LEN - 2, 1]], w = [pan(.6, wet), pan(-.6, wet)]; [1, .83].forEach((q, k) => bed(run('s', q), 3600, .3, w[k], () => .9 * lin(near2, K.age), .4)); cue(T_IN + 9.5, (d) => call(1, d, 3.4, .045, [-3, 2, 5, 0], K.wet, 1)); }

  // ---- the score: D and its bright side while he rides (triplets that roll like water), then in the barrel four great chords without a beat
  const warm = filt(2600), high = pan(.28, warm), lowp = pan(-.22, warm), M = gain(1); link(warm, M); link(M, mu);
  auto(warm.frequency, [[0, 600], [A.waiting[1], 1100], [drop, 3200], [A.face[1], 3600], [A.barrel[0] + 1.5, 1300], [A.barrel[0] + 14, 2600], [T_IN - .2, 4200], [T_IN + .2, 480], [T_IN + 5, 600], [LEN, 1500]], .12);
  const D = [-12, [0, 7, 12, 16]], DF = [-8, [4, 7, 12, 16]], G = [-19, [5, 9, 12, 17]], Aa = [-17, [2, 7, 11, 14]], Bm = [-15, [4, 9, 12, 16]], AC = [-13, [-1, 7, 11, 14]];
  const pads = (t, T, [b, N], g, names, rise = .2, fall = .5) => cue(t, (d) => { names.forEach((nm) => N.forEach((n) => tone(nm, n, d + R(0, .03), T * .97, g * (nm == 'c' ? .6 : .42) * up(-n * .2), warm, rise, fall))); tone('w', b + 12, d, T * .96, g * .5, warm, .12, fall); tone('strings', b, d, T * .96, g * .55, warm, .15, fall); });
  const drum = (t, g, q = 1) => cue(t, (d) => hit('taiko', d, g, q * R(.985, 1.015), mu)), tune = (L, g, names) => L.forEach(([t, n, len]) => cue(t, (d) => names.forEach((nm) => (nm == 'g' ? bell(n, g * .5, high) : nm[0] == 'f' ? pluck(n > 13 ? 'felt2' : 'felt', n, d, g, M) : tone(nm, n, d, len, g * (nm == 'brass' ? .5 : .6), M, .12, .7)))));
  { const [a, b] = A.waiting, L = b - a; // dawn: one open fifth, the four notes far apart, the last one kept back for the drop
    cue(a + .3, (d) => { tone('w', -12, d, L, .26, warm, 3, 1.5); tone('c', 7, d, L, .14, warm, 4, 1.5); }); cue(a + .45 * L, (d) => { tone('strings', 12, d, L * .5, .14, warm, 3, 1); tone('c', 14, d, L * .5, .1, warm, 3, 1); });
    tune([[a + .16 * L, 7, 3], [a + .4 * L, 12, 3], [a + .64 * L, 14, 3]], .42, ['felt', 'g']); for (let i = 0; i < 4; i++) { drum(a + (.62 + .11 * i) * L, .14 + .05 * i, .75); drum(a + (.62 + .11 * i) * L + .32, .08 + .03 * i, .75); } }
  { const a = A.takeOff[0], L = drop - a, n = max(2, round(L / 1.2)), T = L / n; for (let i = 0; i < n; i++) { const u = i / n; pads(a + i * T, T, i % 2 ? G : Aa, .18 + .2 * u, ['strings'], .1); for (let k = 0; k < 6; k++) cue(a + (i + k / 6) * T, (d) => pluck('spic', [2, 7, 11, 14, 11, 7][k] + (u > .5 ? 12 : 0), d, .16 + .24 * u, k % 2 ? high : lowp)); drum(a + i * T, .25 + .3 * u); if (u > .3) drum(a + (i + .667) * T, .2 + .2 * u, 1.2); }
    for (let i = 0; i < 9; i++) drum(drop - 1.1 * (1 - (i / 9) ** .8), .15 + .05 * i, 1.25); cue(drop - 3, (d) => sweep(d, 3, 260, 5000, .6, .7, mu, .97)); cue(drop, (d) => hit('boom', d, .85, 1, mu)); tune([[drop, 28, 3]], .5, ['felt', 'g']); }
  { const a = drop, b = A.barrel[0], n = max(4, round((b - a) / 2.3)), T = (b - a) / n; // the ride
    for (let i = 0; i < n; i++) { const t = a + i * T, u = i / (n - 1), X = [D, AC, G, D, Bm, G, DF, Aa][i % 8], N = X[1], full = i > n * .3; pads(t, T, X, .26 + .1 * u, full ? ['strings', 'c'] : ['strings']);
      [0, 1, 2, 3, 2, 1, 4, 2, 5, 3, 2, 1].forEach((k, j) => cue(t + j * T / 12, (d) => { const nn = N[k % 4] + 12 * (k / 4 | 0); pluck('harp', nn, d, .34 * (j % 3 ? .7 : 1), j % 2 ? high : lowp); if (full) pluck('spic2', nn + 12, d, .11 * (j % 3 ? .7 : 1), j % 2 ? lowp : high); }));
      drum(t, .46 + .14 * u); drum(t + T / 2, .28 + .1 * u, 1.18); if (full) for (const k of [5, 8, 11]) drum(t + k * T / 12, .16 + .08 * u, 1.35); }
    const s = [0, 1, 1.67, 2, 4, 5, 5.67, 6], q = round(n * .45), p = n - q >= 8 ? s : s.slice(0, 4); tune(p.map((k, i) => [a + (q + k) * T, [7, 12, 14, 16, 19, 24, 26, 28][i], (i % 4 == 3 ? 1.9 : .9) * T]), .34, ['brass', 'c']); if (q > 6) tune([[a + 2 * T, 19, 1.5 * T], [a + 4 * T, 21, 1.5 * T], [a + 5 * T, 19, T]], .2, ['c']); }
  { const a = A.barrel[0], b = T_IN, n = 4, T = (b - a) / n; // the music opens
    cue(a, (d) => { hit('boom', d, .55, .9, mu); });
    [[-12, [0, 7, 14, 16, 21]], [-19, [5, 9, 12, 16, 21]], [-10, [2, 9, 14, 17, 21]], [-17, [2, 7, 14, 19, 23]]].forEach((X, i) => { const g = [.26, .3, .34, .4][i]; pads(a + i * T, T, X, g, i > 1 ? ['c', 'strings', 'brass'] : ['c', 'strings'], 1.6, 2); for (let k = 0; k < 10; k++) cue(a + (i + (k + .5) / 10) * T, (d) => pluck('harp', X[1][(k * 3) % 5] + 12, d, .16 + .02 * i, k % 2 ? high : lowp)); });
    tune([[0, 7], [.5, 12], [.75, 14], [1, 16], [2, 19], [2.5, 24], [2.75, 26], [3, 28]].map(([k, q], i) => [a + (k + .12) * T, q, T * (i % 4 == 3 ? .85 : .42)]), .36, ['c', 'g', 'felt']);
    for (let i = 0; i < 6; i++) drum(a + (3 + i / 6) * T, .12 + .07 * i, .8); }
  { const a = T_IN, L = LEN - a; cue(a + .5, (d) => { [-12, 0, 7].forEach((n) => tone('w', n, d, L, .3 * up(-n * .3), warm, 2, 1)); }); cue(a + .3 * L, (d) => [9, 12, 16].forEach((n, i) => tone('c', n, d + i * .5, L * .7, .16, warm, 3, 1))); tune([[a + .24 * L, 7, 3], [a + .42 * L, 12, 3], [a + .58 * L, 14, 3], [a + .72 * L, 16, 4]], .4, ['felt']); } // and one chord to float in, the way the reef begins
  auto(mu.gain, [[0, .85], [A.takeOff[0], .9], [drop, 1.05], [A.face[1], 1], [A.barrel[0] + 1, 1.05], [A.barrel[0] + 8, 1.35], [T_IN - 1, 1.5], [T_IN + .1, 1], [LEN - 1, 1]], .1);
};
