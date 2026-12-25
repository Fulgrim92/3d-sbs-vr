// Tools for the animals of The Wave. Every animal is a pure function of the seconds since arrival: its way is worked out once while loading and kept as a
// table, and place, heading, bend, bank and tail beat are read from it. So nothing slides, and a film that starts in the middle shows the same as one from the start.
import { ORD, rng } from '../ocean/core.js';
import { create as giants } from '../ocean/giants.js';
import { sect, NF, NW, NC, CORE, rest } from './wave-shape.js';
import { shape, surface, shore, ride } from './ride.js';

export const TAU = Math.PI * 2, GR = 9.81, cl = (x, a, b) => (x < a ? a : x > b ? b : x), ease = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// smooth curve through [time, a, b, ...] marks (Catmull-Rom with uneven times, ends held)
export function keys(K) {
  const n = K.length, m = K[0].length, D = K.map((k, i) => k.map((_, c) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(n - 1, i + 1)]; return (b[c] - a[c]) / (b[0] - a[0]); }));
  return (t, o = []) => { if (t <= K[0][0]) { for (let c = 1; c < m; c++) o[c - 1] = K[0][c]; return o; } if (t >= K[n - 1][0]) { for (let c = 1; c < m; c++) o[c - 1] = K[n - 1][c]; return o; }
    let i = 0; while (t > K[i + 1][0]) i++; const T = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / T, v = u * u, w = v * u; for (let c = 1; c < m; c++) o[c - 1] = K[i][c] * (1 - 3 * v + 2 * w) + K[i + 1][c] * (3 * v - 2 * w) + T * (D[i][c] * (w - 2 * v + u) + D[i + 1][c] * (w - v)); return o; };
}
export const eye = (t) => { const o = [0, 0, 0]; ride(t, o); return o; };
export const drift = (t) => (shore(t + .05) - shore(t - .05)) * 10; // how fast the frame runs towards the shore

