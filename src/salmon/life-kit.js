// Tools for the animals of The Salmon Run. Every animal is a pure function of the seconds since arrival: ways are worked out once while loading and kept as
// tables; place, heading, bend, bank and beat are read from them. So nothing slides, and a film that starts in the middle shows the same as one from the start.
// Grown out of surf/life-kit.js (The Wave): keys, Way, face and the exact throw of a leap are the same.
import * as RIDE from './ride.js';
export const { ride, dist, when, speed, mid, ground, water, POOL } = RIDE;
export const surface = RIDE.surface || ((x, z, t) => water(x, z));
export const TAU = Math.PI * 2, GR = 9.81, cl = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const hs = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + 1.7) * 43758.5453; return x - Math.floor(x); };
export const eye = (t, o = [0, 0, 0]) => { ride(t, o); return o; };
// smooth curve through [time, a, b, ...] marks (Catmull-Rom with uneven times, ends held)
export function keys(K) {
  const n = K.length, m = K[0].length, D = K.map((k, i) => k.map((_, c) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(n - 1, i + 1)]; return i && i < n - 1 ? (b[c] - a[c]) / (b[0] - a[0]) : 0; }));
  return (t, o = []) => { if (t <= K[0][0]) { for (let c = 1; c < m; c++) o[c - 1] = K[0][c]; return o; } if (t >= K[n - 1][0]) { for (let c = 1; c < m; c++) o[c - 1] = K[n - 1][c]; return o; }
    let i = 0; while (t > K[i + 1][0]) i++; const T = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / T, v = u * u, w = v * u; for (let c = 1; c < m; c++) o[c - 1] = K[i][c] * (1 - 3 * v + 2 * w) + K[i + 1][c] * (3 * v - 2 * w) + T * (D[i][c] * (w - 2 * v + u) + D[i + 1][c] * (w - v)); return o; };
}
export const key1 = (K) => { const f = keys(K), o = []; return (t) => f(t, o)[0]; };
// 0..1 while one of the spans [from, to, strength] lasts, with soft edges of e seconds
export const pulse = (e, ...S) => (t) => { let b = 0; for (const [a, z, h = 1] of S) b = Math.max(b, h * ease(a - e, a + e, t) * ease(z + e, z - e, t)); return b; };

