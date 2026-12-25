// Ways for the animals of The Descent, all relative to the skier (ride.js) and functions of time alone.
//   way(K)     four-legged. K = [[t, 'at', s, off] stands there | [t, 'run', dz, off] is dz metres ahead of him, off metres right of the middle | [t, 'stop', off] comes to a halt]
//              returns path(t, [x, z]). Between standing and running it speeds up evenly, so it never slides or jumps.
//   air(K)     birds. K = [[t, dx, dy, dz]]: metres right of, above and ahead of his (evened out) place. returns at(t, [x, y, z])
import { TRUNKS } from './scenery-plan.js';
import { ride, dist, speed, mid, swing, curve, ground, LEN } from './ride.js';
const HZ = 20, PAD = 100, N = (LEN + 10) * HZ, B = [0, 1, 2].map(() => new Float64Array(N + 1)), V = [0, 0, 0];
{ for (let i = 0; i <= N; i++) { const t = (i - PAD) / HZ, u = Math.max(0, Math.min(LEN, t)); ride(u, V); B[0][i] = mid(V[2]) + .55 * swing(V[2]); B[1][i] = V[1]; B[2][i] = V[2] + (t - u) * speed(u); }
  for (const a of B) for (let p = 0; p < 3; p++) { const c = a.slice(); let w = 9; for (let i = w; i <= N - w; i++) { let s = 0; for (let k = -w; k <= w; k++) s += c[i + k]; a[i] = s / (2 * w + 1); } } }
const rd = (a, t) => { const q = Math.max(1, Math.min(N - 2.001, t * HZ + PAD)), i = q | 0, u = q - i, p0 = a[i - 1], p1 = a[i], p2 = a[i + 1], p3 = a[i + 2]; return p1 + .5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); };
export const base = (t, o) => { o[0] = rd(B[0], t); o[1] = rd(B[1], t); o[2] = rd(B[2], t); return o; };
// smooth curve through keys, evened out, so that a bird's bank never jerks
const soft = (K) => { const f = curve(K), t0 = K[0][0] - 2, t1 = K[K.length - 1][0] + 2, n = Math.ceil((t1 - t0) * 10), a = new Float64Array(n + 3); for (let i = 0; i <= n + 2; i++) { let s = 0, w = 0; for (let k = -8; k <= 8; k++) { const q = 9 - Math.abs(k); s += q * f(t0 + (i + k) / 10); w += q; } a[i] = s / w; }
  return (t) => { const q = Math.max(1, Math.min(n - .001, (t - t0) * 10)), i = q | 0, u = q - i, p0 = a[i - 1], p1 = a[i], p2 = a[i + 1], p3 = a[i + 2]; return p1 + .5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); }; };
export const air = (K, floor = 0) => { const f = [1, 2, 3].map((c) => soft(K.map((k) => [k[0], k[c]]))); return (t, o) => { base(t, o); o[0] += f[0](t); o[1] += f[1](t); o[2] += f[2](t); if (floor) { const g = ground(o[0], o[2]) + floor, d = o[1] - g; if (d < 3) o[1] = g + (d > -3 ? (d + 3) * (d + 3) / 12 : 0); } return o; }; };

