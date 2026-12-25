// The sound of The Descent (scene 6): snow, wind, ice, forest, avalanche, frozen lake, and the score that carries the run. Tools and instruments: sound-kit.js.
//
// Hardly anything here has times of its own: the acts come from ACTS, trees and towers go by where they stand (TRUNKS in scenery-plan.js), animals are heard when MEET says that they are there, the hiss of the skis from the sideways acceleration of ride(), jumps and landings from its height over ground().
// What is real and what is guessed. Snow under a ski: a dense rain of tiny grain fractures, so noise with grain in it; louder and brighter with the load of the edge (levels are estimates).
//   Weak layer: a slab avalanche starts with a dull "whumpf", the collapse of a layer in the snow, and a crack that runs across the slope (van Herwijnen and Schweizer 2011, Cold Reg. Sci. Technol. 69).
//     Moving snow gives a low rumble, most of its energy below some 100 Hz, that swells as it comes and lasts after it passed.
//   Lake: bending waves in an ice sheet run faster the higher they are, so a far crack arrives as a tone that falls: "pew" (dispersion of flexural waves, cg ~ sqrt(f)). Here f = A / (t + t1)^2, which is that law.
//   Wolf: howls lie between 150 and 780 Hz and last .5 to 11 s (Theberge and Falls 1967, Am. Zool. 7). Great spotted woodpecker: 10 to 16 blows in about .6 s. Coal and crested tits: thin whistles at 5 to 7 kHz (pitches estimated).
//   The seracs' groans and the singing of the cave are imagination in the manner of recordings of glaciers.
import { ACTS, LEN, EYE, ride, ground, when, pathX } from './ski/ride.js';
import { TRUNKS } from './ski/scenery-plan.js';
import { TAU, R, up, smooth, lin, ping, ring, noise, svf, add, fresh, finish, BAND, stage } from './sound-kit.js';
const { sin, exp, min, max, abs, hypot, round } = Math;

// whom he meets, in seconds since the start: as in the header of ski/life-cast.js
export const MEET = { eagle: [4, 13], ibex: [25.6, 38], clash: 40.75, pigeons: [41, 54], deer: [79.8, 90], wolves: [86, 99], flight: [106, 128], swans: [131, 146], circling: [142, 156] };

