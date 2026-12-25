// What all sound modules share: chance that repeats itself, small signal tools, and the instruments of the score. Everything is computed, nothing is recorded.
//
// A sound is an entry [channels, seconds, function* (x, y, r, N), samples per second (left out: those of the context)]: a generator that fills
// x and y (left and right; the same array for one channel) and yields now and then, so that the work can be spread out. Instruments are tuned to D3 unless BASE says otherwise.
const { sin, cos, exp, min, max, imul, PI } = Math;
export const TAU = 6.283185, D3 = 146.832, up = (n) => 2 ** (n / 12), smooth = (x) => (x = min(1, max(0, x)), x * x * (3 - 2 * x));
// chance from a seed (mulberry32): the same film gives the same sound every time. seed(n) sets the state and returns the old one
let st = 7; export const seed = (n) => { const o = st; st = n; return o; };
export const random = () => { st = st + 0x6D2B79F5 | 0; let t = imul(st ^ st >>> 15, 1 | st); t = t + imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const R = (a = 0, b = 1) => a + (b - a) * random();
// straight lines through [x, y] keys, flat outside
export const lin = (K, x) => { let i = 0; const n = K.length - 1; if (x <= K[0][0]) return K[0][1]; if (x >= K[n][0]) return K[n][1]; while (x > K[i + 1][0]) i++; return K[i][1] + (K[i + 1][1] - K[i][1]) * (x - K[i][0]) / (K[i + 1][0] - K[i][0]); };

// adds one sine to x: strength, radians per sample, phase, loss per sample
export function* line(x, a, w, p, k) {
  const q = 2 * cos(w); let u = sin(p - w), v = sin(p - 2 * w), j = 0;
  while (j < x.length) { const y = q * u - v; v = u; u = y; x[j] += y * a; a *= k; if (++j % 24000 == 0) yield; }
}
// a tone that sounds like many players: every partial is a strong line with weaker ones close by, all of whole periods in the loop (after Nasca's PADsynth).
// The lowest partials are the same in both ears
export const pad = (H, width, tint, rate = 8000) => [2, 6, function* (x, y, r, N) {
  for (let h = 1; h <= H; h++) for (let k = -2; k < 3; k++) {
    const a = tint(h) * (k ? min(.5, .1 * h) / k / k : 1), w = TAU / N * (D3 * 6 * h * up(k * R(.8, 1.2) * width / 100) | 0), p = R(0, TAU);
    yield* line(x, a, w, p, 1); yield* line(y, a, w, h < 3 ? p : R(0, TAU), 1);
  }
}, rate];
// adds a short ringing sound to x at time t: strength, frequency, decay in seconds, rise of the pitch per second; runs round the end of the loop
export function* ping(x, r, t, a, f, tau, rise = 0) {
  const k = exp(-1 / tau / r); let p = 0, i = t * r | 0;
  for (let j = 0; j < tau * r * 7; j++) { p += TAU * f * (1 + rise * j / r) / r; a *= k; x[i++ % x.length] += a * sin(p); }
  yield;
}
// the same for a sound that is not a loop: with a short soft start, cut at the end
export const ring = (x, r, t, a, f, tau, rise = 0, soft = .0005) => { const k = exp(-1 / tau / r), i = t * r | 0, n = min(x.length - i, tau * r * 7 | 0); for (let j = 0, p = 0; j < n; j++) { p += TAU * f * (1 + rise * j / r) / r; a *= k; if (i + j >= 0) x[i + j] += a * sin(p) * min(1, j / r / soft); } };
export const noise = (x, g = 1) => { for (let i = 0; i < x.length; i++) x[i] = R(-g, g); return x; };
// state variable filter (Zavalishin 2012), in place. kind 0 low, 1 band, 2 high; f = Hz or a function of time; loop: run in first, so that a loop has no seam
export const svf = (x, r, f, q, kind, loop) => {
  let a = 0, b = 0, g = 0, h = 0; const F = typeof f == 'function' ? f : () => f, N = x.length, k = 1 / q;
  for (let pass = loop ? 0 : 1; pass < 2; pass++) for (let i = 0; i < N; i++) {
    if (!(i & 31)) { g = Math.tan(PI * min(.45, F(i / r) / r)); h = 1 / (1 + g * (g + k)); }
    const v = x[i], hp = (v - (g + k) * a - b) * h, bp = g * hp + a, lp = g * bp + b; a = g * hp + bp; b = g * bp + lp; if (pass) x[i] = kind ? kind > 1 ? hp : bp * k : lp;
  }
  return x;
};
export const add = (x, z, g) => { const n = min(x.length, z.length), F = typeof g == 'function'; for (let i = 0; i < n; i++) x[i] += z[i] * (F ? g(i) : g); };
export const fresh = (x) => noise(new Float32Array(x.length));
// brings the loudest sample to p and lets the last bit fade, so that nothing ends with a click
export const finish = (p, r, tail, ...X) => { let m = 1e-9; for (const x of X) for (const v of x) m = max(m, v, -v); for (const x of X) for (let i = 0, N = x.length; i < N; i++) x[i] *= p / m * min(1, (N - 1 - i) / r / tail); };

// ---- instruments
export const BASE = { felt2: 24, spic2: 12 };
const bow = (n) => [2, 1.1, function* (x, y, r) { // seven players, one short stroke: the high partials die first, the body rings near 290, 480 and 1100 Hz
  const f0 = D3 * up(n);
  for (const z of [x, y]) {
    for (let p = 0; p < 4; p++) { const d = up(R(-.09, .09)), at = R(0, .012); for (let h = 1; h * f0 < 6500; h++) { const f = f0 * h * d, B = .35 + exp(-(((f - 290) / 110) ** 2)) + .8 * exp(-(((f - 480) / 160) ** 2)) + .7 * exp(-(((f - 1150) / 600) ** 2)); ring(z, r, at, .1 * B / h, f, .26 / (1 + .05 * h), 0, .014); } yield; }
    const s = svf(fresh(z), r, 2400, .8, 1); add(z, s, (i) => .03 * min(1, i / r / .008) * exp(-i / r / .03));
  }
  finish(.5, r, .1, x, y);
}];
const hammer = (n, len) => [2, len, function* (x, y, r) { // a piano with felt before its strings: slightly stretched partials, two strings each, a quick and a slow decay
  const f0 = D3 * up(n);
  for (const z of [x, y]) for (let h = 1; h < 15 && h * f0 < 7000; h++) { const f = f0 * h * (1 + .00022 * h * h) ** .5, a = Math.abs(sin(PI * h * .13)) * exp(-h * (.3 + n * .012)) / h ** .3; for (const s of [-.0004, .0005]) { ring(z, r, 0, a * .6, f * (1 + s * R(.6, 1.4)), 2.6 / (1 + .35 * h) / up(n / 2), 0, .006); ring(z, r, 0, a, f * (1 + s), .5 / (1 + .2 * h), 0, .005); } yield; }
  const k = svf(fresh(x), r, 380, .8, 0); for (const z of [x, y]) add(z, k, (i) => .16 * min(1, i / r / .004) * exp(-i / r / .025));
  finish(.5, r, .4, x, y);
}];
export const BAND = {
  strings: pad(30, 11, (h) => .1 * h ** -1.05 * (.5 + exp(-(((D3 * h - 480) / 260) ** 2)) + .5 * exp(-(((D3 * h - 1200) / 600) ** 2))), 16000),
  brass: pad(22, 5, (h) => .09 * h ** -.55 * exp(-h / 6), 16000),
  sing: [2, 9, function* (x, y, r, N) { // ice or glass that is rubbed: close pairs of lines that beat
    for (const [f, a] of [[4, .5], [4.004, .3], [8.01, .1], [8.02, .06], [11.04, .035], [16.6, .012]]) for (const z of [x, y]) yield* line(z, a * R(.8, 1.2), TAU / N * (D3 * 9 * f | 0), R(0, TAU), 1);
    for (const z of [x, y]) { const p = R(0, TAU), q = R(0, TAU); for (let i = 0; i < N; i++) z[i] *= .7 + .2 * sin(TAU * 4 * i / N + p) + .1 * sin(TAU * 11 * i / N + q); }
  }, 16000],
  spic: bow(0), spic2: bow(12), felt: hammer(0, 4), felt2: hammer(24, 3),
  harp: [2, 2.6, function* (x, y, r) { for (const z of [x, y]) for (let h = 1; h < 26; h++) { ring(z, r, 0, .3 * Math.abs(sin(PI * h * .28)) / h ** 1.15, D3 * h * R(.9994, 1.0006), 1.1 / (1 + .16 * h), 0, .0015); if (h % 5 == 0) yield; } finish(.5, r, .4, x, y); }],
  taiko: [2, 2.2, function* (x, y, r) { // a big drum: five modes of a skin whose pitch sinks a little, and the soft stick
    for (const z of [x, y]) {
      for (const [f, a, d] of [[1, 1, .42], [1.59, .5, .26], [2.14, .32, .17], [2.65, .2, .12], [3.5, .1, .07]]) { const F = 64 * f * R(.995, 1.005); let p = 0; for (let i = 0; i < z.length; i++) { const t = i / r; p += TAU * F * (1 + .22 * exp(-t / .035)) / r; z[i] += a * sin(p) * exp(-t / d) * min(1, t / .002); } yield; }
      const s = svf(fresh(z), r, 700, .7, 0); add(z, s, (i) => .5 * min(1, i / r / .0015) * exp(-i / r / .018));
    }
    finish(.8, r, .3, x, y);
  }],
  boom: [2, 3.2, function* (x, y, r) { // the hit of the film: a falling sine under a dull cloud
    let p = 0; for (let i = 0; i < x.length; i++) { const t = i / r; p += TAU * (37 + 26 * exp(-t / .12)) / r; x[i] = y[i] = sin(p) * exp(-t / .75) * min(1, t / .004); }
    for (const z of [x, y]) { const s = svf(svf(fresh(z), r, (t) => 90 + 900 * exp(-t / .1), .7, 0), r, 60, .7, 2); add(z, s, (i) => 1.1 * exp(-i / r / .4) * min(1, i / r / .004)); yield; }
    finish(.8, r, .5, x, y);
  }]
};

// ---- helpers for a scene that follows a timetable. K = the tools of sound.js
export const stage = (K) => {
  const { c, on, to, gain, filt, link, own } = K, list = []; let k = 0, sorted = 0;
  const T = {
    // f(delay) is called shortly before age a, once; a scene that is entered later leaves out what is long over
    cue: (a, f) => { list.push([a, f]); sorted = 0; },
    // a value that follows [age, value] keys
    auto: (p, keys, tau = .25) => (keys.sort((a, b) => a[0] - b[0]), on(() => to(p, lin(keys, K.age + .1), tau))),
    // how much we are in [a, b]: rises for i seconds before a, falls for o seconds after b
    within: ([a, b], i, o, t = K.age) => min(smooth((t - a + i) / i), smooth((b + o - t) / o)),
    // one note: sound, semitones above D3, delay, length, strength, where to, rise and fall in seconds
    tone: (name, n, t, d, g, dest, rise = .1, fall = .6) => {
      const e = gain(), s = K.source(name, up(n - (BASE[name] || 0)), true, e, dest), a = K.now + max(0, t), z = e.gain; d = max(d, rise + .05);
      z.setValueAtTime(0, a); z.setTargetAtTime(g, a, rise / 3); z.setTargetAtTime(0, a + d, fall / 4); s.start(a, R(0, 5)); s.stop(a + d + fall * 1.6);
    },
    // a single sound: delay, strength, speed, where to, and which part of it
    hit: (name, t, g, rate, dest, from = 0, len = 99) => { const s = K.source(name, rate, false, gain(g), dest); s.start(K.now + max(0, t), from, len); return s; },
    pluck: (name, n, t, g, dest) => T.hit(name, t, g, up(n - (BASE[name] || 0)), dest),
    // noise that sweeps: delay, length, frequency from and to, width, strength, where the loudest moment lies (0 .. 1)
    sweep: (t, d, f0, f1, q, g, dest, peak = .5) => { const b = filt(f0, q), e = gain(), hi = max(f0, f1), s = K.source('p', 1, true, b, e, ...(hi < 1200 ? [filt(hi * 2, -3)] : []), dest), a = K.now + max(0, t); K.curve(b.frequency, a, d, (u) => f0 * (f1 / f0) ** u); K.curve(e.gain, a, d, (u) => g * smooth(u < peak ? u / peak : (1 - u) / (1 - peak))); s.start(a, R(0, 4)); s.stop(a + d); },
    pan: (v = 0, dest = K.out) => { const p = c.createStereoPanner(); p.pan.value = v; link(p, dest); return p; },
    room: (name, dest = K.out, g = 1) => { const v = c.createConvolver(), i = gain(1), o = gain(g); v.buffer = K.B[name]; link(i, v, o, dest); i.level = o.gain; i.end = v; K.S.rooms.push(i, o); return i; },
    // a group of the mix; send = how much of it also goes to the great hall
    bus: (name, send = 0, dest = K.out) => {
      const g = gain(1), o = gain(1); link(g, o, dest); if (send) link(o, gain(send), K.wet);
      //DBG
      if (globalThis.SOLO && globalThis.SOLO != name) o.gain.value = 0;
      //DBG
      return g;
    }
  };
  on(() => { if (!sorted) { list.sort((a, b) => a[0] - b[0]); sorted = 1; } for (; k < list.length && K.age >= list[k][0] - .16; k++) if (K.age < list[k][0] + 1.5) list[k][1](list[k][0] - K.age); });
  return T;
};
