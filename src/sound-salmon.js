// The sound of The Salmon Run (scene 7): kelp forest, the hunters, the fjord, the river, the falls, and the still pool where it ends. Tools and instruments: sound-kit.js.
//
// Nothing here has times of its own: ACTS gives the acts, ride() and water() say when his ears are under water, how fast the river takes him, and where the falls are (the greatest step of water()).
// What is real and what is guessed. Fish-eating killer whales talk with discrete calls of rapid pulses, each pod its own (Ford 1989, Can. J. Zool. 67). Humpbacks that hunt together in Alaska and British Columbia
//   give a long steady cry near 500 Hz before they lunge (Cerchio and Dahlheim 2001, Bioacoustics 11; pitch set to B here). A bald eagle, so large, has only a thin chitter; varied thrushes whistle one long
//   note at a time, each at another height; loons wail near 1 kHz. Running water is bubbles: short tones that rise (van den Doel 2005). All contours are own inventions in the manner of these; strengths are estimates.
import { ACTS, LEN, SPLIT, ride, water, when } from './salmon/ride.js';
import { TAU, R, up, smooth, lin, ping, ring, svf, add, fresh, finish, BAND, stage } from './sound-kit.js';
const { sin, exp, min, max, abs, hypot, round } = Math;

const blow = (len, f0, hiss) => [2, len + 1.1, function* (x, y, r) { // a lungful let go in a moment, through a pipe; then the air goes in again
  for (const z of [x, y]) { const a = svf(fresh(z), r, f0, 1.4, 1), b = svf(svf(fresh(z), r, 1500, .5, 1), r, 5200, .6, 0), c = svf(fresh(z), r, f0 * .45, .8, 0), d = svf(fresh(z), r, f0 * 1.7, 2.2, 1);
    for (let i = 0; i < z.length; i++) { const t = i / r, e = smooth(t / .035) * exp(-t / (len * .36)) * smooth((len * 1.5 - t) / len), n = smooth((t - len * .95) / .12) * smooth((len + .75 - t) / .4); z[i] = e * (1.2 * a[i] + hiss * b[i] + 1.1 * c[i]) + .4 * n * d[i]; } yield; }
  finish(.6, r, .2, x, y);
}];
const cry = (len, K, amps, rough = 0, hz = 60) => [1, len + .1, function* (x, y, r) { // a throat: partials over a pitch line, rough = how much it rattles
  let p = 0, q = 0, j = 0; const n = fresh(x); for (let i = 0; i < x.length; i++) { const t = i / r; j += (R(-1) - j) * .01; p += TAU * lin(K, t) * (1 + rough * j * .3) / r; q += TAU * hz * (1 + j) / r; let s = 0; amps.forEach((a, h) => { s += a * sin((h + 1) * p); }); x[i] = (s + rough * .25 * n[i]) * (1 - rough * .6 * (.5 + .5 * sin(q))) * smooth(t / .03) * smooth((len - t) / (len * .3)); if (i % 20000 == 0) yield; } finish(.45, r, .05, x);
}];
const throat = (len, f0, F) => [1, len, function* (x, y, r) { for (let t = .02; t < len - .15;) { const u = t / len, g = smooth(u * 6) * smooth((1 - u) * 2.5) * R(.55, 1); for (const [f, a] of F) ring(x, r, t, g * a * R(.7, 1.1), f * (1 - .1 * u), .009, 0, .0009); t += 1 / (f0 * (1 + .25 * sin(u * 5))) * R(.86, 1.16); } yield; const n = svf(fresh(x), r, 420, .9, 1); add(x, n, (i) => { const u = i / r / len; return .1 * smooth(u * 5) * smooth((1 - u) * 3); }); finish(.5, r, .1, x); }];
const song = (f, rise = 0) => [1, 1.9, function* (x, y, r) { let p = 0, q = 0; for (let i = 0; i < x.length; i++) { const t = i / r; p += TAU * f * (1 + rise * t) / r; q += TAU * 92 / r; x[i] = sin(p) * (.68 + .32 * sin(q)) * smooth(t / .35) * smooth((1.7 - t) / .5); } finish(.4, r, .05, x); yield; }];
export const MAKE = {
  brook: [2, 7.1, function* (x, y, r) { // clear water over stones: bubbles in knots, most of them small
    for (let k = 0; k < 46; k++) { const t0 = 7.1 * (k + R()) / 46, p = R(.1, .9), c = R(420, 1100), n = R(16, 60) | 0, g = R(.4, 1); for (let i = 0; i < n; i++) { const t = (t0 + R(0, .5) + R(0, .3)) % 7.1, f = c * 3.4 ** R(-.4, 1), a = .045 * g * R() ** 1.7 * (700 / f) ** .5, d = R(.004, .015); yield* ping(x, r, t, a * p, f, d, R(1, 8)); yield* ping(y, r, t, a * (1 - p), f, d, R(1, 8)); } }
  }],
  blow0: blow(1.15, 330, .5), blow1: blow(.5, 560, .8), blow2: blow(.28, 900, .7),
  slap: [2, 4.2, function* (x, y, r) { // thirty tons fall on their side: the blow, the hollow, and the rain that comes down after
    for (const z of [x, y]) { const a = svf(fresh(z), r, (t) => 240 + 2600 * exp(-t / .07), .6, 0), b = svf(svf(fresh(z), r, 1500, .4, 1), r, 5600, .6, 0); add(z, a, (i) => { const t = i / r; return 1.5 * min(1, t / .004) * exp(-t / .16) + .45 * smooth(t / .3) * exp(-t / .6); }); add(z, b, (i) => { const t = i / r; return .5 * smooth((t - .1) / .5) * exp(-t / .95) * (.75 + .25 * sin(t * 9 + 2 * sin(t * 23))); }); ring(z, r, .003, 1, 58, .16, -.6, .006); ring(z, r, .003, .5, 103, .09, -.6, .004); yield; } finish(.8, r, 1, x, y);
  }],
  flap: [1, .9, function* (x, y, r) { const n = svf(fresh(x), r, 1700, .5, 1), k = new Float32Array(x.length); for (let j = 0; j < 7; j++) { const t0 = .02 + j * .062 * R(.85, 1.15), g = [.6, 1, .9, .75, .55, .35, .2][j]; for (let i = t0 * r | 0, m = 0; m < r * .09; m++) if (i + m < x.length) k[i + m] += g * min(1, m / r / .003) * exp(-m / r / .018); ring(x, r, t0, .3 * g, 300 * R(.8, 1.3), .012, 0, .001); } add(x, n, (i) => k[i] + .12 * smooth(i / r / .1) * exp(-i / r / .2)); for (let i = 0; i < 34; i++) ring(x, r, R(.1, .7), .12 * R() ** 2, R(500, 2400), R(.004, .012), R(2, 8), .001); finish(.5, r, .2, x); yield; }],
  huff: [1, .55, function* (x, y, r) { const a = svf(fresh(x), r, (t) => 620 - 260 * t, 2.2, 1), b = svf(fresh(x), r, 1500, 1.8, 1), c = svf(fresh(x), r, 190, 1, 0); for (let i = 0; i < x.length; i++) { const t = i / r; x[i] = (a[i] + .4 * b[i] + .9 * c[i]) * smooth(t / .03) * exp(-t / .13) * smooth((.5 - t) / .2); } finish(.5, r, .05, x); yield; }],
  growl0: throat(1.7, 52, [[210, .8], [430, 1], [760, .6], [1250, .25]]), growl1: throat(1.1, 66, [[250, .7], [520, 1], [980, .6], [1500, .25]]),
  cub: cry(.55, [[0, 330], [.1, 470], [.35, 440], [.55, 320]], [1, .8, .6, .45, .3, .2, .1], .7, 74),
  bark: cry(.26, [[0, 360], [.06, 520], [.26, 380]], [.7, 1, .8, .5, .35, .2, .1], .9, 88),
  gull: cry(.5, [[0, 900], [.08, 1420], [.3, 1260], [.5, 900]], [1, .7, .35, .15], .35, 120),
  loon: cry(2.5, [[0, 640], [.35, 660], [.5, 990], [1.5, 1010], [1.65, 780], [2.5, 740]], [1, .12, .05], .03, 6),
  eagle: [1, 2, function* (x, y, r) { let p = 0; const T = [0, .16, .31, .46, .66, .85, 1.03, 1.2, 1.36], F = [2350, 2500, 2700, 2950, 3250, 3150, 2900, 2650, 2400]; for (let k = 0; k < 9; k++) { const i0 = (.02 + T[k]) * r | 0, L = k < 3 ? .06 : .11; for (let j = 0; j < L * r; j++) { const u = j / r / L; p += TAU * F[k] * (.86 + .22 * sin(u * 2.6)) / r; x[i0 + j] += (sin(p) + .18 * sin(2 * p)) * sin(u * 3.1416) ** 1.2 * [.5, .6, .7, .9, 1, 1, .9, .7, .5][k]; } } finish(.4, r, .1, x); yield; }],
  thrush0: song(2937), thrush1: song(2349, -.004), thrush2: song(3520), thrush3: song(3296, .003)
};
export const NEED = ['p', 't', 'w', 'c', 'g', 'b', 's', 'fizz', 'lap', 'stroke', 'plunge', 'chop', 'deep', 'click0', 'click1', 'orca0', 'orca1', 'orca2', 'dive', 'valley', 'wood', 'howl0', 'howl2', 'raven', 'drip', ...Object.keys(BAND), ...Object.keys(MAKE)];