const howl = (keys, breaks = 0) => [1, 7, function* (x, y, r) { // a throat: six partials that follow one line, a little breath, a slow tremble once the note stands
  const N = x.length, b = fresh(x), e = keys[keys.length - 1][0]; let p = 0, j = 0;
  for (let i = 0; i < N; i++) {
    const t = i / r; j += (R(-1) - j) * .002; if (i % 32000 == 0) yield;
    const f = lin(keys, t) * (1 + j * .35 + .004 * sin(TAU * 4.6 * t) * smooth(t - 1)), u = smooth(t / .5) * smooth((e - t) / 1.3); p += TAU * f / r; if (t > e) { x[i] = 0; continue; }
    x[i] = u * (sin(p) + (.42 + .2 * j) * sin(2 * p) + .2 * sin(3 * p) + .1 * sin(4 * p) + .035 * sin(5 * p) + .015 * sin(6 * p) + .03 * b[i]);
  }
  finish(.5, r, .1, x);
}];
const pew = (s) => [2, 4.6, function* (x, y, r) { // one crack somewhere in the sheet: the way straight here, and twice over the shore
  for (const z of [x, y]) for (const [k, g, d] of [[1, 1, 0], [1.7, .4, .21], [2.9, .2, .55]]) {
    const q = k * s * R(.96, 1.04), A = 170, t1 = .3 * q / ((8000 / A) ** .5 - 1), n = d * r + R(0, .004) * r | 0; let p = 0;
    for (let i = 0; i + n < z.length; i++) { const t = i / r, f = A * ((.3 * q + t1) / (t + t1)) ** 2 + 34; p += TAU * f / r; z[i + n] += g * (sin(p) + .22 * sin(2 * p)) * min(1, t / .003) * exp(-t / (.3 * q)) * min(1, (900 / f) ** .7); if (t > 3) break; }
    yield;
  }
  for (const z of [x, y]) { ring(z, r, .02, .55, 52 / s ** .3, .55, 0, .03); ring(z, r, .05, .3, 77 / s ** .3, .35, 0, .03); }
  finish(.6, r, .6, x, y);
}];
const groan = (len, f0) => [1, len, function* (x, y, r) { // ice that sticks and slips: pulses that come faster and slower, each one rings in the block
  let t = .03; const M = [f0, f0 * 1.62, f0 * 2.4, f0 * 3.9, f0 * 6.3];
  while (t < len - .25) { const u = t / len, v = 16 + 44 * sin(u * 3.1) ** 2 * (1 + .3 * sin(u * 23)), g = smooth(u * 5) * smooth((1 - u) * 3) * R(.35, 1); M.forEach((f, i) => ring(x, r, t, g * [.9, .7, .4, .22, .08][i] * R(.5, 1.2), f * (1 + .1 * u), .03 / (1 + i * .5), 0, .0012)); t += 1 / v * R(.72, 1.3); if (R() < .1) t += R(.03, .12); yield; }
  finish(.5, r, .15, x);
}];
const room = (len, make) => [2, len, make];
export const MAKE = {
  snow: [2, 5.3, function* (x, y, r, N) { // grains: one sample in nine is a tiny break, few of them strong
    for (const z of [x, y]) { for (let i = 0; i < N; i++) z[i] = R() < .11 ? R(-1) * R() ** 2 * 1.6 : R(-.05, .05); yield; svf(z, r, 260, .6, 2, true); yield; }
  }],
  crumbs: [2, 4.3, function* (x, y, r) { // crust and lumps under the ski: single small breaks
    for (let i = 0; i < 1500; i++) { const a = .05 * R() ** 3 + .004, t = R(0, 4.3), f = R(600, 3200), p = R(); yield* ping(x, r, t, a * p, f, R(.0004, .0016)); yield* ping(y, r, t, a - a * p, f, R(.0004, .0016)); }
  }],
  drop: [2, 2.6, function* (x, y, r) { // landing in deep powder: a soft heavy cushion, then the snow comes down again
    for (const z of [x, y]) { const a = svf(fresh(z), r, (t) => 120 + 500 * exp(-t / .07), .7, 0), b = svf(svf(fresh(z), r, 1500, .5, 1), r, 5200, .6, 0); add(z, a, (i) => 1.6 * min(1, i / r / .02) * exp(-i / r / .16)); add(z, b, (i) => { const t = i / r; return .5 * smooth(t / .16) * exp(-t / .5) * (.7 + .3 * sin(t * 37)); }); ring(z, r, .004, .7, 47, .13, -1, .012); yield; }
    finish(.7, r, .6, x, y);
  }],
  inn: [1, 1.7, function* (x, y, r) { const a = svf(fresh(x), r, (t) => 1500 + 700 * t, 2.2, 1), b = svf(fresh(x), r, 3300, 1.6, 1); for (let i = 0; i < x.length; i++) { const t = i / r, e = smooth(t / .7) * smooth((1.45 - t) / .35); x[i] = (a[i] + .35 * b[i]) * e; } finish(.4, r, .1, x); yield; }],
  outt: [1, 2.4, function* (x, y, r) { const a = svf(fresh(x), r, (t) => 760 - 130 * t, 2, 1), b = svf(fresh(x), r, 1650, 2.4, 1), d = svf(fresh(x), r, 420, .8, 0); for (let i = 0; i < x.length; i++) { const t = i / r, e = smooth(t / .12) * exp(-t / .55) * smooth((2.3 - t) / .8); x[i] = (a[i] + .5 * b[i] + .5 * d[i]) * e; } finish(.4, r, .2, x); yield; }],
  groan0: groan(2.6, 118), groan1: groan(1.7, 205), groan2: groan(3.4, 86),
  drip: [1, 1, function* (x, y, r) { ring(x, r, .012, .5, 1180, .035, 5); ring(x, r, .012, .14, 2710, .02, 3); ring(x, r, 0, .12, 5200, .0012); finish(.5, r, .3, x); yield; }],
  snap: [2, 2.4, function* (x, y, r) { // the crack that runs across the slope from right to left
    for (let i = 0; i < 46; i++) { const u = i / 46, t = .85 * u ** 1.3 + R(0, .012), a = (i ? .5 : 1.3) * (1 - .65 * u) * R(.5, 1), p = 1 - u; for (const [z, s] of [[x, .25 + .75 * (1 - p)], [y, .25 + .75 * p]]) for (let k = 0; k < 4; k++) ring(z, r, t + R(0, .003), a * s * .5 / (1 + k * .4), R(240, 600) * (1 + k * 1.3), R(.004, .016), 0, .0004); }
    for (const z of [x, y]) { const a = svf(fresh(z), r, 1300, .5, 0); add(z, a, (i) => .5 * min(1, i / r / .002) * exp(-i / r / .05)); } finish(.7, r, .3, x, y); yield;
  }],
  whumpf: [2, 2.8, function* (x, y, r) { let p = 0; for (let i = 0; i < x.length; i++) { const t = i / r; p += TAU * (31 + 30 * exp(-t / .16)) / r; x[i] = y[i] = sin(p) * min(1, t / .012) * exp(-t / .5); } for (const z of [x, y]) { const a = svf(fresh(z), r, 170, .7, 0); add(z, a, (i) => 1.3 * min(1, i / r / .02) * exp(-i / r / .35)); } finish(.8, r, .5, x, y); yield; }],
  rumble: [2, 7.3, function* (x, y, r, N) { // tumbling blocks: a low roar and many dull blows in it
    for (const z of [x, y]) { noise(z, .8); svf(z, r, 95, .6, 0, true); yield; svf(z, r, 24, .7, 2, true); yield; }
    for (let i = 0; i < 170; i++) { const t = R(0, 7.3), f = R(38, 120), a = R(.03, .2) * (50 / f) ** .4, d = R(.05, .16), p = R(.2, .8); yield* ping(x, r, t, a * p, f, d, -.6); yield* ping(y, r, t, a * (1 - p), f, d, -.6); }
  }],
  pecker: [1, 1.2, function* (x, y, r) { for (let i = 0; i < 13; i++) { const t = .01 + .62 * (i / 13) ** .92, g = [.5, .8, 1, 1, 1, .95, .9, .8, .7, .6, .45, .3, .2][i]; for (const [f, a, d] of [[1080, 1, .011], [1730, .6, .007], [640, .7, .016], [2900, .25, .003]]) ring(x, r, t, g * a * R(.85, 1.1), f, d, 0, .0004); } finish(.5, r, .2, x); yield; }],
  raven: [1, .6, function* (x, y, r) { for (let t = .01; t < .4;) { const u = t / .4, g = smooth(u * 6) * smooth((1 - u) * 3); for (const [f, a] of [[820, 1], [1340, .8], [2300, .3], [430, .4]]) ring(x, r, t, g * a * R(.7, 1.1), f * (1 - .12 * u), .0045, 0, .0003); t += 1 / (92 - 22 * u) * R(.94, 1.06); } finish(.5, r, .1, x); yield; }],
  yelp: [1, .5, function* (x, y, r) { let p = 0; const n = fresh(x); for (let i = 0; i < x.length; i++) { const t = i / r, f = lin([[0, 1900], [.05, 2750], [.2, 2500], [.36, 1700]], t); p += TAU * f / r; x[i] = (sin(p) + .4 * sin(2 * p) + .12 * n[i]) * smooth(t / .03) * smooth((.36 - t) / .2); } finish(.4, r, .05, x); yield; }], // golden eagle: thin, high, falling
  honk: [1, .7, function* (x, y, r) { let p = 0; for (let i = 0; i < x.length; i++) { const t = i / r, f = lin([[0, 520], [.05, 610], [.17, 600], [.2, 735], [.42, 720], [.5, 600]], t), e = smooth(t / .025) * smooth((.52 - t) / .12) * (1 - .55 * exp(-(((t - .185) / .018) ** 2))); p += TAU * f / r; let s = 0; for (let h = 1; h < 8; h++) s += sin(h * p) * exp(-(((h * f - 1250) / 850) ** 2)); x[i] = s * e; } finish(.4, r, .05, x); yield; }], // whooper swan: two notes of a bugle, the second higher
  horn: [2, 1.2, function* (x, y, r) { for (const z of [x, y]) { for (const [t, g] of [[.005, 1], [.021, .55]]) for (const [f, a, d] of [[310, .6, .03], [690, 1, .035], [1180, .8, .022], [1910, .45, .012], [3150, .2, .005]]) ring(z, r, t, g * a * R(.8, 1.1), f * R(.98, 1.02), d, 0, .0003); yield; } finish(.6, r, .2, x, y); }], // horn on horn
  hoof: [1, .45, function* (x, y, r) { const a = svf(fresh(x), r, 420, .7, 0), b = svf(fresh(x), r, 2100, .6, 1); for (let i = 0; i < x.length; i++) { const t = i / r; x[i] = .9 * a[i] * min(1, t / .008) * exp(-t / .045) + .3 * b[i] * smooth(t / .05) * exp(-t / .07); } ring(x, r, .003, .5, 74, .04, -1, .008); finish(.5, r, .1, x); yield; }], // a leg goes deep into the snow
  wings: [2, 3.1, function* (x, y, r, N) { for (let k = 0; k < 150; k++) { const i0 = R(0, N) | 0, p = R(.1, .9), g = R(.2, 1); let u = 0, v = 0; for (let j = 0; j < r * .07; j++) { const t = j / r, w = R(-1); u += (w - u) * .3; v += (u - v) * .07; const s = (u - v) * g * smooth(t / .012) * exp(-t / .018), i = (i0 + j) % N; x[i] += s * p; y[i] += s * (1 - p); } if (k % 10 == 0) yield; } }], // a flock turns: claps of many wings
  puff: [2, .9, function* (x, y, r) { for (const z of [x, y]) { const a = svf(fresh(z), r, 1500, .6, 1); add(z, a, (i) => { const t = i / r; return smooth(t / .02) * exp(-t / .09) + .4 * smooth((t - .3) / .08) * smooth((.62 - t) / .2); }); } finish(.5, r, .1, x, y); yield; }], // a dolphin breathes: out, in
  howl0: howl([[0, 270], [.4, 430], [.95, 578], [3.6, 588], [4.5, 540], [5.6, 390], [6.1, 300]]),
  howl1: howl([[0, 310], [.5, 455], [.52, 640], [1.1, 690], [2.6, 676], [3.5, 520], [4.6, 380]]),
  howl2: howl([[0, 220], [.9, 392], [2.8, 440], [4.6, 436], [5.4, 330], [6, 250]]),
  pew0: pew(1), pew1: pew(1.7), pew2: pew(.62),
  // rooms. The cave: ice reflects nearly everything, so a long, bright tail in which single tones of the hall stand out
  cave: room(4.6, function* (x, y, r, N) {
    for (const z of [x, y]) { for (let i = 0, u = 0; i < N; i++) { const t = i / r; u += (R(-1) - u) * (.1 + .55 * exp(-t * 1.1)); z[i] = u * .5 * min(1, t / .012) * exp(-t * 1.9) * smooth(4.6 - t); } yield;
      for (let k = 0; k < 90; k++) { const f = 190 * (24 ** R()), d = R(.4, 1.25) / (1 + f / 4000); ring(z, r, R(.004, .05), .035 * R(.3, 1), f, d, 0, .004); if (k % 8 == 0) yield; }
      for (const [t, a] of [[.011, .9], [.019, .7], [.031, .6], [.047, .5]]) z[(t + R(0, .003)) * r | 0] += a; }
    finish(1, r, .2, x, y);
  }),
  // the valley: rock walls answer one after the other, each time duller and more smeared
  valley: room(6, function* (x, y, r, N) {
    const E = [[.34, .5], [.62, .8], [.95, .5], [1.35, .6], [1.9, .36], [2.6, .3], [3.4, .16]];
    for (const z of [x, y]) { const s = noise(new Float32Array(N)); for (let i = 0; i < N; i++) { const t = i / r; let e = .05 * smooth(t / .4) * exp(-t * .75); for (const [q, a] of E) { const v = t - q * (z == x ? 1 : 1.07); if (v > 0 && v < .9) e += a * .3 * exp(-v / (.03 + q * .035)) * min(1, v / (.004 + q * .006)); } s[i] *= e * smooth(6 - t); if (i % 32000 == 0) yield; } add(z, svf(s, r, (t) => 420 + 2400 * exp(-t * .9), .6, 0), 1); yield; }
    finish(1, r, .3, x, y);
  }),
  // the forest: trunks scatter, needles and snow swallow the highs; half a second and all is still
  wood: room(1.3, function* (x, y, r, N) { for (const z of [x, y]) { for (let i = 0; i < N; i++) { const t = i / r; z[i] = R(-1) * (R() < .05 + t * .8 ? 1 : 0) * exp(-t * 7) * min(1, t / .004) * smooth(1.3 - t); } svf(z, r, (t) => 700 + 3400 * exp(-t * 6), .6, 0); yield; } finish(1, r, .1, x, y); })
};
export const NEED = ['p', 't', 'w', 'c', 'g', ...Object.keys(BAND), ...Object.keys(MAKE)];