// ---- the skin of the water
const S = {}, Q = new Float64Array(NC * 2);
// the place on the wall of the big wave at height h (counted from the trough up), d metres inside the water; o = x y z
export function wall(z, t, h, d, o = [0, 0, 0]) {
  shape(t, S); sect(z, S, Q); let j = NF + 1; while (j < NF + NW - 3 && Q[j * 2 + 1] < h) j++;
  const a = Q[j * 2 - 2], b = Q[j * 2 - 1], f = cl((h - b) / Math.max(1e-4, Q[j * 2 + 1] - b), 0, 1), dx = Q[j * 2 + 2] - Q[j * 2 - 4], dy = Q[j * 2 + 3] - Q[j * 2 - 3], l = 1 / (Math.hypot(dx, dy) || 1);
  o[0] = a + (Q[j * 2] - a) * f + S.cx - dy * l * d; o[1] = b + (Q[j * 2 + 1] - b) * f + rest(a + S.cx, z, S) + dx * l * d; o[2] = z; return o;
}
// top of the big wave there: x y z
export function lip(z, t, o = [0, 0, 0]) { shape(t, S); sect(z, S, Q); let k = 0; for (let i = 0; i < NC; i++) if (Q[i * 2 + 1] > Q[k * 2 + 1]) k = i; o[0] = Q[k * 2] + S.cx; o[1] = Q[k * 2 + 1] + rest(o[0], z, S); o[2] = z; return o; }
// the skin next to a point: O = [angle of the outward normal in the plane across the wave, its share along z, how deep the point lies (minus = in the air)]
export function skin(x, y, z, t, O, k) {
  shape(t, S); const u = x - S.cx, r = rest(x, z, S), e = .35;
  if (u < CORE[0] - 1 && u > CORE[1] + 1) {
    sect(z, S, Q); let m = 1e9, j = 1, b = 0; for (let i = 0; i < NC - 1; i++) { const ax = Q[i * 2], ay = Q[i * 2 + 1] + r, dx = Q[i * 2 + 2] - ax, dy = Q[i * 2 + 3] + r - ay, f = cl(((u - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1), q = (u - ax - dx * f) ** 2 + (y - ay - dy * f) ** 2; if (q < m) { m = q; j = i; b = f; } }
    const i0 = Math.max(0, j - 2), i1 = Math.min(NC - 1, j + 3), dx = Q[i1 * 2] - Q[i0 * 2], dy = Q[i1 * 2 + 1] - Q[i0 * 2 + 1], l = 1 / (Math.hypot(dx, dy) || 1), nx = dy * l, ny = -dx * l, px = Q[j * 2] + (Q[j * 2 + 2] - Q[j * 2]) * b, py = Q[j * 2 + 1] + (Q[j * 2 + 3] - Q[j * 2 + 1]) * b + r;
    O[k] = Math.atan2(ny, nx); O[k + 1] = 0; O[k + 2] = (px - u) * nx + (py - y) * ny; return;
  }
  const gx = (rest(x + e, z, S) - rest(x - e, z, S)) / (2 * e), gz = (rest(x, z + e, S) - rest(x, z - e, S)) / (2 * e), l = 1 / Math.sqrt(1 + gx * gx + gz * gz); O[k] = Math.atan2(1, -gx); O[k + 1] = -gz * l; O[k + 2] = (r - y) * l;
}

// ---- ways
const HZ = 40;
export class Way {
  constructor(a, b, fn, blur = 0) { this.a = a; this.b = b; const n = this.n = Math.ceil((b - a) * HZ) + 1, P = this.P = new Float32Array(n * 3), o = [0, 0, 0]; for (let i = 0; i < n; i++) { fn(a + i / HZ, o); P[i * 3] = o[0]; P[i * 3 + 1] = o[1]; P[i * 3 + 2] = o[2]; }
    for (let pass = 0; pass < 3 && blur; pass++) { const h = Math.round(blur * HZ), R = P.slice(); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { let s = 0, w = Math.min(h, i, n - 1 - i); for (let j = -w; j <= w; j++) s += R[(i + j) * 3 + k]; P[i * 3 + k] = s / (2 * w + 1); } } }
  at(t, o) { const n = this.n, x = cl((t - this.a) * HZ, 0, n - 1.001), i = x | 0, f = x - i, P = this.P, a = Math.max(0, i - 1) * 3, b = i * 3, c = (i + 1) * 3, d = Math.min(n - 1, i + 2) * 3; for (let k = 0; k < 3; k++) { const A = P[a + k], B = P[b + k], C = P[c + k], D = P[d + k]; o[k] = B + .5 * f * (C - A + f * (2 * A - 5 * B + 4 * C - D + f * (3 * (B - C) + D - A))); } return o; }
}
// a way in the water with leaps in it. leaps: { t: [out, in], a: [x, dz], b: [x, dz], w: seconds to get ready, w2: seconds to settle }, dz counted from the surfer.
// In the air it is an exact throw: constant speed along, 9.81 m/s2 down. Before and after a cubic joins it to the swimming without a kink
export function leaping(fn, leaps, splash, size = 1) {
  for (const L of leaps) { const [t0, t1] = L.t, T = t1 - t0, A = L.A = [L.a[0], 0, eye(t0)[2] + L.a[1]], B = L.B = [L.b[0], 0, eye(t1)[2] + L.b[1]]; A[1] = surface(A[0], A[2], t0) - .1; B[1] = surface(B[0], B[2], t1) - .1;
    const V = L.V = [(B[0] - A[0]) / T, (B[1] - A[1]) / T + GR * T / 2, (B[2] - A[2]) / T]; L.V1 = [V[0], V[1] - GR * T, V[2]]; L.w = L.w || .9; L.w2 = L.w2 || 1;
    if (splash) { splash.push({ t: t0 - .04, P: A, V, size: size * .55 }, { t: t1 - .03, P: B, V: L.V1, size }); } }
  const a = [0, 0, 0], b = [0, 0, 0], mixin = (p0, v0, p1, v1, T, u, o) => { const v = u * u, w = v * u; for (let k = 0; k < 3; k++) o[k] = p0[k] * (1 - 3 * v + 2 * w) + p1[k] * (3 * v - 2 * w) + T * (v0[k] * (w - 2 * v + u) + v1[k] * (w - v)); }, vel = (t) => { fn(t - .05, a); fn(t + .05, b); return [(b[0] - a[0]) * 10, (b[1] - a[1]) * 10, (b[2] - a[2]) * 10]; };
  return (t, o) => {
    for (const L of leaps) { const [t0, t1] = L.t;
      if (t >= t0 && t <= t1) { const s = t - t0; o[0] = L.A[0] + L.V[0] * s; o[1] = L.A[1] + L.V[1] * s - GR / 2 * s * s; o[2] = L.A[2] + L.V[2] * s; return o; }
      if (t > t0 - L.w && t < t0) { mixin(fn(t0 - L.w, []), vel(t0 - L.w), L.A, L.V, L.w, (t - t0 + L.w) / L.w, o); return o; }
      if (t > t1 && t < t1 + L.w2) { mixin(L.B, L.V1, fn(t1 + L.w2, []), vel(t1 + L.w2), L.w2, (t - t1) / L.w2, o); return o; } }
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
// ---- one swimmer on its way. o: way, L body length, scale, bank, drift = share of the wave's own speed that turns its nose towards the shore, beat = { f: beats a second per body
// length a second, on(t): strength 0..1 }, spin: list of [t0, t1, turns], up(t): roll
const p0 = [0, 0, 0], p1 = [0, 0, 0], p2 = [0, 0, 0];
export class Swimmer {
  constructor(swarm, i, o) {
    Object.assign(this, { swarm, i, L: 2, scale: 1, bank: .25, drift: .3, on: () => 1, f: 1.3, arch: 1, spin: [], off: 0 }, o); this.d = 99;
    const w = this.way, n = this.n = w.n, F = this.F = new Float32Array(n); let s = this.off * TAU; for (let k = 0; k < n; k++) { const t = w.a + k / HZ, v = this.speed(t); F[k] = s; s += TAU * Math.max(this.fmin ?? .35, this.f * v / this.L) / HZ * (.25 + .75 * this.on(t)); }
  }
  speed(t) { this.way.at(t - .1, p0); this.way.at(t + .1, p1); return Math.hypot((p1[0] - p0[0]) * 5 + this.drift * drift(t), (p1[1] - p0[1]) * 5, (p1[2] - p0[2]) * 5); }
  hide() { this.swarm.A[this.i * 4 + 3] = 0; this.d = 99; }
  update(t, cam) {
    const w = this.way, { A, Q: R, C, D } = this.swarm, k = this.i * 4; if (t < w.a || t > w.b) return this.hide();
    const h = .07, dr = (this.lean ? this.lean(t) : this.drift) * drift(t); w.at(t - h * 2, p0); w.at(t, p1); w.at(t + h * 2, p2); const x = p1[0], y = p1[1], z = p1[2], e = 1 / (2 * h);
    let vx = (p1[0] - p0[0]) * e + dr, vy = (p1[1] - p0[1]) * e, vz = (p1[2] - p0[2]) * e, wx = (p2[0] - p1[0]) * e + dr, wy = (p2[1] - p1[1]) * e, wz = (p2[2] - p1[2]) * e; const a = Math.hypot(vx, vy, vz) + 1e-4, b = Math.hypot(wx, wy, wz) + 1e-4; let fx = vx / a + wx / b, fy = vy / a + wy / b, fz = vz / a + wz / b; const l = 1 / (Math.hypot(fx, fy, fz) + 1e-6); fx *= l; fy *= l; fz *= l;
    let sx = (wx / b - vx / a) * e, sy = (wy / b - vy / a) * e, sz = (wz / b - vz / a) * e; // how the heading turns, per second
    if (this.level) { const q = this.level(t), n0 = 1 / Math.hypot(fx, fy, fz), y1 = fy * n0 * q, l = Math.sqrt(1 - y1 * y1) / (Math.hypot(fx, fz) + 1e-6); fx *= l; fy = y1; fz *= l; sy *= q; } // 0 = the body stays level however it is lifted
    if (this.aim) { const r = this.aim(t); fx = r[0]; fy = r[1]; fz = r[2]; sx = sy = sz = 0; }
    const hl = 1 / Math.hypot(fx, fz + 1e-6), rx = fz * hl, rz = -fx * hl, turn = sx * rx + sz * rz, lift = sy * Math.hypot(fx, fz) - (sx * fx + sz * fz) * fy; let roll = cl(turn * this.bank * b / GR * 4, -1.1, 1.1) + (this.roll ? this.roll(t) : 0); for (const s of this.spin) roll += TAU * s[2] * ease(s[0], s[1], t);
    const c = Math.cos(roll), s = Math.sin(roll), vx1 = -fy * fx * hl, vy1 = 1 / hl, vz1 = -fy * fz * hl; face(R, k, fx, fy, fz, vx1 * c + rx * s, vy1 * c, vz1 * c + rz * s);
    const on = this.on(t), q = cl((t - w.a) * HZ, 0, this.n - 1.001), i = q | 0; A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = this.scale * (this.grow ? this.grow(t) : 1); C[k] = (this.F[i] + (this.F[i + 1] - this.F[i]) * (q - i)) % TAU; C[k + 1] = on; const r = this.L / Math.max(b, 1.5); C[k + 2] = cl(turn * r, -.8, .8); C[k + 3] = cl(lift * r * this.arch, -.7, .7) + (this.bend ? this.bend(t) : 0);
    if (this.wet !== false) { skin(x, y, z, t, D, k); if (this.glass && this.glass(t)) D[k] += 100; } this.d = Math.hypot(x - cam[0], y - cam[1], z - cam[2]);
  }
}

// ---- the animals of the ocean scenes, borrowed: their shapes and skins are caught while giants.js sets up its own scenes, which are never shown
// The water line is a plane laid along the skin of the sea next to the animal: iD = angle and tilt of its normal, depth of the middle of the body, seed.
// The skin of the wave (wave-water.js) is opaque where it glows, so whatever is in the water is painted just after it: blended by the metres of water and the mirror of
// the surface in front of it, with its depth drawn forward to the skin, so that every nearer part of the wave still covers it
export const AFTER = ORD.WATER + 3;
const PLANE = /*glsl*/`vec3 plN(){float k=sqrt(max(1.-wD.y*wD.y,0.));float a=wD.x>50.?wD.x-100.:wD.x;return vec3(cos(a)*k,sin(a)*k,wD.y);}
// metres below the skin, and metres of water on the way to the eye
vec2 sunk(vec3 P){vec3 n=plN();float d=wD.z-dot(n,P-iO);if(wD.x>50.)d=max(d,.06);float e=max(-(wD.z-dot(n,eyeP()-iO)),.25);return vec2(d,d>0.?distance(P,eyeP())*d/(d+e):0.);}
`;
export const wetVS = (vs) => { const i = vs.indexOf('void main(){'); return vs.slice(0, i) + 'flat out vec3 iO;flat out vec4 wD;' + PLANE + 'void main(){iO=iA.xyz;wD=iD;' + vs.slice(i + 12).replace('gl_Position=proj(P);', 'gl_Position=proj(P);if(WET<.5){vec2 k=sunk(P);if(k.x>-.3){float D=distance(P,eyeP());vec4 c=proj(mix(P,eyeP(),min((k.y*1.25+.22*smoothstep(-.3,.05,k.x))/D,.9)));gl_Position.z=c.z/c.w*gl_Position.w;}}'); };
export const wetFS = (fs) => { const i = fs.lastIndexOf('void main(){'), j = fs.lastIndexOf('}'), up = (s) => s.replace(/\bwUp\b/g, 'kUp').replace(/t\.rgb/g, 'vec3(1)'); return up(fs.slice(0, i)) + 'flat in vec3 iO;flat in vec4 wD;vec3 kUp=vec3(0);' + PLANE + /*glsl*/`void main(){vec2 wK2=sunk(P);if(WET>.5)kUp=wUp;else{gTop=P.y+wK2.x;gIn=wK2.y;kUp=wK2.x>0.?wUp*exp(-wK2.x*.3):vec3(.10,.13,.17);}
` + up(fs.slice(i + 12, j)) + /*glsl*/`
  if(WET<.5&&wK2.x>0.){vec3 n=plN();float w=1.-smoothstep(.35,.9,n.y),f=pow(1.-max(dot(n,nrm(eyeP()-P)),0.),5.);float nv=max(dot(n,nrm(eyeP()-P)),0.);o.rgb*=mix(vec3(1),vec3(.34,.78,.75),w);o*=(1.-f)*mix(.86*smoothstep(.04,.42,nv)*exp(-gIn*.30),exp(-gIn*.32),w);}else o.a=1.;}`; };
export const deepen = (m) => { m.depthWrite = true; return m; };
export function borrow(ctx, want, jobs) { // want = { whale | dolphin | manta | turtle: { n, dist, cap, fs(text) } }
  const R = { whale: [1, 8.6], dolphin: [1, 1.2], manta: [0, 2.1], turtle: [0, .95] }, out = {};
  for (const dive of [0, 1]) {
    const names = Object.keys(want).filter((n) => R[n][0] == dive); if (!names.length) continue;
    const got = [], rnd = rng(77 + dive), fake = { dive, seed: 1, quality: 1, rnd, range: (a, b) => a + (b - a) * rnd(), shy: 0, ground: null, surf: 8, nSolids: 0, solids: new Float32Array(1024), addSolid() { fake.nSolids++; }, water: { sun: new Float32Array(3), uniforms: {} }, empty: () => ({}), mat: (o) => ({ ...o }), mesh: () => ({ material: {}, geometry: {} }),
      swarm(o) { const n = o.n, s = { o, objects: [], A: new Float32Array(n * 4), Q: new Float32Array(n * 4), C: new Float32Array(n * 4), D: new Float32Array(n * 4), setGeo(g) { s.geo = g; }, commit() {} }; got.push(s); return s; } };
    const g = giants(fake); jobs.push(...g.jobs);
    for (const n of names) { const s = got.find((s) => s.o.radius == R[n][1]), o = want[n], m = s.o.mat, sw = out[n] = ctx.swarm({ n: o.n, radius: s.o.radius, dist: o.dist || s.o.dist, cap: o.cap || [], order: AFTER, mat: deepen(ctx.mat({ ...m, blend: 'mix', vs: wetVS(m.vs), fs: (o.fs || ((x) => x))(wetFS(m.fs)) })) }); sw.A.fill(0); sw.G = m.uniforms && m.uniforms.G && m.uniforms.G.value; jobs.push(() => sw.setGeo(s.geo)); }
  }
  return out;
}