// tries a few places to stop (and to stand at first) until nothing is in the way
export function way(K, o = {}) {
  const T = []; for (const [i, k] of K.entries()) if (k[1] == 'stop') T.push(i); if (o.free) return plan(K, o); let best = null, bw = -1e9; const p = [0, 0], q0 = [0, 0], q1 = [0, 0];
  // the whole way a little further in or out, whichever is the smoothest run between the trunks
  { let bc = 1e9, bk = K; for (const d of [0, .7, -.7, 1.4, 2.1, 2.8, 3.5]) { const Q = K.map((k) => { k = k.slice(); if (k[1] == 'run') k[3] += Math.sign(k[3]) * d; return k; }), f = plan(Q, o), t0 = K[0][0], t1 = K[K.length - 1][0]; let c = Math.abs(d) * 2.5, w = 9; const L = TRUNKS.filter((q) => q[1] > f.s(t0) - 9 && q[1] < f.s(t1) + 9); for (let t = t0 + .1; t < t1; t += .08) { f(t - .1, q0); f(t, p); f(t + .1, q1); c = Math.max(c, Math.abs(d) * 2.5 + Math.abs(q0[0] + q1[0] - 2 * p[0]) * 100); for (const q of L) { const e = p[1] - q[1]; if (e > -9 && e < 9) w = Math.min(w, Math.hypot(p[0] - q[0], e) - q[2]); } } c += Math.max(0, .45 - w) * 60; if (c < bc) { bc = c; bk = Q; } } K = bk; }
  if (!T.length) return plan(K, o);
  for (const d of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6.5, -6.5]) { const Q = K.map((k) => k.slice()); for (const i of T) Q[i][2] += d; if (!T.length) return plan(K, o); const f = plan(Q, o), from = Q[T[0] - 1][0] - 1, to = Q[T[0]][0], a = f.s(from) - 9, b = f.s(to) + 9, L = TRUNKS.filter((q) => q[1] > a && q[1] < b); let w = 9; for (let t = from; t <= to; t += .06) { f(t, p); for (const q of L) w = Math.min(w, Math.hypot(p[0] - q[0], p[1] - q[1]) - q[2]); } if (w > .55) return f; if (w > bw) { bw = w; best = f; } }
  return best;
}
function plan(K, o) {
  const follow = o.follow ?? .6, n = K.length, s = [], v = [], side = curve(K.map((k) => [k[0], k[1] == 'stop' ? k[2] : k[3]])), off = (t) => side(Math.max(K[0][0], Math.min(K[n - 1][0], t)));
  for (let i = 0; i < n; i++) { const k = K[i]; if (k[1] == 'at') { s.push(k[2]); v.push(0); } else if (k[1] == 'run') { s.push(dist(k[0]) + k[2]); const a = K[i - 1], b = K[i + 1], q = a && a[1] == 'run' ? a : 0, r = b && b[1] == 'run' ? b : 0; v.push(speed(k[0]) + (q && r ? (r[2] - q[2]) / (r[0] - q[0]) : 0)); } else { s.push(s[i - 1] + v[i - 1] * (k[0] - K[i - 1][0]) * .5); v.push(0); } }
  const S = (t) => { if (t <= K[0][0]) return s[0] + v[0] * (t - K[0][0]); if (t >= K[n - 1][0]) return s[n - 1] + v[n - 1] * (t - K[n - 1][0]); let i = 0; while (t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
    if (K[i][1] == 'run' && K[i + 1][1] == 'run') { const a = K[i][2], b = K[i + 1][2], da = v[i] - speed(K[i][0]), db = v[i + 1] - speed(K[i + 1][0]); return dist(t) + a * (2 * u3 - 3 * u2 + 1) + b * (3 * u2 - 2 * u3) + h * (da * (u3 - 2 * u2 + u) + db * (u3 - u2)); }
    return s[i] * (2 * u3 - 3 * u2 + 1) + s[i + 1] * (3 * u2 - 2 * u3) + h * (v[i] * (u3 - 2 * u2 + u) + v[i + 1] * (u3 - u2)); };
  const wob = o.wob || 0, w0 = o.seed || 0, push = [], ta = K[0][0], tb = K[n - 1][0];
  const X = (t, z) => { let x = mid(z) + follow * swing(z) + off(t) + wob * Math.sin(z * .11 + w0 * 9); for (const [tz, p, w] of push) { const u = (z - tz) / w; if (u > -1 && u < 1) x += p * (1 - u * u) * (1 - u * u); } return x; };
  // round trunks and rocks: the side is chosen once, for the moment he comes to it, so a way never jumps. Hard to the outside if in doubt
  if (!o.free) for (let pass = 0; pass < 6; pass++) for (const [x, z, r] of TRUNKS) { if (z < S(ta) - 2 || z > S(tb) + 2) continue; let a = ta, b = tb; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (S(m) < z) a = m; else b = m; }
    const d = X(a, z) - x, c = r + (o.room ?? .95) - Math.abs(d); if (c > 0) push.push([z, (d < 0 ? -1 : 1) * (c + .1), Math.max(9, r * 1.6 + c * 4.5)]); }
  const f = (t, p) => { const z = S(t); p[1] = z; p[0] = X(t, z); return p; }; f.s = S; return f;
}
// where the runner must stand so that it is dz ahead of him at t2 after T seconds of speeding up
export const from = (t2, T, dz) => dist(t2) + dz - .5 * speed(t2) * T;
