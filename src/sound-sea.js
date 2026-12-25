// The voices of the four dives, on top of the beds and the score in sound.js. All of it soft: a reef full of life is a crackle with small events in it, not a concert.
//
// Sources. Parrotfish bite and scrape rock, a crunch one hears from metres away; bumpheads (Bolbometopon) are the loudest and work in herds. Damselfish chirp in quick pulses, some 300 to 800 Hz
//   (Mann and Lobel 1998, Env. Biol. Fishes 51). Dolphins: whistles between some 4 and 20 kHz lasting under a second or two, each animal with a contour of its own (Caldwell et al. 1990); clicks in trains
//   that quicken to a buzz; most of their energy lies above what we hear. Sperm whales: about one or two clicks a second while they search, a quickening creak near the prey, and a click is
//   really a few pulses some milliseconds apart (Norris and Harvey 1972; Madsen et al. 2002). Codas: 1+1+3 is the pattern of the Caribbean clans (Weilgart and Whitehead 1997).
//   A school that turns: a soft rush of water below 1 kHz (heard by divers; strengths here are estimates). Low song and moans near by: own inventions in the manner of humpbacks.
import { TAU, R, smooth, lin, ring, svf, fresh, add, finish, stage } from './sound-kit.js';
const { sin, exp, min } = Math;

// what the pictures show, in seconds since arrival: see the headers of ocean/more-reef.js, more-blue.js and more-dark.js. [from, to]
export const SHOW = { silversides: [0, 14], eagleRays: [20, 34], bumpheads: [44, 62], tornado: [92, 110], // reef
  gannets: [42, 68], devilRays: [70, 94], orcas: [94, 110], // giants
  alarms: [24, 50, 71], squid: [44, 62], // midnight
  lava: [45, 88] }; // vents