// ---- ways
export const HZ = 40;
export class Way { // fn(t, o) sampled from a to b; soft = seconds over which corners are evened out
  constructor(a, b, fn, soft = 0) {
    this.a = a; this.b = b; const n = this.n = Math.ceil((b - a) * HZ) + 1, o = [0, 0, 0]; let P = this.P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { fn(a + i / HZ, o); P[i * 3] = o[0]; P[i * 3 + 1] = o[1]; P[i * 3 + 2] = o[2]; }
    const w = Math.round(soft * HZ / 2); if (w) for (let p = 0; p < 2; p++) { const Q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = Math.min(w, i, n - 1 - i); for (let c = 0; c < 3; c++) { let s = 0; for (let k = -r; k <= r; k++) s += P[(i + k) * 3 + c]; Q[i * 3 + c] = s / (2 * r + 1); } } P.set(Q); }
  }
  at(t, o) { const n = this.n, x = cl((t - this.a) * HZ, 0, n - 1.001), i = x | 0, f = x - i, P = this.P, a = Math.max(0, i - 1) * 3, b = i * 3, c = (i + 1) * 3, d = Math.min(n - 1, i + 2) * 3; for (let k = 0; k < 3; k++) { const A = P[a + k], B = P[b + k], C = P[c + k], D = P[d + k]; o[k] = B + .5 * f * (C - A + f * (2 * A - 5 * B + 4 * C - D + f * (3 * (B - C) + D - A))); } return o; }
}
// a way with leaps in it: { t: [out, in], a: [x, y, z], b: [x, y, z], w: seconds to get ready, w2: seconds to settle }. In the air it is an exact throw; before and after, a cubic without a kink
export function leaping(fn, leaps, splash, size = 1) {
  for (const L of leaps) { const [t0, t1] = L.t, T = t1 - t0, A = L.a, B = L.b, V = L.V = [(B[0] - A[0]) / T, (B[1] - A[1]) / T + GR * T / 2, (B[2] - A[2]) / T]; L.V1 = [V[0], V[1] - GR * T, V[2]]; L.w = L.w || .8; L.w2 = L.w2 || 1;
    if (splash) splash.push({ t: t0 - .04, P: A, V, size: size * .55 }, { t: t1 - .03, P: B, V: L.V1, size }); }
  const a = [0, 0, 0], b = [0, 0, 0], join = (p0, v0, p1, v1, T, u, o) => { const v = u * u, w = v * u; for (let k = 0; k < 3; k++) o[k] = p0[k] * (1 - 3 * v + 2 * w) + p1[k] * (3 * v - 2 * w) + T * (v0[k] * (w - 2 * v + u) + v1[k] * (w - v)); }, vel = (t) => { fn(t - .05, a); fn(t + .05, b); return [(b[0] - a[0]) * 10, (b[1] - a[1]) * 10, (b[2] - a[2]) * 10]; };
  return (t, o) => {
    for (const L of leaps) { const [t0, t1] = L.t, A = L.a, B = L.b;
      if (t >= t0 && t <= t1) { const s = t - t0; o[0] = A[0] + L.V[0] * s; o[1] = A[1] + L.V[1] * s - GR / 2 * s * s; o[2] = A[2] + L.V[2] * s; return o; }
      if (t > t0 - L.w && t < t0) { join(fn(t0 - L.w, []), vel(t0 - L.w), A, L.V, L.w, (t - t0 + L.w) / L.w, o); return o; }
      if (t > t1 && t < t1 + L.w2) { join(B, L.V1, fn(t1 + L.w2, []), vel(t1 + L.w2), L.w2, (t - t1) / L.w2, o); return o; } }
    return fn(t, o);
  };
}
// quaternion of a body that looks along f with its back towards u
export function face(q, k, fx, fy, fz, ux, uy, uz) {
  let l = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz + 1e-12); fx *= l; fy *= l; fz *= l; const d = ux * fx + uy * fy + uz * fz; ux -= fx * d; uy -= fy * d; uz -= fz * d; l = 1 / Math.sqrt(ux * ux + uy * uy + uz * uz + 1e-12); ux *= l; uy *= l; uz *= l;
  const xx = uy * fz - uz * fy, xy = uz * fx - ux * fz, xz = ux * fy - uy * fx, t = xx + uy + fz; let x, y, z, w;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (uz - fy) / s; y = (fx - xz) / s; z = (xy - ux) / s; } else if (xx > uy && xx > fz) { const s = Math.sqrt(1 + xx - uy - fz) * 2; w = (uz - fy) / s; x = s / 4; y = (ux + xy) / s; z = (fx + xz) / s; } else if (uy > fz) { const s = Math.sqrt(1 + uy - xx - fz) * 2; w = (fx - xz) / s; x = (ux + xy) / s; y = s / 4; z = (fy + uz) / s; } else { const s = Math.sqrt(1 + fz - xx - uy) * 2; w = (xy - ux) / s; x = (fx + xz) / s; y = (fy + uz) / s; z = s / 4; }
  q[k] = x; q[k + 1] = y; q[k + 2] = z; q[k + 3] = w;
}
// the same with heading and a roll about it (+ leans to the right)
export function headed(q, k, fx, fy, fz, roll) { const l = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz + 1e-12); fx *= l; fy *= l; fz *= l; const h = 1 / Math.sqrt(fx * fx + fz * fz + 1e-8), c = Math.cos(roll), s = Math.sin(roll), rx = fz * h, rz = -fx * h; face(q, k, fx, fy, fz, -fy * fx * h * c + rx * s, c / h, -fy * fz * h * c + rz * s); }