const P = new Float32Array(3), Q = new Float32Array(3);
const depth = (t) => { ride(t, P); return water(P[0], P[2]) - P[1]; };                                     // + = his ears are under water
const pace = (t) => { ride(max(0, t - .15), P); ride(min(LEN, t + .15), Q); return hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]) / .3; };

export const salmon = (K) => {
  const S = stage(K), { cue, auto, within, tone, hit, pluck, sweep, pan, room, bus } = S, { on, to, gain, filt, link, bed, run, call, drift, bell } = K, A = ACTS, frac = ([a, b], u) => a + (b - a) * u;
  // when his ears go under or come up, and where the water falls
  const turns = []; { let was = depth(0) > 0; for (let t = .1; t < LEN; t += .1) { const d = depth(t); if (was ? d < -.05 : d > .05) { was = !was; turns.push([t, was]); } } }
  let zf = 0, step = 0; { for (let t = A.falls[0] - 6; t < LEN; t += .05) { ride(t, P); ride(min(LEN, t + .05), Q); const h = water(Q[0], Q[2]) - water(P[0], P[2]); if (h > step) { step = h; zf = (P[2] + Q[2]) / 2; } } if (step < .3) { ride(A.falls[1], P); zf = P[2]; } }
  const over = max(A.falls[0] + 4, min(A.home[0] + 4, when(zf)));                                          // the moment he is up over the edge

  const mix = bus('fx'), mu = bus('music', .55), air = gain(1), veil = filt(15000), veil2 = filt(15000), wet = gain(1); link(air, veil, veil2, mix); link(wet, mix); veil.Q.value = veil2.Q.value = .5;
  let under = 1, v = 0, D = 0, high = 0; on(() => { const d = depth(K.age + .05), t = K.age; under = smooth(d / .3 + .5); if (t > SPLIT - 4) under = min(.28, under); /* half in, half out: the air wins, a little of the pool sounds through */ v = pace(t); ride(t, P); const q = P[2] - zf, far = hypot(q, 2); D = 1 / (1 + (far / (q > 0 ? 7 : 15)) ** (q > 0 ? 1.7 : 1.5)); high = q > 0 ? 1 : 0; to(veil.frequency, 15000 * .024 ** under, .05); to(veil2.frequency, 15000 * .04 ** under, .05); to(wet.gain, .06 + .94 * under, .08); });
  const n1 = K.noise, n2 = run('p', .81), deepr = room('deep', wet, .8), fjord = room('valley', air, .7), wood = room('wood', air, .6);
  const seat = (q, dest, g, far) => { const p = pan(q, dest), s = gain(g); if (far) link(p, s, far); return p; };
  // ---- through the skin of the sea: the sound opens like a door, water runs off; or it closes
  for (const [t, down] of turns) cue(t, (d) => (down ? hit('plunge', d, .5, 1.2, wet) : (sweep(max(0, d - .25), 1.5, 500, 4200, .5, .8, mix, .3), hit('stroke', d, .7, .9, air), hit('lap', d + .3, .5, 1, air, 0, 2.5))));

  // ---- kelp: slow surge, thousands of tails, small bubbles, fine crackle; hunters far, then near
  { const [a, b] = A.kelp, [h, e] = A.hunt, l = seat(-.55, wet, .5, deepr), r = seat(.55, wet, .5, deepr), m = seat(0, wet, .5, deepr);
    bed(n1, 150, -4, wet, () => under * (.55 + .4 * sin(K.now * .7)), .5); bed(n2, 420, .6, wet, () => under * (.12 + .12 * sin(K.now * .7 + .6)), .5); bed(run('s', .9), 3300, .4, wet, () => .5 * under, .5);
    const fish = pan(0, wet), g = gain(0); on(() => { to(g.gain, under * (.4 + .6 * drift(2.6)) * within([a + 1.5, e], 2, 1), .3); to(fish.pan, .6 * sin(K.age * .8), .3); }); link(g, fish); bed(n2, 640, .6, g, () => .55, .2, () => 480 + 420 * drift(3.1)); bed(n1, 1900, .5, g, () => .10, .2); // the shoal rushes by
    for (let i = 0; i < 6; i++) cue(frac(A.kelp, .1 + .155 * i), (d) => sweep(d, R(1.3, 2.1), 340, 900, .5, .6, i % 2 ? l : r, .35));
    [[.08, .5], [.42, .4], [.8, .45]].forEach(([u, q]) => cue(frac(A.kelp, u), (d) => hit('b', d, .5, q + .3, m)));
    // killer whales: clicks that search, calls that answer each other, nearer and nearer
    const calls = [[.18, 0, 1, .3, 0], [.25, 1, .94, .22, 1], [.41, 2, 1, .4, 0], [.47, 0, 1.08, .3, 1], [.62, 1, 1, .6, 0], [.66, 0, .92, .5, 1], [.8, 2, 1.05, .7, 1], [.93, 0, 1, .8, 0]]; const muffle = filt(3600); link(muffle, m);
    for (const [u, k, q, g2, p] of calls) cue(frac(A.kelp, u), (d) => hit('orca' + k, d, .26 * g2, q, p ? r : l)); for (const [u, n, g2] of [[.3, 1, .3], [.55, 1, .4], [.72, 0, .55], [.88, 0, .6]]) cue(frac(A.kelp, u), (d) => hit('click' + n, d, .5 * g2, .85, muffle));
    for (const [u, k, q, p] of [[.12, 1, 1, 1], [.3, 0, 1.1, 0], [.5, 2, .95, 1]]) cue(frac(A.hunt, u), (d) => hit('orca' + k, d, .15, q, p ? r : l));
    // humpbacks hunt together: the long steady cry, again, and the last one climbs as they rush up
    const cryAt = [.06, .22, .37].map((u) => frac(A.hunt, u)); cryAt.forEach((t, i) => cue(t, (d) => { call(1, d, i > 1 ? 2.6 : 2, .13, i > 1 ? [21, 21, 21, 24, 31] : [20.6, 21, 21, 20.9], l, 1); call(1, d + .12, 1.9, .06, [17, 17, 16.9], r, 1); }));
    cue(frac(A.hunt, .5), (d) => { sweep(d, 2.4, 160, 520, .6, 1.4, wet, .7); hit('plunge', d + 1.1, .4, .85, wet); });
    for (const u of [.33, .57, .7]) { const p = seat(u > .5 ? .5 : -.4, wet, .4, deepr); for (let i = 0; i < 4; i++) cue(frac(A.hunt, u) + i * .27, (d) => hit('bark', d, .10, R(.8, .92), p)); } }

  // ---- the fjord: stillness with size. Blows roll off the walls, a breach comes back three times
  { const [a, b] = A.inlet, l = seat(-.55, air, .5, fjord), r = seat(.55, air, .5, fjord), c = seat(.1, air, .6, fjord), up2 = seat(.3, air, .25, fjord), at = (u) => frac(A.inlet, u), dry = () => 1 - under, sea = () => dry() * within([A.hunt[0], b - 1], 1, 5);
    bed(run('lap'), 1700, 0, air, () => .9 * sea(), .3); bed(n1, 260, -2, air, () => sea() * (.22 + .12 * sin(K.now * .5)), .6); bed(n2, 480, .5, l, () => .07 * sea() * drift(1.2), .6); bed(n1, 700, .5, seat(-.6, fjord, 0), () => .4 * sea(), 1); // far waterfalls on the walls
    bed(n2, 900, .5, air, () => dry() * .10 * (v / 4) ** 1.5, .3, () => 500 + 60 * v);
    for (const [u, k, g, w, q] of [[.03, 0, .5, l, 1], [.12, 1, .4, r, 1], [.15, 1, .3, r, 1.08], [.2, 1, .26, r, .94], [.31, 0, .42, c, .93], [.5, 1, .34, l, 1.04], [.54, 1, .3, l, .95], [.72, 0, .5, r, .97], [.75, 2, .16, c, 1], [.88, 1, .24, l, 1]]) cue(at(u), (d) => hit('blow' + k, d, 1.6 * g, q, w));
    cue(at(.4), (d) => hit('slap', d, 1.1, 1, l)); cue(at(.63), (d) => { hit('slap', d, .6, 1.2, c); hit('blow0', d + .5, .3, 1.1, c); });                                                      // a breach, a lunge
    for (const [u, w, g] of [[.08, up2, .1], [.36, l, .07], [.57, up2, .1], [.86, r, .08]]) cue(at(u), (d) => hit('eagle', d, 1.8 * g, R(.96, 1.04), w));
    for (let u = .02; u < .97; u += R(.03, .09)) { const w = [l, up2, r][R(0, 3) | 0], g = R(.035, .09), n = R(1, 4) | 0, q = R(.88, 1.12); for (let i = 0; i < n; i++) cue(at(u) + i * .34, (d) => hit('gull', d, g * (1 - i * .15), q * (1 - .03 * i), w)); }
    for (const [u, q] of [[.27, 1], [.8, .92]]) cue(at(u), (d) => { hit('raven', d, .1, q, l); hit('raven', d + .55, .08, q * .97, l); }); }

  // ---- the river: clear water over stones, tails that beat in the shallows, bears that breathe and grumble
  const stream = run('brook'), stream2 = run('brook', .74), flow = () => (1 - under) * within([A.river[0], LEN], 5, 1);
  { const l = seat(-.6, air, .35, wood), r = seat(.6, air, .35, wood), nl = seat(-.35, air, .3, wood), nr = seat(.4, air, .3, wood), far = seat(-.3, fjord, 0), at = (u) => frac(A.river, u), fa = (u) => frac(A.falls, u), body = () => flow() * (1 - .82 * smooth((K.age - over - 1) / 6));
    bed(stream, 1900, 0, l, () => 2.5 * flow() * (1 - .62 * smooth((K.age - over) / 8)), .5); bed(stream2, 1500, 0, r, () => 2.3 * flow() * (1 - .62 * smooth((K.age - over) / 8)), .5); bed(n1, 780, .45, l, () => .26 * body(), .5, () => 620 + 300 * drift(2)); bed(n2, 1050, .45, r, () => .24 * body(), .5, () => 800 + 400 * drift(2.4)); bed(n2, 210, -2, air, () => .3 * body(), .5);
    for (let t = A.river[0] + 1; t < over - 1; t += R(.35, 1.5) * (t > A.falls[0] ? .8 : 1)) { const w = [l, nr, r, nl][R(0, 4) | 0], g = R(.07, .3), q = R(.8, 1.2); cue(t, (d) => hit('flap', d, g, q, w)); }
    for (const [u, w, g] of [[.14, nr, .3], [.4, nl, .34], [.63, r, .24], [.85, nl, .3]]) cue(at(u), (d) => { hit('huff', d, g, .92, w); hit('huff', d + .5, g * .7, .86, w); });
    cue(at(.27), (d) => hit('growl0', d, .2, 1, nr)); cue(at(.72), (d) => hit('growl1', d, .16, .92, l)); for (const [u, q] of [[.49, 1.05], [.55, 1.2], [.58, 1]]) cue(at(u), (d) => hit('cub', d, .09, q, r)); cue(at(.44), (d) => hit('stroke', d, .5, .8, nl)); cue(at(.66), (d) => hit('stroke', d, .4, .85, r));
    cue(at(.2), (d) => hit('howl0', d, .11, .97, far)); cue(at(.2) + 2.8, (d) => hit('howl2', d, .085, 1.02, far)); for (const u of [.09, .35, .78]) cue(at(u), (d) => hit('eagle', d, .07, R(.96, 1.04), r)); cue(at(.92), (d) => hit('raven', d, .1, .95, l));
    for (const [u, w, g, n] of [[.12, nl, .3, 0], [.3, nr, .26, 1], [.52, nl, .3, 1], [.68, nr, .3, 0]]) cue(fa(u), (d) => hit('growl' + n, d, g, 1, w)); for (const u of [.2, .42, .6]) cue(fa(u), (d) => hit('eagle', d, .13, 1, r));
    for (const u of [.24, .38, .47, .59, .7]) cue(fa(u), (d) => { hit('huff', d, .35, .9, u > .45 ? nr : nl); hit('stroke', d + .12, .6, .85, u > .45 ? nr : nl); }); }                                                  // a catch

  // ---- the falls: not hiss but weight. A broad low body, blows in it, a bright veil that only comes near the foot
  { const l = pan(-.55, air), r = pan(.55, air), here = () => (1 - .75 * under) * (1 - .82 * smooth((K.age - over - 1) / 11)) * D * within([A.river[0] + 6, LEN], 6, 1), edge = () => (high ? .45 : 1);
    bed(run('rumble', 1.35), 230, -2, air, () => 1.5 * here(), .4); bed(n1, 230, -3, l, () => 2.2 * here(), .4, () => 200 + 120 * drift(2.2)); bed(n2, 250, -3, r, () => 2.2 * here(), .4, () => 210 + 120 * drift(2.6));
    bed(n2, 640, .45, l, () => 1.5 * here() ** 1.2, .4); bed(n1, 760, .45, r, () => 1.4 * here() ** 1.2, .4); bed(run('fizz'), 2300, .4, air, () => 2 * here() ** 1.6 * edge(), .4); bed(run('fizz', .7), 1300, .5, air, () => 1.3 * here() ** 1.3 * edge(), .4); bed(run('chop', .8), 600, 0, air, () => .8 * here() ** 1.4 * edge(), .3); }

  // ---- home: a brook that hardly moves, cedars, one bird, then nothing
  { const [a, b] = A.home, at = (u) => frac(A.home, u), l = seat(-.5, air, .4, wood), r = seat(.5, air, .4, wood), far = seat(.35, fjord, 0), calm = () => within([over + 2, LEN], 4, 1);
    bed(n1, 420, .6, l, () => .22 * calm() * smooth(drift(1.1) * 1.4 - .2), .8, () => 320 + 260 * drift(1.1)); bed(n2, 560, .7, r, () => .16 * calm() * smooth(drift(1.3) * 1.4 - .2), .8, () => 420 + 300 * drift(1.3));
    [[.2, 0], [.42, 1], [.62, 2], [.83, 3]].forEach(([u, k], i) => cue(at(u), (d) => { hit('thrush' + k, d, .03, 1, i % 2 ? r : l); hit('thrush' + k, d, .05, 1, far); })); cue(at(.52), (d) => hit('loon', d, .2, 1, far));
    for (const u of [.14, .3, .37, .56, .73]) cue(at(u), (d) => hit('flap', d, .05, .85, u > .35 ? l : r, 0, .4)); for (let i = 0; i < 6; i++) cue(at(.25 + .11 * i), (d) => hit('drip', d, .05, R(.7, 1.2), i % 2 ? l : r)); cue(at(.3), (d) => hit('huff', d, .13, .78, r)); }                                         // the white bear breathes out once

  // ---- the score: a homecoming. It begins a fourth away from home, in G; the motif A D E F# is asked in the sea, sung in the fjord, climbs with the fish, and is answered in the pool by one piano
  const warm = filt(2200), hi = pan(.28, warm), lo = pan(-.22, warm), M = gain(1); link(warm, mu); link(M, mu);
  auto(warm.frequency, [[0, 700], [A.kelp[1], 1100], [A.hunt[1] - 3, 1200], [A.inlet[0] + 1, 3000], [A.river[0] + 3, 2200], [A.falls[0], 2400], [over - 1, 4000], [over + 5, 1500], [LEN, 1000]], .4);
  const G = [-19, [5, 9, 12, 17]], Dd = [-12, [0, 7, 12, 16]], DF = [-8, [4, 7, 12, 16]], Em = [-10, [2, 5, 9, 14]], Bm = [-15, [4, 9, 12, 16]], AC = [-13, [-1, 7, 11, 14]], AA = [-17, [7, 11, 14, 19]], As = [-17, [2, 7, 12, 14]], G9 = [-19, [5, 9, 14, 21]];
  const bars = ([a, b], T, f) => { const n = max(1, round((b - a) / T)), t = (b - a) / n; for (let i = 0; i < n; i++) f(i, a + i * t, t, n); };
  const pads = (t, T, [b, N], g, names, rise = .4, fall = .8) => cue(t, (d) => { names.forEach((nm) => N.forEach((n) => tone(nm, n, d + R(0, .04), T * .97, g * (nm == 'c' ? .6 : nm == 'brass' ? .36 : .42) * up(-n * .2), warm, rise, fall))); tone('w', b + 12, d, T * .96, g * .5, warm, .2, fall); if (names[0] != 'c' || names[1]) tone('strings', b, d, T * .96, g * .5, warm, .25, fall); });
  const drum = (t, g, q = 1) => cue(t, (d) => hit('taiko', d, g, q * R(.985, 1.015), mu)), tune = (L, g, names) => L.forEach(([t, n, len]) => cue(t, (d) => names.forEach((nm) => (nm == 'g' ? bell(n, g * .5, hi) : nm[0] == 'f' ? pluck(n > 13 ? 'felt2' : 'felt', n, d, g, M) : tone(nm, n, d, len, g * (nm == 'brass' ? .5 : .6), M, .16, .8)))));
  const roll = (t, T, [, N], pat, g, inst = 'harp') => pat.forEach((k, j) => { if (k >= 0) cue(t + j * T / pat.length, (d) => pluck(inst, N[k % 4] + 12 * (k / 4 | 0), d, g * (j % 3 ? .7 : 1) * R(.85, 1.1), j % 2 ? hi : lo)); });
  bars(A.kelp, 4, (i, t, T, n) => { const X = [G, Dd, Em, Bm, G9, As][i % 6]; pads(t, T, X, .2 + .05 * i / n, i > 1 ? ['c', 'strings'] : ['c'], 1.6, 1.6); roll(t, T, X, [0, 1, 2, 3, 4, 3, 2, 5, 4, 3, 2, 1], .2); });
  tune([[.3, 7], [.38, 12], [.46, 14], [.72, 7], [.80, 12], [.88, 14]].map(([u, n]) => [frac(A.kelp, u), n, 1.8]), .32, ['felt', 'c']);
  bars(A.hunt, 2.7, (i, t, T, n) => { const u = i / max(1, n - 1), X = [Em, Bm, G, Em, G, AA][min(5, i + max(0, 6 - n))]; pads(t, T, X, .2 + .16 * u, u > .5 ? ['strings', 'c', 'brass'] : ['strings', 'c'], .3); roll(t, T, [0, X[1].map((x) => x - 12)], [0, 2, 1, 0, 3, 1, 0, 2], .18 + .16 * u, 'spic'); drum(t, .24 + .26 * u, .9); drum(t + T * .75, .16 + .18 * u, 1.05); });
  cue(A.inlet[0] - 2.6, (d) => sweep(d, 2.6, 260, 3600, .6, .4, mu, .97)); cue(A.inlet[0], (d) => hit('boom', d, .6, .95, mu));
  bars(A.inlet, 3.25, (i, t, T, n) => { const X = [Dd, AC, Bm, G, DF, G, Em, AA][i % 8]; pads(t, T, X, i ? .34 : .4, ['strings', 'c', 'brass'], i ? .35 : .08); drum(t, .42, .85); if (i & 1) drum(t + T * .75, .2, 1); roll(t, T, X, [0, 2, 4, 3, 5, 4, 2, 3], .16); });
  { const [a, b] = A.inlet, T = (b - a) / max(1, round((b - a) / 3.25)); tune([[0, 7, .9], [1, 12, .9], [1.75, 14, .24], [2, 16, 1.8], [4, 19, .9], [5, 24, .9], [5.75, 26, .24], [6, 28, 1.6]].map(([k, n, l]) => [a + k * T, n, l * T]), .4, ['brass', 'c', 'felt']); }
  bars(A.river, 2.75, (i, t, T, n) => { const X = [G, DF, Em, Dd, G, Bm, Em, As][i % 8]; pads(t, T, X, .21, i & 1 ? ['strings'] : ['strings', 'c'], .6); roll(t, T, X, [0, 2, 3, 4, 3, 2, 1, 3, 4, 5, 4, 3], .27); if (i % 2 == 0) tune([[t + T * .02, [21, 19, 14, 21][i / 2 % 4], 1.2], [t + T * .5, [19, 16, 12, 19][i / 2 % 4], 1], [t + T, [16, 14, 11, 16][i / 2 % 4], 2]], .3, ['felt']); });
  // the climb: each chord a step higher, until he is over the edge
  bars([A.falls[0], over], 2.6, (i, t, T, n) => { const u = i / max(1, n - 1), X = [Dd, Em, DF, G, Bm, G, DF, G, Em, AA, G, AA][min(11, i + max(0, 12 - n))]; pads(t, T, X, .24 + .2 * u, u > .3 ? ['strings', 'c', 'brass'] : ['strings', 'c'], .25); roll(t, T, X, [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 1], .22 + .12 * u); roll(t, T, X, [0, 1, 2, 3, 2, 1, 2, 3, 4, 3, 2, 1], .1 + .22 * u, 'spic'); drum(t, .3 + .32 * u, .9); drum(t + T / 2, .16 + .24 * u, 1.1); if (u > .4) for (const k of [3, 9, 10, 11]) drum(t + k * T / 12, .1 + .14 * u, 1.3); });
  { const L = over - A.falls[0]; tune([[.12, 7], [.2, 12], [.28, 14], [.36, 16], [.54, 14], [.61, 19], [.68, 24], [.75, 26], [.88, 26]].map(([u, n]) => [A.falls[0] + u * L, n, L * .07]), .38, ['brass', 'c']); }
  cue(over - 3, (d) => sweep(d, 3, 260, 4200, .6, .5, mu, .97)); cue(over, (d) => hit('boom', d, .75, .9, mu)); drum(over, .5, .8); tune([[over, 28, 4]], .5, ['c', 'g', 'felt']); pads(over, 5, Dd, .42, ['c', 'strings', 'brass'], .08, 3);
  { const a = over + 5, L = LEN - a; pads(a, L * .36, G9, .17, ['c'], 2, 3); pads(a + L * .36, L * .3, Em, .13, ['c'], 2.5, 3); pads(a + L * .64, L * .3, Dd, .15, ['c'], 2.5, 3); tune([[.12, 7], [.24, 12], [.36, 14], [.68, 16], [.86, 12]].map(([u, n]) => [a + u * L, n, 3]), .4, ['felt']); cue(a + .68 * L, () => bell(28, .08, hi)); }
  auto(mu.gain, [[0, 1.1], [A.hunt[1], 1.15], [A.inlet[0] + 1, 1.05], [A.river[0] + 2, .85], [A.falls[0], .95], [over - 1, 1.5], [over + 1.5, 1.4], [over + 6, 1.15], [LEN, .9]], .3);
};
