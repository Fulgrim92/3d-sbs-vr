// Sound for the whole film, made from nothing while it runs: no files, only the Web Audio API.
//
// const sound = createSound();
//   sound.start()             call it inside a tap or key press; calling it again is harmless (and wakes the sound up if the system stopped it)
//   sound.scene(id, seconds)  cross-fade to 'space0' .. 'space13' (stop number), 'reef', 'giants', 'midnight', 'vents', 'peak'; '' fades to silence.
//                             The same id twice in a row does nothing, so it can be called every frame.
//   sound.tick(dt, info)      once a frame. info = { age: seconds since arrival, speed: m/s, yaw: where he looks, atan2(x, z) of the view direction,
//                             vx, vy, vz: direction in the world to the scene's main animal, near: how close it is, 0 .. 1 } - keep one object and refill it.
//   sound.volume(0..1), sound.pause(), sound.resume(), sound.stop()
// Without audio in the browser all of this does nothing. Nothing here ever throws.
//
// What is real and what is music. Space is silent: everything heard at a space stop is score. Under water and on the mountain a quiet bed of the same
// score lies below the sounds of the place. Everything is in or near D; four rising notes, A D E F#, come back above the sky, at sunrise,
// at the galaxy and under the real sky.
//   Reef: snapping shrimp are broadband clicks with their low-frequency peak at 2 to 5 kHz (Discovery of Sound in the Sea; Au and Banks 1998).
//     Bubbles ring at 3.26 / radius Hz (Minnaert 1933), higher under pressure; damping and rising pitch after van den Doel 2005 (Physically based models for liquid sounds).
//   Giants: song in units, phrases and themes (Payne and McVay 1971, Science 173, 585): a phrase of some 15 s is repeated, then the next theme follows.
//     The contours below are own inventions in that form, not a transcription, and their pitches lean towards the score. Only males are known to sing, so the song
//     comes from an unseen singer far off. Mother and calf only grunt, very softly (Videsen et al. 2017, Functional Ecology). Dolphin clicks are mostly ultrasound: this is the part we would hear.
//   Midnight: a low hum for the pressure is imagination; the deep is quiet.
//   Vents: a broadband roar with resonant tones 10 to 20 dB above it, the clearest near 27 and 67 Hz (Crone et al. 2006, PLoS ONE 1, e133). Here the tones are tuned to the score.
//     The hiss is an estimate. The roar comes from the chimneys themselves and grows on the way past them.
//   Peak: wind = noise through resonances that open with the gusts. Flags beat 3.7 times a second, as in peak/camp.js. Dry snow: many tiny grain fractures, heel then toe.
//     Chough calls: a rippling trill and a falling whistle; pitches are estimates.
//
// How it is built: loops and single sounds are worked out once, in pieces of about a millisecond per tick, and then only played back, filtered and mixed, which costs a phone very little.
// Everything ends in one limiter. Places in the world are stereo panners turned against the head ten times a second. The context runs at 32 kHz: a third less work, nothing lost below 15 kHz.
import { along } from './ocean/path.js';

const { sin, exp, min, max, sqrt, abs, atan2, hypot, random } = Math, TAU = 6.283185, D3 = 146.832, up = (n) => 2 ** (n / 12);
let now = 0; const R = (a = 0, b = 1) => a + (b - a) * random();
const smooth = (x) => (x = min(1, max(0, x)), x * x * (3 - 2 * x));
// smooth and never quite the same, 0 .. 1
const drift = (k, t = now) => .5 + .3 * sin(t * .23 * k + k * 5) + .2 * sin(t * .61 * k + k);