// ---- one swimmer on its way. o: way, L body length, scale, bank, f = beats a second per body length a second, on(t) strength 0..1, spin [[t0, t1, turns]], roll(t), bend(t), aim(t) -> direction
const p0 = [0, 0, 0], p1 = [0, 0, 0], p2 = [0, 0, 0];
export class Swimmer {
  constructor(swarm, i, o) {
    Object.assign(this, { swarm, i, L: 2, scale: 1, bank: .25, on: () => 1, f: 1.3, arch: 1, spin: [], off: i * .37 }, o); this.d = 99; this.x = this.y = this.z = this.v = 0; this.F = [0, 0, 1];
    const w = this.way, n = this.n = w.n, H = this.H = new Float32Array(n); let s = this.off * TAU; for (let k = 0; k < n; k++) { const t = w.a + k / HZ; H[k] = s; s += TAU * Math.max(.25, this.f * this.speed(t) / this.L) / HZ * (.25 + .75 * this.on(t)); }
  }
  speed(t) { this.way.at(t - .1, p0); this.way.at(t + .1, p1); return Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) * 5; }
  hide() { this.swarm.A[this.i * 4 + 3] = 0; this.d = 99; }
  update(t, cam) {
    const w = this.way, { A, Q, C, D } = this.swarm, k = this.i * 4; if (t < w.a || t > w.b) return this.hide(); const h = this.h || .07, e = 1 / (2 * h); w.at(t - h * 2, p0); w.at(t, p1); w.at(t + h * 2, p2); const x = p1[0], y = p1[1], z = p1[2];
    const vx = (p1[0] - p0[0]) * e, vy = (p1[1] - p0[1]) * e, vz = (p1[2] - p0[2]) * e, wx = (p2[0] - p1[0]) * e, wy = (p2[1] - p1[1]) * e, wz = (p2[2] - p1[2]) * e, a = Math.hypot(vx, vy, vz) + 1e-4, b = Math.hypot(wx, wy, wz) + 1e-4; let fx = vx / a + wx / b, fy = vy / a + wy / b, fz = vz / a + wz / b; const l = 1 / (Math.hypot(fx, fy, fz) + 1e-6); fx *= l; fy *= l; fz *= l;
    let sx = (wx / b - vx / a) * e, sy = (wy / b - vy / a) * e, sz = (wz / b - vz / a) * e; if (this.aim) { const r = this.aim(t, fx, fy, fz), m = r[3] ?? 1; fx += (r[0] - fx) * m; fy += (r[1] - fy) * m; fz += (r[2] - fz) * m; const q = 1 / Math.hypot(fx, fy, fz); fx *= q; fy *= q; fz *= q; sx *= 1 - m; sy *= 1 - m; sz *= 1 - m; }
    const hl = 1 / Math.hypot(fx, fz, 1e-5), rx = fz * hl, rz = -fx * hl, turn = sx * rx + sz * rz, lift = sy * Math.hypot(fx, fz) - (sx * fx + sz * fz) * fy; let roll = cl(turn * this.bank * b / GR * 4, -1.1, 1.1) + (this.roll ? this.roll(t) : 0); for (const s of this.spin) roll += TAU * s[2] * ease(s[0], s[1], t);
    headed(Q, k, fx, fy, fz, roll); const q = cl((t - w.a) * HZ, 0, this.n - 1.001), i = q | 0, r = this.L / Math.max(b, this.vmin || 1); this.x = A[k] = x; this.y = A[k + 1] = y; this.z = A[k + 2] = z; A[k + 3] = this.scale * (this.grow ? this.grow(t) : 1); this.v = b; this.F[0] = fx; this.F[1] = fy; this.F[2] = fz; this.rl = roll;
    C[k] = (this.H[i] + (this.H[i + 1] - this.H[i]) * (q - i)) % TAU; C[k + 1] = this.on(t); C[k + 2] = cl(turn * r, -.8, .8); C[k + 3] = cl(lift * r * this.arch, -.7, .7) + (this.bend ? this.bend(t) : 0); this.d = Math.hypot(x - cam[0], y - cam[1], z - cam[2]);
    this.top = surface(x, z, t); if (this.put) this.put(D, k, t); else D[k + 1] = this.top;
  }
  // a point of the body in the world: a to its right, b up, c ahead (metres), without its bend
  world(a, b, c, o) { const q = this.swarm.Q, k = this.i * 4, X = q[k], Y = q[k + 1], Z = q[k + 2], W = q[k + 3], tx = 2 * (Y * c - Z * b), ty = 2 * (Z * a - X * c), tz = 2 * (X * b - Y * a); o[0] = this.x + a + W * tx + Y * tz - Z * ty; o[1] = this.y + b + W * ty + Z * tx - X * tz; o[2] = this.z + c + W * tz + X * ty - Y * tx; return o; }
}
// places near the way, found on the ground as it is: the best z, x within a box that a rule likes most
export function find(z0, z1, x0, x1, score, step = .5) { let b = -1e9, o = [0, 0]; for (let z = z0; z <= z1; z += step) for (let x = x0; x <= x1; x += step) { const s = score(x, z); if (s > b) { b = s; o = [x, z]; } } o.score = b; return o; }
export const depth = (x, z) => water(x, z) - ground(x, z);

// ---- light helpers for animals: what is mirrored at P in the direction R, in the air or in the water
export const GLSL_LIFE = /*glsl*/`
vec3 mirrorOf(vec3 P,vec3 R){return P.y<gTop?waterLight(R)*1.25+sunAt(P)*pow(max(dot(R,wL),0.),14.)*.9:sky(vec3(R.x,abs(R.y)*.9+.02,R.z))*(R.y<0.?.4:1.);}
// what is wet and out of the water: a thin film that shines
float wetness(vec3 P,float dry){return 1.-smoothstep(0.,dry,P.y-gTop);}
`;

// can a ball be seen in the picture of 90 degrees that looks along c (place, forward, right, up)? The film camera asks before each of its faces
export function inFace(c, x, y, z, r) { x -= c[0]; y -= c[1]; z -= c[2]; const f = 1.04 * (x * c[3] + y * c[4] + z * c[5]) + r * 1.45 + .2; return Math.abs(x * c[6] + y * c[7] + z * c[8]) < f && Math.abs(x * c[9] + y * c[10] + z * c[11]) < f; }
// seen in the mirror of calm water: the shader leaves out what is under water there, the meshes are marked
export const mirrored = (fs) => { const i = fs.lastIndexOf('void main(){') + 12; return fs.slice(0, i) + 'if(unseen(P))discard;' + fs.slice(i); }, mark = (s) => { for (const m of s.objects) m.userData.mirror = true; return s; };
