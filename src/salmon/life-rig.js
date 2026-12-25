// How the four-legged animals of The Salmon Run move, and how their skin and fur are drawn. Copied from ski/life-rig.js (The Descent) and changed.
//
// EVERYTHING IS A FUNCTION OF TIME. An Actor is given a way over the ground, path(t) -> x, z. make() works the whole performance out once: speed, stride,
//   phase, every single footfall (where, when, how long) and the height of chest and hips; pose(t) then reads those tables. So a piece of film that starts
//   at any moment looks the same as one that ran from the beginning, and feet that stand cannot slide.
// GAITS. Walk in lateral sequence, trot, gallop and bound; offsets and duty factors after Hildebrand 1976 and 1989. Stride grows with speed over the root of g h (Alexander and Jayes 1983).
// NEW HERE: soles that lie flat (bears, otters), standing upright with free arms, sitting, shaking the coat, bigger heads for the young, wet fur, and a water line on the body.
// BONES: all rest unrotated in the modelling pose, p' = s rot(q, p) + t, two texels each, one row per animal on show.
import { water } from './life-kit.js';
import { PEL, LOIN, CH, NK1, NK2, HEAD, JAW, EARL, FL, HL, TAIL, TW, PI, cl, sm, mix, wrap } from './life-body.js';

const G = 9.81, DT = 1 / 60, TAU = 2 * PI;
// small vector algebra through typed registers. O: point in and out, R: yaw, pitch, roll, Q: corners of a leg, T: quaternions
const O = new Float64Array(3), R = new Float64Array(3), Q = new Float64Array(12), T = new Float32Array(16);
function rot(q, k) { const x = O[0], y = O[1], z = O[2], a = q[k], b = q[k + 1], c = q[k + 2], w = q[k + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); O[0] = x + w * tx + b * tz - c * ty; O[1] = y + w * ty + c * tx - a * tz; O[2] = z + w * tz + a * ty - b * tx; }
function qyp(o, k) { const y = R[0] * .5, p = -R[1] * .5, a = -R[2] * .5, cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), ca = Math.cos(a), sa = Math.sin(a), x0 = cy * sp, y0 = sy * cp, z0 = -sy * sp, w0 = cy * cp; o[k] = x0 * ca + y0 * sa; o[k + 1] = y0 * ca - x0 * sa; o[k + 2] = z0 * ca + w0 * sa; o[k + 3] = w0 * ca - z0 * sa; }
function mul(o, k, p, i, q, j) { const a = p[i], b = p[i + 1], c = p[i + 2], d = p[i + 3], e = q[j], f = q[j + 1], g = q[j + 2], h = q[j + 3]; o[k] = d * e + a * h + b * g - c * f; o[k + 1] = d * f - a * g + b * h + c * e; o[k + 2] = d * g + a * f - b * e + c * h; o[k + 3] = d * h - a * e - b * f - c * g; }
function half(o, k, i, j) { const s = o[i] * o[j] + o[i + 1] * o[j + 1] + o[i + 2] * o[j + 2] + o[i + 3] * o[j + 3] < 0 ? -1 : 1, a = o[i] + o[j] * s, b = o[i + 1] + o[j + 1] * s, c = o[i + 2] + o[j + 2] * s, d = o[i + 3] + o[j + 3] * s, l = 1 / Math.sqrt(a * a + b * b + c * c + d * d); o[k] = a * l; o[k + 1] = b * l; o[k + 2] = c * l; o[k + 3] = d * l; }

// off = moment in the stride when each foot lands (left fore, right fore, left hind, right hind); reach = way of the body over a standing foot in leg lengths;
// flex = how much the back bends; lift = height of a passing foot, in h; ext = [start, end] of the long flight
const GAIT = {
  walk: { off: [.25, .75, 0, .5], duty: .64, reach: 9, flex: 0, lift: [.10, .09], bob: .012 },
  roll: { off: [.19, .69, 0, .5], duty: .67, reach: 9, flex: 0, lift: [.105, .065], bob: .012 }, // the bear's walk: fore foot soon after the hind foot of the same side, nearly an amble (lateral couplets, Hildebrand 1976)
  trot: { off: [.5, 1, 0, .5], duty: .42, reach: 1.5, flex: .03, lift: [.20, .16], bob: .03 },
  run: { off: [.42, .53, 0, .10], duty: .30, reach: 1.55, flex: 1, lift: [.38, .20], bob: .052 },
  hoof: { off: [.50, .38, .10, 0], duty: .30, reach: 1.45, flex: .45, lift: [.44, .20], bob: .058 },
  bound: { off: [.58, .66, 0, .05], duty: .24, reach: 1.6, flex: 1.15, lift: [.40, .20], bob: .10 }
};
const smoothen = (a, w, n = 2) => { const N = a.length, b = new Float32Array(N); for (let p = 0; p < n; p++) { for (let i = 0; i < N; i++) { let s = 0; for (let k = -w; k <= w; k++) s += a[cl(i + k, 0, N - 1)]; b[i] = s / (2 * w + 1); } a.set(b); } return a; };