// ---- the loops and single sounds: generators, so that the work can stop anywhere. x, y = left and right samples (the same for one ear), r = samples per second, N = how many
// adds one sine to x: strength, radians per sample, phase, loss per sample
function* line(x, a, w, p, k) {
  const q = 2 * Math.cos(w); let u = sin(p - w), v = sin(p - 2 * w), j = 0;
  while (j < x.length) { const y = q * u - v; v = u; u = y; x[j] += y * a; a *= k; if (++j % 24000 == 0) yield; }
}
// a tone that sounds like many players: every partial is a strong line with weaker ones close by, all of whole periods in the loop (after Nasca's PADsynth).
// The lowest partials are the same in both ears
const pad = (H, width, tint) => [2, 6, 16000, function* (x, y, r, N) {
  for (let h = 1; h <= H; h++) for (let k = -2; k < 3; k++) {
    const a = tint(h) * (k ? min(.5, .1 * h) / abs(k) : 1), w = TAU / N * (D3 * 6 * h * up(k * R(.8, 1.2) * width / 100) | 0), p = R(0, TAU);
    yield* line(x, a, w, p, 1); yield* line(y, a, w, h < 3 ? p : R(0, TAU), 1);
  }
}];
// adds a short ringing sound to x at time t: strength, frequency, decay in seconds, rise of the pitch per second; runs round the end of the loop
function* ping(x, r, t, a, f, tau, rise = 0) {
  const k = exp(-1 / tau / r); let p = 0, i = t * r | 0;
  for (let j = 0; j < tau * r * 7; j++) { p += TAU * f * (1 + rise * j / r) / r; a *= k; x[i++ % x.length] += a * sin(p); }
  yield;
}
// names of the loops, short because they appear often
const PINK = 'p', TAIL = 't', WARM = 'w', CHOIR = 'c', GLASS = 'g', SNAP = 's', BUBBLES = 'b', FOOT = 'f', FLAG = 'l';
const MAKE = { // channels, seconds, samples per second (0 = those of the context), the work
  // noise with equal power per octave above 110 Hz (filter by Paul Kellet) and no rumble below, run in from its own end so that the loop has no seam
  [PINK]: [2, 5.5, 0, function* (x, y, r, N) {
    for (const z of [x, y]) {
      let a = 0, d = 0, l = 0, i = 0;
      for (; i < N; i++) z[i] = R(-1);
      for (i = N - 9000; i < N * 2; i++) { const w = z[i % N], v = ((a = .99765 * a + w * .099) + (d = .963 * d + w * .2965) + w * .7) * .14; l += (v - l) * 691 / r; if (i >= N) z[i - N] = v - l; }
    }
  }],
  [TAIL]: [2, 2.3, 0, function* (x, y, r, N) { // the great hall behind everything: slow to build, the highs die first
    for (const z of [x, y]) for (let i = 600, u = 0, v = 0; i < N; i++) { const t = i / r, k = .08 + .6 * exp(-t * 2.4); u += (R(-1) - u) * k; v += (u - v) * k; z[i] = v * min(1, t * 14) * exp(-t * 1.7) * smooth(2.3 - t) / sqrt(k); }
  }],
  [WARM]: pad(10, 9, (h) => .11 * h ** -1.55),
  [CHOIR]: pad(16, 15, (h) => .1 * (.3 / h + (h < 2 ? .8 : 0) + exp(-((h / 2 - 2.1) ** 2)) * .55)),
  [GLASS]: [1, 7, 0, function* (x, y, r, N) { // a rubbed and gently struck glass on D5; each mode is a close pair, so it beats
    for (const [f, a, d] of [[1, .5, 2.3], [2, .13, 1.5], [3, .05, .9], [6.63, .03, .2]]) for (const s of [0, .0011]) yield* line(x, a * (s ? .2 : .7), D3 * 4 * TAU * f * (1 + s) / r, 0, exp(-1 / r / d));
    for (let i = 0; i < r * 2; i++) { x[i] *= smooth(i / 1300); x[N - 1 - i] *= smooth(i / r / 2); }
  }],
  [SNAP]: [2, 5.2, 0, function* (x, y, r) { // the crackle of a reef: thousands of faint far snaps, a few near ones
    for (let i = 0; i < 2400; i++) { const a = min(.5, .014 * R() ** -.7), p = R(), t = R(0, 5.2), f = R(2200, 5200), d = R(.00008, .0002); yield* ping(x, r, t, a * p, f, d); yield* ping(y, r, t + p * .0008, a - a * p, f, d); }
  }],
  [BUBBLES]: [1, 4.2, 0, function* (x, y, r) { // one slow breath let go eight metres down
    for (let i = 0; i < 190; i++) {
      const u = R(), t = 3 * u ** 1.5, a = .0011 * (9 + i % 14) ** R(), d = .13 / a + .0072 * a ** -1.5; // u: early or late, a: radius, d: damping
      yield* ping(x, r, t, .055 * (a * 200) ** .6 * R() * (1 - u * .6), 4.37 / a, 1 / d, d * .1);
    }
  }],
  [FOOT]: [1, 2, 0, function* (x, y, r) { // four footsteps in dry snow, half a second each
    for (let o = 0; o < 2; o += .5) {
      for (let i = 0; i < 260; i++) { const h = i % 5 < 2; yield* ping(x, r, o + (h ? .02 + .11 * R() * R() : .2 + .2 * R() * R()), (h ? .1 : .16) * R() * R(), R(500, 1500) * (i % 3 ? 1 : 2.4), R(.0006, .003)); }
      yield* ping(x, r, o + .02, .1, 78, .022); yield* ping(x, r, o + .2, .07, 95, .02);
    }
  }],
  [FLAG]: [1, 4.05, 0, function* (x, y, r, N) { // a string of flags: every half beat a puff of cloth noise, now and then a snap
    for (let n = 26; n < 36; n += 2) for (let k = 0, u = 0, v = 0; k < n; k++) {
      const s = R(), i = (k + R(.8, 1.2)) / n * N | 0;
      for (let j = 0; j < r / 5; j++) { const t = j / r; u += (R(-1) - u) * (.05 + .3 * s * s); v += (u - v) * .02; x[(i + j) % N] += (u - v) * (.06 + .3 * s ** 3) * smooth(t * 80) * exp(-t / .035); } if (k % 8 == 0) yield;
    }
  }]
};