const crunch = (len, n, f0) => [1, len, function* (x, y, r) { // a beak on rock: grains that break, close together, then a rattle of crumbs
  for (let i = 0; i < n; i++) { const u = R(), t = .01 + (len - .15) * u ** 1.4, g = R() ** 1.6 * smooth(t * 40) * (1 - .7 * u); ring(x, r, t, g, f0 * 2.6 ** R(), R(.0008, .0035), 0, .0002); if (i % 40 == 0) yield; }
  const a = svf(fresh(x), r, f0 * 1.3, .9, 1); add(x, a, (i) => { const t = i / r; return .5 * smooth(t * 60) * exp(-t * 14); }); finish(.5, r, .05, x);
}];
const orca = (K) => [1, 1.5, function* (x, y, r) { // a call of pulses so quick that they are a tone, with a jump, and a thin whistle over it (killer whales: Ford 1989, Can. J. Zool. 67; contours: own inventions)
  let p = 0, q = 0; const e = K[K.length - 1][0]; for (let i = 0; i < x.length; i++) { const t = i / r, f = lin(K, t); p += TAU * f / r; q += TAU * 5200 * (1 + .1 * smooth(t * 2)) / r; let s = 0; for (let h = 1; h < 9; h++) s += sin(h * p) * [0, .7, 1, .9, .6, .45, .3, .2, .12][h]; x[i] = (s + .25 * sin(q)) * smooth(t / .05) * smooth((e - t) / .12); if (i % 20000 == 0) yield; } finish(.4, r, .05, x);
}];
const tick = (z, r, t, g, f = 3400) => { ring(z, r, t, g, f, .00022, 0, .00006); ring(z, r, t, g * .5, f * 2.1, .00012, 0, .00004); };
const thump = (z, r, t, g) => { for (let k = 0; k < 4; k++) { ring(z, r, t + k * .0052, g * [1, .55, .28, .12][k], 1900, .0007, 0, .0001); ring(z, r, t + k * .0052, g * .5 * [1, .55, .28, .12][k], 640, .0016, 0, .0002); } };
export const MAKE = {
  bite0: crunch(.34, 110, 1100), bite1: crunch(.24, 70, 1700), bite2: crunch(.6, 260, 620),
  chirp: [1, .4, function* (x, y, r) { for (let k = 0; k < 5; k++) { ring(x, r, .01 + k * .041, .7 + .1 * k, 470 + 14 * k, .008, 0, .001); ring(x, r, .01 + k * .041, .3, 860, .005, 0, .001); } finish(.5, r, .05, x); yield; }],
  click0: [1, 2.3, function* (x, y, r) { let t = .02, d = .11; while (t < 2.2) { tick(x, r, t, R(.7, 1) * smooth(t * 3) * smooth((2.3 - t) * 3)); t += d; d = .0042 + .11 * exp(-t * 2.6) * R(.93, 1.07); } finish(.5, r, .05, x); yield; }], // it comes nearer: the train ends in a buzz
  click1: [1, 1.6, function* (x, y, r) { for (let t = .02; t < 1.5; t += .038 * R(.9, 1.12)) tick(x, r, t, R(.6, 1) * smooth(t * 5) * smooth((1.55 - t) * 3), 2900); finish(.5, r, .05, x); yield; }],
  skin: [2, 6.3, function* (x, y, r) { // glass that tears and snaps: the skin of young lava in cold water. Knots of cracks, dull ones between them
    for (let k = 0; k < 17; k++) { const t0 = R(0, 6.2), p = R(.2, .8), n = R(5, 26) | 0, c = R(500, 1900), g = R(.35, 1); for (let i = 0; i < n; i++) { const t = (t0 + .9 * R() ** 2) % 6.2, a = g * R() ** 1.5, f = c * 2 ** R(-.6, 1.1), d = R(.0012, .006); ring(x, r, t, a * p, f, d, 0, .0004); ring(y, r, t, a * (1 - p), f, d, 0, .0004); } yield; }
    for (let k = 0; k < 9; k++) { const t = R(0, 5.8), f = R(85, 170), a = R(.5, 1.1), p = R(.3, .7); ring(x, r, t, a * p, f, .07, -.8, .006); ring(y, r, t, a * (1 - p), f, .07, -.8, .006); } finish(.5, r, .05, x, y);
  }],
  sperm: [1, .25, function* (x, y, r) { thump(x, r, .004, 1); finish(.6, r, .05, x); yield; }],
  creak: [1, 3.4, function* (x, y, r) { let t = .02, d = .3; while (t < 3.2) { thump(x, r, t, .8 * R(.7, 1) * (.4 + .6 * exp(-t))); t += d; d = .022 + .3 * exp(-t * 2.2); yield; } finish(.5, r, .1, x); }],
  coda: [1, 1.7, function* (x, y, r) { for (const t of [.02, .42, .82, 1.0, 1.18]) thump(x, r, t, 1); finish(.6, r, .1, x); yield; }],
  dive: [2, 2.2, function* (x, y, r) { // a bird of three kilos hits the water at 24 m/s, seen from below: a dull blow, then the trail of air
    for (const z of [x, y]) { const a = svf(fresh(z), r, (t) => 300 + 1500 * exp(-t / .06), .7, 0); add(z, a, (i) => { const t = i / r; return min(1, t / .004) * exp(-t / .07); }); ring(z, r, .002, .8, 105, .06, -2, .005); for (let i = 0; i < 160; i++) { const t = .03 + 1.7 * R() ** 1.6; ring(z, r, t, .16 * R() ** 1.6 * exp(-t * 1.4), 420 * 5 ** R(), R(.004, .014), R(2, 8), .001); if (i % 50 == 0) yield; } } finish(.6, r, .4, x, y);
  }],
  orca0: orca([[0, 560], [.12, 760], [.62, 700], [.7, 1180], [1.0, 1420], [1.15, 1300]]), orca1: orca([[0, 980], [.1, 1240], [.5, 1190], [.62, 820], [.8, 790]]), orca2: orca([[0, 440], [.3, 470], [.42, 900], [.9, 860], [1.0, 1500], [1.25, 1750]]),
  // the sea answers from far: a long dark tail
  deep: [2, 4.4, function* (x, y, r, N) { for (const z of [x, y]) { for (let i = 0; i < N; i++) { const t = i / r; z[i] = R(-1) * min(1, t / .06) * exp(-t * 1.25) * smooth(4.4 - t); } svf(z, r, (t) => 350 + 2600 * exp(-t * 1.6), .6, 0); yield; } finish(1, r, .3, x, y); }]
};
// signature whistles: semitones above D3 (60 = 4.7 kHz)
export const NAMES = [[52, 58, 66, 69, 64], [66, 58, 55, 62, 68, 60], [55, 60, 54, 61, 55, 63], [63, 67, 69, 66, 58]];