// o = { S, scale, t0, t1, path(t, o2), yaw0, gait ('run', 'hoof', 'bound': what it does when fast), long (stride factor), sink (m), hops [[t, T, H, pitch]], rear [[t, T, angle]],
//   (rear: seconds of start, seconds, angle, seconds to rise)  arms(t, side, o5) -> place of a forepaw in the modelling pose of the chest, weight, pitch of the paw; da(t), db(t) metres chest and hips are lifted;
//   shake(t) roll; hs size of the head; wetUp metres of wet coat over the water, wetAt(t) the same by time; pitch(t), crouch(t) 0..1, look(t, o4) -> x y z weight, neck (lift of the neck, rad), neckAt(t), jaw(t), tint [r, g, b], horn (0..1), seed, tail }
export class Actor {
  constructor(o) { Object.assign(this, { scale: 1, long: 1, sink: .05, hops: [], rear: [], tint: [1, 1, 1], horn: 1, seed: 0, neck: 0, tail: 0, yaw0: 0, headed_: 1, hs: 1, wetUp: .22, st1: 1, turn: 1.5 }, o); this.P = [0, 0]; this.L4 = [0, 0, 0, 0]; this.nose = new Float32Array(3); this.head = new Float32Array(3); this.steps = []; }
  make(H) {
    const S = this.S, s = this.scale, T0 = this.T0 = this.t0 - 1.6, N = this.N = Math.ceil((this.t1 + .6 - T0) / DT) + 1, X = this.X = new Float32Array(N), Z = this.Z = new Float32Array(N), L = this.L = new Float32Array(N), V = this.V = new Float32Array(N), P = this.P, h = this.h = S.A[1] * s, LB = this.LB = S.LB * s; this.H = H;
    for (let i = 0; i < N; i++) { this.path(T0 + i * DT, P); X[i] = P[0]; Z[i] = P[1]; if (i) L[i] = L[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]); }
    for (let i = 0; i < N; i++) { const a = Math.max(0, i - 3), b = Math.min(N - 1, i + 3); V[i] = (L[b] - L[a]) / ((b - a) * DT); } smoothen(V, 6);
    this.sy = Math.sin(this.yaw0); this.cy = Math.cos(this.yaw0);
    // the gait at every moment
    const g0 = S.heavy ? GAIT.roll : GAIT.walk, g1 = GAIT.trot, g2 = GAIT[this.gait || (S.hoof ? 'hoof' : 'run')], F = this.F = new Float32Array(N), off = this.off = [0, 1, 2, 3].map(() => new Float32Array(N)), duty = new Float32Array(N), leg = S.front[1][1] * s, tb = this.wt = new Float32Array(N), run = this.run = new Float32Array(N), hz = this.hz = new Float32Array(N);
    let ph = this.ph0 ?? (this.seed * .377) % 1; for (let i = 0; i < N; i++) {
      const v = V[i], q = v / Math.sqrt(G * h), a = sm(.75, 1.15, q), b = this.gallop ? sm(.2, .6, q) : sm(1.9, 2.6, q), st = h * (S.st || 1) * this.st1 * (.8 + q) * mix(1, this.long, b), f = v < .06 ? 0 : v / st; hz[i] = f; run[i] = b; tb[i] = sm(.05, .5, q); ph += f * DT; F[i] = ph; duty[i] = mix(mix(g0.duty, g1.duty, a), Math.min(g2.duty, g2.reach * leg / st), b); for (let k = 0; k < 4; k++) off[k][i] = mix(mix(g0.off[k], g1.off[k], a), g2.off[k], b);
    }
    // long leaps: after one the stride starts afresh with the hind feet
    const hops = this.hops.map((p) => ({ t: p[0], T: p[1], H: p[2], k: p[3] ?? .30, a: p[0] - .20, b: p[0] + p[1] + .13 })); this.hp = hops;
    // at speed a leap is one long flight inside the gallop: it begins when the last hind foot pushes off (the moment is moved to the nearest such push) and ends on the forefeet
    for (const p of hops) { const i0 = cl(Math.round((p.t - T0) / DT), 0, N - 1); p.fast = V[i0] > 4 && run[i0] > .5; if (!p.fast) continue; const n = Math.round(p.T / DT), lo = (i) => g2.off[3] + duty[i], fr = Math.min(g2.off[0], g2.off[1]); let best = i0, bd = 1e9;
      for (let i = Math.max(1, i0 - 40); i < Math.min(N - n - 2, i0 + 40); i++) { const a = F[i - 1] - lo(i), b = F[i] - lo(i); if (Math.floor(b) > Math.floor(a) && Math.abs(i - i0) < bd) { bd = Math.abs(i - i0); best = i; } }
      const i1 = best, i2 = Math.min(N - 1, i1 + n), f0 = F[i1], f1 = Math.max(f0 + .002, Math.floor(f0 - lo(i1) + 1e-6) + fr + .004), old = F[i2]; for (let i = i1; i <= i2; i++) F[i] = f0 + (f1 - f0) * (i - i1) / n; for (let i = i2 + 1; i < N; i++) F[i] += f1 - old; p.t = T0 + i1 * DT; p.T = n * DT; }
    for (const p of hops) { if (p.fast) continue; const i = Math.round((p.b - T0) / DT); if (i > 0 && i < N) { const d = Math.ceil(F[i]) - F[i] + 1e-4; for (let k = i; k < N; k++) F[k] += d; } }
    const forced = (l, t) => { for (const p of hops) { if (p.fast) { if (t > p.t - .03 && t < p.t + p.T - .001 && l < 2) return 0; if (t > p.t + .001 && t < p.t + p.T + .05 && l > 1) return 0; continue; } if (t > p.a - .12 && t < p.b + .06) { if (l < 2) return t < p.t - .13 - .03 * l ? 1 : t < p.t + p.T - .02 * l ? 0 : t < p.t + p.T + .11 ? 1 : 2; return t < p.t + .02 * (l - 2) ? 1 : t < p.b - .03 * (l - 2) ? 0 : 1; } } for (const p of this.rear) if (t > p[0] && t < p[0] + p[1]) return l < 2 ? 0 : 1; return 2; };
    // the footfalls
    this.st = []; const D2 = [0, 0, 0];
    for (let l = 0; l < 4; l++) {
      const E = []; let on = true, from = T0 - 5, settle = 1e9; const O1 = off[l]; let last = F[0] - O1[0], fr = last - Math.floor(last); if (V[0] > .2 && fr > duty[0]) { on = false; from = 0; }
      const land = (t) => { on = true; from = t; settle = 1e9; }, lift = (t) => { on = false; E.push([from, t]); };
      for (let i = 1; i < N; i++) {
        const t = T0 + i * DT, x = F[i] - O1[i], f = x - Math.floor(x), was = last - Math.floor(last), m = forced(l, t), step = Math.floor(x) > Math.floor(last); last = x;
        if (m == 0) { if (on) lift(t); } else if (m == 1) { if (!on) land(t); }
        else if (V[i] < .12) { if (!on) { if (settle > 1e8) settle = t + .16 + .05 * l; if (t > settle) land(t); } }
        else if (on) { if (f > duty[i] && !(step && f < .5)) lift(t); } else if (step || (f < duty[i] && was < duty[i])) land(t);
      }
      E.push(on ? [from, 1e6] : [1e5, 1e6]);
      const SL = E.map(([a, b]) => { const tm = b > 1e5 && a > -1e5 ? Math.min(a + .12, this.t1) : a < T0 ? Math.max(T0, b - .1) : (a + b) / 2; this.foot(l, tm, D2); return [a, b, D2[0], D2[1], D2[2], this.yaw]; }); this.st.push(SL);
      for (const e of SL) if (e[0] > T0 && e[0] < 1e4) this.steps.push([e[0], e[2], e[3], e[4], l, this.V[this.ix(e[0])], e[5], 0, l]);
      for (const e of SL) if (e[1] > T0 && e[1] < 1e4 && this.V[this.ix(e[1])] > 3) this.steps.push([e[1], e[2], e[3], e[4], l, this.V[this.ix(e[1])], e[5], 1, l]);
    }
    this.steps.sort((a, b) => a[0] - b[0]);
    // heights of chest and hips
    const yA = this.yA = new Float32Array(N), yB = this.yB = new Float32Array(N), sA = this.sA = new Float32Array(N), sB = this.sB = new Float32Array(N), hop = this.hop = new Float32Array(N), kick = this.kick = new Float32Array(N), rr = this.rr = new Float32Array(N), P2 = [0, 0];
    const lev = (l) => { let y = 0; for (const e of [-.45, -.15, .15, .45]) { this.along(l + e * h * 1.3, P2); y += H(P2[0], P2[1]) * .25; } return y - this.sink * .8; };
    for (let i = 0; i < N; i++) { sA[i] = lev(L[i]); sB[i] = lev(L[i] - LB); }
    const at = (a, t) => a[this.ix(t)];
    for (const p of hops) { const a0 = at(sA, p.t), a1 = at(sA, p.t + p.T), b0 = at(sB, p.t), b1 = at(sB, p.t + p.T); for (let i = this.ix(p.t); i <= this.ix(p.t + p.T); i++) { const u = (T0 + i * DT - p.t) / p.T; hop[i] = sm(0, .12, u) * sm(1, .88, u); if (this.over) { sA[i] = mix(a0, a1, u) + this.over(u); sB[i] = mix(b0, b1, u) + this.over(u); } else { sA[i] = Math.max(sA[i], mix(a0, a1, u)); sB[i] = Math.max(sB[i], mix(b0, b1, u)); } } } smoothen(sA, 3); smoothen(sB, 3);
    for (let i = 0; i < N; i++) {
      const t = T0 + i * DT, w = tb[i], b = run[i], f = F[i] * TAU, st = 1 - hop[i], free = b * st * w, a1 = mix(mix(g0.bob, g1.bob, sm(.75, 1.15, V[i] / Math.sqrt(G * h))), g2.bob, b) * h * w * st, cr = this.crouch ? this.crouch(t) : 0; let air = 0;
      if (free > .01) { const e0 = g2.off[3] + duty[i], e1 = Math.min(g2.off[0], g2.off[1]), T1 = Math.max(0, e1 - e0) / Math.max(hz[i], .5), x = F[i] - Math.floor(F[i]), u = (x - e0) / (e1 - e0); if (u > 0 && u < 1) air = G * T1 * T1 / 8 * 1.25 * Math.pow(4 * u * (1 - u), 1.25); }
      const m2 = (g2.off[0] + g2.off[1]) / 2 + duty[i] / 2, m1 = g2.off[3] / 2 + (g2.off[2] / 2) + duty[i] / 2;
      yA[i] = S.A[1] * s - .02 * h * w - a1 * (b > .5 ? Math.cos(f - m2 * TAU) : Math.cos(2 * f - .5 * TAU)) + air - cr * .24 * h; yB[i] = S.B[1] * s - .02 * h * w - a1 * (b > .5 ? Math.cos(f - m1 * TAU) * .62 : Math.cos(2 * f)) + air - cr * .16 * h;
      let pit = this.pitch ? this.pitch(t) : 0, drop = 0;
      for (const p of hops) { const u = (t - p.t) / p.T; if (u > 0 && u < 1) { const a = p.H * 4 * u * (1 - u); yA[i] += a; yB[i] += a; pit += p.k * Math.cos(PI * u); } drop += (p.fast ? .35 : 1) * .20 * h * sm(-.42, -.18, t - p.t) * sm(.02, -.12, t - p.t) + .16 * h * sm(-.02, .08, t - p.t - p.T) * sm(.36, .10, t - p.t - p.T); if (u <= 0) pit += p.k * sm(-.22, 0, t - p.t); if (u >= 1) pit -= p.k * sm(.30, 0, t - p.t - p.T); }
      for (const p of this.rear) { const u = (t - p[0]) / p[1]; if (u > -.1 && u < 1.1) { const r = p[3] || .9, a = p[2] * (S.heavy ? 1.08 : 1) * sm(-.05, r, t - p[0]) * sm(p[1] + .05, p[1] - r * .8, t - p[0]); yA[i] += Math.sin(a) * LB; yB[i] += (S.plant ? .06 : -.03) * h * a; rr[i] = Math.max(rr[i], sm(0, .5, a)); hop[i] = Math.max(hop[i], sm(0, .2, a)); } }
      if (this.da) yA[i] += this.da(t); if (this.db) yB[i] += this.db(t); kick[i] = pit; yA[i] += Math.sin(pit) * LB * .5 - drop; yB[i] -= Math.sin(pit) * LB * .5 + drop * (pit > 0 ? 1.1 : .8);
    }
    smoothen(yA, 2); smoothen(yB, 2);
    // the body comes down where a standing leg would be too short
    for (const [Y, SS, l0, root, max] of [[yA, sA, 0, S.front[1], (S.lf0 + S.lf1 + (S.front[3][1] - S.front[5][1]) * 1.02) * s * .985], [yB, sB, 2, S.hind[0], (S.lh0 + S.lh1 + S.hind[2][1] * 1.04) * s * .985]]) {
      const c = new Float32Array(N), dr = new Float32Array(N), rise = (root[1] - (l0 ? S.B : S.A)[1]) * s;
      for (let l = l0; l < l0 + 2; l++) for (const e of this.st[l]) for (let i = this.ix(Math.max(e[0], T0)); i <= this.ix(Math.min(e[1], this.t1 + .5)); i++) { this.root(l, i); const d = Math.hypot(O[0] - e[2], O[2] - e[4]), top = e[3] + Math.sqrt(Math.max(max * max - d * d, max * max * .2)); c[i] = Math.max(c[i], Y[i] + SS[i] + rise - top); }
      for (let i = 0; i < N; i++) for (let k = -4; k < 5; k++) dr[i] = Math.max(dr[i], c[cl(i + k, 0, N - 1)] || 0); smoothen(dr, 4); for (let i = 0; i < N; i++) Y[i] -= Math.min(dr[i], .34 * h);
    }
  }
  ix(t) { return cl(Math.round((t - this.T0) / DT), 0, this.N - 1); }
  rd(A) { return A[this.i0] + (A[this.i1] - A[this.i0]) * this.fx; }
  seat(t) { const f = cl((t - this.T0) / DT, 0, this.N - 1.001); this.i0 = f | 0; this.i1 = this.i0 + 1; this.fx = f - this.i0; }
  along(l, o) { // the point of the way after l metres; before its start it is a straight line
    const L = this.L, X = this.X, Z = this.Z, n = this.N; if (l <= L[0]) { o[0] = X[0] + this.sy * (l - L[0]); o[1] = Z[0] + this.cy * (l - L[0]); return; }
    if (l >= L[n - 1]) { const e = l - L[n - 1], k = Math.max(0, this.ix(this.t1) - 30), d = Math.max(L[n - 1] - L[k], 1e-3), still = L[n - 1] - L[k] < .01; o[0] = X[n - 1] + (still ? 0 : (X[n - 1] - X[k]) / d * e); o[1] = Z[n - 1] + (still ? 0 : (Z[n - 1] - Z[k]) / d * e); return; }
    let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= l) a = m; else b = m; } const f = (l - L[a]) / Math.max(L[b] - L[a], 1e-6); o[0] = mix(X[a], X[b], f); o[1] = mix(Z[a], Z[b], f);
  }
  frame(l) { // chest at l metres, hips behind it on the same way: x, z, yaw, px, pz, yp
    const P = this.P, LB = this.LB; this.along(l, P); const x = this.x = P[0], z = this.z = P[1]; this.along(l - LB * .8, P); let dx = x - P[0], dz = z - P[1]; this.yaw = Math.atan2(dx, dz); this.along(l - LB * 1.5, P); dx = x - P[0]; dz = z - P[1]; const k = 1 / Math.max(Math.hypot(dx, dz), 1e-6); this.yp = Math.atan2(dx, dz); this.dx = dx * k; this.dz = dz * k; this.px = x - dx * k * LB; this.pz = z - dz * k * LB;
  }
  neutral(l, o) { const S = this.S, s = this.s0 || this.scale, fr = l < 2, c = fr ? S.front[5] : S.hind[4], g = fr ? S.A : S.B, yaw = fr ? this.yaw : this.yp, sy = Math.sin(yaw), cy = Math.cos(yaw), wide = mix(S.heavy ? .80 : .92, .55, this.nr || 0) * (this.wd || 1), side = (l & 1 ? 1 : -1) * c[0] * wide * s, f = (c[2] - g[2]) * s + (this.nr || 0) * (fr ? .02 : .13) * this.h; o[0] = (fr ? this.x : this.px) + cy * side + sy * f; o[2] = (fr ? this.z : this.pz) - sy * side + cy * f; }
  foot(l, t, o) { this.wd = 1; if (l > 1 && this.rear.length) this.wd = 1.35; this.seat(t); this.nr = this.rd(this.run); this.frame(this.rd(this.L)); this.neutral(l, o); this.wd = 1; o[1] = this.H(o[0], o[2]) - this.sink; }
  root(l, i) { this.frame(this.L[i]); const S = this.S, s = this.scale, fr = l < 2, p = fr ? S.front[1] : S.hind[0], g = fr ? S.A : S.B, yaw = fr ? this.yaw : this.yp, sd = (l & 1 ? 1 : -1) * p[0] * s, f = (p[2] - g[2]) * s; O[0] = (fr ? this.x : this.px) + Math.cos(yaw) * sd + Math.sin(yaw) * f; O[2] = (fr ? this.z : this.pz) - Math.sin(yaw) * sd + Math.cos(yaw) * f; }

  // ---- everything about time t into the row D
  pose(t, D) {
    const S = this.S, s = this.scale, h = this.h, LB = this.LB; this.D = D; this.seat(t); const ph = this.rd(this.F) * TAU, w = this.rd(this.wt), run = this.nr = this.rd(this.run), hop = this.hopW = this.rd(this.hop), v = this.v = this.rd(this.V); this.frame(this.rd(this.L)); const sA = this.rd(this.sA), sB = this.rd(this.sB), br = Math.sin(t * 2.6 + this.seed) * .003 * s;
    const yA = this.ya = sA + this.rd(this.yA) + br, yB = this.yb = sB + this.rd(this.yB) + br, dy = cl(yA - yB, -LB * .93, LB * .93), hl = Math.sqrt(LB * LB - dy * dy); { const b = (LB - hl) * this.rd(this.rr); this.x -= this.dx * b; this.z -= this.dz * b; } this.px = this.x - this.dx * hl; this.pz = this.z - this.dz * hl; const el = this.el = Math.atan2(dy, hl), g = GAIT[this.gait || (S.hoof ? 'hoof' : 'run')], k = run * w * (1 - hop);
    const shk = this.shake ? this.shake(t) : 0; this.shk = shk; this.liftA = Math.max(0, yA - sA - S.A[1] * s); this.liftB = Math.max(0, yB - sB - S.B[1] * s);
    // the back: gathered while the hind feet reach forward, stretched in the long flight
    let fl = (S.flex ?? (S.hoof ? .24 : S.id ? .33 : .40)) * g.flex * k * (Math.cos(ph - .93 * TAU) - .15); for (const p of this.hp) { const u = (t - p.t) / p.T; if (u > -.6 && u < 1.6) fl += (.34 * sm(-.5, -.25, u) * sm(.02, -.2, u) - .30 * sm(-.05, .2, u) * sm(.75, .4, u) + .32 * sm(.55, .95, u) * sm(1.5, 1.05, u)) * (S.hoof ? .6 : 1); }
    const wk = w * (1 - run) * (1 - hop), pA = ph - .24 * TAU, hv = S.heavy || 0; if (hv) { const a = .030 * s * Math.sin(ph - .02 * TAU) * wk, b = .026 * s * Math.sin(ph + .17 * TAU) * wk; this.x += Math.cos(this.yaw) * a; this.z -= Math.sin(this.yaw) * a; this.px += Math.cos(this.yp) * b; this.pz -= Math.sin(this.yp) * b; } R[0] = this.yaw + .035 * Math.sin(ph + .6) * wk; R[1] = el - fl * .55 - (this.crouch ? this.crouch(t) * .10 : 0); R[2] = (.04 + .03 * hv) * Math.sin(pA) * wk + .05 * Math.sin(ph) * k + shk; qyp(D, CH * 8); O[0] = this.x; O[1] = yA; O[2] = this.z; this.pin(CH, S.A, 1);
    R[0] = this.yp - (.05 + .03 * hv) * Math.sin(ph) * wk; R[1] = el + fl * .85; R[2] = (.05 + .02 * hv) * Math.sin(ph) * wk + .05 * Math.sin(ph + 1) * k - shk * .7; qyp(D, PEL * 8); O[0] = this.px; O[1] = yB; O[2] = this.pz; this.pin(PEL, S.B, 1);
    half(D, LOIN * 8, PEL * 8, CH * 8); this.at(PEL, S.ax.joints[1], 1); const x = O[0], y = O[1], z = O[2]; this.at(CH, S.ax.joints[2], 1); O[0] = (O[0] + x) * .5; O[1] = (O[1] + y) * .5 + Math.max(fl, 0) * .05 * h; O[2] = (O[2] + z) * .5; this.pin(LOIN, S.loin, 1);
    this.headed(t, ph, k, wk); this.tailed(t, ph, k, wk); for (let i = 0; i < 4; i++) this.leg(i, t);
    const b = 70 * 4; D[b] = this.wl = water(this.x, this.z); D[b + 1] = this.wetAt ? this.wetAt(t) : this.wl + this.wetUp; D[b + 2] = Math.max(.12, this.blink(t)); D[b + 3] = this.seed; D[b + 4] = this.tint[0]; D[b + 5] = this.tint[1]; D[b + 6] = this.tint[2]; D[b + 7] = this.horn;
  }
  blink(t) { const u = (t + this.seed * 3.1) % 2.9; return u < .16 ? Math.sin(PI * u / .16) : 0; }
  headed(t, ph, k, wk) {
    const S = this.S, D = this.D, J = S.ax.joints, w0 = this.rd(this.wt), q = this.L4, lw = this.look ? (this.look(t, q), cl(q[3], 0, 1)) : 0, base = this.neck + (this.neckAt ? this.neckAt(t) : 0) + (S.neck0 || 0) * Math.max(k, this.hopW * (1 - this.rd(this.rr))); const hg = (S.hang || 0) * (.4 + .6 * w0) * (1 - this.rd(this.rr)); let yl = .05 * Math.sin(t * .9 + this.seed) + (S.heavy || 0) * .06 * wk * Math.sin(ph - .3), pl = S.tilt * .4 - hg * 1.7 + (this.neckAt ? this.neckAt(t) * .6 : 0) + this.el * .55;
    if (lw > 0) { this.at(CH, J[3], 1); const dx = q[0] - O[0], dy = q[1] - O[1] - (J[5][1] - J[3][1]) * this.scale, dz = q[2] - O[2]; yl = mix(yl, cl(wrap(Math.atan2(dx, dz) - this.yaw), -(this.turn || 1.5), this.turn || 1.5), lw); pl = mix(pl, cl(Math.atan2(dy, Math.hypot(dx, dz)), -1.15, .8) + S.tilt * .6, lw); }
    const nod = (.02 + .025 * (S.heavy || 0)) * wk * Math.cos(ph * 2 + 1) + .07 * k * Math.cos(ph - .45 * TAU), np = base - hg * (1 - lw * .6) + this.el * .35 + nod, up = this.hopW;
    R[0] = this.yaw + yl * .28; R[1] = mix(this.el, np, .55); R[2] = 0; qyp(D, NK1 * 8); this.at(CH, J[3], 1); this.pin(NK1, J[3], 1); R[0] = this.yaw + yl * .62; R[1] = np; qyp(D, NK2 * 8); this.at(NK1, J[4], 1); this.pin(NK2, J[4], 1);
    R[0] = this.yaw + yl; R[1] = pl - nod * .6 + up * .04; R[2] = (this.tiltAt ? this.tiltAt(t) : 0) - this.shk * 1.5; qyp(D, HEAD * 8); this.at(NK2, J[5], 1); const s0 = this.scale; this.scale = s0 * this.hs; this.pin(HEAD, J[5], 1); this.hy = R[0]; this.hq = R[1];
    R[0] = R[2] = 0; R[1] = -(this.jaw ? this.jaw(t) : k * (S.hoof ? .03 : S.mouth ? .06 : .14)); qyp(T, 0); mul(D, JAW * 8, D, HEAD * 8, T, 0); this.at(HEAD, S.jaw, 1); this.pin(JAW, S.jaw, 1);
    const back = k * .55 + up * .4; for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1, b = EARL + i, fk = Math.max(0, Math.sin(t * 1.3 + this.seed * 5 + i * 2) - .9) * 5; R[0] = sd * (-.55 * back + .35 * fk); R[1] = back * .75 + .06 * Math.sin(ph) * k; qyp(T, 0); mul(D, b * 8, D, HEAD * 8, T, 0); this.at(HEAD, S.earJ, sd); this.pin(b, S.earJ, sd); }
    this.at(HEAD, S.muz, 1); this.nose[0] = O[0]; this.nose[1] = O[1]; this.nose[2] = O[2]; this.at(HEAD, J[5], 1); this.head[0] = O[0]; this.head[1] = O[1]; this.head[2] = O[2]; this.scale = s0;
  }
  tailed(t, ph, k, wk) { // a wave runs down it; each joint points where the body pointed a little earlier
    const S = this.S, D = this.D, s = this.scale, len = S.tail.d * s, id = S.id, long = !S.hoof; this.at(PEL, S.tj[0], 1); const tp = id == 5 ? TP : id < 2 ? TB : TQ, L0 = this.rd(this.L), P = this.P, x1 = this.dx, z1 = this.dz, sw = this.tail; R[2] = 0; let y0 = this.yp;
    for (let i = 0; i < 8; i++) {
      let up = this.yp, pit; if (long) { // where the hips went .04 s per joint ago
        const l = L0 - this.LB - Math.max(this.v, 1) * (id < 2 ? 0 : .035) * i; this.along(l, P); const ax = P[0], az = P[1]; this.along(l - .5, P); if (Math.abs(ax - P[0]) + Math.abs(az - P[1]) > .05) up = y0 + wrap(Math.atan2(ax - P[0], az - P[1]) - y0) * .8; up += (sw * (.10 + .055 * i) * Math.sin(t * 1.55 - i * .62) + .05 * Math.sin(ph - i * .55) * wk + .10 * Math.sin(ph * .5 - i * .45 + this.seed) * k);
        pit = mix(tp[i], id == 5 ? -.02 : -.12, Math.max(k, this.hopW * .8)) + (id == 5 ? .12 : .20) * Math.sin(ph - i * .55 - 1.2) * k + this.el * .5 * (1 - i / 8); for (const p of this.hp) { const u = (t - p.t) / p.T; if (u > -.2 && u < 1.4) pit += .55 * Math.sin((u - i * .07) * PI * 1.3) * sm(-.2, .1, u) * sm(1.4, 1, u); }
        const x = O[0], y = O[1], z = O[2], sn = cl((this.H(x - Math.sin(up) * len, z - Math.cos(up) * len) + .05 * s - y) / len, -.98, .9); if (Math.sin(pit) < sn) pit = Math.asin(sn); O[0] = x; O[1] = y; O[2] = z; }
      else pit = mix(-1.0 + .25 * Math.max(0, Math.sin(t * 9 + this.seed) - .6), .85, Math.max(k, this.hopW)) + this.el; // the flap: up in flight
      R[0] = up; R[1] = -pit; qyp(D, (TAIL + i) * 8); this.pin(TAIL + i, S.tj[i], 1); this.at(TAIL + i, S.tj[i + 1], 1); }
  }
  pin(b, p, sd) { const D = this.D, k = b * 8, s = this.scale, x = p[0] * sd, y = p[1], z = p[2], a = D[k], e = D[k + 1], c = D[k + 2], w = D[k + 3], tx = 2 * (e * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - e * x); D[k + 4] = O[0] - (x + w * tx + e * tz - c * ty) * s; D[k + 5] = O[1] - (y + w * ty + c * tx - a * tz) * s; D[k + 6] = O[2] - (z + w * tz + a * ty - e * tx) * s; D[k + 7] = s; }
  at(b, p, sd) { const D = this.D, k = b * 8, s = this.scale, x = p[0] * sd, y = p[1], z = p[2], a = D[k], e = D[k + 1], c = D[k + 2], w = D[k + 3], tx = 2 * (e * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - e * x); O[0] = (x + w * tx + e * tz - c * ty) * s + D[k + 4]; O[1] = (y + w * ty + c * tx - a * tz) * s + D[k + 5]; O[2] = (z + w * tz + a * ty - e * tx) * s + D[k + 6]; }
  leg(i, t) {
    const S = this.S, D = this.D, s = this.scale, h = this.h, fr = i < 2, sd = i & 1 ? 1 : -1, c = fr ? S.front : S.hind, b0 = fr ? FL + (i & 1) * 5 : HL + (i & 1) * 4, yaw = fr ? this.yaw : this.yp, hx = Math.sin(yaw), hz = Math.cos(yaw), par = fr ? CH : PEL, E = this.st[i]; let e = 0; while (e < E.length - 1 && t > E[e + 1][0]) e++;
    const A = E[e]; let Fx = A[2], Fy = A[3], Fz = A[4], u = -1, e1 = 0, e2 = 0, fold = 0; const w0 = this.rd(this.wt) * (1 - this.hopW), toe = S.heavy ? sd * (fr ? -.16 : .10) : 0, run = Math.max(this.nr, this.hopW);
    if (t > A[1] && e < E.length - 1 || t < A[0]) { // on its way: the foot is led in the body's own frame, and leaves and meets the ground at the ground's speed
      const B = t < A[0] ? A : E[e + 1], a = t < A[0] ? this.T0 : A[1], b = B[0], D3 = this.D3 || (this.D3 = [0, 0, 0]); u = cl((t - a) / Math.max(b - a, .01), 0, 1); const x0 = t < A[0] ? B[2] - this.sy * this.V[0] * (b - a) : A[2], z0 = t < A[0] ? B[4] - this.cy * this.V[0] * (b - a) : A[4], y0 = A[3];
      const X = this.x, Z = this.z, px = this.px, pz = this.pz, rel = (tt, fx, fz) => { this.seat(tt); this.frame(this.rd(this.L)); this.neutral(i, D3); D3[0] = fx - D3[0]; D3[2] = fz - D3[2]; }, y1 = this.yaw, y2 = this.yp, i0 = this.i0, fx = this.fx;
      const sg = this.nr; rel(a, x0, z0); const ax = D3[0], az = D3[2], va = this.rd(this.V); rel(b, B[2], B[4]); const bx = D3[0], bz = D3[2], vb = this.rd(this.V); this.x = X; this.z = Z; this.px = px; this.pz = pz; this.yaw = y1; this.yp = y2; this.i0 = i0; this.i1 = i0 + 1; this.fx = fx; this.nr = sg; this.neutral(i, D3);
      const lim = h * 1.15, m0 = -Math.min(va * (b - a), lim), m1 = -Math.min(vb * (b - a), lim), u2 = u * u, u3 = u2 * u, a0 = 2 * u3 - 3 * u2 + 1, a1 = u3 - 2 * u2 + u, a2 = 3 * u2 - 2 * u3, a3 = u3 - u2; Fx = D3[0] + ax * a0 + bx * a2 + hx * (m0 * a1 + m1 * a3); Fz = D3[2] + az * a0 + bz * a2 + hz * (m0 * a1 + m1 * a3);
      const L = GAIT[this.nr > .5 ? this.gait || (S.hoof ? 'hoof' : 'run') : this.wt[this.i0] > .9 ? 'trot' : S.heavy ? 'roll' : 'walk'].lift, win = Math.pow(Math.sin(PI * u), .8), up = (fr ? this.liftA : this.liftB) * sm(0, .25, u) * sm(1, .78, u); Fy = mix(y0, B[3], a2) + L[fr ? 0 : 1] * h * mix(1, .95, this.hopW) * win + up; Fy = Math.max(Fy, this.H(Fx, Fz) - this.sink + .3 * L[0] * h * win); if (this.free) Fy = Math.max(Fy, (fr ? this.ya : this.yb) - h * .62 * win - 9 * (1 - this.hopW));
      e1 = Math.sin(PI * Math.pow(u, .62)); e2 = Math.sin(PI * Math.min(1, u * 1.25)); fold = e1 * run; }
    let ap = 0; if (this.arms && (fr || this.tuck)) { const a = this.A5 || (this.A5 = [0, 0, 0, 0, 0]); a[3] = a[4] = 0; this.arms(t, i, a); if (a[3] > 0) { this.at(par, a, sd); Fx = mix(Fx, O[0], a[3]); Fy = mix(Fy, O[1], a[3]); Fz = mix(Fz, O[2], a[3]); ap = a[4] * a[3]; if (a[3] > .5) u = Math.max(u, .5); e1 *= 1 - a[3]; e2 *= 1 - a[3]; } }
    this.wx = Fx; this.wy = Fy; this.wz = Fz; const root = fr ? c[1] : c[0]; this.at(par, root, sd); const fwd = (Fx - O[0]) * hx + (Fz - O[2]) * hz, th = cl(Math.atan2(-fwd, Math.max(O[1] - Fy, .05 * s)), -1.1, 1.1); let o = 0; R[2] = 0;
    if (fr) { R[0] = 0; R[1] = -(S.hoof ? .30 : .40) * th; qyp(T, 0); mul(D, b0 * 8, D, par * 8, T, 0); this.at(par, c[0], sd); O[1] += (.016 + .022 * (S.heavy || 0) * w0) * s * (u < 0 ? 1 : .3 - .9 * (S.heavy || 0) * w0 * e1); this.pin(b0, c[0], sd); this.at(b0, root, sd); o = 1; }
    const rx = O[0], ry = O[1], rz = O[2], j3 = c[o + 2], j4 = c[o + 3], j5 = c[o + 4], bA = b0 + o, slope = cl(this.el, -.6, .6) * (u < 0 ? .8 : .4); Q[0] = rx; Q[1] = ry; Q[2] = rz;
    let al = th * (fr ? .62 : .70) + (fr ? mix(1.15, 1.75, run) * e1 : mix(.55, .95, run) * e1); if (S.plant && !fr && al < 0) al *= .12; al -= ap * .5;
    R[0] = yaw + toe; R[1] = slope - (fr ? 1.0 : .8) * e2 - .4 * fold; R[1] += ap; qyp(D, (bA + 3) * 8); O[0] = (j4[0] - j5[0]) * sd; O[1] = j4[1] - j5[1]; O[2] = j4[2] - j5[2]; rot(D, (bA + 3) * 8); const mx = Q[9] = Fx + O[0] * s, my = Q[10] = Fy + O[1] * s, mz = Q[11] = Fz + O[2] * s;
    const la = (fr ? S.lf0 : S.lh0) * s, lb = (fr ? S.lf1 : S.lh1) * s, dm = (la + lb) * .992, d0 = Math.abs(la - lb) * 1.02 + .10 * la; let dx = 0, dy = 0, dz = 0, d = 0;
    for (let n = 0; n < 3; n++) { // a leg that cannot reach lifts its heel first
      R[1] = slope * .5 - al; qyp(D, (bA + 2) * 8); O[0] = (j3[0] - j4[0]) * sd; O[1] = j3[1] - j4[1]; O[2] = j3[2] - j4[2]; rot(D, (bA + 2) * 8); dx = mx + O[0] * s - rx; dy = my + O[1] * s - ry; dz = mz + O[2] * s - rz; d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d <= dm) break; if (n < 2) al += cl((d - dm) / (.16 * h), 0, .6) * (fwd < 0 ? 1 : -.6); }
    let nd = d; if (d > dm) nd = dm; else if (d < d0) nd = d0; dx /= d; dy /= d; dz /= d;
    if (!fr && u >= 0) { const q = Math.max(0, .66 * (la + lb) - d) * sm(0, .15, u) * sm(1, .85, u); d += q; nd = Math.max(nd, d); Q[9] += dx * q; Q[10] += dy * q; Q[11] += dz * q; Fx += dx * q; Fy += dy * q; Fz += dz * q; } // a thigh never rises over the back
    if (d > dm + .01 * s) { const q = d - dm; Q[9] -= dx * q; Q[10] -= dy * q; Q[11] -= dz * q; Fx -= dx * q; Fy -= dy * q; Fz -= dz * q; } // never pulled apart
    d = nd; Q[6] = rx + dx * d; Q[7] = ry + dy * d; Q[8] = rz + dz * d;
    const q = (la * la - lb * lb + d * d) / (2 * d), H = Math.sqrt(Math.max(la * la - q * q, 0)), out = .16 * sd, pf = fr ? -1 : 1; let ex = hx * pf + hz * out, ey = fr ? 0 : this.tuck && this.A5 && this.A5[3] > .3 ? -1.5 : .15, ez = hz * pf - hx * out; const g = ex * dx + ey * dy + ez * dz; ex -= dx * g; ey -= dy * g; ez -= dz * g; const n = H / Math.sqrt(ex * ex + ey * ey + ez * ez + 1e-9); Q[3] = rx + dx * q + ex * n; Q[4] = ry + dy * q + ey * n; Q[5] = rz + dz * q + ez * n;
    this.aim(bA, par, c[o], c[o + 1], sd, 0); this.aim(bA + 1, par, c[o + 1], j3, sd, 3); this.aim(bA + 2, bA + 2, j3, j4, sd, 6); O[0] = Fx; O[1] = Fy; O[2] = Fz; this.pin(bA + 3, j5, sd); const W = this.W || (this.W = new Float32Array(16)); W[i * 4] = Fx; W[i * 4 + 1] = Fy; W[i * 4 + 2] = Fz; W[i * 4 + 3] = u;
  }
  aim(b, ref, p, q, sd, i) { const D = this.D; for (let k = 0; k < 4; k++) T[4 + k] = D[ref * 8 + k]; O[0] = (q[0] - p[0]) * sd; O[1] = q[1] - p[1]; O[2] = q[2] - p[2]; rot(T, 4);
    const ax = O[0], ay = O[1], az = O[2], bx = Q[i + 3] - Q[i], by = Q[i + 4] - Q[i + 1], bz = Q[i + 5] - Q[i + 2], l = Math.sqrt((ax * ax + ay * ay + az * az) * (bx * bx + by * by + bz * bz)), x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = l + ax * bx + ay * by + az * bz, n = 1 / Math.sqrt(x * x + y * y + z * z + w * w + 1e-12);
    T[0] = x * n; T[1] = y * n; T[2] = z * n; T[3] = w * n; mul(D, b * 8, T, 0, T, 4); O[0] = Q[i]; O[1] = Q[i + 1]; O[2] = Q[i + 2]; this.pin(b, p, sd); }
}
const TP = [-.10, -.14, -.16, -.16, -.14, -.10, -.05, 0], TB = [-.35, -.4, -.45, -.5, -.5, -.5, -.5, -.5], TQ = [-1.15, -1.22, -1.25, -1.2, -1.1, -1.0, -.85, -.7]; // an otter's tail trails, a bear's is a stub, a wolf's hangs