// ---- the score. Tone and the other loops the scene needs, brightness (Hz), strength, seconds per chord, chords, bells, seconds between bells, strength of the bells, breath of noise: frequency, strength.
// Notes are letters: F = D3, a letter further is a semitone higher (code - 70 = semitones from D3); a blank separates chords and is a rest for the bells
const tones = (s) => [...s].map((x) => x.charCodeAt() - 70);
const DAY = 'Y^`b ', SCORE = {
  0: ['w', 900, .4, 11, '.AHR 3CMV 7AHQ 5EHO', DAY + 'e` ', 1.6, .3, 500, .03],
  1: ['c', 1000, .36, 11, '3CHQ <CMT :CJQ 3FMV', ']` db ', 2.6, .2, 320, .06],
  reef: ['wsbf', 700, .15, 13, '?FO 8HO :CK', '`[ c ', 3.2, .06],
  giants: ['cb', 520, .17, 15, '<CK 8HO 3FM 5HK', ''],
  midnight: ['wc', 170, .1, 21, '.5 .: .6', '`  d]  [  ', 2.8, .09],
  vents: ['w', 150, .24, 17, '.5 ,8 /6', ''],
  peak: ['cwfl', 1100],
  7: ['w', 480, .36, 13, '7> 7CJ 3A', 'b i  g ', 3, .2, 1400, .008], // the Moon: bare fifths
  8: ['w', 1500, .42, 10, '.AJO 0@HQ 3CJT 0AFO', 'e  ', 4, .13, 70, 1.4], // the Star: bright, over a deep roar
  9: ['w', 1000, .4, 11, '6=FT 8?HR 3BFP 5AFT', '`c g ', 3, .19, 180, .16],
  10: ['c', 1100, .3, 11, '6BKT 8?HR 3=FP 5AHR', 'lhojl qejoh ', .75, .11, 2600, .014], // among the ice
  11: ['c', 1300, .38, 12, ':EJO >EMT 7FJQ 3CJM', '] b  ', 3.4, .17, 700, .07],
  12: ['c', 1700, .44, 10, '.AJT 2AEO 3CJT 5?FH', DAY + 'geb  ', 1.5, .26, 240, .12],
  13: ['w', 800, .33, 12, ':AHM 3AFJ 7AJO', DAY + ' i e` ', 1.9, .28]
};
// first light: age, length (0 = a bell), notes. The low note comes with the sun, and the third that makes the chord bright soon after
const DAWN = [[1, 22, 'AH'], [18.5, 60, '.:'], [21, 0, 'Y'], [22, 20, 'AFJ'], [22.7, 0, '^'], [24.4, 0, '`'], [26.1, 0, 'b'], [36, 20, '?HO'], [50, 20, '<CM'], [64, 24, ':JT'], [80, 30, ':AH']];
// two phrases of a humpback song: units with length and pitches; those that begin below '6' are trains of pulses
const SONG = [[[2.8, 'HGA'], [1.4, 'KR['], [2.3, ']a_Y'], [1.3, 'WT'], [.5, '?<']], [[1.8, '/49'], [1.1, '^g'], [1.7, 'ec['], [.4, 'A<'], [.4, 'A<'], [.5, 'C='], [2.6, 'OTRK']]];