const tools = (K) => { const S = stage(K), fx = S.bus('fx'), at = (q, g, far = 0) => { const p = S.pan(q, fx), e = K.gain(g); if (far) K.link(p, e, S.deep = S.deep || S.room('deep', fx, 1)); return p; }; return { ...S, fx, at }; };
// a few dolphins that pass from one side to the other
const pod = (K, S, t0, t1, g) => {
  const p = S.at(0, .6, 1), L = t1 - t0, near = (t) => smooth((t - t0) / L * 2.4) * smooth((t1 - t) / L * 2.4), low = K.filt(9500), v = K.gain(0); K.link(low, v, p); S.auto(p.pan, [[t0, -.7], [t1, .7]], .3);
  K.on(() => K.to(v.gain, g * near(K.age), .3));
  for (let t = t0 + .5, i = 0; t < t1 - 1; t += R(1.1, 2.6), i++) { const k = (R(0, 4) | 0), q = R(.94, 1.06), d = R(.5, 1), c = R(); if (i % 3 == 2) S.cue(t, (w) => S.hit(c < .5 ? 'click0' : 'click1', w, .7, q, low)); else { S.cue(t, (w) => K.call(0, w, d, .1, NAMES[k], low, q)); if (c < .5) S.cue(t + d * .6, (w) => K.call(0, w, d * .8, .06, NAMES[(k + 1) % 4], low, q)); } }
};
export const sea = {
  reef(K) {
    const S = tools(K), { cue, hit, sweep, at, within } = S, l = at(-.55, .25, 1), r = at(.5, .25, 1), m = at(.1, .2, 1), W = SHOW;
    let last = 0; K.rare(4, 3.5, 9, () => { const p = [l, r, m][last++ % 3], n = 1 + R(0, 3) | 0; for (let k = 0; k < n; k++) hit(R() < .5 ? 'bite0' : 'bite1', k * R(.45, .7), R(.18, .42), R(.85, 1.2), p); });      // parrotfish
    K.rare(7, 5, 12, () => { hit('chirp', 0, R(.03, .07), R(.85, 1.25), [m, l, r][last % 3]); });                                                                                             // damselfish
    { const [a, b] = W.bumpheads; for (let t = a; t < b; t += R(.7, 1.7)) { const u = (t - a) / (b - a), g = (.25 + .35 * smooth(u * 3) * smooth((1 - u) * 3)) * R(.6, 1), q = R(.75, 1.05); cue(t, (d) => hit('bite2', d, g, q, r)); } }
    { const [a, b] = W.silversides; for (let i = 0; i < 4; i++) cue(a + 1.5 + (b - a) * .2 * i, (d) => sweep(d, R(1.6, 2.6), 380, 900, .5, .55, [l, r][i % 2], .4)); }                       // the cloud of fish opens and closes
    { const [a, b] = W.eagleRays; for (let i = 0; i < 4; i++) cue(a + (b - a) * (.15 + .2 * i), (d) => sweep(d, 1.8, 150, 330, .6, .5, i < 2 ? m : r, .45)); }                                // slow wings
    { const [a, b] = W.tornado, p = at(0, .4, 1), g = K.gain(0); K.on(() => { const t = K.age, u = within([a + 6, b + 9], 6, 1); K.to(p.pan, .75 * Math.sin((t - a) * 1.05), .1); K.to(g.gain, 2.2 * u * (.15 + .85 * smooth(K.drift(6) * 1.5 - .3)), .2); }); K.bed(K.noise, 420, .9, g, () => .3, .2, () => 330 + 260 * K.drift(3)); K.link(g, K.filt(1100), p); } // thousands turn round him
    pod(K, S, 27, 41, .32);
  },
  giants(K) {
    const S = tools(K), { cue, hit, sweep, at } = S, near = K.filt(900), l = at(-.4, .8, 1), r = at(.5, .5, 1); K.link(near, l);
    // a second voice, much nearer and lower: she feels as much as she sounds
    const P = [[3.2, [-10, -7, -5, -12]], [2.2, [2, 5, 7, 4]], [3.6, [-14, -12, -9, -15]], [1.5, [7, 12, 10]], [4, [-5, -3, 2, -2, -10]]]; let k = 0;
    K.rare(9, 9, 15, () => { const [d, n] = P[k++ % P.length]; K.call(1, 0, d, .2, n, near, 1, k % 3 ? 0 : .012); if (k % 2) K.call(1, d + .5, .7, .11, [-10, -14], near, 1); });
    K.rare(14, 16, 24, () => { sweep(0, 3.2, 70, 160, .7, 1, l, .5); });                                                                                                                      // the fluke pushes water
    pod(K, S, 19, 33, .6); pod(K, S, 55, 70, .5);
    for (let i = 0; i < 5; i++) cue(8 + i * 15.3, (d) => sweep(d, R(1.8, 2.8), 300, 700, .5, .5, i % 2 ? l : r, .35));                                                                         // small fish turn as one
    cue(12, (d) => hit('coda', d, .1, .82, l)); cue(37, (d) => hit('coda', d, .08, .9, r)); // the sleeping family: one of them says something in its dream
    { const [a, b] = SHOW.gannets, p = [at(-.5, .4, 1), at(.15, .4, 1), at(.6, .4, 1)]; for (let t = a, i = 0; t < b; t += R(.7, 2.9), i++) { const g = R(.12, .34), q = R(.85, 1.25), w = p[i * 2 % 3]; cue(t, (d) => hit('dive', d, g, q, w)); } }
    { const [a, b] = SHOW.devilRays; for (let i = 0; i < 6; i++) cue(a + (b - a) * (.05 + .15 * i), (d) => sweep(d, 3, 130, 300, .6, .5, i % 2 ? l : r, .5)); }
    { const [a, b] = SHOW.orcas, w = K.filt(5200), g = K.gain(0); K.link(w, g, at(.45, .5, 1)); S.auto(g.gain, [[a, .3], [a + 7, .85], [b, .5]]); [[.8, 1], [3.1, .84], [4.6, 1.12], [7.4, .95], [8.3, .8], [11.2, 1.05], [13.5, .9]].forEach(([t, q], i) => cue(a + t, (d) => hit(['orca0', 'orca1', 'orca0', 'orca2', 'orca1', 'orca0', 'orca2'][i], d, .16, q, w))); [2, 6, 9.6].forEach((t) => cue(a + t, (d) => hit('click1', d, .3, .8, w))); }
  },
  midnight(K) {
    const S = tools(K), { cue, hit, at, tone, sweep } = S, p = at(-.4, .9, 1), q = at(.55, .9, 1), veil = K.filt(2600); K.link(veil, p); S.auto(p.pan, [[8, -.6], [40, .45], [70, .6]], .5);
    // a sperm whale hunts far below, comes nearer, creaks, and is gone; another answers with a coda
    for (let t = 9, i = 0; t < 33; t += R(.84, .96), i++) { const g = .05 + .2 * smooth((t - 9) / 22); cue(t, (d) => hit('sperm', d, g, .93, veil)); } cue(33.6, (d) => hit('creak', d, .24, .93, veil));
    cue(43, (d) => hit('coda', d, .2, 1.04, q)); cue(48.5, (d) => hit('coda', d, .24, .93, veil)); cue(61, (d) => hit('coda', d, .12, 1.04, q)); for (let i = 0; i < 9; i++) cue(66 + i * .93, (d) => hit('sperm', d, .13 - .012 * i, .93, veil));
    // a front of light runs through all that lives here: glass, from one side to the other (score, not nature)
    SHOW.alarms.forEach((t, k) => { for (let i = 0; i < 9; i++) { const w = S.pan((k & 1 ? 1 : -1) * (.75 - .19 * i), S.fx); cue(t + i * .16, () => K.bell([24, 28, 31, 35, 38, 40, 36, 33, 31][i] - 5, .05 * (1 - i * .06), w)); } });
    { const [a, b] = SHOW.squid; cue(a + 2, (d) => sweep(d, 6, 48, 95, .7, .28, q, .5)); cue(a + 9, (d) => sweep(d, 6, 95, 45, .7, .28, p, .4)); }
    const veil2 = K.filt(420); K.link(veil2, q); K.rare(17, 19, 27, () => K.call(1, 0, R(4, 6), .05, [-22, -19, -17, -24], veil2, 1));                                                           // a whale very far off
    K.rare(12, 11, 18, () => sweep(0, 4.5, 60, 130, .7, .22, R() < .5 ? p : q, .5));                                                                                                           // something large goes by in the dark
  },
  vents(K) {
    const S = tools(K), { hit, at, cue, sweep } = S, l = at(-.5, .5, 1), r = at(.45, .5, 1), dull = K.filt(1800); K.link(dull, r); let i = 0;
    K.rare(3, 1.2, 4, () => { K.shot('b', R(.3, .5), R(.05, .12), i++ % 2 ? l : r, R(0, 2.5), R(.2, .7)); });                                                                                    // gas and hot water pop at the chimneys' foot
    K.rare(8, 6, 13, () => hit('chirp', 0, R(.05, .1), R(.42, .6), i % 2 ? l : r));                                                                                                            // a low grunt: eelpouts live here (that they call is a guess)
    for (let k = 0; k < 10; k++) cue(24 + k * 1.02, (d) => hit('sperm', d, .03 + .06 * smooth(k / 5) * smooth((10 - k) / 5), .8, dull)); cue(58, (d) => hit('coda', d, .07, .85, dull));
    K.rare(20, 24, 34, () => sweep(0, 4, 50, 110, .7, .9, l, .5));
    { const [a, b] = SHOW.lava, w = at(.6, .55, 1), hot = () => S.within([a, b + 9], 4, 3), u = K.gain(0); K.link(u, w); K.on(() => K.to(u.gain, hot(), .3));                                    // pillow lava breaks out on the right: it swells, tears, and boils the water at its skin
      [[1, 1.9], [.71, 2.7], [1.31, 3.6]].forEach(([q, k]) => K.bed(K.run('skin', q), 2600, 0, u, () => .75 * smooth(K.drift(k) * 2.2 - .7), .4)); K.bed(K.noise, 95, -2, u, () => .5 + .5 * K.drift(1.7), .4); K.bed(K.noise, 520, .8, u, () => .16 * K.drift(2.3), .3, () => 420 + 260 * K.drift(3.4));
      cue(a - .6, (d) => { sweep(d, 3.5, 60, 190, .7, 1.3, w, .3); K.shot('b', .8, .3, w, d + .5, .4); }); for (let t = a + 2.5; t < b; t += R(1.6, 4.2)) cue(t, (d) => { K.shot('b', R(.4, .75), R(.10, .22), w, d, R(.3, .8)); sweep(d, R(1.2, 2.4), 70, 170, .8, .6, w, .3); }); }
  }
};