// ---- the skin. K = shells, animals, first row, length of the fur; SHELL 1 draws the fur round it, layer by layer
export const V_SKIN = /*glsl*/`uniform highp sampler2D tB;uniform vec4 K;in vec4 bI,bW;in vec2 iR;
out vec3 P,N,M,G;out vec4 q;out float e,h,wt,mo;flat out vec4 k,ks;
vec3 pp,nn,gg;
vec3 of,oo;
void bone(float b,int r,float w){if(w<=0.)return;int c=int(b)*2;vec4 a=texelFetch(tB,ivec2(c,r),0),t=texelFetch(tB,ivec2(c+1,r),0);pp+=w*(qrot(a,M)*t.w+t.xyz);nn+=w*qrot(a,N);gg+=w*qrot(a,G);oo+=w*t.w*qrot(a,of);}
void main(){
  int id=partId(part),r=int(iR.x+.5);M=position;N=normal;q=part;h=0.;
  // hair lies towards the tail, on the legs towards the feet
  G=id==5?vec3(0.,-1.,-.12):vec3(0.,-.30,-1.);G=nrm(G-N*dot(G,N));
  k=texelFetch(tB,ivec2(70,r),0);ks=texelFetch(tB,ivec2(71,r),0);vec3 S=M;of=vec3(0);
  if(id==4){vec3 b=vec3(position.x<0.?-1.:1.,1,1)*HORN;S=b+(M-b)*ks.w;}
#if SHELL
  h=iR.y;float l=part.w*K.w*h;of=N*l*(1.-.25*h)+(G-vec3(0,.35,0)*h)*l*h*.8;if(id>1&&id<5)S=vec3(0);
#endif
  vec4 w=bW/dot(bW,vec4(1));vec3 m=M;M=S;pp=nn=gg=oo=vec3(0);bone(bI.x,r,w.x);bone(bI.y,r,w.y);bone(bI.z,r,w.z);bone(bI.w,r,w.w);M=m;
  // wet fur lies down in locks
  wt=1.-smoothstep(-.10,.10,pp.y-k.y+(noi(m*2.7+k.w,0.).r-.5)*.24);P=pp+oo*mix(1.,.42,wt);
#if SHELL
  P.y-=wt*l*.80;if(id==6)P=uC.xyz-uF.xyz;
#else
  if(id==6){float a=AGE*(.55+.5*q.y)+q.x+k.w,u=fract(a)*(1.+q.y),f=max(u-.55,0.)/(.55+.5*q.y),y=pp.y-4.9*f*f,s=smoothstep(0.,.4,u)*step(pp.y,k.y)*step(k.x+.01,y)*step(uC.y,1e4);P=vec3(pp.x,y,pp.z)+N*vec3(1,1.+min(f*9.,2.6),1)*(.0052+.0026*fract(q.y*7.))*s;nn=N;}
#endif
 N=nn;G=gg;e=color.r;mo=color.g;gl_Position=proj(P);
}`;
export const F_SKIN = /*glsl*/`uniform sampler2D tPelt;uniform vec4 K;uniform vec4 I;
in vec3 P,N,M,G;in vec4 q;in float e,h,wt,mo;flat in vec4 k,ks;
void main(){
#if SHELL
  if(P.y<k.x+.015&&uC.y>k.x)discard;
#endif
  vec3 V=normalize(eyeP()-P),n=nrm(N),g=nrm(G);float D=distance(P,uC.xyz);int id=partId(q);
  // hair in locks and single: the same place on the skin whatever the layer, so strands stand up through the shells
  vec3 hp=(id==5?M*vec3(1.,.16,1.):M*vec3(1.,1.,.17))*HAIR;if(id!=5)hp=mix(hp,(M+vec3(0,.76,.65)*dot(M,vec3(0,-.76,-.65))*.82)*1.1*HAIR,smoothstep(.35,.65,wt));hp+=k.w*.37;vec4 z=noid(hp,12.,D),y=noid(hp,3.6,D),w4=noid(hp,1.3,D);
  vec4 t=texture(tPelt,q.xy+(id==0||id==5?(z.rg-.5)*.008+(y.rg-.5)*.004:vec2(0)));
  vec3 a=t.rgb*t.rgb*ks.rgb;float gl=0.,fur=1.;gAO=.25+.75*e;gWrap=mix(.10,.34,smoothstep(.08,.45,q.w));
  if(id==1){float r=q.y;a=q.x>.5?mix(EARIN*.35,EARIN,smoothstep(.35,.95,r)):EAROUT;a*=ks.rgb;}
  else if(id==2){ // eye: pupil, iris with a dark ring, lids, and the wet shine that makes it look back
    float r=length(q.xy*vec2(PUPIL,1.)),r1=length(q.xy),b=smoothstep(-.05,.05,q.y-1.+k.z*1.6);vec3 i=I.rgb*(.55+.75*smoothstep(.30,.62,r1))*(.8+.4*noi(vec3(q.xy*.8,.3),0.).r);
    a=mix(mix(vec3(.004),i,smoothstep(.40,.50,r)),vec3(.006),smoothstep(.74,.86,r1));a=mix(a,vec3(.030,.026,.024),b);gl=(1.-b)*.96;fur=0.;gAO=.9;}
  else if(id==3){a=mix(vec3(.13,.105,.08),vec3(.055,.047,.040),smoothstep(.1,.9,q.x))*(.7+.6*z.r);gl=.30;fur=0.;gWrap=.1;gAO=1.;if(M.y>.5){a=q.y>.5?vec3(.62,.56,.43):vec3(.33,.12,.10);gl=.6;gAO=.7;}}
  else if(id==4){a=mix(vec3(.105,.075,.052),vec3(.42,.36,.27),smoothstep(.72,1.,q.x))*(.65+.7*z.r);gl=.25;fur=0.;gWrap=.1;gAO=1.;}
  if(fur>0.){a*=1.+(z.r-.5)*.75+(y.b-.5)*.55+(w4.g-.5)*.35;n=nrm(n+(z.rgb-.5)*.45+(y.rgb-.5)*.60+(w4.rgb-.5)*.35);
    // wet hair: dark, in pointed locks, with the shine of the film of water
    float tip=wt*smoothstep(.46,.72,y.r+.12*(h-.5));a*=mix(vec3(1.),vec3(.88,.83,.78)*(.72+.75*smoothstep(.30,.72,y.r)),wt);a+=tip*(a*.7+.010)*(.4+h);gl=max(gl,wt*(.06+.22*smoothstep(.52,.80,y.r+z.r*.25-.12))*(.45+.55*smoothstep(.08,.45,q.w)));}
  if(id==6){a=vec3(.10,.11,.12);gl=.95;fur=0.;gAO=1.;gWrap=.6;}
  if(mo>.02){float m=smoothstep(.02,.35,mo);a=mix(a,mix(vec3(.030,.016,.014),vec3(.20,.060,.050),smoothstep(.3,.9,mo)),m);gl=mix(gl,.18,m);fur*=1.-m;}
  n=nrm(n+V*max(0.,mix(.12,mix(.55,mix(.12,.46,wt),smoothstep(.08,.45,q.w)),fur)-dot(n,V)));gl*=mix(1.,smoothstep(.10,.60,dot(n,V)),fur); // hair is no mirror along its edge
  // the sheen of combed hair (after Kajiya and Kay 1989), and light caught in the outermost hairs when the sun stands behind
  float s=shadow(P+N*.05),nl=dot(n,L_SUN);gShadow=0.;gSun=s;vec3 H=nrm(L_SUN+V);float d=dot(g,H),sh=pow(max(1.-d*d,0.),14.),nv=max(dot(n,V),0.),rim=mix(.05,1.,smoothstep(.12,.50,q.w))*pow(1.-nv,2.2)*pow(sat(.5-.5*dot(V,L_SUN)),2.);
  vec3 em=sunAt(P)*fur*s*(a*(.16+.10*h)*sh*sat(nl+.25)+wt*(.003+a*.12)*pow(max(1.-d*d,0.),30.)*sat(nl+.3)*smoothstep(.4,.7,z.g)+(a*.55+.045*(1.-.85*wt))*rim*(.35+1.1*h));
  a*=.72+.42*h*fur+.28*(1.-fur);
  // fur has its own wetness: the film of water that shade() lays on things just above the surface is for stones
  vec3 Q=P;if(fur>.5){float tp=abs(P.y-k.x)<.12?topAt(P):k.x;if(P.y>tp)Q.y=max(P.y,tp+.26);}vec3 c=shade(a,Q,n,V,gl,.25*fur*h,em);
#if SHELL
  float st=mix(z.g*.55+y.r*.75-.16,y.r*1.05+w4.g*.35-.24,wt),w=smoothstep(h*.66-.05,h*.66+.12,st)*(1.-.30*h);w=mix(w,.55*(1.-.8*h),smoothstep(.007,.020,pix(D)));o=vec4(c*w,w);
#else
  o=vec4(c,1);
#endif
}`;
export const LOOK = [ // iris, hollow and back of the ear, pupil, how fine the hair is; by S.id
  { I: [.16, .080, .030, 0], inn: 'vec3(.125,.078,.044)', out: 'vec3(.15,.092,.050)', pupil: '1.', hair: '.62' }, { I: [.13, .070, .030, 0], inn: 'vec3(.62,.50,.38)', out: 'vec3(.70,.60,.45)', pupil: '1.', hair: '.68' },
  { I: [.62, .40, .09, 0], inn: 'vec3(.46,.41,.34)', out: 'vec3(.22,.17,.12)', pupil: '1.', hair: '1.' }, null,
  { I: [.045, .026, .016, 0], inn: 'vec3(.45,.40,.34)', out: 'vec3(.17,.13,.095)', pupil: '.6', hair: '1.' }, { I: [.030, .020, .012, 0], inn: 'vec3(.10,.065,.045)', out: 'vec3(.085,.052,.032)', pupil: '1.', hair: '1.5' }];
export { G, TAU };