// places of the run as the ear needs them, worked out from ride() alone
const P = new Float32Array(3), Q = new Float32Array(3), O = new Float32Array(3);
const side = (t) => { const h = .28; ride(t - h, P); ride(t, O); ride(t + h, Q); return (P[0] - 2 * O[0] + Q[0]) / h / h; }; // sideways acceleration, + = he turns to the right
const pace = (t) => { ride(t - .1, P); ride(t + .1, Q); return hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]) * 5 * (t < .1 || t > LEN - .1 ? 2 : 1); };
const over = (t) => { ride(t, O); return O[1] - EYE - ground(O[0], O[2]); };
const survey = () => { // times in the air [from, to, height], and the acceleration of a strong turn
  const fly = [], a = []; let s = -1, h = 0;
  for (let t = 0; t < LEN; t += .05) { const v = over(t); if (v > .55) { if (s < 0) s = t; h = max(h, v); } else if (s >= 0) { if (h > 1.2) fly.push([s - .12, t + .06, h]); s = -1; h = 0; } if (t > ACTS.powder[0] && t < ACTS.powder[1]) a.push(abs(side(t))); }
  a.sort((x, y) => x - y); return { fly, strong: max(1, a[a.length * .85 | 0] || 1) };
};

export const ski = (K) => {
  const S = stage(K), { cue, auto, within, tone, hit, pluck, sweep, pan, room, bus } = S, { on, to, gain, filt, link, bed, run, call, drift, bell } = K, A = ACTS, { fly, strong } = survey();
  const fx = bus('fx'), mu = bus('music', .5), cave = room('cave', fx, .5), valley = room('valley', fx, .8), wood = room('wood', fx, .7);
  // the great jump: the longest flight near the act of that name
  const J = fly.filter((f) => f[1] > A.jump[0] - 4 && f[0] < A.jump[1] + 4).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0] || [A.jump[0] + 1, A.jump[1] - 1.5, 5];

  // ---- the skis and the air: follow what he really does
  let v = 0, load = 0, turn = 0, air = 0, inn = 0, trees = 0, lake = 0, slab = 0;
  on(() => {
    const t = K.age; v = pace(t); turn = side(t + .05); load = min(1.25, abs(turn) / strong); air = 0; for (const [a, b] of fly) if (t > a && t < b) air = 1;
    inn = within(A.cave, .7, .7); trees = within(A.forest, 1, 1.5); lake = within([A.lake[0] + 2, LEN], 3, 1); slab = within(A.seracs, 1.2, 1); if (air) load = 0;
  });
  const go = () => smooth(v / 11), touch = () => (air ? 0 : 1), snow = run('snow'), snow2 = run('snow', .71), lumps = run('crumbs'), wind = K.noise, wind2 = run('p', .81);
  const own = gain(.5), silk = filt(8200), feet = pan(0, own), spray = pan(0, own), l = pan(-.75, own), r = pan(.75, own), hood = filt(9000); link(hood, own); link(own, silk, fx); { const [a, b] = MEET.wolves; auto(own.gain, [[a - 5.4, .5], [a - 4.2, .3], [a - .2, .3], [a + 1.5, .5], [b, .5], [b + 1.4, .26], [b + 5.6, .26], [b + 7.5, .5]]); } // skis and wind together: they carry, they do not shout
  on(() => { const s = turn > 0 ? -1 : 1; to(feet.pan, s * .22 * min(1, load), .2); to(spray.pan, s * .55 * min(1, load), .3); });
  bed(snow, 3600, .45, feet, () => touch() * go() * (.55 - .2 * trees) * (1 - .35 * lake), .05);                                            // gliding
  bed(snow, 1500, .6, feet, () => touch() * go() * 1.9 * load ** 1.4 * (1 - .5 * lake), .1, () => 1050 + 1150 * min(1, load));                   // the edge cuts: the pitch climbs with the load
  bed(snow2, 480, -3, feet, () => touch() * go() * (.7 + 1.6 * load) * (1 - .6 * inn) * (1 - .5 * lake), .12);                                   // deep snow against the boots, dull
  bed(snow2, 5600, .5, spray, () => touch() * go() * 1.5 * load ** 2 * (1 - .8 * lake), .35);                                                    // what the turn throws up, a moment later
  bed(lumps, 1900, .4, feet, () => touch() * go() * (.35 + .6 * slab + .5 * lake + .9 * inn) * (.4 + load), .08);
  { const g = gain(0); link(feet, g, cave); on(() => to(g.gain, .5 * inn, .25)); }
  // wind of his own speed: low flutter at both ears, a breath of air above, and what the mountain itself blows
  const rush = () => (v / 15) ** 2 * (1 - .8 * inn) * (1 - .35 * trees), gust = () => smooth(drift(1.1) * 1.5 - .25), top = () => 1 - smooth((K.age - A.dropIn[1] * .6) / 8);
  bed(wind, 210, -2, l, () => .95 * rush() * (.7 + .5 * drift(2.1)) * (air ? .35 : 1), .25, () => 150 + 14 * v); bed(wind2, 210, -2, r, () => .95 * rush() * (.7 + .5 * drift(2.4)) * (air ? .35 : 1), .25, () => 140 + 15 * v);
  bed(wind, 900, .45, r, () => .42 * rush() * (air ? .6 : 1), .25, () => (air ? 1500 : 500 + 50 * v)); bed(wind2, 900, .45, l, () => .42 * rush() * (air ? .6 : 1), .25, () => (air ? 1400 : 480 + 52 * v));
  bed(wind, 330, 1.1, l, () => (.12 + .75 * gust()) * (top() + .35 * lake), .5, () => 240 + 260 * gust()); bed(wind2, 520, 1.6, r, () => (.06 + .4 * gust()) * (top() + .3 * lake), .6, () => 380 + 420 * gust());
  bed(wind, 730, 16, hood, () => (1.1 * top() * gust() ** 2 + .9 * slab * drift(1.7) ** 2) * (1 - inn), .5, () => 640 + 240 * gust()); // it sings at an edge
  bed(wind2, 1500, .5, wood, () => .22 * trees * (.5 + gust()), .6);                                                                               // needles

  // ---- breath: slow at the top, held for the jump, let go after it, calm at last
  const mouth = pan(.04, fx), breath = (a, g, q = 1) => { cue(a, (d) => hit('inn', d, g * .75, q, mouth)); cue(a + 1.75 / q, (d) => hit('outt', d, g, q, mouth)); };
  for (const [u, g] of [[.09, .5], [.42, .55]]) breath(A.dropIn[0] + u * A.dropIn[1], g); cue(A.dropIn[1] - 1.9, (d) => hit('inn', d, .5, .95, mouth));
  cue(J[0] - 1.1, (d) => hit('inn', d, .5, 1.5, mouth)); cue(J[1] + .5, (d) => hit('outt', d, .75, .95, mouth));
  for (let i = 0; i < 4; i++) breath(A.lake[0] + 3 + i * 4.6, .5 - i * .1, 1.1 - i * .06);
  // ---- jumps
  for (const [a, b, h] of fly) {
    const big = min(1, h / 5); cue(a - .5, (d) => sweep(d, .75, 700, 3800, .6, 1.1 * big, fx, .7)); // up the lip
    cue(b, (d) => { hit('drop', d, .5 + .5 * big, 1, fx); sweep(d + .05, 1.6, 3400, 900, .5, .8 * big, spray, .15); });
  }
  // ---- between the seracs: the ice works, and every sound comes back from the walls
  { const [a, b] = A.seracs, L = b - a, w = [0, 1, 2].map((i) => { const p = pan([-.7, .65, -.25][i], fx), s = gain(.8); link(p, s, valley); return p; });
    [[.06, 'groan0', .55, 0], [.24, 'groan1', .4, 1], [.4, 'groan2', .6, 2], [.55, 'groan1', .3, 0, .8], [.7, 'groan0', .55, 1, 1.12], [.86, 'groan2', .5, 0, 1.2]].forEach(([u, n, g, p, q = 1]) => cue(a + u * L, (d) => hit(n, d, 1.6 * g, q, w[p])));
    [.31, .63, .9].forEach((u, i) => cue(a + u * L, (d) => hit('snap', d, .16, 1.5 + .2 * i, w[i], 0, .3)));
    // his own skis come back from the walls
    const s = gain(0); link(feet, s, valley); auto(s.gain, [[a - 1, 0], [a + 1, .35], [b - 1, .35], [b, 0]]); }
  // ---- the ice cave: the world outside goes away; drops, and ice that sings
  { const [a, b] = A.cave, L = b - a, w = [-.6, .1, .7].map((q) => pan(q, cave)), dry = [-.6, .1, .7].map((q) => { const p = pan(q, fx), g = gain(.35); link(p, g, fx); return p; }); void dry;
    cue(a - .5, (d) => sweep(d, 1.6, 2600, 300, .5, .9, fx, .4)); cue(b - .7, (d) => sweep(d, 1.5, 300, 2600, .5, .8, fx, .6));
    for (let u = .05, i = 0; u < .97; u += R(.035, .085), i++) { const q = R(.75, 1.7), g = R(.25, .6), p = i * 2 % 3; cue(a + u * L, (d) => { hit('drip', d, g, q, w[p]); hit('drip', d, g * .3, q, fx); }); }
    [[.02, 7, .75, .3], [.2, 14, .5, .22], [.42, 18, .55, .2], [.6, 12, .5, .26]].forEach(([u, n, l2, g], i) => cue(a + u * L, (d) => tone('sing', n - 12, d, l2 * L * .7, g * .8, w[i % 3], 2.2, 2.5)));
    cue(a + .3 * L, (d) => hit('pew2', d, .22, 1.3, w[2])); cue(a + .72 * L, (d) => hit('pew2', d, .2, 1.6, w[0])); cue(a + .5 * L, (d) => hit('groan1', d, .16, .7, w[1])); }
  // ---- the forest: near and dull, small birds, a woodpecker, far away the wolves
  { const [a, b] = A.forest, L = b - a, at = (q, g = .8) => { const p = pan(q, fx), s = gain(g); link(p, s, wood); return p; }, le = at(-.6), ri = at(.55), mi = at(.15), far = pan(-.35, valley), thin = filt(1500);
    link(thin, far); const near = gain(.16); link(thin, near, fx);
    const tit = (p, g, N, len, gap) => (d) => N.forEach((n, i) => call(0, d + i * gap, len, g, n, p, 1));
    const songs = [[le, .02, [[62, 61.5], [57.5, 57], [62, 61.5], [57.5, 57], [62, 61.5], [57.5, 57]], .1, .17], [ri, .017, [[66, 64], [66, 64], [63, 60, 63, 60, 62]], .16, .22], [mi, .015, [[64, 63.8], [64, 63.8], [64, 63.8], [59, 60, 58]], .12, .2]];
    [.1, .19, .27, .36, .46, .66, .76, .86].forEach((u, i) => { const [p, g, ...s] = songs[(i * 2 + (i > 3 ? 1 : 0)) % 3]; cue(a + u * L, tit(p, 1.5 * g * R(.8, 1.2), ...s)); });
    cue(a + .15 * L, (d) => hit('pecker', d, .3, 1, ri)); cue(a + .4 * L, (d) => hit('pecker', d, .22, 1.08, le)); cue(a + .32 * L, (d) => { hit('raven', d, .16, 1, mi); hit('raven', d + .62, .13, .97, mi); }); cue(a + .72 * L, (d) => hit('raven', d, .12, .93, le));
    const W = [MEET.wolves[0] - 4.6, MEET.wolves[1] + 1.2]; cue(W[0], (d) => hit('howl0', d, .19, 1, thin)); cue(W[1], (d) => hit('howl2', d, .14, 1, thin)); cue(W[1] + 1.9, (d) => hit('howl1', d, .12, 1, thin));
    [.12, .3, .53, .8].forEach((u, i) => cue(a + u * L, (d) => hit('drop', d, .22, 1.25 + .1 * i, i % 2 ? le : ri)));  } // snow slides from a branch
  // ---- what stands close to his way: a short dull breath of air as it goes by, on its side, stronger the nearer and bigger it is
  { const go = []; for (const [x, z, q] of TRUNKS) { const t = when(z), o = x - pathX(z), d = max(1, abs(o) - q); if (d < 11 && t > 13 && t < A.lake[0]) go.push([t, min(1.2, (.35 + .4 * min(3, q)) * 3 / (d + 1.2)), o, q]); }
    go.sort((a, b) => b[1] - a[1]); const kept = []; for (const w of go) if (kept.every((k) => abs(k[0] - w[0]) > .42)) kept.push(w); const w = [pan(-.7, fx), pan(.7, fx)];
    for (const [t, g, o, q] of kept) { const e = (.35 + .22 * min(3, q)) * (1 + 6 / max(6, pace(t))), f = 900 / (1 + .35 * min(3, q)), v = max(1, pace(t)) / 14; cue(t - e * .5, (d) => sweep(d, e, f * 1.5, f * .7, .8, .5 * g * v, w[o > 0 ? 1 : 0], .5)); } }
  // ---- whom he meets
  { const M = MEET, seat = (q, g, far = 0) => { const p = pan(q, fx), s = gain(g); link(p, s, far ? valley : wood); return p; }, hi = seat(-.45, .5, 1), le = seat(-.6, .3), ri = seat(.6, .3), rim = seat(-.55, .35, 1), sky = seat(.1, .45, 1);
    const herd = ([a, b], p, n, g, f = 2.3) => { for (let k = 0; k < n; k++) { const o = R(), q = f * R(.92, 1.08); for (let t = a + o / q; t < b; t += 1 / q) { const u = (t - a) / (b - a), s = g * smooth(u * 4) * smooth((1 - u) * 3) * R(.5, 1); for (const [e, h] of [[0, 1], [.09, .7], [.17, .85], [.25, .6]]) cue(t + e, (d) => hit('hoof', d, s * h, R(.85, 1.25), p)); } } };
    for (const [t, g] of [[M.eagle[0] + .6, .07], [M.eagle[0] + 1.15, .06], [M.eagle[1] - 1.4, .05], [M.circling[0] + 2, .05], [M.circling[0] + 2.6, .045], [M.circling[0] + 8, .04]]) cue(t, (d) => hit('yelp', d, g, R(.95, 1.05), hi));
    herd(M.ibex, ri, 3, .16); cue(M.clash, (d) => hit('horn', d, 1.1, 1, rim)); herd(M.deer, le, 3, .14, 2); herd(M.deer, ri, 2, .12, 2); herd(M.wolves, le, 2, .07, 2.5); herd(M.wolves, ri, 1, .05, 2.5); herd([M.flight[0], M.flight[1] - 4], le, 2, .12, 2.6); herd([M.flight[0] + 1, M.flight[1]], ri, 2, .12, 2.6);
    { const w = pan(0, fx), g = gain(0), n = run('wings'); link(n, filt(3200), g, w); auto(g.gain, [[M.pigeons[0], 0], [M.pigeons[0] + 2, .5], [(M.pigeons[0] + M.pigeons[1]) / 2, .32], [M.pigeons[1] - 2, .6], [M.pigeons[1] + 1, 0]]); on(() => to(w.pan, .7 * sin(K.age * .9), .3)); }
    { const [a, b] = M.swans; for (let t = a, i = 0; t < b; t += R(.5, 1.5), i++) { const u = (t - a) / (b - a), g = .3 * smooth(u * 4) * (1 - .8 * u) * R(.6, 1), q = [1, .94, 1.06, .89][i % 4]; cue(t, (d) => hit('honk', d, g, q, sky)); } } }
  // ---- the avalanche: a dull collapse, the crack, silence for a breath, then it comes, passes at the side, and its dust falls hissing
  { const [a, b] = A.avalanche, L = b - a, way = [[a, -.3], [a + .35 * L, -.5], [a + .62 * L, -.85], [b, -.7], [b + 5, -.4]], near = [[a + .8, 0], [a + .2 * L, .16], [a + .45 * L, .5], [a + .64 * L, 1], [a + .8 * L, .72], [b, .3], [b + 3, .1], [b + 8, 0]];
    const w = pan(0, fx), sub = gain(1); link(sub, fx); auto(w.pan, way); const D = () => lin(near, K.age), low = run('rumble'), low2 = run('rumble', .63);
    cue(a + .25, (d) => { hit('whumpf', d, .95, 1, fx); hit('snap', d + .07, .55, 1, fx); hit('snap', d + .07, .5, .8, valley); });
    bed(low2, 90, 0, sub, () => 1.1 * D() ** 1.1, .3); bed(low, 260, -2, w, () => 2.1 * D() ** 1.2, .25, () => 120 + 260 * D());
    bed(wind2, 380, .5, w, () => 2 * D() ** 1.7 * (.75 + .5 * drift(6)), .2, () => 260 + 380 * D());                                               // the roar
    bed(snow2, 2600, .4, w, () => 1.3 * D() ** 2.4, .3); bed(snow, 5200, .4, fx, () => .5 * within([a + .6 * L, b - 1], 2.5, 4) * (.6 + .5 * drift(1.3)), .5);
    [.42, .55, .61, .7, .78].forEach((u, i) => cue(a + u * L, (d) => hit('whumpf', d, .3 + .1 * (i % 3), 1.5 - .1 * i, w))); }                       // blocks strike
  // ---- the lake: hard snow over ice, and the ice speaks
  { const [a, b] = A.lake, L = b - a, far = (q, g) => { const p = pan(q, fx), s = gain(g); link(p, s, valley); return p; }, w = [far(-.55, .5), far(.6, .7), far(.1, .9)];
    [[.13, 'pew0', .34, 0], [.3, 'pew1', .4, 1], [.335, 'pew2', .16, 2], [.5, 'pew0', .26, 2, .8], [.66, 'pew1', .3, 0, 1.2], [.7, 'pew2', .14, 1, .9], [.86, 'pew1', .22, 2, .8]].forEach(([u, n, g, p, q = 1]) => cue(a + u * L, (d) => hit(n, d, g, q, w[p]))); }

  // ---- the score. D major all the way, its shadow B minor between the ice towers, D minor under the avalanche; the motif A D E F# grows from one voice to all.
  const warm = filt(2600), high = pan(.25, mu), low = pan(-.2, mu), M = gain(1), float = gain(.42), G = gain(.5); link(warm, M); link(M, mu); link(G, cave);
  auto(warm.frequency, [[0, 700], [A.dropIn[1], 1500], [A.powder[0] + 8, 2600], [A.powder[1], 3400], [A.seracs[0] + 2, 1100], [A.seracs[1], 1500], [A.cave[1], 2600], [A.forest[0] + 5, 2200], [A.forest[1], 700], [A.avalanche[0] + 6, 1800], [A.avalanche[1], 3600], [A.lake[0] + 6, 2400], [LEN, 900]], .5);
  // chords: [bass, notes]; bars(act, about how long a bar should be): as many whole bars as fit
  const bars = ([a, b], T, f) => { const n = max(1, round((b - a) / T)), t = (b - a) / n; for (let i = 0; i < n; i++) f(i, a + i * t, t, n); };
  const D = [-12, [0, 7, 12, 16]], AC = [-13, [-1, 7, 14, 19]], Bm = [-15, [4, 9, 12, 16]], Gg = [-19, [5, 9, 12, 17]], Fm = [-8, [4, 7, 11, 16]], Em = [-10, [2, 5, 9, 14]], AA = [-17, [7, 11, 14, 19]];
  const Dm = [-12, [0, 7, 12, 15]], Bb = [-16, [3, 8, 12, 15]], Gm = [-19, [5, 8, 12, 17]], C = [-14, [2, 5, 10, 14]];
  const pads = (t, T, [b, N], g, names, rise = .25) => cue(t, (d) => { names.forEach((nm) => N.forEach((n) => tone(nm, n, d + R(0, .03), T * .96, g * (nm == 'c' ? .6 : nm == 'brass' ? .4 : .42) * up(-n * .2), warm, rise, .5))); tone('w', b + 12, d, T * .96, g * .5, warm, .12, .4); tone('strings', b, d, T * .96, g * .55, warm, .12, .4); });
  const beat = (t, T, [, N], steps, pat, g, inst = 'spic') => pat.forEach((k, i) => { if (k >= 0) cue(t + i * T / steps, (d) => pluck(inst, N[k % N.length] + 12 * (k / N.length | 0), d, g * (i % 4 ? .62 : 1) * R(.85, 1.1), i % 2 ? high : low)); });
  const drum = (t, g, q = 1) => cue(t, (d) => hit('taiko', d, g, q * R(.985, 1.015), mu));
  const tune = (list, g, names) => list.forEach(([t, n, l]) => cue(t, (d) => names.forEach((nm) => (nm == 'g' ? bell(n, g * .5, high) : nm[0] == 'f' ? pluck(n > 13 ? 'felt2' : 'felt', n, d, g, M) : tone(nm, n, d, l, g * (nm == 'brass' ? .5 : .6), M, .12, .7)))));
  const rise = (t, len, g) => { cue(t - len, (d) => sweep(d, len, 260, 5200, .6, g, mu, .97)); };

  { const [a, b] = A.dropIn, L = b - a; // almost nothing: one low fifth, three notes that ask
    cue(a + .1 * L, (d) => { tone('w', -12, d, L * .85, .22, warm, 5, 1.2); tone('w', -5, d, L * .85, .16, warm, 6, 1.2); }); cue(a + .5 * L, (d) => { tone('strings', 7, d, L * .47, .1, warm, 4, .5); tone('c', 12, d, L * .47, .12, warm, 4, .5); });
    tune([[a + .27 * L, 7, 3], [a + .4 * L, 12, 3], [a + .53 * L, 14, 4]], .42, ['felt']); rise(b, L * .3, .55);
    for (let i = 0; i < 6; i++) drum(b - (6 - i) * L * .021, .12 + .05 * i, 1.2); cue(b, (d) => hit('boom', d, .75, 1, mu)); tune([[b, 16, 5]], .5, ['felt', 'g']); }
  bars(A.powder, 2.17, (i, t, T, n) => { // the rush: strings run in sixteenths, a chord a bar
    const u = i / (n - 1), X = [D, AC, Bm, Gg, D, AC, Gg, AA, Bm, Gg, D, AA][i % 12]; pads(t, T, X, .24 + .12 * u, u > .3 ? ['c', 'strings'] : ['strings']);
    beat(t, T, X, 8 + 8 * (u > .15), u > .15 ? [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 3, 4, 3, 2] : [0, 2, 1, 2, 3, 2, 1, 2], .3 + .12 * u); if (u > .5) beat(t, T, X, 8, [4, -1, 6, 5, 4, -1, 6, 7], .16, 'spic2');
    drum(t, .5 + .15 * u); drum(t + T * .5, .3 + .1 * u, 1.18); if (u > .3) { drum(t + T * .375, .2, 1.3); drum(t + T * .875, .24, 1.3); } });
  { const [a, b] = A.powder, L = b - a, T = L / round(L / 2.17); tune([[a + 4 * T, 7, T], [a + 5 * T, 12, T], [a + 5.75 * T, 14, T * .7], [a + 6 * T, 16, T * 1.9], [a + 8 * T, 19, T], [a + 9 * T, 24, T], [a + 9.75 * T, 26, T * .7], [a + 10 * T, 28, T * 1.9]], .34, ['brass', 'c']); }
  bars(A.seracs, 2.28, (i, t, T, n) => { const X = [Bm, Fm, Gg, Em][i % 4]; pads(t, T, X, .24, ['strings'], .5); beat(t, T, [0, X[1].map((x) => x - 12)], 8, [0, -1, 0, 1, 0, -1, 2, 1], .24); drum(t, .5, .84); if (i % 2) drum(t + T * .75, .3, .95); cue(t, (d) => { if (i % 2 == 0) bell([23, 24, 21, 26][i / 2 % 4], .1, high); }); });
  { const [a, b] = A.seracs; [0, .33, .66].forEach((u) => cue(a + u * (b - a), (d) => hit('taiko', d, .3, .7, valley))); }
  bars(A.cave, 3.5, (i, t, T) => { // wonder: no ground under the music, a raised fourth, glass everywhere
    const N = [[0, 14, 19, 21], [-3, 14, 18, 21], [2, 14, 18, 23], [-5, 14, 19, 23]][i % 4]; cue(t, (d) => { N.forEach((n, k) => tone('c', n, d + k * .12, T * 1.05, .17, warm, 1.2, 1.6)); tone('w', N[0] - 12, d, T, .16, warm, 1, 1.2); });
    for (let k = 0; k < 14; k++) { const n = [14, 19, 23, 26, 28, 30, 26, 23, 31, 28, 26, 23, 21, 19][k]; cue(t + k * T / 14, (d) => pluck('harp', n - (k % 5 ? 0 : 12), d, .12 + .05 * sin(k), G)); } cue(t + T * .5, () => bell([26, 30, 33, 31][i % 4], .1, G)); });
  { const [a, b] = A.cave; tune([[b - 5.6, 19, 1.4], [b - 4.2, 24, 1.4], [b - 2.8, 26, 1.4]], .3, ['c', 'g']); rise(J[0], min(4.2, J[0] - b + 3), .8); for (let i = 0; i < 10; i++) drum(J[0] - 1.5 * (1 - (i / 10) ** .8), .12 + .045 * i, 1.12); }
  // the jump: everything falls away; one thin high tone, one drop of glass, his heart
  cue(J[0], (d) => { hit('boom', d, .5, 1.15, mu); link(float, mu); tone('sing', 16, d + .05, J[1] - J[0] - .5, .12, float, .5, .5); tone('c', 28, d + .2, J[1] - J[0] - .6, .1, float, .7, .5); pluck('felt2', 28, d + .1, .5, float); pluck('felt2', 31, d + (J[1] - J[0]) * .33, .42, float); pluck('felt2', 33, d + (J[1] - J[0]) * .62, .42, float); });
  cue(J[1], (d) => hit('boom', d, .85, 1, mu)); drum(J[1], .5); { const e = A.forest[0] + 4.5 - J[1]; pads(J[1], e * .55, D, .42, ['c', 'strings', 'brass'], .06); pads(J[1] + e * .55, e * .5, Gg, .3, ['c', 'strings'], .3); tune([[J[1], 28, 3]], .4, ['g', 'felt']); }
  bars([A.forest[0] + 4.5, A.forest[1]], 4, (i, t, T, n) => { // light between trunks: a piano that takes its time
    const X = [D, Em, Bm, Gg][i % 4], soft = i > n * .42 && i < n * .72 ? .45 : 1, late = i == n - 1; pads(t, T, late ? Em : X, .2 * soft, i % 2 ? ['c'] : ['strings'], 1.2); if (late) return;
    beat(t, T, X, 12, [0, 1, 2, 3, 2, 1, 4, 2, 3, 2, 1, 2], .26 * soft, 'felt'); if (i > n * .1 && soft == 1) tune([[t, [28, 26, 24, 21][i % 4], 2], [t + T * .5, [26, 24, 23, 19][i % 4], 2]], .26, ['felt']); });
  bars([A.avalanche[0] + 1.6, A.avalanche[1]], 1.84, (i, t, T, n) => { // flight: the same strings, darker and faster, and brass that climbs
    const u = i / (n - 1), X = [Dm, Dm, Bb, Gm, Dm, Bb, C, AA, Dm, Bb, C, AA][min(11, i + max(0, 10 - n))]; pads(t, T, X, .16 + .26 * u, u > .35 ? ['strings', 'brass', 'c'] : ['strings']);
    beat(t, T, X, 16, [0, 0, 2, 0, 1, 0, 3, 0, 0, 0, 2, 0, 1, 3, 2, 1], .24 + .22 * u); [0, 3, 6, 8, 11, 14].forEach((k) => drum(t + k * T / 16, (k % 8 ? .18 : .4) * (.6 + .6 * u), k % 8 ? 1.22 : .95)); if (u > .5) for (let k = 0; k < 4; k++) drum(t + (k + .5) * T / 4, .2, 1.5); });
  cue(A.avalanche[0] + .3, (d) => tone('strings', -12, d, 1.8, .3, warm, .4, .6)); rise(A.lake[0], 3, .6);
  { const [a, b] = A.lake, L = b - a, T = L / 6; // release: the widest chord of the film, then less and less
    cue(a, (d) => hit('boom', d, .85, .9, mu)); drum(a, .5, .8); [D, Gg, Bm, Gg, D].forEach((X, i) => pads(a + i * T, T * (i == 4 ? 1.7 : 1), X, [.44, .32, .26, .22, .24][i], i < 2 ? ['c', 'strings', 'brass'] : ['c', 'strings'], i ? .9 : .08));
    tune([[a, 28, 4], [a + T, 7, 3], [a + 1.5 * T, 12, 3], [a + 2 * T, 14, 3], [a + 2.5 * T, 16, 5], [a + 3.5 * T, 19, 3], [a + 4 * T, 24, 3], [a + 4.4 * T, 26, 3], [a + 4.8 * T, 28, 7]], .4, ['felt']); [[0, 28], [2.5, 28], [4.8, 28], [5.2, 24]].forEach(([k, n]) => cue(a + k * T, () => bell(n, .16, high))); }
  // the music steps back where the place speaks
  auto(mu.gain, [[0, .8], [A.dropIn[1] - .3, .9], [A.dropIn[1], 1], [A.powder[1], 1], [A.seracs[0] + 2, .8], [A.cave[0], .8], [A.cave[1], 1], [MEET.wolves[0] - 5, .9], [MEET.wolves[0] - 4, .6], [MEET.wolves[0], .65], [MEET.wolves[0] + 2, .95], [MEET.wolves[1], .85], [MEET.wolves[1] + 1.5, .5], [MEET.wolves[1] + 6.5, .55], [A.forest[1] - 1, .9], [A.avalanche[1], 1.05], [LEN - 3, .95], [LEN, .4]].map(([t, g]) => [t, 1.55 * g]), .2);
};