export function createSound(test) { // test: a context of your own (an OfflineAudioContext)
  let c, lim, hall, post, horn, pulse, S, out, wet, noise, want = '', wantT, vol = 1, off, prev = 0, job, jobN, jobB, age, near, I; const B = {}, old = [], V = [0, 0, 0];
  const quiet = (p) => p.catch(() => {});
  // ---- small helpers
  const gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
  const link = (a, ...b) => b.reduce((x, y) => x.connect(y), a);
  const both = (a) => { link(a, out); link(a, wet); }; // straight and through the hall
  const to = (p, v, tau = .4) => p.setTargetAtTime(v, now, tau);
  // q > 0: a resonance; q <= 0: everything below f, with so many decibels at the edge
  const filt = (f, q = 0) => { const b = c.createBiquadFilter(); b.type = q > 0 ? 'bandpass' : 'lowpass'; b.frequency.automationRate = 'k-rate'; b.frequency.value = f; b.Q.value = abs(q); return b; };
  // f is done ten times a second while the scene lasts; rare(first, a, b, f): f every a to b seconds, or as soon as it does not say false
  const on = (f) => S.f.push(f), rare = (t, a, b, f) => { t += now; on(() => { if (now > t && f() !== false) t = now + R(a, b); }); };
  // a filtered, steered part of a running sound: source, filter, where to, how strong at this moment, how quickly it follows, filter frequency at this moment
  const bed = (s, f, q, dest, level, tau, freq) => { const b = filt(f, q), g = gain(); link(s, b, g, dest); on(() => { to(g.gain, level(), tau); if (freq) to(b.frequency, freq()); }); };
  // sources belong to the scene until they end; e = the source's own strength
  const own = (s, e = s) => { const L = S.src; L.add(s); s.onended = () => { L.delete(s); s.disconnect(); e.disconnect(); }; };
  const source = (name, rate, loop) => { const s = c.createBufferSource(); s.buffer = B[name]; s.playbackRate.value = rate; s.loop = loop; return s; };
  const run = (name, rate = 1) => { const s = source(name, rate, true); own(s); s.start(0, R(0, 4)); return s; };
  const shot = (name, rate, g, dest = out, at = 0, len = 9) => { if (!B[name]) return; const e = gain(g), s = source(name, rate); own(s, e); link(s, e, dest); s.start(now, at, len); };
  // a value that follows f(0 .. 1) in n steps from t on, for d seconds
  const curve = (p, t, d, n, f) => p.setValueCurveAtTime(Float32Array.from({ length: n }, (_, i) => f(i / (n - 1), i)), t, d);
  // rises, holds, falls to nothing; rise = part of the length
  const swell = (p, t, d, g, rise) => curve(p, t, d, max(48, d * 9) | 0, (u) => g * smooth(u / rise) * smooth((1 - u) / .4));
  // a place in the world: az = direction, atan2(x, z)
  const place = (az) => { const p = c.createStereoPanner(); p.az = az; both(p); on(() => to(p.pan, .6 * sin(p.az - (I.yaw || 0)), .07)); return p; };
  const note = (name, n, t, d, g, dest) => { const e = gain(), s = source(name, up(n), true); own(s, e); link(s, e, dest); t += now; swell(e.gain, t, d, g * up(-n * .35), min(.3, 6 / d)); s.start(t, R(0, 5)); s.stop(t + d); };
  const bell = (n, g, dest) => shot(GLASS, up(n - 24), g * up(12 - n / 2), dest);
  // a voice (0 = whistle, 1 = horn, 2 = pulses) with a pitch curve through the notes of s, times q; ripple = 38 trills a second, so deep
  const call = (kind, t, d, g, s, dest, q, ripple = 0) => {
    const o = c.createOscillator(), e = gain(), f = tones(s), m = f.length - 1; t += now; own(o, e); link(o, e, dest);
    if (kind) o.setPeriodicWave(kind > 1 ? pulse : horn); swell(e.gain, t, d, g, min(.3, .12 / d + .08));
    curve(o.frequency, t, d, 99, (u, i) => { u *= m; const k = min(m - 1, u | 0); return D3 * q * up(f[k] + (f[k + 1] - f[k]) * smooth(u - k)) * (1 + .006 * sin(i * .4 + t) + ripple * sin(i * .82)); }); o.start(t); o.stop(t + d);
  };
  // water or air moved by the scene's main animal, heard from where it is
  const rush = (f, q, g) => { const p = place(0); on(() => { if (near) p.az = atan2(I.vx, I.vz); }); bed(noise, f, q, p, () => g * near * near); };

  // ---- scenes: build what runs all the time, and say what has to be done ten times a second
  const score = ([[tone], cut, g, every, chords, bells, gap, bg, nf, ng]) => {
    const f = filt(cut), P = [place(-.9), place(1.4)], C = chords.split(' ').map(tones), M = tones(bells); let k = 0, b = 0, t = now + 4;
    both(f); if (ng) bed(noise, nf, .5, out, () => ng * (.35 + 1.1 * drift(.8)));
    rare(-1, every, every, () => { C[k++ % C.length].forEach((n, i) => note(tone, n, R(0, every * .16), every * 1.5, g, f)); to(f.frequency, cut * R(.75, 1.35), every / 4); });
    if (gap) on(() => { if (now > t) { const n = M[b++ % M.length]; if (n > 0) bell(n, bg * R(.7, 1.1), P[b % 2]); t = now + gap * (n > 0 ? 1 : 2.2) * R(.85, 1.2); } });
  };
  // the breath of a diver; the first one, as he goes under, is long and loud
  const diver = (g) => { let a = age < 4; rare(-1, 7, 8.6, () => { shot(BUBBLES, a ? .62 : R(.85, 1.1), a ? 2 * g : g); a = 0; }); };
  const PLACE = {
    reef() {
      const p = place(1.1); diver(.8); rush(260, -4, .5);
      bed(noise, 170, -5, out, () => .4 + .16 * sin(now * .78)); // the swell goes over: a wave every eight seconds
      bed(run(SNAP), 3600, .3, p, () => 2.4 + 2.4 * drift(.7));
      rare(9, 7, 15, () => shot(FOOT, R(1.8, 2.3), .6, p, R(0, 4) * .5, .3)); // a parrotfish bites the rock
    },
    giants() {
      const far = filt(1500), D = filt(6500, .8); let k = 0, n = 0, t = now + 3, q = 1;
      link(far, place(-1)); link(D, place(.45)); diver(.4); rush(130, -4, 1.1);
      bed(noise, 130, -5, out, () => .2 + .45 * drift(.6)); bed(noise, 1500, .4, out, () => .01 + .03 * drift(1));
      on(() => {
        const P = SONG[k % 5 > 2 ? 1 : 0]; // three times the first theme, twice the second
        if (now > t) { const [d, f] = P[n]; call(f < '6' ? 2 : 1, 0, d, .17 + .04 * d, f, far, q); t = now + d + R(.7, 1.3); if (++n == P.length) { n = 0; k++; t += R(2, 4); q = R(.985, 1.015); } }
      });
      rare(6, 6, 17, () => call(2, 0, R(1.6, 2.6), .9, '$-90', D, R(.85, 1.2))); // dolphins far off
      rare(5, 5, 9, () => near > .45 && call(1, 0, .45, .06, 'F>', far, R(.8, 1.2)));
    },
    midnight() { bed(noise, 48, 0, out, () => .3 + .4 * drift(.4)); rare(5, 20, 25, () => near > .35 && [-10, -3].forEach((n, i) => note(CHOIR, n, i * 2, 15, .12, wet))); },
    vents() {
      const N = [noise, run(PINK, .77)]; bed(N[1], 62, 0, out, () => .8 + drift(.5)); on(() => along(3, age, V));
      [[-1.55, 4.1], [2.5, 7.5]].forEach(([x, z], k) => {
        const p = place(0); let g = 0; on(() => { const a = x - V[0], b = z - V[2]; p.az = atan2(a, b); g = 1 / (.55 + hypot(a, b)); });
        bed(N[k], 330 - k * 60, -4, p, () => g * R(.6, 1.9), .2); bed(N[k], D3 * up(-12 - k * 7), 28, p, () => g * (3 + 7 * drift(.7 + k))); bed(N[k], 3200, .5, p, () => g * R(.05, .3), .15); // the roar of a chimney, the tone its throat adds, the hiss
      });
    },
    peak() {
      const F = place(0), C = place(-1), p = place(2), flags = run(FLAG), sky = filt(1100), gust = (k = 0) => smooth(drift(1.05, age - k + 3) * 1.7 - .35); let ph = .6, d = 0, last = now, r = 9; // there is a lull when the sun comes up
      both(sky); rush(750, .6, .4);
      [[noise, 0, p], [run(PINK, .83), 1.4, place(.25)]].forEach(([s, k, p]) => bed(s, 300, -4, p, () => .08 + .8 * gust(k) ** 2, .3, () => 220 + 480 * gust(k))); bed(noise, 640, 14, p, () => 2 * gust() ** 3);
      bed(flags, 9e3, 0, F, () => (.3 + 1.1 * gust()) * 1.8 / (.4 + r));
      on(() => {
        along(4, min(age, 96), V); const x = -V[0], z = 1.6 - V[2]; F.az = atan2(x, z); r = hypot(x, z, 1.1); to(flags.playbackRate, .82 + .36 * gust());
        if (!(I.speed > .1)) ph = .7; else if ((ph += (now - last) * 1.6 * sqrt(min(2, I.speed / .4))) >= 1) { ph--; shot(FOOT, R(.86, 1.06), R(.9, 1.3), out, (R(0, 4) | 0) * .5, .48); } last = now;
        for (; DAWN[d] && age >= DAWN[d][0]; d++) { const [a, l, n] = DAWN[d]; if (age < a + 4) for (const m of tones(n)) l > 50 ? note(WARM, m, 0, l, .3, sky) : l ? note(CHOIR, m, R(0, 2), l, .24, sky) : bell(m, .13, C); }
      });
      rare(11, 9, 17, () => { C.az = R(-2.2, 1.6); let s = 0; for (let k = R(2, 5) | 0; k--; s += R(.5, 1.1)) { const g = R(.012, .03), q = R(7.4, 8.6), v = R() < .5; call(0, s, .42, g, v ? 'SVT' : 'XYQ', C, q, v * .07); } }); // choughs
    }
  };

  // ---- the running of it
  const need = () => [...SCORE[want][0]];
  const fade = (T, v, sec) => { to(T.out.gain, v, sec / 4); to(T.wet.gain, v * T.send, sec / 4); T.end = now + sec * 1.8; };
  const level = (tau) => { if (c) { now = c.currentTime; to(post.gain, off ? 0 : .5 * vol * vol, tau); } };
  const open = (id) => {
    const sea = PLACE[id]; out = gain(); wet = gain(); S = { out, wet, send: sea ? .5 : .75, src: new Set(), f: [] }; link(out, lim); link(wet, hall); noise = run(PINK); if (id != 'peak') score(SCORE[id]);
    if (sea) sea(); else { bed(noise, 700, -3, wet, () => smooth(age) * exp(-age / 2), .4, () => 110 + 590 * exp(-age)); } // arrival in space: a breath of air that sinks away
    fade(S, sea ? .55 : .42, wantT);
  };
  // the next piece of a loop, those of this scene first; true when all are there
  function piece(name) {
    if (!job) { if (!(jobN = name)) return true; const [ch, sec, r, f] = MAKE[name], q = r || c.sampleRate, b = jobB = c.createBuffer(ch, sec * q | 0, q); job = f(b.getChannelData(0), b.getChannelData(ch - 1), q, b.length); }
    if (job.next().done) { B[jobN] = jobB; job = null; }
  }
  function setup() {
    off = false; const o = { latencyHint: 'playback', sampleRate: 32000 }; c = test || new AudioContext(o);
    hall = c.createConvolver(); post = gain(); lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 6; lim.ratio.value = 20; link(hall, lim, post, c.destination); level(.3);
    const wave = (a) => c.createPeriodicWave(new Float32Array(a.length), Float32Array.from(a)); horn = wave([0, 1, .62, .4, .3, .16, .12, .07, .04, .02]); pulse = wave(Array(2048).fill(1));
    for (const n of [PINK, TAIL]) while (!B[n]) piece(n); hall.buffer = B[TAIL]; // some 50 ms, inside the tap, where a hitch goes unnoticed
  }
  const api = {
    start: () => { if (!c) setup(); if (!off && !test) quiet(c.resume()); },
    scene: (id, seconds = 3) => {
      id = id.replace('space', ''); if (!SCORE[id]) id = ''; wantT = max(.2, seconds); if (id == want) return; want = id; if (!c) return; now = c.currentTime;
      if (S) { fade(S, 0, wantT); old.push(S); S = null; }
    },
    tick: (dt, info) => {
      if (!c || off) return; const t = performance.now(); while (performance.now() - t < .8 && !piece((want ? need() : []).concat(Object.keys(MAKE)).find((n) => !B[n])));
      now = c.currentTime; if (now - prev < .09) return; prev = now;
      const T = old[0]; if (T && now > T.end) { if (T.src.size) for (const s of T.src) s.stop(); else { old.shift(); T.out.disconnect(); T.wet.disconnect(); } } // the sources end first, then the rest can go
      I = info || {}; near = I.near || 0; age = I.age || 0; if (!S && want && need().every((n) => B[n])) open(want);
      if (S) for (const f of S.f) f();
    },
    volume: (v) => { vol = min(1, max(0, v)); level(.05); },
    pause: () => { off = true; level(.04); setTimeout(() => { if (off && c) quiet(c.suspend()); }, 250); },
    resume: () => { off = false; if (c) quiet(c.resume()); level(.2); },
    stop: () => { const k = c; api.pause(); c = S = null; want = ''; prev = old.length = 0; if (k) setTimeout(() => quiet(k.close()), 250); }
  };
  for (const k in api) { const f = api[k]; api[k] = (a, b) => { try { f(a, b); } catch (e) {
    //DBG
    if (test) console.error(e.stack);
    //DBG
  } }; }
  return api;
}
