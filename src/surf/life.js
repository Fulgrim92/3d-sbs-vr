// The animals of The Wave: one clear meeting about every eight seconds, from the turtle beside the board to the shoal that parts in front of him under water.
// Everybody's way is worked out once while loading (life-kit.js) and depends on nothing but the seconds since arrival.
//   waiting   turtle, terns and frigatebirds, brown boobies, flying fish, a humpback against the sun, a pod of spinner dolphins
//   riding    dolphins in the wave and leaping out of its face, flying fish, boobies gliding along the crest, a manta behind the glass, three dolphins at once
//   barrel    silver scad in the wall, a dolphin swimming beside him in it, birds and a leaping dolphin in the bright exit
//   under     dolphins, a turtle, a shoal that parts; then the Coral Garden (land-garden.js)
import { rng } from '../ocean/core.js';
import { ride, shore, surface, T_IN } from './ride.js';
import { TAU, GR, cl, ease, keys, eye, drift, wall, lip, skin, Way, leaping, face, Swimmer, borrow, deepen, AFTER } from './life-kit.js';
import { createSplash } from './life-splash.js';
import { flock, Flyer } from './life-birds.js';
import { scad, flying, V_SCAD, F_SCAD, V_FLY, F_FLY } from './life-fish.js';

export function create(ctx) {
  const jobs = [], cast = [], events = [], rnd = rng(41), objects = [], B = borrow(ctx, { dolphin: { n: 9, dist: [7, 16], cap: [4, 5], fs: spinner }, turtle: { n: 2 }, manta: { n: 1 }, whale: { n: 1 } }, jobs);
  const booby = flock(ctx, 'booby', 5, jobs, [7, 24]), frigate = flock(ctx, 'frigate', 3, jobs, [9, 30]), tern = flock(ctx, 'tern', 7, jobs, [5, 16]);
  const add = (name, make) => jobs.push(() => { const r = make(); for (const a of [].concat(r)) { a.name = name; cast.push(a); } });

  // ================ dolphins. A swimmer's way: at(t) gives x, dz from the surfer, depth below the skin of the sea
  const open = (K) => { const f = keys(K), q = []; return (t, o) => { f(t, q); o[0] = q[0]; o[2] = eye(t)[2] + q[1]; o[1] = surface(o[0], o[2], t) - q[2]; return o; }; };
  // in the wall of the wave: time, dz, height on the wall, depth behind its skin
  const inside = (K) => { const f = keys(K), q = []; return (t, o) => { f(t, q); return wall(eye(t)[2] + q[0], t, q[1], q[2], o); }; };
  // from one way to another between two moments
  const then = (f, g, a, b) => { const p = [], q = []; return (t, o) => { if (t <= a) return f(t, o); if (t >= b) return g(t, o); f(t, p); g(t, q); const k = ease(a, b, t); for (let i = 0; i < 3; i++) o[i] = p[i] + (q[i] - p[i]) * k; return o; }; };
  const DOLPH = { L: 1.95, scale: .93, f: 1.35, arch: 1.5, bank: .22, drift: .3 };
  const air = (L) => (t) => { let k = 1; for (const l of L) k *= 1 - .8 * ease(l.t[0] - .1, l.t[0] + .15, t) * (1 - ease(l.t[1] + .1, l.t[1] + .5, t)); return k; };
  let slot = 0; const dolphin = (name, a, b, fn, leaps = [], o = {}) => { const i = slot++ % 9; add(name, () => { const w = new Way(a, b, leaping(fn, leaps, events, o.big || 1)), on = air(leaps); return new Swimmer(B.dolphin, i, { ...DOLPH, way: w, off: i * .31, on: (t) => on(t) * (o.glide ? o.glide(t) : .55 + .45 * Math.sin(t * .9 + i * 2) ** 2), ...o, glass: o.glass && ((t) => { for (const l of leaps) if (t > l.t[0] - .35 && t < l.t[1] + .5) return false; return true; }), scale: DOLPH.scale * (o.scale || 1), lean: (t) => { const d = o.drift ?? DOLPH.drift; let k = d; for (const l of leaps) k = Math.max(k, d + (.95 - d) * ease(l.t[0] - .5, l.t[0] + .2, t) * (1 - ease(l.t[1] - .1, l.t[1] + 1, t))); return k; } }); }); };
  // the pod arrives while the big wave is coming: from behind on the ocean side, on both sides past the board, with shallow leaps for breath
  dolphin('spinner dolphins, the pod arrives', 9.5, 21.5, then(open([[9.5, -11, -34, 1.6], [12, -6, -16, .9], [14, -3.1, -4, .7], [15.4, -2.5, 2.5, .8], [17.5, -2.2, 9, .9], [19.5, -3, 15, 1]]), inside([[16, 11, 1.4, .8], [19.5, 17, 1.4, .9], [21.5, 26, 1.2, 1.2]]), 17.5, 20), [{ t: [13.05, 13.95], a: [-3.9, -8.5], b: [-3.0, -3.4] }], { drift: .5 });
  dolphin('spinner dolphins, the pod arrives', 9.5, 21.5, open([[9.5, -7, -40, 1.6], [12.4, 1, -20, 1], [14.4, 3.2, -6, .7], [15.9, 2.9, 2, .8], [18, 3.4, 10, .9], [21.5, 8, 24, 1.6]]), [{ t: [14.7, 15.65], a: [3.1, -4], b: [2.7, 1.6] }], { drift: .5, scale: .95 });
  dolphin('spinner dolphins, the pod arrives', 9.5, 21.5, open([[9.5, -5, -44, 1.6], [12.8, 4, -22, 1], [15, 4.7, -7, .8], [17, 4.4, 3, .8], [19, 5.5, 11, .9], [21.5, 11, 22, 1.6]]), [{ t: [16.2, 17.1], a: [4.6, -1.2], b: [4.6, 4.0] }], { drift: .5, scale: 1.03 });
  dolphin('spinner dolphins, the pod arrives', 9.5, 21.5, open([[9.5, -16, -30, 1.6], [12, -10, -12, 1], [14, -6.5, 0, .8], [16, -5.5, 8, .8], [18, -6, 16, .9], [21.5, -6, 34, 1.6]]), [{ t: [12.2, 13.1], a: [-9.6, -10.6], b: [-8.0, -5.4] }, { t: [15.1, 16.0], a: [-5.9, 4.6], b: [-5.5, 9] }], { drift: .5, scale: .9 });
  dolphin('spinner dolphins, the pod arrives', 9.5, 21.5, open([[9.5, -2, -50, 1.8], [13.2, 6, -27, 1], [16, 7.6, -10, .8], [18, 7.6, -1, .8], [21.5, 12, 14, 1.6]]), [{ t: [17.0, 18.0], a: [7.6, -5.6], b: [7.6, -.6] }], { drift: .5, scale: .97 });
  // in the wave with him: shadows in the glass, then out of the face, over the trough and back
  dolphin('dolphin in the wave, leaps ahead', 21.6, 36.5, inside([[21.6, 16, 1.4, 1.6], [23.5, 7, 1.3, .75], [25.5, 4.6, 1.5, .6], [27, 4.6, 1.2, .5], [30, 8.5, .9, .8], [32, 5.6, 1.4, .6], [33.6, 6.5, 1.3, .6], [36.5, 24, 1.2, 1.6]]), [{ t: [27.1, 28.5], a: [-.7, 4.0], b: [5.4, 4.9], w: 1.2, w2: 2.1 }, { t: [32.5, 33.9], a: [-.6, 5.2], b: [5.8, 6.6], w: 1.2, w2: 2.1 }], { glass: 1, scale: 1 });
  dolphin('dolphin in the wave, leaps beside him', 22.4, 36.5, inside([[22.4, 22, 1.2, 1.6], [25, 9, 1.0, .8], [27.5, 3.6, 1.8, .65], [29.4, 3.4, 1.7, .5], [32, 9, .8, .9], [34, 14, 1.2, .8], [36.5, 30, 1.2, 1.6]]), [{ t: [29.8, 31.2], a: [-1.1, 3.0], b: [4.6, 1.5], w: 1.2, w2: 2.1 }], { glass: 1, scale: .96 });
  dolphin('spinner dolphin, spins in the leap', 23.4, 36.5, inside([[23.4, 26, 1.2, 1.6], [26, 14, 1.2, .8], [29, 10.5, 1.6, .6], [31.5, 13, 1.2, .8], [36.5, 34, 1.2, 1.6]]), [{ t: [30.2, 31.7], a: [-.2, 6.8], b: [6.0, 7.6], w: 1.2, w2: 2.1 }], { glass: 1, scale: .92, spin: [[30.0, 32.0, 3]] });
  // three at once
  for (let i = 0; i < 3; i++) { const d = [3.3, 5.0, 6.8][i], u = [0, .22, .46][i]; dolphin('three dolphins leap together', 49.5, 64, inside([[49.5, 32, 1.2, 1.7], [52, d + 5, 1.3, .8], [54 + u, d, 1.5, .55], [57.5 + u, d + 6, .9, .8], [60, d + 12, 1.1, .8], [64, 46, 1.2, 1.7]]), [{ t: [54.8 + u, 56.2 + u], a: [-.5, d], b: [5.6 - i * .3, d + .9], w: 1.2, w2: 2.1 }], { glass: 1, scale: [1, .94, .98][i] }); }
  // beside him in the wall of the tube, close behind the glass
  dolphin('dolphin in the wall of the tube', 66, 80.5, inside([[66, -9, .8, 1.5], [68.5, -3.5, .9, .75], [70.5, 1.2, 1.15, .55], [73, 2.6, 1.25, .5], [75.5, 1.2, 1.05, .52], [77.5, 3.2, 1.2, .6], [80.5, 22, 1.1, 1.6]]), [], { glass: 1, scale: 1, drift: .2 });
  // through the bright exit
  dolphin('dolphin leaps through the exit', 79.5, 87.5, inside([[79.5, 40, 1.0, 1.6], [82, 12.5, 1.3, .7], [84, 11, 1.0, .8], [87.5, 40, 1.0, 1.6]]), [{ t: [82.6, 84.0], a: [-1.0, 10.5], b: [4.6, 10], w: 1.2, w2: 2.1 }], { glass: 1 });
  // under water: they come to look at him
  const sea = (K) => { const f = keys(K), q = [], e = eye(100); return (t, o) => { f(t, q); o[0] = q[0]; o[1] = q[1]; o[2] = e[2] + q[2]; return o; }; };
  dolphin('dolphins greet him under water', 89.6, 104.5, sea([[89.6, -7, -4.6, 13], [91.4, -3.4, -4.2, 6.5], [92.7, -1.9, -4.0, 2.4], [93.9, -2.3, -3.6, -1.6], [95.2, -.6, -3.0, -4.6], [96.7, 2.7, -3.2, -2.8], [98, 2.7, -3.8, 1.0], [99.3, 1.2, -4.3, 4.4], [101, -2.4, -3.9, 7], [104.5, -9, -2.6, 13]]), [], { drift: 0, glide: (t) => .35 + .65 * ease(-.2, .5, Math.sin(t * 1.5)), roll: (t) => -.9 * ease(91.9, 92.7, t) * (1 - ease(93.4, 94.4, t)) + .8 * ease(96.3, 97.2, t) * (1 - ease(98, 99, t)) });
  dolphin('dolphins greet him under water', 89.6, 104.5, sea([[89.6, 7.5, -3.4, 16], [92, 4.2, -3.2, 9.6], [94, 2.6, -3.6, 4.6], [95.4, 2.4, -3.9, .8], [96.8, .6, -4.0, -3.4], [98.2, -2.6, -4.2, -2.6], [99.6, -2.7, -4.4, 1.6], [101.4, -.4, -4.6, 5.6], [104.5, 6, -4.4, 13]]), [], { drift: 0, scale: .93, glide: (t) => .35 + .65 * ease(-.2, .5, Math.sin(t * 1.35 + 2)), roll: (t) => .8 * ease(94, 95, t) * (1 - ease(95.8, 96.8, t)) - .7 * ease(97.8, 98.6, t) * (1 - ease(100, 101, t)) });
  dolphin('dolphins greet him under water', 90, 104.5, sea([[90, -2, -1.4, 19], [92.5, .6, -1.6, 11], [95, 2.4, -1.9, 3.6], [97, 1.8, -1.6, -2.6], [99.5, -2.8, -1.5, -4], [102, -4.6, -1.9, 3], [104.5, -2.6, -2.2, 12]]), [], { drift: 0, scale: .97 });

  // ================ turtles
  const turtle = (name, i, w, o) => add(name, () => { const s = new Swimmer(B.turtle, i, { L: 1.25, f: .55, bank: .1, drift: .2, off: i * .4, way: w(), ...o }); s.pose = o.pose; return s; });
  turtle('green turtle comes up for breath', 0, () => { const f = keys([[-.5, 2.9, -.55, 2.0], [1.2, 2.3, -.38, 1.8], [2.4, 2.02, -.25, 1.55], [4.2, 1.80, -.25, 1.05], [5.6, 1.78, -.42, .45], [7.4, 2.0, -1.3, -.6], [10, 2.7, -3.2, -2.6], [12.5, 3.6, -4.3, -5]]), q = []; return new Way(-.5, 12.5, (t, o) => { f(t, q); o[0] = q[0]; o[2] = q[2]; o[1] = surface(q[0], q[2], t) + q[1]; }); }, { drift: 0, breath: (t) => ease(1.3, 2.3, t) * (1 - ease(4.3, 5.2, t)) });
  turtle('green turtle under water', 1, () => new Way(89.6, 105, sea([[89.6, -4.6, -5.4, 11.5], [93, -3.5, -5.5, 8.0], [97, -2.4, -5.4, 4.4], [100, -2.1, -5.2, 2.0], [102.5, -2.5, -4.9, .2], [105, -3.6, -4.4, -1.4]])), { drift: 0, breath: () => 0 });
  // ================ manta behind the glass of the wave
  add('manta ray in the wave', () => new Swimmer(B.manta, 0, { L: 1.85, scale: .85, f: .62, bank: .16, drift: .15, way: new Way(46.8, 57.4, inside([[46.8, 26, 1.0, 2.4], [48.6, 10, 1.3, 1.15], [50, 4.6, 1.75, .55], [51.6, 3.1, 1.85, .45], [53.2, 4.4, 1.6, .55], [54.8, 11, 1.3, 1.1], [57.4, 28, 1.0, 2.6]])), on: () => .62, glass: () => true, roll: (t) => 1.2 * ease(48.4, 49.8, t) * (1 - ease(53.6, 55.2, t)) }));
  // ================ humpback: breaks out of the sea against the light, falls on her side
  const WH = { t: 5.5, x: -50, z: 84, vy: 9.3, vx: 1.9, vz: -1.2, y: -5.0 };
  add('humpback breaches', () => {
    const w = new Way(2.6, 9.6, (t, o) => { const s = t - WH.t, d = s < 0 ? s : 0; o[0] = WH.x + WH.vx * s; o[2] = WH.z + WH.vz * s; o[1] = s < 0 ? WH.y + WH.vy * s + 1.2 * s * s : WH.y + WH.vy * s - GR * .5 * s * s * (s < 1.9 ? 1 : 0) - (s < 1.9 ? 0 : GR * .5 * 3.61 + (GR * 1.9 - WH.vy) * 0); if (s > 1.75) { const y1 = WH.y + WH.vy * 1.75 - GR * .5 * 1.75 ** 2, v1 = WH.vy - GR * 1.75; o[1] = y1 + v1 * (1 - Math.exp(-(s - 1.75) * 1.3)) / 1.3; } });
    const h = Math.hypot(WH.vx, WH.vz), ux = WH.vx / h, uz = WH.vz / h; events.push({ t: WH.t + .12, P: [WH.x, 0, WH.z], V: [ux, 1, uz], size: 2.6, stay: 1 }, { t: WH.t + 1.62, P: [WH.x + WH.vx * 1.6 + ux * 3.5, .2, WH.z + WH.vz * 1.6 + uz * 3.5], V: [ux, .5, uz], size: 7.5, stay: 1 }, { t: WH.t + 1.8, P: [WH.x + WH.vx * 1.6 - ux * 1.5, .2, WH.z + WH.vz * 1.6 - uz * 1.5], V: [-uz, .5, ux], size: 5, stay: 1 });
    const pit = keys([[2.6, 1.10], [5.4, 1.16], [6.2, 1.02], [6.9, .52], [7.3, .16], [8, .0], [9.6, -.25]]), q = [0], f = [0, 0, 0];
    return new Swimmer(B.whale, 0, { L: 14, f: 1, drift: 0, wet: true, way: w, on: (t) => 1 - .8 * ease(5.4, 6, t), aim: (t) => { pit(t, q); f[0] = ux * Math.cos(q[0]); f[1] = Math.sin(q[0]); f[2] = uz * Math.cos(q[0]); return f; }, roll: (t) => .5 + 2.1 * ease(5.3, 7.5, t), bend: (t) => -.45 * ease(5.8, 6.8, t) * (1 - ease(7.3, 8, t)), after(s, t) { const g = B.whale.G, k = ease(5.4, 6.2, t), w = Math.sin(t * 2.1) * .12; g.set([.25 + .55 * k + w, .75 - .55 * k, .2, .1 - .3 * k, .15 + .75 * k - w, .7 - .45 * k, .15, .1 - .3 * k, 1, 0, .2, 1], 0); s.D[3] = .25; } });
  });

  // ================ birds
  const inAir = (K) => { const f = keys(K), q = []; return (t, o) => { f(t, q); o[0] = q[0]; o[1] = q[1]; o[2] = eye(t)[2] + q[2]; return o; }; };
  const beat = (a, b, s) => (t) => { const k = Math.sin(t * a + s); return b * ease(-.1, .35, k); };
  // boobies low over the swell: down in the troughs, up over the crests
  for (let i = 0; i < 3; i++) add('brown boobies over the swell', () => { const s = i * .75, f = keys([[-3, -56 - i * 5, 30 + i * 3], [0, -34 - i * 5, 21 + i * 3], [4, -12 - i * 4, 11 + i * 2.6], [6.2, -1 - i * 3, 5.4 + i * 2.8], [8.5, 13 - i * 2, 4 + i * 3.4], [12, 36, 12 + i * 4], [15, 60, 24]]), q = []; return new Flyer(booby, i, { way: new Way(0, 15, (t, o) => { f(t - s, q); let m = 0; for (const k of [0, 2.5, 5]) m += surface(q[0] + k, q[1], t) / 3; o[0] = q[0]; o[2] = q[1]; o[1] = Math.max(m, 0) * .75 + .95 + .25 * i + .5 * Math.sin(t * .8 + i); }), on: beat(1.1, .55, i * 1.9), hz: 3.3, off: i * .23 }); });
  // frigatebirds high above, hanging in the wind
  for (let i = 0; i < 2; i++) add('great frigatebirds', () => new Flyer(frigate, i, { way: new Way(0, 24, (t, o) => { const a = t * (.20 + .02 * i) + 1.9 + i * 2.6, r = 9 + 3 * i; o[0] = 5 + 4 * i + Math.sin(a) * r - .15 * t; o[2] = 13 + 5 * i + Math.cos(a) * r + eye(t)[2]; o[1] = 9.5 + 4 * i + 1.2 * Math.sin(a * 2); }), on: beat(.45, .18, i * 2.2), hz: 2.1, drift: .3 }));
  // white terns: two that come to look at him, close
  for (let i = 0; i < 3; i++) add('white terns', () => { const p = i * 2.1; return new Flyer(tern, i, { way: new Way(0, 14.5, (t, o) => { const e = eye(t), k = t * .62 + p, far = 2.6 + i * 1.0 + 9 * ease(9, 14.5, t) + 9 * ease(3.6, -2, t); o[0] = e[0] + Math.sin(k) * far * 1.1; o[2] = e[2] + 1.6 + Math.cos(k) * far * .8; o[1] = Math.max(e[1], 1) + 1.0 + .55 * i + .30 * Math.sin(t * 1.3 + p) + 4 * ease(9, 14.5, t); }), on: (t) => .55 + .35 * Math.sin(t * 1.7 + p), hz: 4.6, drift: .1 }); });
  // the glide along the crest, in the air that the wave pushes up in front of it
  for (let i = 0; i < 3; i++) add('brown boobies glide along the crest', () => { const f = keys([[38.6, -26 - i * 4, 5, 2.4], [41.5, -10 - i * 2.6, 2.2, 1.2], [44, -1.5 - i * 1.6, 1.2, .55], [46, 2.6 - i * .9, 1.0 + .25 * i, .45], [48, 4.2 + i * 1.7, .8, .5], [50, 7.5 + i * 2.6, 1.0, .5], [52.6, 20 + i * 4, 3, 2.2], [55, 44 + i * 5, 8, 6]]), q = [], c = []; return new Flyer(booby, i, { way: new Way(38.6, 55, (t, o) => { f(t, q); const z = eye(t)[2] + q[0]; let x = 0, y = 0; for (const d of [-2, 0, 2]) { lip(z + d, t, c); x += c[0] / 3; y += c[1] / 3; } x = x > .2 ? .2 + .8 * Math.tanh((x - .2) / .8) : x; o[0] = x + q[1] - 2.6; o[1] = Math.max(y, 2.4) + q[2] + .55 + .10 * Math.sin(t * 1.3 + i * 2); o[2] = z; }, .22), on: (t) => .40 * ease(-.90, -.99, Math.sin(t * .75 + i * 1.3 + 1.2)) + .5 * (1 - ease(39, 40.5, t)) + .5 * ease(51, 52.5, t), hz: 3.4, attack: .05, off: i * .3 }); });
  // across the bright exit of the tube
  for (let i = 0; i < 2; i++) add('a booby and a frigatebird cross the exit', () => new Flyer(i ? frigate : booby, i ? 2 : 3, { way: new Way([72.4, 77.4][i], [77.6, 83.4][i], inAir(i ? [[77.4, 24, 9, 52], [79.4, 9, 4.6, 34], [80.6, 2.2, 3.0, 27], [81.8, -5, 5.4, 28], [83.4, -16, 11, 40]] : [[72.4, -13, 8, 36], [74, -2.5, 3.1, 22], [74.9, 2.4, 2.1, 18], [76, 9, 2.8, 21], [77.6, 22, 6, 34]])), on: (t) => (i ? .25 : .5) * ease(-.2, .4, Math.sin(t * 2.2)), hz: i ? 2.1 : 3.3, drift: .15 }));
  for (let i = 0; i < 4; i++) add('white terns ahead of the wave', () => new Flyer(tern, 3 + i, { way: new Way(57 + i * .4, 72, (t, o) => { const p = i * 1.7, e = eye(t); o[0] = 2.5 + 3.2 * Math.sin(t * .5 + p); o[1] = 2.6 + i * .5 + .8 * Math.sin(t * .8 + p * 2) + 7 * ease(60, 57, t) + 7 * ease(69, 72, t); o[2] = e[2] + 21 + i * 2.2 + 3 * Math.cos(t * .6 + p) + 20 * ease(60, 57, t) + 20 * ease(69, 72, t); }), on: (t) => .7 + .2 * Math.sin(t * 2 + i), hz: 4.7, drift: .2 }));

  // ================ flying fish. Out of the water at 10 m/s and more, a glide that sinks slowly, now and then the tail sculls for another start
  const NF = 30, fly = ctx.swarm({ n: NF, radius: .22, dist: [5, 13], cap: [8, 14], mat: ctx.mat({ vs: V_FLY, fs: F_FLY, swarm: true, side: 'both' }) }), glider = (i, t0, T, A, V, name, h) => add(name, () => {
    const P = [A[0], 0, eye(t0)[2] + A[1]]; P[1] = surface(P[0], P[2], t0); const cross = V[2] || 0, w = new Way(t0 - .25, t0 + T + .15, (t, o) => { const s = t - t0, k = Math.max(s, 0); o[0] = P[0] + V[0] * s - V[0] * .06 * k * k; o[2] = P[2] + V[1] * s + cross * k * k; const y = surface(o[0], o[2], t), u = k / T, lift = h * Math.pow(Math.max(0, 1 - u), .8) * (1 - Math.exp(-k * 3.2)) * (1.05 - .35 * u); o[1] = s < 0 ? P[1] + s * 3.4 : (P[1] * Math.exp(-k * 2.4) + y * (1 - Math.exp(-k * 2.4))) + lift - .12 * ease(T - .1, T + .15, s) + .05 * u; });
    events.push({ t: t0, P, V: [V[0] * .3, 1, V[1] * .3], size: .16 }, { t: t0 + T, P: w.at(t0 + T, [0, 0, 0]).slice(), V: [V[0], .4, V[1]], size: .13 }); w.at(t0 + T, P);
    return new Swimmer(fly, i, { L: .24, scale: 1.15 + .25 * rnd(), f: 1, bank: .1, drift: .35, wet: false, way: w, on: () => 0, roll: (t) => .12 * Math.sin(t * 5 + i), after(s, t) { const k = i * 4, q = t - t0; s.C[k] = q * TAU * 14; s.C[k + 1] = .9 * (1 - ease(.25, .55, q)) + .7 * ease(T * .62, T * .66, q) * (1 - ease(T * .74, T * .8, q)); s.C[k + 2] = ease(-.02, .16, q) * (1 - ease(T - .08, T + .1, q)); s.C[k + 3] = 0; } }); });
  for (let i = 0; i < 12; i++) glider(i, 5.4 + i * .17 + .3 * rnd(), 2.0 + 1.3 * rnd(), [-7.5 + 5 * rnd(), 3.2 + 6 * rnd()], [7.6 + 2.6 * rnd(), -.6 + 2.6 * rnd(), .15 * rnd()], 'flying fish skip past', .75 + .5 * rnd());
  for (let i = 0; i < 18; i++) { const t0 = 36.4 + i * .21 + .25 * rnd(); glider(12 + i, t0, 1.7 + 1.0 * rnd(), [-.9 + .5 * rnd(), 1.9 + 4.5 * rnd()], [3.0 + 2.6 * rnd(), 9.6 + 2.6 * rnd()], 'flying fish burst out of the face', .8 + .6 * rnd()); }

  // ================ silver scad in the wall, and the shoal under water
  const NS = 240, fish = ctx.swarm({ n: NS, radius: .13, dist: [2.6, 6], cap: [70, 110], order: AFTER, mat: deepen(ctx.mat({ vs: V_SCAD, fs: F_SCAD, swarm: true, blend: 'mix', side: 'front', defs: '#define TINT 1.\n' })) }), FI = Array.from({ length: NS }, () => [rnd(), rnd(), rnd(), rnd(), rnd()]), p = [0, 0, 0], q = [0, 0, 0], shoal = { near: 99, name: 'silver scad glitter in the wall' };
  function school(t, cam) {
    const { A, Q, C, D } = fish; shoal.near = 99; const inWall = t > 58.5 && t < 72.5, below = t > 90.4 && t < 104.6; if (!inWall && !below) { A.fill(0); return; }
    const e = eye(t);
    for (let i = 0; i < NS; i++) {
      const [a, b, c, d, f] = FI[i], k = i * 4; let vx, vy, vz, s = .62 + .3 * d;
      if (inWall) {
        // a loose band that swims along with him: it pulls ahead, waits, and streams back past him at the end
        const at = (t, o) => { const g = 26 * ease(61.5, 58.5, t) - 34 * ease(68.5, 72.5, t), w = t * (.7 + .5 * d) + a * 40; return wall(eye(t)[2] + 1.6 + (a - .42) * 8.5 + .30 * Math.sin(w) + .9 * Math.sin(t * .5 + b * 2.4) + g, t, .35 + 2.0 * Math.pow(b, 1.1) + .16 * Math.sin(w * 1.3 + 2) + .30 * Math.sin(t * .8 + a * 5), .20 + .55 * c + .08 * Math.sin(w * .9 + 4), o); };
        at(t, p); at(t + .06, q); vx = (q[0] - p[0]) / .06 + 1.6; vy = (q[1] - p[1]) / .06; vz = (q[2] - p[2]) / .06; const v = Math.hypot(vx, vy, vz), m = Math.max(0, 5 - v); vz += m * .5;
      } else {
        // a stream from the reef ahead towards him; every way bends round him and closes again behind
        const u = 1.35 + .25 * d, z0 = 21 + 13 * a - u * (t - 90.4) * 1.35, R = .8 + 1.0 * c, th = TAU * b, x0 = 1.0 + Math.sin(z0 * .22 + t * .15) * .9 + Math.cos(th) * R * 1.35, y0 = -4.35 + .35 * Math.sin(z0 * .3) + Math.sin(th) * R * .72;
        const way = (z, o) => { const x = 1.0 + Math.sin(z * .22 + t * .15) * .9 + Math.cos(th) * R * 1.35, y = -4.35 + .35 * Math.sin(z * .3) + Math.sin(th) * R * .72, dx = x - e[0], dy = (y - e[1]) * 1.25, dd = Math.hypot(dx, dy) + 1e-3, g = 1.55 * Math.exp(-(z * z) / 7), n = Math.pow(dd ** 3 + g ** 3, 1 / 3) / dd; o[0] = e[0] + dx * n; o[1] = Math.min(e[1] + dy * n / 1.25, -.35); o[2] = e[2] + z; return o; };
        const wob = .06 * Math.sin(t * 2.1 + i); way(z0, p); way(z0 - .12, q); vx = (q[0] - p[0]) / .12 * u; vy = (q[1] - p[1]) / .12 * u; vz = -u; p[0] += wob; p[1] += .05 * Math.sin(t * 1.7 + i * 2); s *= 1.15 * ease(104.6, 103.6, t);
      }
      const l = Math.hypot(vx, vy, vz) + 1e-4, flash = .5 * Math.max(0, Math.sin(t * 1.9 + a * 9 + b * 5) - .82) / .18; A[k] = p[0]; A[k + 1] = p[1]; A[k + 2] = p[2]; A[k + 3] = s; face(Q, k, vx / l, vy / l, vz / l, .10 * Math.sin(t * 1.3 + i) + flash, 1, 0);
      C[k] = (t * TAU * (3.4 + d) + i) % TAU; C[k + 1] = .8; C[k + 2] = .1 * Math.sin(t * 2 + i); C[k + 3] = 0;
      if (inWall) skin(p[0], p[1], p[2], t, D, k); else { D[k] = 1.57; D[k + 1] = 0; D[k + 2] = 4; } shoal.near = Math.min(shoal.near, Math.hypot(p[0] - cam[0], p[1] - cam[1], p[2] - cam[2])); D[k + 3] = f;
    }
    fish.commit(cam);
  }
  jobs.push(() => fly.setGeo([flying(1), flying(.5), flying(.22)]), () => fish.setGeo([scad(1), scad(.5), scad(.22)]));

  let splash = null; const S = createSplash(ctx, events, 10); splash = S; const swarms = [B.dolphin, B.turtle, B.manta, B.whale, booby, frigate, tern, fly];
  jobs.push(() => { for (const e of events) { e.life = 1.8 + 1.9 * Math.sqrt(e.size); } events.sort((a, b) => a.t - b.t); events.forEach((e, i) => { e.seed = i * 1.7 % 6.28; }); });
  B.dolphin.D.fill(1); [.15, .48, .81, .33, .66, .05, .92, .57, .24].forEach((s, i) => { B.dolphin.D[i * 4 + 3] = s; }); B.manta.D[3] = .37; B.turtle.D[3] = .43; B.turtle.D[7] = .71;
  objects.push(...swarms.flatMap((s) => s.objects), ...fish.objects, ...S.objects);
  let t0 = 0, fresh = true; const TG = B.turtle.G, MG = B.manta.G, stroke = keys([[0, .72, -.12, 1.25], [.197, -.34, .30, 1.10], [.387, -.62, 1.12, 0], [.577, -.36, .78, -.49], [.857, .60, .06, -.49], [1, .72, -.12, 1.25]]), g3 = [0, 0, 0], g4 = [0, 0, 0];
  // the flippers of the turtle: strokes and glides; her head comes up to breathe
  function paddle(s, t) { const k = s.i * 4, ph = (B.turtle.C[k] / TAU) % 1, r = Math.min(1, s.breath(t) * 1.2), on = .25 + .75 * (1 - r) * (.6 + .4 * Math.sin(t * .4)); stroke(ph, g3); stroke((ph + .925) % 1, g4); const gl = [.02, .42, .12]; for (let j = 0; j < 2; j++) { TG[j * 4] = gl[0] + (g3[0] - gl[0]) * on - .42 * r; TG[j * 4 + 1] = gl[1] + (g3[1] - gl[1]) * on; TG[j * 4 + 2] = gl[2] + (g3[2] - gl[2]) * on; TG[j * 4 + 3] = (g4[0] - g3[0]) * on * .9 - .1; } TG[8] = .25 * Math.sin(t * .5) - .35 * r; TG[9] = .62 * r; TG[10] = .08 * Math.sin(t); TG[11] = .5 + .5 * Math.sin(t * .5); const w = (t + 2) % 7.1; TG[12] = 1 - .97 * (ease(0, .2, w) - ease(.3, .65, w)); B.turtle.C[k + 1] = 1; }
  return {
    objects, jobs, dive: 5, cast, shoal, setQuality() {}, start() { fresh = true; },
    update(dt, time, cam) {
      if (fresh) { t0 = time - dt; fresh = false; } const t = time - t0; for (const s of swarms) s.A.fill(0);
      for (const a of cast) { if (t < a.way.a || t > a.way.b) { a.d = 99; continue; } a.update(t, cam); if (a.after) a.after(a.swarm, t); if (a.breath) paddle(a, t); }
      MG[0] = 0; MG[1] = 0; for (const s of swarms) s.commit(cam); school(t, cam); S.update(t);
    }
  };
}
// the dolphins of these islands: the hourglass of the common dolphin in soft greys, without its yellow; dark back, pale warm grey panel in front, cooler grey one behind, white belly
function spinner(fs) { for (const [a, b] of [['tan1=mix(vec3(.43,.37,.25),vec3(.56,.49,.34),a.g)', 'tan1=mix(vec3(.37,.375,.365),vec3(.47,.47,.45),a.g)'], ['grey=mix(vec3(.19,.21,.235),vec3(.285,.305,.33),a.b)', 'grey=mix(vec3(.175,.20,.23),vec3(.255,.285,.32),a.b)'], ['white=vec3(.72,.715,.685)', 'white=vec3(.70,.69,.665)']]) { if (!fs.includes(a)) console.warn('dolphin colours not found'); fs = fs.replace(a, b); } return fs; }
