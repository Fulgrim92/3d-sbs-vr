// Giants: the megafauna seen from close. Dive 1: a humpback mother with her calf, a second adult in the haze, and five common dolphins that ride past.
// Dive 0: a reef manta ray and a green turtle. Every animal is one closed mesh, deformed in the vertex shader.
//
// Motion. Each animal rides a closed smooth curve (cubic, continuous curvature). It is moved along it by its own speed; heading,
// bank and body bend are then derived from the movement that really happened, so nothing slides or snaps, and beat rate follows from
// the speed: f = St u / (sweep L). Whales, dolphins and turtle beat for a while and then glide, losing speed to drag (du/dt = -k u^2).
import { ORD, inView } from './core.js';
import { fin, tube, ball, loft, sheet, curve, mirror, place, merge, push, normals, smooth, join, n } from './mesh.js';

// ---- numbers, one table per species
const HUMP = {
  L: 14,          // mother, m (adults 11 to 16 m, Naturalis marine mammals database)
  calf: 5.4,      // m; .39 of the mother (a calf measured by drone on the Abrolhos Bank was .44 of its mother, MDPI Animals 15(24):3610, 2025)
  U: 1.75,        // m/s; tagged humpbacks 11 m long: 2.09 m/s and .24 beats a second (Gough et al. 2021, J Exp Biol); a little slower with a calf (estimate)
  St: .30,        // from those numbers with a sweep of L/5 St = .25; efficient range .25 to .35 (same paper). Gives .19 Hz here; their L^-.53 rule gives .21 at 2.1 m/s
  sweep: .2,      // fluke travel up and down / L (same paper; .15 to .25 in small toothed whales, Rohr and Fish 2004)
  wave: 1.35,     // body wavelength / L (estimate)
  drag: .02,      // speed lost while gliding, 1/m (estimate)
  // tightest turn: 1.75 m/s along a curve of 8 m radius is .38 m/s2 towards its centre; tagged humpbacks turning on bubble nets reached .46 (Nemeth et al., J Exp Biol,
  // read as a search summary only). Mothers with calves are often joined by one or more adult males, the
  // escorts (studies of the Hawaiian breeding ground, search summary only); how far off he keeps here is an estimate
  escort: 12.6,   // m (estimate)
  arm: .32,       // flipper length / L: .25 to .33 (Fish and Battle 1995, quoted by Fish et al. 2011)
  pleats: 24      // throat grooves, 14 to 24 (National Museum of Nature and Science, Tokyo, marine mammal guide), up to 35 in other guides
};
const TAU = 6.2831853;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ---- closed curve through points, continuous up to its curvature
const _p = new Float64Array(9);
class Track {
  constructor(pts, i = 0, n = 0) {
    this.ring = [i, n]; const N = this.N = pts.length, c = this.c = new Float64Array(N * 3); this.pts = pts.map((p) => p.slice()); this.fit();
  }
  fit() { // B-spline control points that make the curve pass through pts
    const { N, c, pts } = this; for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) c[i * 3 + a] = pts[i][a];
    for (let k = 0; k < 60; k++) for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) c[i * 3 + a] = (6 * pts[i][a] - c[((i + N - 1) % N) * 3 + a] - c[((i + 1) % N) * 3 + a]) / 4;
    const [i, n] = this.ring; if (n) for (let k = 12; k < 24; k++) c[(i + n) * 3 + k] = c[i * 3 + k];
  }
  // from point i on the course is a ring of n points, repeated for 8 more, so that round() can jump back without a seam
  round(u) { const [i, n] = this.ring; return n && u > i + n + 5 ? u - n : u; }
  // position, first and second derivative into o
  at(u, o) {
    const N = this.N, c = this.c; u -= Math.floor(u / N) * N; const i = Math.floor(u) % N, x = u - Math.floor(u), y = 1 - x, i0 = ((i + N - 1) % N) * 3, i1 = i * 3, i2 = ((i + 1) % N) * 3, i3 = ((i + 2) % N) * 3;
    const b0 = y * y * y / 6, b1 = (3 * x * x * x - 6 * x * x + 4) / 6, b2 = (-3 * x * x * x + 3 * x * x + 3 * x + 1) / 6, b3 = x * x * x / 6;
    const d0 = -.5 * y * y, d1 = 1.5 * x * x - 2 * x, d2 = -1.5 * x * x + x + .5, d3 = .5 * x * x;
    for (let a = 0; a < 3; a++) {
      o[a] = b0 * c[i0 + a] + b1 * c[i1 + a] + b2 * c[i2 + a] + b3 * c[i3 + a];
      o[3 + a] = d0 * c[i0 + a] + d1 * c[i1 + a] + d2 * c[i2 + a] + d3 * c[i3 + a];
    }
  }
  // move the parameter u by m metres
  go(u, m) { this.at(u, _p); u += m / Math.max(Math.sqrt(_p[3] * _p[3] + _p[4] * _p[4] + _p[5] * _p[5]), 1e-3); const N = this.N; return u >= N ? u - N : u < 0 ? u + N : u; }
}

// ---- one animal: takes the place it should be at, works out how it got there and holds its body accordingly
// spec: L, St, sweep, bank (metres: lean = bank * path curvature), lift (the same for climbs and dives, for loops), tau (s, how fast the nose follows the path), tauK (s, bend and bank)
class Rider {
  constructor(swarm, i, spec, seed) {
    this.s = swarm; this.i = i; this.sp = spec; this.L = spec.L; this.x = this.y = this.z = 0; this.on = false; this.seed = seed;
    this.F = new Float64Array([0, 0, 1]); this.U = new Float64Array([0, 1, 0]); this.R = new Float64Array([1, 0, 0]); this.K = new Float64Array(3); // nose, back, right side, curvature
    this.v = spec.U; this.ph = seed * TAU; this.amp = 1; this.hz = 0; this.roll = 0; this.lean = 0; this.dRoll = 0;
  }
  // back to the first beat, to be set down anew by the next move
  rest() { this.on = false; this.ph = this.seed * TAU; this.v = this.sp.U; this.amp = 1; this.x = this.y = this.z = this.roll = this.lean = this.dRoll = 0; this.F.set([0, 0, 1]); this.U.set([0, 1, 0]); this.R.set([1, 0, 0]); this.K.fill(0); }
  // x, y, z = new place. The first call, or a jump, only sets it down (hx, hy, hz = heading for that case)
  move(dt, x, y, z, hx, hy, hz) {
    const F = this.F, U = this.U, R = this.R, K = this.K, sp = this.sp; let dx = x - this.x, dy = y - this.y, dz = z - this.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    this.x = x; this.y = y; this.z = z;
    if (!this.on || d > sp.U * 4 * dt + .5) { const l = 1 / Math.sqrt(hx * hx + hy * hy + hz * hz); F[0] = hx * l; F[1] = hy * l; F[2] = hz * l; K[0] = K[1] = K[2] = 0; U[0] = 0; U[1] = 1; U[2] = 0; this.on = true; this.frame(0); this.pose(); return; }
    if (dt <= 0) return;
    this.v = d / dt;
    if (d > 1e-7) {
      const e = 1 - Math.exp(-dt / sp.tau), fx = F[0], fy = F[1], fz = F[2]; dx /= d; dy /= d; dz /= d;
      let nx = fx + (dx - fx) * e, ny = fy + (dy - fy) * e, nz = fz + (dz - fz) * e; const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l;
      const g = 1 - Math.exp(-dt / sp.tauK); K[0] += ((nx - fx) / d - K[0]) * g; K[1] += ((ny - fy) / d - K[1]) * g; K[2] += ((nz - fz) / d - K[2]) * g; F[0] = nx; F[1] = ny; F[2] = nz;
      // lean into the turn: the back points up and towards the centre of the curve
      const b = sp.bank, h = 1 - Math.exp(-dt / (sp.tauK * .6)); U[0] += (K[0] * b - U[0]) * h; U[1] += (1 + K[1] * (sp.lift ?? b) - U[1]) * h; U[2] += (K[2] * b - U[2]) * h;
      this.frame(dt);
    }
    const a = Math.max(this.amp, 0); this.hz = sp.St * this.v / (sp.sweep * this.L * Math.max(a, .9)); this.ph = (this.ph + TAU * this.hz * dt) % TAU;
    this.pose();
  }
  // right side from the nose and the wanted back direction U. The body is carried along by the nose and rolls towards U at a limited rate,
  // so it can never flip, not even at the moments when U says nothing (dt = 0: take U at once)
  frame(dt) {
    const F = this.F, U = this.U, R = this.R;
    if (dt > 0) {
      const d = R[0] * F[0] + R[1] * F[1] + R[2] * F[2]; let x = R[0] - F[0] * d, y = R[1] - F[1] * d, z = R[2] - F[2] * d; const l = 1 / Math.sqrt(x * x + y * y + z * z + 1e-12); x *= l; y *= l; z *= l;
      const vx = F[1] * z - F[2] * y, vy = F[2] * x - F[0] * z, vz = F[0] * y - F[1] * x, s = U[0] * x + U[1] * y + U[2] * z, c = U[0] * vx + U[1] * vy + U[2] * vz, m = Math.sqrt(s * s + c * c), lim = (this.sp.rate || 1.8) * dt;
      const a = clamp(Math.atan2(s, c) * (1 - Math.exp(-dt / .12)) * Math.min(1, m * 1.6), -lim, lim), ca = Math.cos(a), sa = Math.sin(a); R[0] = x * ca - vx * sa; R[1] = y * ca - vy * sa; R[2] = z * ca - vz * sa; return;
    }
    const x = U[1] * F[2] - U[2] * F[1], y = U[2] * F[0] - U[0] * F[2], z = U[0] * F[1] - U[1] * F[0], l = 1 / Math.sqrt(x * x + y * y + z * z + 1e-9); R[0] = x * l; R[1] = y * l; R[2] = z * l;
  }
  // offset in the animal's own frame to world, into o
  world(a, b, c, o) {
    const F = this.F, R = this.R, ux = F[1] * R[2] - F[2] * R[1], uy = F[2] * R[0] - F[0] * R[2], uz = F[0] * R[1] - F[1] * R[0], cr = Math.cos(this.roll), sr = Math.sin(this.roll), A = a * cr + b * sr, B = b * cr - a * sr;
    o[0] = this.x + R[0] * A + ux * B + F[0] * c; o[1] = this.y + R[1] * A + uy * B + F[1] * c; o[2] = this.z + R[2] * A + uz * B + F[2] * c; return o;
  }
  // direction from the animal to a world point in its own frame, into o; returns the distance
  local(x, y, z, o) {
    const F = this.F, R = this.R, ux = F[1] * R[2] - F[2] * R[1], uy = F[2] * R[0] - F[0] * R[2], uz = F[0] * R[1] - F[1] * R[0], cr = Math.cos(this.roll), sr = Math.sin(this.roll); x -= this.x; y -= this.y; z -= this.z;
    const a = x * R[0] + y * R[1] + z * R[2], b = x * ux + y * uy + z * uz, c = x * F[0] + y * F[1] + z * F[2], A = a * cr - b * sr, B = b * cr + a * sr, d = Math.sqrt(a * a + b * b + c * c) + 1e-6; o[0] = A / d; o[1] = B / d; o[2] = c / d; return d;
  }
  pose() {
    const s = this.s, k = this.i * 4, F = this.F, R = this.R, K = this.K, cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    const vx = F[1] * R[2] - F[2] * R[1], vy = F[2] * R[0] - F[0] * R[2], vz = F[0] * R[1] - F[1] * R[0];
    // roll > 0 leans to the right: the right side goes down
    const a = R[0] * cr - vx * sr, b = R[1] * cr - vy * sr, c = R[2] * cr - vz * sr, d = vx * cr + R[0] * sr, e = vy * cr + R[1] * sr, f = vz * cr + R[2] * sr;
    const t = a + e + F[2]; let x, y, z, w;
    if (t > 0) { const q = Math.sqrt(t + 1) * 2; w = q / 4; x = (f - F[1]) / q; y = (F[0] - c) / q; z = (b - d) / q; }
    else if (a > e && a > F[2]) { const q = Math.sqrt(1 + a - e - F[2]) * 2; w = (f - F[1]) / q; x = q / 4; y = (d + b) / q; z = (F[0] + c) / q; }
    else if (e > F[2]) { const q = Math.sqrt(1 + e - a - F[2]) * 2; w = (F[0] - c) / q; x = (d + b) / q; y = q / 4; z = (F[1] + f) / q; }
    else { const q = Math.sqrt(1 + F[2] - a - e) * 2; w = (b - d) / q; x = (F[0] + c) / q; y = (F[1] + f) / q; z = q / 4; }
    s.Q[k] = x; s.Q[k + 1] = y; s.Q[k + 2] = z; s.Q[k + 3] = w; s.A[k] = this.x; s.A[k + 1] = this.y; s.A[k + 2] = this.z;
    const m = this.sp.bendMax || 1; s.C[k] = this.ph; s.C[k + 1] = this.amp; s.C[k + 2] = clamp((K[0] * a + K[1] * b + K[2] * c) * this.L, -m, m); s.C[k + 3] = clamp((K[0] * d + K[1] * e + K[2] * f) * this.L, -m, m);
  }
}
// a distance that never falls below m and hardly changes beyond 1.5 m
const keepOff = (d, m) => { const a = d * d, b = m * m; return Math.sqrt(Math.sqrt(a * a + b * b)); };

// ================================================================ humpback
const HZ = (s) => (.5 - s) * HUMP.L;
// outline: station, half width of the upper half, of the lower half, back, belly, height of the lip or widest line, squareness above and below (all lengths / L)
const WHALE = curve([
  [0, .017, .024, -.006, -.034, -.016, 2, 2], [.02, .029, .040, .004, -.048, -.015, 2.1, 2.1], [.06, .042, .056, .014, -.064, -.013, 2.1, 2.2], [.11, .053, .070, .024, -.080, -.015, 2.0, 2.2],
  [.16, .064, .081, .038, -.092, -.022, 1.9, 2.2], [.195, .074, .087, .048, -.099, -.034, 1.9, 2.1], [.225, .085, .091, .056, -.104, -.043, 1.9, 2.1], [.26, .094, .096, .065, -.108, -.040, 2, 2.1], [.32, .102, .102, .078, -.110, -.026, 2, 2.1],
  [.40, .103, .103, .087, -.106, -.012, 2, 2.1], [.48, .095, .095, .087, -.094, -.003, 2, 2], [.56, .079, .079, .081, -.075, .003, 1.9, 2], [.64, .059, .059, .069, -.055, .006, 1.8, 1.9],
  [.72, .041, .041, .054, -.040, .006, 1.7, 1.8], [.80, .026, .026, .041, -.029, .005, 1.6, 1.7], [.88, .0155, .0155, .029, -.020, .003, 1.6, 1.6], [.94, .010, .010, .019, -.014, .002, 1.8, 1.8], [.975, .006, .006, .009, -.007, .001, 2, 2]]);
const _w = [], g2 = (x, w) => Math.exp(-x * x / (w * w));
const spow = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e);
function whaleAt(s, a, o) { // station 0..1, angle round the body (0 right lip line, pi/2 back)
  const k = WHALE(s, _w), L = HUMP.L, ca = Math.cos(a), sa = Math.sin(a), up = sa > 0, e = 2 / (up ? k[5] : k[6]);
  let cap = s < .02 ? Math.sqrt(Math.max(0, 1 - (1 - s / .02) ** 2)) : 1; if (s > .96) cap *= Math.sqrt(Math.max(0, 1 - ((s - .96) / .0155) ** 2));
  // the lips of the lower jaw stand proud of the narrower upper jaw
  const w = k[1] + (k[0] - k[1]) * smooth(.02, .20, sa); let h = up ? k[2] - k[4] : k[4] - k[3];
  let x = w * cap * spow(ca, e), y = k[4] + h * cap * spow(sa, e);
  const mouth = 1 - smooth(.215, .235, s), ax = Math.abs(ca);
  if (up) {
    y += .0065 * g2(ca, .16) * smooth(.01, .04, s) * (1 - smooth(.12, .16, s));                     // ridge along the top of the snout
    y += (.0105 * g2((s - .163) / .016, 1) + .007 * g2((s - .185) / .02, 1)) * g2(ca, .36);         // splash guard and blowholes
    y += .0085 * g2((s - .605) / .05, 1) * g2(ca, .32);                                              // hump in front of the back fin
    for (let j = 0; j < 7; j++) y += .0022 * g2((s - .70 - j * .031) / .010, 1) * g2(ca, .22);      // knuckles of the tail stock
  }
  x -= Math.sign(ca) * .0042 * g2(sa, .05) * mouth * smooth(0, .03, s);                              // crease of the mouth
  x += Math.sign(ca) * .0052 * g2((s - .212) / .021, 1) * g2((a > Math.PI / 2 ? Math.PI - a : a) - .30, .22);                // brow over the eye
  o[0] = x * L; o[1] = y * L; o[2] = HZ(s); return o;
}
const fold = (a) => { a = Math.atan2(Math.sin(a), Math.cos(a)); return a > Math.PI / 2 ? 2 - a / (Math.PI / 2) : a < -Math.PI / 2 ? -2 - a / (Math.PI / 2) : a / (Math.PI / 2); }; // -1 belly, 0 lip line, 1 back
function whaleBody(k) {
  const o = [], na = Math.round(n(76, k, 16) / 4) * 4, ns = n(112, k, 26);
  return sheet(ns, na, true, (u, v) => {
    const s = .9755 * (.62 * u ** 1.75 + .38 * u), t = v * TAU, a = t - .26 * Math.sin(2 * t); whaleAt(s, a, o); return [o[0], o[1], o[2], s, fold(a), 0];
  }, 0);
}
function onWhale(s, a) { // point and outward normal
  const p = whaleAt(s, a, []).slice(), q = whaleAt(s + .003, a, []).slice(), r = whaleAt(s, a + .02, []).slice(); let ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
  let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = 1 / (Math.hypot(x, y, z) || 1); return { p, n: [x * l, y * l, z * l] };
}
// a small round thing sitting on the skin: prof = [radius, height, flatness of the shading, tone] from rim to top. tone goes to part.w
function stud(P, prof, r, around, id, s) {
  const [x, y, z] = P.n, h = Math.abs(y) < .9 ? [0, 1, 0] : [1, 0, 0]; let tx = h[1] * z - h[2] * y, ty = h[2] * x - h[0] * z, tz = h[0] * y - h[1] * x; const l = 1 / Math.hypot(tx, ty, tz); tx *= l; ty *= l; tz *= l; const bx = y * tz - z * ty, by = z * tx - x * tz, bz = x * ty - y * tx, N = [];
  const a = sheet(prof.length - 1, around, true, (t, v, i) => {
    const c = Math.cos(v * TAU), q = -Math.sin(v * TAU), e = prof[i][1] * r, d = prof[i][0] * r, i0 = prof[Math.max(i - 1, 0)], i1 = prof[Math.min(i + 1, prof.length - 1)]; let u = i1[1] - i0[1], w = i0[0] - i1[0]; const m = 1 / (Math.hypot(u, w) || 1), k = prof[i][2]; u *= m * (1 - k); w = w * m * (1 - k) + k;
    const g = 1 / (Math.hypot(u, w) || 1); N.push((x * w + (tx * c + bx * q) * u) * g, (y * w + (ty * c + by * q) * u) * g, (z * w + (tz * c + bz * q) * u) * g);
    return [P.p[0] + (tx * c + bx * q) * d + x * e, P.p[1] + (ty * c + by * q) * d + y * e, P.p[2] + (tz * c + bz * q) * d + z * e, s, P.a || 0, prof[i][3]];
  }, id);
  a.n = N; return a;
}
// brow and lids: a patch of skin laid over the socket, with folds; the eyeball shows through its almond-shaped opening
const LID = [[0, .021, .15, .020], [.10, .030, .75, .026], [.24, .027, 1, .023], [.34, .016, .6, .019], [.44, .019, 1, .015], [.58, .013, .96, .011], [.68, .009, .88, .008], [.82, .004, 1, .002], [1, -.012, 1, -.012]]; // way out, height above the skin (m), light, height at the corners
function lids(k) {
  const f = curve(LID), o = [], T = k > .7 ? LID.map((r) => r[0]) : [0, .16, .34, .5, 1], e = onWhale(EYE.s, EYE.a), da = .02 / Math.hypot(...onWhale(EYE.s, EYE.a + .02).p.map((x, i) => x - e.p[i]));
  const B = [], p = sheet(T.length - 1, k > .7 ? 26 : 14, true, (t, v, i) => {
    const w = T[i], c = Math.cos(v * TAU), q = -Math.sin(v * TAU), y = q * (.033 + .125 * w) * (1 + .12 * q), z = c * (.058 + .150 * w) - .03 * w; f(w, o);
    const s = EYE.s - z / HUMP.L, a = EYE.a + y * da, P = onWhale(s, a); B.push(P.n, smooth(.42, .85, w)); const g = Math.pow(Math.abs(q), 1.4) * (q > 0 ? 1 : .7), h = (o[2] + (o[0] - o[2]) * g) * (w > .9 ? 1 : .6 + .5 * g); return [P.p[0] + P.n[0] * h, P.p[1] + P.n[1] * h, P.p[2] + P.n[2] * h, s, fold(a), w < .05 ? o[1] : 1 + (o[1] - 1) * (.25 + .75 * g)];
  }, 6), N = normals(p); // towards its edge the patch takes the light of the skin under it, so no rim shows
  for (let v = 0; v < N.length; v++) { const b = v / 3 | 0, f = B[b * 2 + 1]; N[v] += (B[b * 2][v % 3] - N[v]) * f; } return p;
}
const KNOB = [[1.55, -.05, 1, 0], [1.05, .10, .35, .25], [.68, .36, .1, .7], [.34, .52, .2, 1], [0, .56, 1, 1]], KNOB2 = [KNOB[0], KNOB[2], KNOB[4]], SHELL = [[1.05, -.2, 0, .5], [.92, .35, 0, .8], [.60, .74, .4, 1], [.42, .66, .5, .35], [0, .30, 1, .05]], SHELL2 = [SHELL[0], SHELL[2], SHELL[4]];
const ARM = [[-.12, .02, -.22], [0, .20, -.33], [.10, .35, -.43], [.28, .39, -.50], [.50, .33, -.47], [.72, .20, -.42], [.88, .05, -.36], [1, -.22, -.30]]; // flipper: t, front edge, back edge (m) for the 14 m whale
function whaleArm(k, rnd) {
  const f = curve(ARM), o = [], len = HUMP.arm * HUMP.L, bumps = []; for (let i = 0; i < 10; i++) bumps.push([.13 + .086 * i + (rnd() - .5) * .012, (i == 0 || i == 3 ? .150 : .100) * (.8 + .4 * rnd())]);
  const X = (t) => .42 + t * (len + .53), T = (t) => (X(t) - .95) / len; // the root starts well inside the body
  const lead = (t, q = []) => { q[0] = X(t); t = T(t); f(t, o); let z = o[0]; for (const [c, h] of bumps) z += h * g2(t - c, .027); q[1] = 0; q[2] = HZ(.31) + z; return q; };
  const trail = (t, q = []) => { q[0] = X(t); t = T(t); f(t, o); q[1] = 0; q[2] = HZ(.31) + o[1] + .014 * Math.sin(t * 43) * Math.sin(t * 17 + 1) * smooth(.15, .4, t) * (1 - smooth(.9, 1, t)); return q; };
  const arm = fin({ lead, trail, thick: .235, tip: .26, seg: [n(58, k, 12), n(7, k, 3)], len: HUMP.L, at: .31, id: 3, flex: 1 });
  if (k < .7) return arm;
  // barnacles sit on the knobs; part.y = -1 tells the shader, part.w stays the place along the flipper
  const o2 = [arm]; for (const [c, h] of bumps.slice(0, 8)) for (let i = 0; i < 3 + 5 * rnd(); i++) { const t = (c + (rnd() - .5) * .024) * len / (len + .53) + .53 / (len + .53), a = (rnd() - .5) * 2.6, q = lead(t).slice(), z = Math.cos(a), y = Math.sin(a); q[1] += y * .028; q[2] -= .046 - .034 * z;
    const b = stud({ p: q, n: [.1, y, z], a: 0 }, SHELL, .014 + .020 * rnd(), 6, 3, .31); for (let v = 0; v < b.q.length; v += 4) { b.q[v + 1] = -1; b.q[v + 3] = t; } o2.push(b); }
  const all = join(o2); all.n = []; for (const b of o2) for (const x of normals(b)) all.n.push(x); return all;
}
function whaleFluke(k, rnd) {
  const L = HUMP.L, a = curve([[0, .905], [.12, .922], [.35, .944], [.62, .966], [.85, .988], [1, 1.006]]), b = curve([[0, .978], [.05, .990], [.16, 1.0], [.40, .996], [.70, .995], [.90, 1.003], [1, 1.0085]]), o = [], q0 = rnd() * 6;
  const lead = (t, q = []) => { q[0] = t * .163 * L; q[1] = 0; q[2] = HZ(a(t, o)[0]); return q; };
  const trail = (t, q = []) => { q[0] = t * .163 * L; q[1] = 0; q[2] = HZ(b(t, o)[0]) + (.035 * Math.sin(t * 74 + q0) * Math.sin(t * 31 + q0 * 2) + .018 * Math.sin(t * 131)) * smooth(.06, .2, t) * (1 - smooth(.88, 1, t)); return q; };
  return fin({ lead, trail, thick: .17, tip: .22, seg: [n(46, k, 10), n(9, k, 3)], len: L, id: 2, flex: 1 });
}
// the other side, with the light on it carried over
const twin = (part, id) => { const m = mirror(part, id); m.n = normals(part).map((x, i) => i % 3 ? x : -x); return m; };
const EYE = { s: .212, a: .27, r: .066 }; // the visible opening is about 10 cm wide (estimate)
function whaleExtras(k, rnd) {
  const L = HUMP.L, P = [], r1 = [], near = k > .7;
  // back fin: small and low
  P.push(fin({ id: 1, len: L, thick: .16, tip: .3, seg: [n(12, k, 4), n(8, k, 3)], flex: 0, lead: [[0, .062 * L, HZ(.590)], [0, .083 * L, HZ(.626)], [0, .0955 * L, HZ(.656)], [0, .100 * L, HZ(.678)]], trail: [[0, .055 * L, HZ(.70)], [0, .074 * L, HZ(.678)], [0, .090 * L, HZ(.680)], [0, .099 * L, HZ(.688)]] }));
  if (k < .4) return P;
  const e = onWhale(EYE.s, EYE.a), eye = ball({ r: EYE.r, sub: near ? 3 : 2, id: 5, at: [e.p[0] - e.n[0] * .036, e.p[1] - e.n[1] * .036, e.p[2] - e.n[2] * .036], s: EYE.s }); P.push(eye, mirror(eye));
  const lid = lids(k); P.push(lid, twin(lid));
  // tubercles: a row down the middle of the snout, two rows along each edge of the upper jaw, clusters on the lower lip and chin. Each holds a hair
  const knob = (s, a, r) => { const q = onWhale(s, a); q.a = fold(a); P.push(stud(q, near ? KNOB : KNOB2, r, near ? 9 : 5, 7, s)); };
  for (let i = 0; i < 9; i++) knob(.018 + i * .0148, Math.PI / 2 + (rnd() - .5) * .08, .064 + .022 * rnd());
  for (const m of [0, 1]) {
    const A = (a) => m ? Math.PI - a : a;
    for (let i = 0; i < 9; i++) knob(.012 + i * .0165 + rnd() * .004, A(.52 + .1 * rnd() - i * .006), .060 + .026 * rnd());
    for (let i = 0; i < 6; i++) knob(.030 + i * .021 + rnd() * .006, A(.92 + .12 * rnd()), .048 + .022 * rnd());
    for (let i = 0; i < 10; i++) knob(.010 + i * .0125 + rnd() * .005, A(-.17 - .16 * rnd()), .034 + .020 * rnd());
    for (let i = 0; i < 4; i++) knob(.006 + rnd() * .025, A(-.45 - .6 * rnd()), .036 + .016 * rnd());
  }
  // whale barnacles in clusters on the chin, the brow and the flukes; id 8, only the mother carries them
  const shell = (q, r, s) => { q.p = q.p.map((x, j) => x + q.n[j] * -.004); P.push(stud(q, near ? SHELL : SHELL2, r, near ? 7 : 5, 8, s)); };
  const clump = (s, a, m, w) => { for (let i = 0; i < m; i++) { const t = s + (rnd() - .5) * w, b = a + (rnd() - .5) * w * 12; shell(onWhale(t, b), .018 + .028 * rnd() ** 2, t); } };
  const N = near ? 1 : .5; clump(.020, -.9, 14 * N, .030); clump(.028, -2.1, 10 * N, .026); clump(.050, 1.95, 6 * N, .02); clump(.105, -.32, 7 * N, .018); clump(.13, 3.3, 6 * N, .02); clump(.62, 1.4, 5 * N, .02); clump(.45, .5, 4 * N, .025);
  return P;
}
function whaleParts(k, rnd) { // the coarse animal is built first, which also warms up the code for the fine one
  // cut into slices so no job takes long
  const P = []; let a, f;
  return { P, jobs: [() => { P.push(whaleBody(k)); }, () => { normals(P[0]); }, () => { a = whaleArm(k, rnd); P.push(a, twin(a, 4)); }, () => { f = whaleFluke(k, rnd); P.push(f, mirror(f)); }, () => { for (const x of P) normals(x); }, () => { P.push(...whaleExtras(k, rnd)); }, () => { for (const x of P) normals(x); }] };
}

const RAKE = /*glsl*/`// here and there a set of parallel scratches, slightly curved. u in cells, z cells per metre
float rake(vec2 u,float z,float px,float k){
  vec2 c=floor(u);vec3 h=h31(dot(c,vec2(1.,57.))+k),g=h31(dot(c,vec2(23.,7.))+k*3.);u=(u-c-.5-(h.xy-.5)*.35)/z;
  float a=h.z*6.28,s=sin(a),e=cos(a);u=vec2(u.x*e+u.y*s,u.y*e-u.x*s);u.y+=u.x*u.x*(g.x-.5)*1.4;
  float m=2.+floor(g.y*3.),sp=.035+.03*g.x,v=u.y/sp+m*.5,i=floor(v),w=.10+.9*px/sp;
  return step(.55,g.z)*step(0.,v)*step(v,m)*smoothstep(w+.08,w*.35,abs(fract(v)-.5))*smoothstep(.34,.05,abs(u.x+.10*sin(i*2.+g.y*9.)))*min(1.,.012/max(px,.004));
}
`;
const WHALE_V = /*glsl*/`uniform vec4 G[12];out vec3 P,N,M;out vec4 q;flat out vec4 t;flat out vec3 fw;flat out vec3 lk;
void main(){
  vec3 p=position,n=normal;q=part;t=iD;int id=partId(part),w=int(iD.w*2.)*4;float calf=w==4?1.:0.;M=p;
  if(id==8&&calf>.5){p=vec3(0,0,(.5-part.x)*14.);}
  if(id==3||id==4){
    // flipper: twist about its own length, swept back, raised or lowered, the tip trailing the root
    float s=id==3?1.:-1.;vec4 g=id==3?G[w]:G[w+1];vec3 r=vec3(s*1.02,-.055*14.,(.5-.31)*14.);p.y+=r.y;float b=part.w;
    hinge(p,n,r,vec3(1,0,0),g.z*(.4+.6*b));hinge(p,n,r,vec3(0,1,0),s*(g.y+.22*b*b));hinge(p,n,r,vec3(0,0,1),s*(g.x+g.w*b*b));
  }
  // a calf is slimmer, with a shorter snout and a little less hump
  if(calf>.5){float h=smoothstep(.30,.0,part.x);p.xy*=mix(vec2(1.),vec2(.93,.90),1.-h*.5);p.z-=h*h*.55;}
  vec4 pt=part;if(id>5)pt.w=0.;swimUp(p,n,pt,14.,iC,CETACEA,1.35,.2);
  P=toWorld(p);N=qrot(iB,n);fw=qrot(iB,vec3(0,0,1));lk=G[w+2].xyz;t.x=G[w+2].w;t.y=calf;gl_Position=proj(P);
}`;
const WHALE_F = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;flat in vec3 fw;flat in vec3 lk;
${RAKE}void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N);int id=partId(q);float s=q.x,D=distance(P,uC.xyz),calf=t.y,g=.52,tl=0.;vec3 c,off=t.w*vec3(3.1,1.7,2.3);
  float sc=calf>.5?.386:1.,sd=M.x>0.?1.:-1.;
  vec4 a=noid(M*sc+off,.11,D),b=noid(M*sc+off*2.,.9,D),f=noid(M*sc+off,5.,D);
  vec3 dark=mix(vec3(.022,.030,.039),vec3(.075,.090,.104),b.r*.7+f.b*.3),pale=mix(vec3(.52,.55,.55),vec3(.80,.81,.78),f.r);
  float ov=smoothstep(.25,.85,-V.y); // 1 = seen from right below: then she is a dark shape with a burning edge
  pale*=mix(mix(1.30,.55,ov),.66,smoothstep(-.7,.8,N.y)); // a film crew would hold back the sunlit white and lift the shaded belly
  dark*=.55+.95*a.b;dark=mix(dark,dark*1.25+vec3(.020,.017,.012),smoothstep(.45,.75,f.g*.5+b.g*.5)); // clouded, slightly brown where the skin is about to peel
  if(calf>.5){dark=dark*1.35+vec3(.02,.024,.028);pale*=.88;}
  float white=0.,mot=(a.r-.5)*1.7+(b.r-.5)*.8+(f.b-.5)*.30;
  vec3 T=nrm(cross(n,fw));
  if(id==0||id==1||id==6||id==7){
    float an=id==1?1.:q.y;
    // pale throat and belly with ragged edges, dark back
    white=smoothstep(-.02,.10,-an-.52+mot*.75-.35*smoothstep(.42,.75,s)+.14*smoothstep(.16,.04,s));
    white*=smoothstep(.90,.70,s);
    if(id==0){
      // throat grooves from the chin to the navel: broad soft ridges with narrow folds between
      float u=(1.+an)*12.,i=floor(u),x=fract(u)-.5,e=.50+.07*h11(i+3.)-.02*i/12.,nv=dot(n,V),k=smoothstep(.0,-.05,an+.05+.34*smoothstep(.20,.36,s))*smoothstep(.012,.05,s)*smoothstep(e,e-.05,s);
      // seen edge-on or from afar the folds are finer than a pixel: let them go before they glitter
      k*=smoothstep(.06,.42,nv)*(1.-smoothstep(.12,.45,pix(D)*(calf>.5?22.:9.)/max(nv,.15)))*(1.-.65*ov);
      float v=exp(-sq((.5-abs(x))/.17));n=nrm(n-T*sd*sign(x)*k*(1.1*v+.45*abs(x)));gAO*=1.-.80*k*v;
      white*=1.-.35*k*v;c=vec3(0);dark=mix(dark,dark*.8+vec3(.03,.02,.018),k*v);
      // mouth line, blowholes
      float m=smoothstep(.020+pix(D)*.3,.004,abs(an-.004))*smoothstep(.232,.218,s)*smoothstep(.004,.02,s);gAO*=1.-.8*m;white*=1.-m;dark*=1.-.6*m;
      float bh=smoothstep(.075,.03,length(vec2(abs(M.x)-.10-.25*(M.z-4.62),(M.z-4.62)*.30)));gAO*=1.-.85*bh;dark*=1.-.8*bh;
    }
    if(id==7){dark*=1.+.55*q.w;white*=1.-.5*q.w;gAO=.70+.3*q.w;}if(id==6)gAO=q.w;
  }else if(id==2){
    // underside of the flukes: this whale's own pattern of white with a dark rim and centre
    float und=smoothstep(.12,-.12,dot(N,qz(fw)));float x=abs(M.x)/2.28;
    white=und*smoothstep(.30,.42,.62+mot*.8-.45*smoothstep(.72,.98,q.y)-.35*smoothstep(.18,.0,q.y)-.5*smoothstep(.16,.0,x)-.25*smoothstep(.85,1.,x)+.10*sd);
    white*=1.-.5*smoothstep(.55,.62,b.b);tl=.08;
  }else if(id==3||id==4){
    // flippers: white below, above white with a dark shoulder and blotches; knobs often scraped pale
    white=smoothstep(.30,.48,q.w*.9+mot*.7+.16)*smoothstep(.17,.34,q.w+mot*.14);tl=.06;white=max(white,.8*smoothstep(.10,.0,q.y)*smoothstep(.35,.6,b.g));dark*=1.-.3*smoothstep(.2,.0,q.w);
    pale*=.62+.30*b.g+.12*smoothstep(.4,.6,f.b)-.18*smoothstep(.5,1.,q.y);
  }
  // scratches, tooth rakes and round scars left by barnacles
  vec2 sk=vec2(M.z,(id==0||id==6?q.y*2.1:M.x*1.0))*sc;float px=pix(D),old=(1.-calf*.8)*(id==0?smoothstep(.06,.12,s):id==7?0.:1.);
  float ln=(rake(sk*.62+t.w*7.+sd*3.,.62,px,51.)+.8*rake(sk*.37+t.w*3.-sd*5.+.5,.37,px,87.))*old;
  vec2 cu=sk*2.1,ci=floor(cu);vec3 h=h31(dot(ci,vec2(1.,57.))+t.w*9.+sd*33.);float cr=length(fract(cu)-.25-.5*h.xy),rr=.035+.10*h.z*h.z;
  // most rings are broken, some have healed to a pale spot
  float ring=step(.76,h.x)*(.25+.55*h.y)*max((1.-smoothstep(.010+.02*h.y,.030+.03*h.y+px*2.,abs(cr-rr)))*smoothstep(.30,.62,f.g+.35*b.r-.1),.55*step(.92,h.x)*(1.-smoothstep(rr*.4,rr,cr)))*min(old,1.-calf)*(1.-smoothstep(.008,.03,px));
  c=mix(dark,pale,white);c=mix(c,mix(vec3(.34,.36,.37),vec3(.10,.10,.11),white),max(min(ln,1.)*.6,ring*.55));
  // sloughing skin: fine flecks, plus soft bumps; from close by also the grain of the skin itself
  if(px<.012){vec4 e=noid(M*sc+off,23.,D);float w=smoothstep(.012,.004,px);c*=1.+w*(.75*e.g+.5*e.a-.62);n=nrm(n+(vec3(e.r,e.b,e.g)-.5)*.22*w);}
  c*=.80+.40*f.g;n=nrm(n+(vec3(b.r,b.b,b.g)-.5)*.16+(vec3(f.r,f.b,f.g)-.5)*.16*(1.-smoothstep(.01,.05,pix(D))));
  float bar=float(id>2&&id<5&&q.y<-.5);
  if(id==8||bar>.5){float w=bar>.5?.8:q.w;c=mix(vec3(.10,.09,.08),vec3(.60,.58,.50),w)*(.6+.6*f.g);g=.15;gAO=.4+.6*w;}
  else if(id==5){
    // the eye: lids close over a dark brown iris with a wide pupil that turns towards what it watches
    vec3 e=nrm(M-vec3(sd*EX,EY,EZ)),l=lk.x*sd>0.?lk:vec3(.95*sd,-.05,.25);float up=e.y*1.05+.18*e.z*e.z,op=t.x;
    float lid=max(smoothstep(.62*op-.02,.62*op+.06,up),smoothstep(-.50*op+.02,-.50*op-.06,up));
    vec3 d=e-nrm(l);float r=length(d),pu=length(vec2(d.y*1.7,length(d.xz)));
    c=mix(vec3(.16,.145,.13),mix(vec3(.035,.019,.011),vec3(.115,.062,.030),noi(e*1.7,0.).b)*(1.-.6*smoothstep(.66,.86,r)),smoothstep(.98,.86,r));c=mix(c,vec3(.0015,.002,.004),smoothstep(.50,.42,pu));
    c=mix(c,dark*.9,lid);g=mix(1.25,.45,lid);n=nrm(mix(nrm(N),n,lid));gAO=mix(.9,.75,lid);
    c+=vec3(.55,.75,.9)*pow(max(dot(reflect(-V,nrm(N)),nrm(vec3(.25,.9,.0)+V*.6)),0.),90.)*(1.-lid)*.8;
  }
  // a second, finer net of sunlight dances over the back
  if(N.y>-.05&&px<.045)c*=1.+.80*(min(textureLod(tC,cuv(P)*2.6+.3,max(log2(max(.045,px)*665./wTile),0.)).r,3.2)-1.)*smoothstep(-.05,.65,N.y)*exp(-D*.055);
  // wet skin catches the bright sky on every edge that is turned up; from below only the edge is lit
  float nv=1.-sat(dot(N,V)/length(N));vec3 sh=wUp*(.34*nv*nv*smoothstep(-.1,.8,N.y)+.9*ov*sq(sq(nv)));
  gCau=id==3||id==4?1.:1.7;gRim=1.15+.5*ov;gVeil=1.+.35*ov;o=vec4(shade(c,P,n,V,g,tl,sh),1);
}`;
// ================================================================ dolphins
const DOLPH = {
  L: 2.1,         // m, common dolphin, a hunter of sardines (adult size: estimate from field guides)
  U: 3.0,         // m/s (estimate, an easy travelling pace)
  St: .28,        // most small toothed whales swim at .20 to .30 (74 % of 248 sequences; Rohr and Fish 2004, J Exp Biol 207:1633)
  sweep: .2,      // fluke travel up and down / L: mostly .15 to .25 (same paper). Beat = St U / (sweep L) = 2.0 Hz; f L / U = 1.4, theirs 1 to 2
  drag: .035      // 1/m while gliding (estimate)
};
function dolphin(k, P = []) {
  const L = DOLPH.L, z = (s) => (.5 - s) * L, K = (r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4] || 2, r[5] ?? .5];
  P.push(loft({ len: L, to: .985, seg: [n(66, k, 14), n(30, k, 8)], nose: .012, tail: .02, crowd: .42, id: 0, keys: [[0, .007, .001, -.013], [.02, .0120, .004, -.018], [.045, .0150, .0065, -.022], [.060, .0185, .0085, -.025], [.067, .0225, .0135, -.028], [.074, .0275, .0255, -.0315], [.084, .0335, .0370, -.0365], [.105, .0435, .0495, -.0460], [.15, .056, .064, -.062, 2.1],
    [.22, .069, .076, -.077, 2.1], [.32, .079, .088, -.088, 2.1], [.42, .080, .092, -.090, 2], [.52, .071, .086, -.081, 2], [.62, .054, .069, -.063, 1.9], [.72, .036, .050, -.044, 1.7], [.82, .021, .033, -.028, 1.5], [.90, .0115, .021, -.017, 1.5], [.95, .008, .012, -.010, 1.8], [.985, .004, .004, -.004, 2]].map(K),
    disp: (s, a) => { const y = Math.sin(a), l = s < .135 ? -.0045 * g2(y + .10 - s * .3, .09) * smooth(.006, .02, s) * (1 - smooth(.115, .135, s)) : 0; return l - .0042 * g2((s - .0665) / .0045, 1) * smooth(-.45, .15, y) - .0032 * g2((s - .128) / .0085, 1) * g2(y - .06, .15) + .0030 * g2((s - .131) / .012, 1) * g2(y - .36, .13) - .0035 * g2((s - .152) / .008, 1) * g2(y - .97, .10) + .004 * g2((s - .128) / .014, 1) * g2(y - .02, .20) * (Math.abs(Math.cos(a)) > .3 ? 1 : 0); } }));
  P.push(fin({ id: 1, len: L, thick: .036, tip: .3, seg: [n(14, k, 4), n(7, k, 3)], flex: .12, lead: [[0, .070 * L, z(.405)], [0, .110 * L, z(.45)], [0, .147 * L, z(.495)], [0, .170 * L, z(.538)], [0, .176 * L, z(.572)]], trail: [[0, .062 * L, z(.565)], [0, .100 * L, z(.543)], [0, .135 * L, z(.543)], [0, .160 * L, z(.560)], [0, .1755 * L, z(.580)]] }));
  const fl = fin({ id: 2, len: L, thick: .026, tip: .25, seg: [n(16, k, 5), n(7, k, 3)], flex: 1, lead: [[0, 0, z(.915)], [.030 * L, 0, z(.931)], [.070 * L, 0, z(.955)], [.104 * L, 0, z(.982)], [.122 * L, 0, z(1.004)]], trail: [[0, 0, z(.982)], [.026 * L, 0, z(.992)], [.066 * L, 0, z(.990)], [.100 * L, 0, z(.997)], [.121 * L, 0, z(1.0075)]] }); P.push(fl, mirror(fl));
  const pc = fin({ id: 3, len: L, at: .245, thick: .026, tip: .3, seg: [n(14, k, 4), n(6, k, 3)], flex: 1, lead: [[.045 * L, 0, z(.205)], [.082 * L, 0, z(.225)], [.118 * L, 0, z(.258)], [.146 * L, 0, z(.300)], [.155 * L, 0, z(.325)]], trail: [[.045 * L, 0, z(.272)], [.080 * L, 0, z(.280)], [.113 * L, 0, z(.300)], [.142 * L, 0, z(.322)], [.1545 * L, 0, z(.331)]] }); P.push(pc, mirror(pc, 4));
  if (k > .4) { const e = ball({ r: .0150, sub: k > .8 ? 2 : 1, id: 5, at: [.0468 * L, .004 * L, z(.128)], squash: [.75, .8, 1], s: .128 }); P.push(e, mirror(e)); }
  return P;
}
const DOLPH_V = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){
  vec3 p=position,n=normal;q=part;t=iD;int id=partId(part);M=p;
  if(id==3||id==4){float s=id==3?1.:-1.;vec3 r=vec3(s*.066*2.1,-.045*2.1,.27*2.1);p.y+=r.y;
    float w=sin(uTime*1.7+iD.w*40.)*.10;hinge(p,n,r,vec3(0,1,0),s*(.25+.2*part.w));hinge(p,n,r,vec3(0,0,1),s*(-.62+w-iC.z*s*.5));M.y+=r.y;}
  swimUp(p,n,part,2.1,iC,CETACEA,1.2,.2);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);
}`;
const DOLPH_F = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float s=q.x,D=distance(P,uC.xyz),y=M.y/2.1,g=.80,tl=0.,px=pix(D),sd=M.x>0.?1.:-1.;
  vec4 a=noid(M+t.w*3.,.8,D),b=noid(M+t.w*5.,6.,D);
  vec3 cape=mix(vec3(.028,.032,.041),vec3(.066,.073,.087),a.r*.7+b.g*.3),tan1=mix(vec3(.43,.37,.25),vec3(.56,.49,.34),a.g),grey=mix(vec3(.19,.21,.235),vec3(.285,.305,.33),a.b),white=vec3(.72,.715,.685);
  float w=.0030+px*.5,j=(a.r-.5)*.012+(b.r-.5)*.0055;
  if(id==0){
    // the hourglass of the common dolphin: a dark cape that dips to a point below the back fin, a tan panel in front, a grey one behind
    float dip=s<.50?mix(.026,-.026,pow(sat((s-.13)/.37),1.35)):mix(-.026,.092,pow(sat((s-.50)/.25),.80));if(s<.13)dip=mix(.003,.026,smoothstep(.055,.12,s));dip+=j;
    float bel=-.036-.022*smoothstep(.15,.42,s)+.040*smoothstep(.55,.86,s)+j*.8;
    // all borders are brushed, not cut: the two panels run into each other under the fin, the belly fades upwards, the cape bleeds a little into the panel in front
    vec3 side=mix(tan1,grey,smoothstep(.44,.555,s+(y+.03)*.9+j*2.2));side=mix(side,side*1.14+.02,smoothstep(.030,.0,abs(y-dip+.012))*smoothstep(.52,.44,s)*.6);
    side=mix(side,grey*.55,smoothstep(.68,.90,s));c=mix(white,side,smoothstep(-.011-w,.013+w,y-bel));
    float sf=w+.0035*smoothstep(.45,.7,s);c=mix(c,mix(side,cape,.45),smoothstep(-.016,.0,y-dip)*.30);c=mix(c,cape,smoothstep(-sf,sf,y-dip));
    // stripe from the jaw to the flipper, dark lips and beak tip, patch round the eye with a line to the beak
    float st=-.016-.036*smoothstep(.09,.24,s);c=mix(c,mix(cape,grey,.35),(1.-smoothstep(.0015,.0085+w,abs(y-st)))*smoothstep(.060,.085,s)*smoothstep(.255,.235,s)*.78);
    float ey=length(vec2(s-.128,(y-.004)*1.3));c=mix(c,cape*.75,1.-smoothstep(.0085,.020,ey+(b.r-.5)*.004));c=mix(c,grey*.55,smoothstep(.0022,.0,abs(ey-.0098))*.6);gAO*=1.-.45*smoothstep(.0098,.0070,ey);c=mix(c,cape*.8,(1.-smoothstep(.0015,.004+w*.5,abs(y-.006)))*smoothstep(.060,.068,s)*smoothstep(.13,.12,s));
    float lip=1.-smoothstep(.0012,.0034,abs(y+.0062+.02*(s-.05)*step(s,.12)-.0012));c=mix(c,vec3(.02),max(lip*smoothstep(.125,.10,s),smoothstep(.026,.0,s)*.9));gAO*=1.-.6*lip*smoothstep(.125,.11,s);
    float bh=length(vec2(M.x*1.,(s-.152)*2.1*1.8));gAO*=smoothstep(.010,.024,bh+step(y,0.));
    // the crease where the melon meets the beak: a dark line over the snout that runs out below the eye
    float cz=abs(s-.0668+.10*sq(max(-y,0.)*10.));gAO*=1.-.50*smoothstep(.0040+px*.4,.0006,cz)*smoothstep(-.010,.008,y);c=mix(c,cape,smoothstep(.009,.0,cz)*smoothstep(-.004,.010,y)*.55);
  }else if(id==5){
    // brown iris, a pupil like a lying half moon, the upper lid half over it, and the bright window of the surface mirrored in it
    vec3 e=nrm((M-vec3(sd*.0983,.0084,.7812))*vec3(1.,1.25,1.));float r=length(vec2(e.y,e.z)),lid=smoothstep(.40,.52,e.y+.10*e.z)+smoothstep(-.55,-.66,e.y),pu=smoothstep(.50,.42,length(vec2(e.z*.80,(e.y+.10)*1.5)));
    c=mix(vec3(.105,.060,.034)*(1.-.6*smoothstep(.55,.85,r)),vec3(.002,.0025,.004),pu);c=mix(c,cape*.8,min(lid,1.));g=mix(1.3,.7,min(lid,1.));gAO=.9;c+=vec3(.5,.7,.85)*pow(max(dot(reflect(-V,nrm(N)),nrm(vec3(.2,.95,.0)+V*.6)),0.),60.)*(1.-min(lid,1.))*.55;
  }else{c=cape*1.15;tl=.05;if(id==1)c=mix(c,grey*.6,(1.-smoothstep(.0,.35,length(vec2(q.y-.5,q.w*5.-.32))))*.6);if(id>2)c=mix(c,grey*.5,.4);}
  c*=.86+.28*b.g;if(id!=5)n=nrm(n+(vec3(b.r,b.b,b.g)-.5)*.07+(vec3(a.r,a.b,a.g)-.5)*.10);
  float ln=1.-smoothstep(.0,.010+px*3.,abs(noid(vec3(M.x*.2,M.y*2.,M.z*.35)+t.w*7.,1.3,D).b-.5));c=mix(c,c*.6+vec3(.10),ln*.22*smoothstep(.5,.7,a.g));
  float nv=1.-sat(dot(n,V));gRim=1.25;gCau=1.35;o=vec4(shade(c*t.rgb,P,n,V,g,tl,wUp*(.26*nv*nv*smoothstep(.0,.8,N.y))),1);
}`;

// ---- breath: silvery bubbles, flattened while they rise, wobbling
const BUB_V = /*glsl*/`out vec3 P,N;flat out float sd;
void main(){float s=iA.w,w=uTime*(9.-s*60.)+iD.w*50.;vec3 k=normal;vec3 p=k*vec3(1.+.14*sin(w),.70+.10*sin(w*1.3+1.),1.-.14*sin(w));
  sd=iD.w;P=iA.xyz+p*s+s*.35*vec3(sin(w*.5),0,cos(w*.5));N=nrm(k/vec3(1.,.7,1.));gl_Position=proj(P);}`;
const BUB_F = /*glsl*/`in vec3 P,N;flat in float sd;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);float f=1.-max(dot(n,V),0.),a=.16+.84*smoothstep(.35,.95,f);
  vec3 r=reflect(-V,n);vec3 c=waterLight(r)*(.7+1.2*smoothstep(.1,.8,r.y))+wUp*smoothstep(.2,.9,r.y)*1.3+sunAt(P)*pow(max(dot(n,nrm(wL+V)),0.),40.)*1.6;
  o=vec4(haze(c,P)*a,a);}`;
class Breath {
  constructor(ctx, objects, jobs, max) {
    this.n = max; this.k = 0; this.rnd = ctx.rnd; this.s = ctx.swarm({ n: max, radius: 1, order: ORD.MIX, mat: ctx.mat({ vs: BUB_V, fs: BUB_F, blend: 'mix', swarm: true }) }); this.s.A.fill(0); objects.push(...this.s.objects);
    this.V = new Float32Array(max * 4); this.born = new Float32Array(max).fill(-99); this.owe = 0; jobs.push(() => this.s.setGeo([merge([ball({ sub: 1 })])]));
  }
  // x, y, z = where they come out, vx.. = speed of the animal there
  puff(rate, dt, x, y, z, vx, vy, vz, clock, size, wide) {
    for (this.owe += rate * dt; this.owe >= 1; this.owe--) {
      const i = this.k = (this.k + 1) % this.n, k = i * 4, a = this.rnd() * TAU, b = Math.sqrt(this.rnd()) * wide, q = size * (.35 + .65 * this.rnd() * this.rnd() + .35 * this.rnd()), A = this.s.A;
      A[k] = x + Math.cos(a) * b; A[k + 1] = y + this.rnd() * wide; A[k + 2] = z + Math.sin(a) * b; A[k + 3] = 0; this.V[k] = vx * .6 + Math.cos(a) * .12; this.V[k + 1] = vy * .6; this.V[k + 2] = vz * .6 + Math.sin(a) * .12; this.V[k + 3] = q; this.born[i] = clock;
    }
  }
  run(dt, clock, cam) {
    const A = this.s.A, V = this.V, drag = Math.exp(-dt * 2.2);
    for (let i = 0, k = 0; i < this.n; i++, k += 4) {
      const t = clock - this.born[i]; if (t > 11) { A[k + 3] = 0; continue; }
      // big bubbles rise at about .71 sqrt(g d) (Davies and Taylor's law for caps), 1 cm ones at about .25 m/s
      const up = Math.max(.24, .71 * Math.sqrt(9.81 * 2 * V[k + 3])); V[k] *= drag; V[k + 2] *= drag; V[k + 1] += (up - V[k + 1]) * (1 - drag);
      A[k] += V[k] * dt; A[k + 1] += V[k + 1] * dt; A[k + 2] += V[k + 2] * dt; A[k + 3] = V[k + 3] * ease(0, .25, t) * (1 - ease(7, 11, t)) * (1 + .02 * t);
    }
    this.s.commit(cam);
  }
}
// ================================================================ reef manta ray
const MANTA = {
  L: 1.85, B: 1.75, // body length and half span, m (a typical manta, Fish et al. 2016, Aerospace 3(3):20)
  U: 1.2,           // m/s = .65 L/s; their animals averaged .29 to .76 L/s, foraging .25 to .47 m/s
  tip: 1.43,        // wing tip travel up and down, m (same paper: .824 L)
  f0: .189, f1: .223, // beats a second = f0 + f1 U/L (same paper), here .33 Hz, St = f A / U = .40
  down: .43,        // share of the cycle spent on the downstroke (same paper)
  // the backward somersault while feeding is known from reef mantas (Manta Trust); its radius, 1.35 m, is an estimate
  loop: 1.35
};
const WING = curve([ // distance from the midline, front edge z, rear edge z, thickness above and below the middle, all in m (outline: estimate after photographs)
  [0, .60, -.70, .165, .125], [.18, .605, -.66, .158, .120], [.34, .59, -.55, .135, .105], [.46, .545, -.46, .105, .082], [.62, .52, -.375, .074, .056], [.85, .43, -.30, .046, .034], [1.10, .27, -.28, .029, .021], [1.35, .05, -.32, .017, .012], [1.55, -.17, -.40, .009, .006], [1.69, -.365, -.485, .004, .003], [1.75, -.50, -.535, .001, .001]]);
function mantaBody(k) {
  const ns = n(78, k, 24) & ~1, nc = n(19, k, 8), o = [], c4 = [];
  const p = sheet(ns, nc * 2, true, (u, v, i, j) => {
    const a = u * 2 - 1, A = Math.abs(a), X = MANTA.B * Math.min(1, .50 * A + .62 * A * A - .12 * A ** 3), up = j <= nc, w = up ? j / nc : 2 - j / nc, sg = up ? 1 : -1; WING(X, o);
    const m = 1 - smooth(.29, .355, X), jm = 3 / nc; let c = Math.max(0, (w - jm) / (1 - jm)); c = c < .5 ? 2 * c * c * .55 + c * .45 : 1 - (1 - c) * (1 - c) * 1.1 - (1 - c) * .45 + 0 * c; c = clamp(c, 0, 1);
    // wing section, blunt in front, thin behind
    const th = Math.sqrt(Math.max(c, 0)) * 1.55 * (1 - c) ** .85 * (1 + .55 * c), lipY = sg > 0 ? .050 : -.062; let y = sg * (sg > 0 ? o[2] : o[3]) * Math.min(1.02, th), z = o[0] + (o[1] - o[0]) * c;
    if (m > 0) { // the wide mouth: lips, then the dark throat
      const lip = lipY * Math.sqrt(Math.max(0, 1 - (X / .345) ** 4)), iz = w >= jm ? 0 : [-.46, -.20, .0][Math.round(w * nc)] ?? 0, my = w >= jm ? lip + (y - lip) * smooth(0, .16, c) + (sg > 0 ? 1 : -1) * 0 : lip * [.15, .9, .72][Math.round(w * nc)]; const mz = z + iz + (w < jm ? -.012 : 0) + (sg < 0 ? -.045 : 0) * (1 - smooth(0, .3, c));
      y += (my - y) * m; z += (mz - z) * m;
    } else if (w < jm) { y = sg * o[2] * .16 * (w / jm); z = o[0] - .002; }
    y += .02 * g2(X, .4) * (1 - c); const dark = w < jm && m > .02 ? [1, .85, .25][Math.round(w * nc)] ?? 0 : 0; c4.push(dark * m, 0, 0, 1);
    return [Math.sign(a) * X, y, z, clamp(.5 - z / MANTA.L, 0, 1), sg * (.02 + .98 * c), X / MANTA.B];
  }, 0); p.c = c4; return p;
}
function mantaBits(k) {
  const P = [], z0 = -.66;
  P.push(tube({ pts: [[0, .005, z0, .038], [0, .008, z0 - .25, .020], [0, .0, z0 - .60, .012], [0, -.01, z0 - 1.0, .007], [0, -.02, z0 - 1.40, .003]], seg: [n(26, k, 8), n(8, k, 4)], id: 1 }));
  P.push(fin({ id: 4, len: MANTA.L, at: .86, thick: .014, seg: [n(6, k, 2), n(5, k, 2)], flex: 0, lead: [[0, .02, z0 + .10], [0, .07, z0 + .02], [0, .098, z0 - .05]], trail: [[0, .015, z0 - .06], [0, .05, z0 - .065], [0, .094, z0 - .075]] }));
  // head fins, modelled as flat upright blades and rolled up in the shader
  const h = fin({ id: 2, len: MANTA.L, at: .2, thick: .022, tip: .5, seg: [n(14, k, 6), n(8, k, 4)], flex: 1, lead: [[.40, .045, .34], [.40, .062, .50], [.40, .100, .64], [.40, .092, .79], [.40, .040, .92]], trail: [[.40, -.045, .33], [.40, -.070, .49], [.40, -.112, .63], [.40, -.092, .80], [.40, -.012, .935]] }); P.push(h, mirror(h, 3));
  const e = ball({ r: .034, sub: k > .6 ? 2 : 1, id: 5, at: [.478, .012, .515], s: .22 }), hood = ball({ r: 1, sub: k > .6 ? 2 : 1, id: 6, at: [.445, .010, .47], squash: [.050, .056, .095], s: .22 }); P.push(e, mirror(e), hood, mirror(hood));
  // two remoras hold on under the belly, behind the gills
  if (k > .4) for (const [x, y, z, L, yaw] of [[.13, -.096, -.27, .34, .10], [-.36, -.080, -.20, .25, -.16]]) { const b = loft({ len: L, id: 7, seg: [n(18, k, 7), n(10, k, 5)], keys: [[0, .035 * L, .018 * L, -.02 * L], [.12, .062 * L, .035 * L, -.045 * L], [.35, .058 * L, .040 * L, -.060 * L], [.7, .026 * L, .026 * L, -.032 * L], [.88, .008 * L, .015 * L, -.015 * L], [.95, .004 * L, .045 * L, -.045 * L], [1, .002 * L, .050 * L, -.050 * L]] }); P.push(place(b, { rot: [0, yaw, 0], move: [x, y, z] })); }
  return P;
}
const MANTA_V = /*glsl*/`uniform vec4 G[2];out vec3 P,N,M;out vec4 q;flat out vec4 t;out float dk;
void main(){
  vec3 p=position,n=normal;q=part;t=iD;int id=partId(part);M=p;dk=id==0?color.r:0.;
  if(id==2||id==3){
    // head fins: rolled tight while travelling, spread into a funnel while feeding
    float s=id==2?1.:-1.,w=part.w,l=(p.y+.006)*1.02,k=mix(23.,4.5,G[0].x)*(.55+.45*w),a=clamp(k*l,-3.4,3.4),off=s*(p.x-s*.40);
    float ca=cos(a),sa=sin(a),no=n.x*s;M=vec3(off,l,w);
    p.x=s*(.40-(1.-ca)/k+ca*off);p.y=sa/k+sa*off;n=nrm(vec3(s*(no*ca-n.y*sa),no*sa+n.y*ca,n.z));
    hinge(p,n,vec3(s*.40,0.,.44),vec3(0,1,0),-s*(.08+.42*G[0].x*w));hinge(p,n,vec3(s*.40,0.,.44),vec3(1,0,0),.10+.35*G[0].x*w);
  }
  // the wings beat: a wave runs from the root to the tip and from the front edge to the rear, down faster than up
  float x=abs(p.x),w=x/1.75,z=p.z,ph=iC.x-1.05*w-.95*(.5-z),g=ph-.22*sin(ph),dg=1.-.22*cos(ph),A=.715*iC.y,f=pow(w+1e-4,1.75),df=1.75*f/(w+1e-3);
  float h=A*(f*sin(g)-.045*sin(g+.4))+(.10+.10*(1.-iC.y))*w*w+G[0].y*w*w*sign(p.x),hw=A*(df*sin(g)-1.05*f*cos(g)*dg)+2.*w*(.10+.10*(1.-iC.y))+2.*G[0].y*w*sign(p.x),hz=A*.95*(f*cos(g)*dg);
  if(id==1){float v=part.x;h=A*(-.045*sin(g+.4))+.16*v*v*sin(iC.x-2.6*v-1.)*iC.y+.03*v*sin(uTime*.7);hw=0.;hz=0.;p.x+=.10*v*v*sin(uTime*.53+1.-2.*v);}
  if(id==7){p.x+=.012*sin(uTime*7.+M.x*9.)*smoothstep(.1,-.3,p.z);}
  float sx=hw/1.75*sign(p.x);n=nrm(vec3(n.x-sx*n.y,n.y,n.z-hz*n.y));p.y+=h;p.x-=sign(p.x)*.42*h*h/(x+.35);
  vec2 a=p.yz,b=n.yz;swimBend(a,b,p.z,1.85,iC.w);p.yz=a;n.yz=b;a=p.xz;b=n.xz;swimBend(a,b,p.z,1.85,iC.z*.6);p.xz=a;n.xz=b;
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);
}`;
const MANTA_F = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;in float dk;
${RAKE}void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),x=abs(M.x),z=M.z,g=.45,tl=0.,px=pix(D);
  vec4 a=noid(M+t.w*3.,.45,D),b=noid(M+t.w*5.,3.,D),f=noid(M,11.,D);float j=(a.r-.5)*.16+(b.r-.5)*.07;
  vec3 dark=mix(vec3(.012,.015,.021),vec3(.045,.052,.064),b.r*.6+a.g*.4),pale=mix(vec3(.62,.63,.61),vec3(.84,.84,.80),b.g);
  if(id==0||id==4||id==6){
    float top=smoothstep(-.012,.012,q.y);if(id==4)top=1.;if(id==6)top=smoothstep(-.02,.005,M.y);
    // back: black, with pale shoulder patches that curve in towards the midline and fade to the rear, and a pale rim behind
    float fr=.40-.20*smoothstep(.30,1.05,x)+.05*sin(x*7.),sh=smoothstep(.012,-.02,z-fr+j*.35)*smoothstep(-.12,.24,z-j)*smoothstep(.16,.30,x+j*.4)*smoothstep(1.12,.72,x+j);
    vec3 up=mix(dark,pale*.72,sh*(.55+.45*b.b));up=mix(up,vec3(.16,.17,.18),smoothstep(.70,.98,abs(q.y))*smoothstep(.55,.9,q.w)*.6);
    // belly: white, spots between the gills and on the abdomen, grey towards the wing tips and the rear edge
    vec3 lo=mix(pale,vec3(.10,.11,.12),smoothstep(.74,.99,abs(q.y)+j*.6)*smoothstep(.10,.45,q.w)*.85);lo=mix(lo,vec3(.13,.14,.15),smoothstep(.80,1.,q.w+j*.8)*.8);
    vec2 u=vec2(M.x,z)*8.5+t.w*7.,ci=floor(u);vec3 h=h31(dot(ci,vec2(1.,57.))+3.);float r=length(fract(u)-.31-.38*h.xy),ab=smoothstep(.34,.12,length(vec2(M.x,(z+.20)*.75)))+.5*smoothstep(.30,.05,length(vec2(x-.75,(z-.0)*1.4)));ab*=1.-smoothstep(.04,.075,x)*smoothstep(.40,.35,x)*smoothstep(-.14,-.09,z); // none across the gills
    lo=mix(lo,dark,step(1.-ab*.85,h.z)*smoothstep(.09+.18*h.y,.07+.15*h.y,r+(b.r-.5)*.12));
    // five gill slits on each side
    float e=0.,ae=1.;for(int i=0;i<5;i++){float k=float(i),zz=.285-.078*k+.10*sq((x-.21)*3.3)*(1.-.18*k),d=abs(z-zz),in1=smoothstep(.105,.120,x+.006*k)*smoothstep(.315-.018*k,.29-.018*k,x);e=max(e,in1*(1.-smoothstep(.004,.013+px*.5,d)));n.z+=(1.-top)*in1*.30*sign(z-zz)*exp(-d*d*1800.);}
    lo=mix(lo,vec3(.02,.012,.012),e*.92);gAO=1.-.6*e*(1.-top);
    c=mix(lo,up,top);c=mix(c,vec3(.010,.008,.009),dk);gAO*=1.-.92*dk;tl=.30*smoothstep(.45,.95,q.w);
    // thin scratches, denticles: a fine dull grain
    float ln=min(rake(M.xz*3.1+t.w*7.,3.1,px,31.)+rake(M.xz*2.1+3.,2.1,px,77.),1.);c=mix(c,vec3(.30,.31,.32),ln*.12*top*(1.-dk));
  }else if(id==5){c=vec3(.006,.006,.008);float r=length(nrm(N)-V);g=1.25;c=mix(c,vec3(.10,.085,.05),smoothstep(.75,.9,r)*.6);}
  else if(id==2||id==3){float inn=smoothstep(-.001,.001,-M.x);c=mix(dark,pale*.8,inn*smoothstep(.02,.35,q.w+j));tl=.35;}
  else if(id==7){float y=M.y;c=mix(vec3(.10,.115,.13),vec3(.34,.36,.37),b.r*.5);c=mix(c,vec3(.03),smoothstep(.35,.6,abs(sin(q.y*2.4)))*.6);g=.6;}
  else c=dark*1.2;
  c*=.85+.3*f.g;n=nrm(n+(vec3(b.r,b.b,b.g)-.5)*.10+(vec3(f.r,f.b,f.g)-.5)*.14*(1.-smoothstep(.002,.012,px)));
  // from right below she is a dark shape with a burning edge; the bright net of light on the sand is thrown back up at her white belly
  vec3 N1=nrm(N);float nv=1.-sat(dot(N1,V)),ov=smoothstep(.35,.9,-V.y),low=smoothstep(.25,-.5,N1.y);c*=1.-.42*ov*low;
  vec3 em=wUp*(.24*nv*nv*smoothstep(-.1,.8,N1.y)+.8*ov*sq(sq(nv)))+c*wUp*(low*exp(-max(P.y,0.)*.3)*1.1*max(caustic(vec3(P.x,-P.y,P.z),.12)-.55,0.));
  gRim=1.2+.4*ov;gCau=1.4;gVeil=1.+.25*ov;o=vec4(shade(c,P,n,V,g,tl,em),1);
}`;

// ================================================================ green turtle
const TURT = {
  L: 1.25,        // m from beak to tail; shell .92 m (adult size: estimate)
  U: .55,         // m/s; wild green turtles filmed at .2 to 1 m/s (van der Geest et al. 2022, Sci Rep 12, PMC9622894)
  St: .28, sweep: .52, // so that one stroke lasts 4.2 s at .55 m/s, their average (3.7 to 5.0 s); flipper tip travel .65 m (estimate)
  drag: .16,      // 1/m while gliding (estimate)
  // stroke in five stages, shares of the cycle from the same paper: down 19.7 %, sweep back under the belly 19 %, recovery 19 %, up 28 %, second recovery 14 %.
  // phase, raised (rad), swept back, twist (+ = front edge down): 72 degrees while pressing down, 0 at the end of the sweep, -28 on the way up. Raising and sweeping angles are estimates
  // Seen from the side the tip draws a slanted figure of eight: on the way up it crosses in front of its way down, some two thirds up
  stroke: [[0, .74, .02, 1.25], [.10, .30, .12, 1.22], [.197, -.34, .32, 1.10], [.387, -.62, 1.12, .0], [.577, -.36, .74, -.49], [.76, .34, -.02, -.49], [.89, .70, -.16, -.20], [1, .74, .02, 1.25]],
  glide: [.02, .42, .12]
};
const shellX = (c) => .362 * (1 + .15 * c - .05 * (2 * c * c - 1)), SZ = -.085; // half width by cosine of the direction from the front; middle of the shell
function turtleShell(k) {
  const nr = n(30, k, 10), c4 = [], T = n(20, k, 7);
  const p = sheet(nr, n(72, k, 24), true, (u, v, i) => {
    const top = i <= T, r0 = top ? i / T : 1 - (i - T) / (nr - T), r = top ? Math.pow(r0, .8) : r0, a = v * TAU, c = Math.cos(a), s = Math.sin(a), rear = smooth(.1, .9, -c), R = r * (1 + .010 * Math.cos(a * 25) * rear * smooth(.8, 1, r));
    const x = shellX(c) * Math.sign(s) * Math.abs(s) ** .93 * R, z = SZ + (.462 * c - .035 * g2(a > Math.PI ? a - TAU : a, .34)) * R; let y;
    if (top) y = .178 * Math.pow(Math.max(0, 1 - r ** 2.25), .78) * (1 + .10 * c) - .012 + .016 * smooth(.84, 1, r) * (1 - .3 * rear); else y = -.004 - .105 * Math.pow(Math.max(0, 1 - r ** 3.2), .6);
    return [x, y, z, r, top ? 1 : 0, 0];
  }, 0);
  return p;
}
function turtleBits(k) {
  const P = [], near = k > .7;
  // head and neck in one piece, beak to shoulders
  const K = [[0, .008, .012, -.018], [.03, .022, .030, -.030], [.10, .042, .052, -.044], [.20, .058, .070, -.052], [.32, .064, .076, -.056], [.42, .062, .068, -.058], [.52, .056, .052, -.060], [.66, .072, .044, -.072], [.82, .115, .050, -.085], [1, .15, .055, -.085]];
  P.push(place(loft({ len: .46, id: 1, seg: [n(34, k, 12), n(24, k, 8)], nose: .05, tail: .05, keys: K, disp: (s, a) => { const y = Math.sin(a); return -.0045 * g2(y + .10 + .9 * Math.max(0, s - .13), .10) * smooth(.01, .04, s) * (1 - smooth(.22, .26, s)) + (.010 * g2((s - .185) / .05, 1) * g2(y - .52, .30)); } }), { move: [0, .010, .44] }));
  const e = ball({ r: .0215, sub: near ? 3 : 1, id: 2, at: [.0455, .036, .597] }); P.push(e, mirror(e));
  const f = fin({ id: 3, len: TURT.L, at: .3, thick: .048, tip: .22, seg: [n(26, k, 8), n(9, k, 3)], flex: 1, lead: [[.19, 0, .245], [.28, 0, .305], [.40, 0, .345], [.54, 0, .325], [.68, 0, .235], [.79, 0, .105], [.845, 0, .00]], trail: [[.19, 0, .175], [.28, 0, .140], [.40, 0, .165], [.52, 0, .150], [.65, 0, .085], [.765, 0, .010], [.84, 0, -.025]] }); P.push(f, mirror(f, 4));
  const h = fin({ id: 5, len: TURT.L, at: .8, thick: .030, tip: .3, seg: [n(12, k, 4), n(7, k, 3)], flex: 1, lead: [[.11, -.02, -.36], [.19, -.025, -.40], [.27, -.03, -.475], [.325, -.035, -.575]], trail: [[.07, -.02, -.47], [.11, -.025, -.545], [.17, -.03, -.62], [.275, -.035, -.655]] }); P.push(h, mirror(h, 6));
  P.push(tube({ pts: [[0, -.03, -.46, .040], [0, -.035, -.56, .024], [0, -.04, -.64, .005]], seg: [n(8, k, 3), n(8, k, 4)], id: 7, flex: 0 })); return P;
}
const TURT_V = /*glsl*/`uniform vec4 G[4];out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){
  vec3 p=position,n=normal;q=part;t=iD;int id=partId(part);M=p;
  if(id==3||id==4){float s=id==3?1.:-1.,b=part.w;vec4 g=G[id==3?0:1];vec3 r=vec3(s*.24,-.018,.215);p.y+=r.y;
    hinge(p,n,r,vec3(1,0,0),g.z*(.30+.70*b));hinge(p,n,r,vec3(0,1,0),s*(g.y+.16*b*b));hinge(p,n,r,vec3(0,0,1),s*(g.x+g.w*b*b));}
  if(id==5||id==6){float s=id==5?1.:-1.;hinge(p,n,vec3(s*.12,-.02,-.42),nrm(vec3(0,1,0)),s*(-.12+.25*part.w*G[2].w)+iC.z*.5);hinge(p,n,vec3(s*.12,-.02,-.42),vec3(1,0,0),G[2].z*(.4+part.w)-iC.w*.4);}
  if(id==1||id==2){ // the neck turns the head
    float b=id==2?1.:smoothstep(.27,.49,p.z);hinge(p,n,vec3(0,.0,.34),vec3(0,1,0),G[2].x*b);hinge(p,n,vec3(0,.0,.34),vec3(1,0,0),-G[2].y*b);}
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);
}`;
// plates of the head as in Chelonia: distance behind the tip of the beak, distance round the head from its middle line (metres, one side; the pattern is mirrored)
const HEADP = [[.040, .013], [.074, 0], [.070, .034], [.104, 0], [.108, .036], [.143, .019], [.140, .052], [.092, .070], [.110, .083], [.098, .104], [.128, .108], [.142, .082], [.168, 0], [.166, .038], [.164, .070], [.160, .104]];
const TURT_F = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
const vec2 HP[16]=vec2[16](${HEADP.map((p) => `vec2(${p[0].toFixed(3)},${p[1].toFixed(3)})`).join(',')});
// the scales of the skin: distance to the nearest edge, a number per scale
vec2 cells(vec2 u){vec2 c=floor(u),f=u-c,m1,m2;float a=9.,b=9.,k=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(float(i),float(j));vec3 h=h31(dot(c+g,vec2(1.,57.)));vec2 r=g+.5+(h.xy-.5)*.55-f;float d=dot(r,r);if(d<a){b=a;m2=m1;a=d;m1=r;k=h.z;}else if(d<b){b=d;m2=r;}}return vec2(dot(.5*(m1+m2),normalize(m2-m1+vec2(1e-5))),k);}
vec2 plates(vec2 u){vec2 m1,m2;float a=9.,b=9.,k=0.,w=0.;for(int i=0;i<16;i++){vec2 r=HP[i]-u;float d=dot(r,r);if(d<a){b=a;m2=m1;a=d;m1=r;k=float(i);w=HP[i].y;}else if(d<b){b=d;m2=r;}}float e=dot(.5*(m1+m2),normalize(m2-m1+vec2(1e-6)));if(w>.005)e=min(e,u.y);return vec2(e,h11(k*3.7+1.));}
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),g=.45,tl=0.;vec4 a=noid(M+t.w,1.3,D),b=noid(M+t.w*3.,7.,D),f=noid(M+t.w,28.,D);
  vec3 cream=vec3(.52,.44,.29),skin=vec3(.075,.062,.042);
  if(id==0&&q.y>.5){
    // the shell: five plates down the middle, four on each side, a rim of small ones. The seams waver a little. Each plate fans out in streaks from the corner it grew from and
    // carries growth lines along its younger edges; the older, the more worn. Algae sit in patches and along the seams
    vec2 wob=(b.rg-.5)*.012;float x=abs(M.x)+wob.x,z=M.z+wob.y,zi=(.27-z)/.150,fz=fract(zi),vw=.128-.058*abs(fz-.5)*2.,i=floor(zi),d,k,r=q.x;vec2 o1;
    float dr=(r-.865)*.40;
    if(zi<0.||zi>=5.){d=min(abs(zi<0.?zi:zi-5.)*.15,dr<0.?-dr:9.);vw=.0;i=zi<0.?0.:4.;}
    if(r>.865){float an=atan(M.x,z-(-.085))*4.138;k=60.+floor(an);d=min(dr,min(fract(an),1.-fract(an))*.085);o1=vec2(x,z)-vec2(0.,-.085);float ra=length(o1);o1=vec2((fract(an)-.15)*.09,dr);}
    else if(x<vw){d=min(min(fz,1.-fz)*.150,(vw-x)*.85);k=i;o1=vec2(M.x,z-(.27-(i+.86)*.150));}
    else{float y=zi+.5+(x-.12)*.55,e=fract(y);if(y<1.){e=.5;}if(y>5.){e=.5;}k=10.+floor(y)+(M.x>0.?20.:0.);d=min(min(min(e,1.-e)*.150,(x-vw)*.85),-dr);o1=vec2(x-.105,z-(.27-(floor(y)-.5+.74)*.150));}
    vec3 h=h31(k*7.+t.w*50.);float l=length(o1),far1=smoothstep(.0006,.003,px);
    vec3 dr3=vec3(o1/max(l,.004),l*.7)+(b.rgb-.5)*.22;vec4 s=noi(dr3*vec3(.22,.22,.6)+h,max(0.,log2(px*130.))),s2=noi(dr3*vec3(.62,.62,.9)+h.yzx,max(0.,log2(px*300.))),s3=noi(dr3*vec3(1.7,1.7,1.4)+h.zxy,max(0.,log2(px*800.)));
    float st=s.r*.50+s2.r*.38+s3.g*.24-.06+(h.z-.5)*.10;st=mix(.40,st,smoothstep(.0,.05,l));
    c=mix(vec3(.034,.019,.012),vec3(.125,.056,.024),smoothstep(.38,.49,st));c=mix(c,vec3(.215,.115,.040),smoothstep(.48,.60,st)*.85);c=mix(c,vec3(.36,.255,.10),smoothstep(.59,.70,st+.05*s3.r)*.7);
    c=mix(c,vec3(.082,.070,.036),.12+.30*smoothstep(.4,.7,a.g));                                      // horn dulled by wear
    float ring=sin(d*820.+(b.b-.5)*7.+h.x*6.),rk=smoothstep(.055,.008,d)*smoothstep(.0,.004,d)*(1.-smoothstep(.0007,.0022,px));c*=1.+.10*ring*rk;
    float w=.0016+px*.6,e=1.-smoothstep(w*.6,w*2.2,d),lip=smoothstep(.013,.003,d);c=mix(c,vec3(.20,.155,.085),lip*.35*(.4+f.r));c=mix(c,vec3(.040,.034,.022),e*.70);gAO=1.-.28*smoothstep(.010,.0,d);
    n=nrm(n+(vec3(s2.r,.5,s.b)-.5)*.16+(vec3(b.r,b.b,b.g)-.5)*.16+(f.rgb-.5)*.18+vec3(o1.x*sign(M.x),0.,o1.y)/max(l,.01)*ring*rk*.05);g=.34*(1.-e*.5);
    // algae: a dull green felt, thicker towards the back and in the seams; a few pale barnacles
    float al=smoothstep(.50,.72,a.r*.72+f.g*.22+.10*smoothstep(.0,-.4,M.z)+lip*.10);c=mix(c,mix(vec3(.040,.050,.022),vec3(.105,.112,.055),f.b),al*.55);g*=1.-.8*al;
    for(int j=0;j<2;j++){vec3 hb=h31(float(j)*5.3+t.w*70.);vec2 bc=vec2(M.x,M.z)-vec2(hb.x*.46-.23,-.08+(hb.y-.5)*.62);float rb=length(bc),R=.006+.007*hb.z;if(rb<R*1.15){float m=smoothstep(R*1.1,R*.96,rb),hole=smoothstep(R*.30,R*.12,rb)*.6;c=mix(c,mix(vec3(.40,.38,.31)*(.66+.35*sq(sin(atan(bc.y,bc.x)*3.))),vec3(.05,.045,.04),hole),m*.9);n=nrm(n+vec3(bc.x,0.,bc.y)/R*.8*m*(1.-hole));gAO*=1.-.3*m*smoothstep(R*.8,R*1.1,rb);}}
  }else if(id==0){ // under side: ivory plates
    float x=abs(M.x),z=M.z,d=min(min(x*1.2,abs(fract((z+.03*x)/.155)-.5)*.155),abs(x-.175-.02*sin(z*9.)));c=mix(vec3(.60,.52,.33),vec3(.74,.68,.50),a.g);c*=.80+.20*smoothstep(.0,.006+px,d);c*=.84+.32*b.g;c=mix(c,vec3(.34,.30,.20),smoothstep(.58,.75,f.r*.5+b.b*.5)*.4);g=.3;
  }else if(id==2){ // eye: large and dark, a wet glint, heavy lids with a pale rim
    vec3 e=nrm(vec3(abs(M.x)-.0455,M.y-.036,M.z-.597));float up=e.y+.25*e.z,op=G2,u1=.46*op,l1=-.46*op;float lid=max(smoothstep(u1-.02,u1+.08,up),smoothstep(l1+.02,l1-.08,up));
    float r=length(e.yz-vec2(-.02,.18));c=mix(vec3(.003),vec3(.085,.055,.028),smoothstep(.40,.50,r));c=mix(c,vec3(.004),smoothstep(.62,.72,r)*.8);vec3 lc=mix(skin*1.3,cream*.8,smoothstep(.10,.0,min(abs(up-u1-.07),abs(up-l1+.07)))*.6);lc*=.75+.5*smoothstep(.3,.7,fract(up*7.));c=mix(c,lc,lid);g=mix(1.3,.4,lid);
    c+=vec3(.6,.75,.8)*pow(max(dot(reflect(-V,nrm(N)),nrm(vec3(.2,.95,0)+V*.6)),0.),70.)*(1.-lid)*.9;gAO=1.-.4*lid;
  }else{
    // skin. Head: large plates, dark brown, each with a pale border that is widest on the cheeks. Flippers: a row of long scales on the front edge, a second one behind it, small ones over the rest
    float pale=0.,ed,num,w,bl;vec3 sc;
    if(id==1){float db=.67-M.z,wr=atan(abs(M.x),M.y-.002)*.052;vec2 u=vec2(db,wr)+(f.rg-.5)*.0035;vec2 e=plates(u),e2=cells(vec2(db*70.,wr*62.)+t.w*20.);
      float nk=smoothstep(.166,.184,db+(b.r-.5)*.02),jaw=smoothstep(.108,.122,wr);nk=max(nk,jaw);ed=mix(e.x,e2.x*.013,nk);num=mix(e.y,e2.y,nk);w=mix(.0010+.0022*smoothstep(.055,.085,wr),.0016,nk);
      bl=mix(.80,.26,smoothstep(.165,.22,db));pale=smoothstep(.006,-.034,M.y)*.9;
      sc=mix(vec3(.040,.026,.016),vec3(.150,.085,.040),num*.7+(b.r-.5)*.8+.15);sc=mix(sc,vec3(.24,.150,.070),smoothstep(.55,.75,f.b)*.35);
      sc=mix(sc,vec3(.125,.088,.045)*(.6+.8*b.g),smoothstep(.17,.26,db)*.75);}
    else{float y=q.y,sp=q.w*(id<5?1.:.55);vec2 e;tl=.12*smoothstep(.2,1.,q.w);w=.05;
      float r1=smoothstep(.155,.165,y),r2=smoothstep(.31,.32,y);
      float x1=sp*13.+.25,x2=sp*15.+.4;vec2 a1=vec2(min(min(fract(x1),1.-fract(x1))*.045,(.16-y)*.13),h11(floor(x1)+t.w*9.)),a2=vec2(min(min(fract(x2),1.-fract(x2))*.040,min(y-.16,.315-y)*.13),h11(floor(x2)+31.));
      vec2 e3=cells(vec2(sp*25.+y*2.5,y*7.5)+t.w*20.);e3.x*=.026;e=r1<.5?a1:r2<.5?a2:e3;ed=e.x;num=e.y;w=mix(.0011,.0007,r2);bl=mix(.60,.48,r2)*(1.-.35*smoothstep(.3,.7,b.g));
      sc=mix(vec3(.022,.016,.014),vec3(.095,.054,.032),num*.55+(b.r-.5)*.9+.18);}
    w=w+px*.45;float k1=1.-smoothstep(w*.5,w*2.3,ed+(f.r-.5)*.0012);c=mix(sc,cream*(.82+.3*b.b),k1*bl);c*=1.-.25*smoothstep(w*3.6,w*2.2,ed)*(1.-k1);
    if(id==1){float beak=smoothstep(.058,.034,q.x);c=mix(c,mix(vec3(.36,.29,.16),vec3(.17,.125,.07),smoothstep(.35,.7,noid(M*vec3(1.,.25,1.),24.,D).r)),beak);float m=1.-smoothstep(.010,.034,abs(q.y+.10+.9*max(q.x-.13,0.)));m*=smoothstep(.25,.21,q.x);gAO=1.-.6*m;c*=1.-.6*m;c=mix(c,vec3(.66,.58,.40)*(.76+.4*b.g),sat(pale)*mix(.80,.42,smoothstep(.34,.46,q.x)));
      float fold=sin(M.z*150.+b.r*6.)*smoothstep(.20,.26,.67-M.z);c*=1.+.16*fold;n=nrm(n+vec3(0,0,.22)*fold);} // the neck is soft and wrinkled
    else c=mix(c,vec3(.50,.43,.28)*(.8+.35*b.g),smoothstep(.20,-.45,NM)*(.62-.36*smoothstep(.45,.95,q.w+(b.r-.5)*.5)));
    n=nrm(n+(vec3(b.r,b.b,b.g)-.5)*.16+(f.rgb-.5)*.20);g=.38;
  }
  vec3 N1=nrm(N);float nv=1.-sat(dot(N1,V)),low=smoothstep(.25,-.5,N1.y);
  gCau=1.5;gRim=1.15;o=vec4(shade(c,P,n,V,g,tl,wUp*(.10*nv*nv*smoothstep(-.1,.8,N1.y))+c*wUp*(low*exp(-max(P.y,0.)*.3)*max(caustic(vec3(P.x,-P.y,P.z),.12)-.55,0.))),1);
}`.replace('op=G2', 'op=t.r').replace('-.45,NM)', '-.45,dot(nrm(N),upv))').replace('flat in vec4 t;', 'flat in vec4 t;flat in vec3 upv;');
// ---- module
export function create(ctx) {
  const objects = [], jobs = [], focus = new Float32Array(3), parts = [], riders = [];
  if (ctx.dive == 1) parts.push(whales(ctx, objects, jobs, focus, riders));
  if (ctx.dive == 0) parts.push(manta(ctx, objects, jobs, focus, riders), turtle(ctx, objects, jobs, riders));
  // big animals are obstacles, and things to flee from, for everyone who asks ctx.solids; giants keeps these spheres up to date
  for (const p of parts) p.start();
  // start(): put everyone at the beginning of the scene; the app calls it in the dark, each time the viewer arrives
  return { objects, jobs, dive: ctx.dive, focus, riders, setQuality(q) { for (const p of parts) if (p.quality) p.quality(q); }, start() { for (const p of parts) p.start(); }, update(dt, time, cam) { for (let i = 0; i < parts.length; i++) parts[i](dt, time, cam); } };
}
// walk m metres along a course (back if negative), in short steps
function walk(track, u, m) { const k = Math.ceil(Math.abs(m) / .25); for (let i = 0; i < k; i++) u = track.go(u, m / k); return u; }
function solid(ctx, r) { const k = ctx.nSolids; ctx.addSolid(0, -900, 0, r); return k * 4; }
// at the start of a scene the spheres wait far below, so nobody shies from where an animal was at the end of the last visit
function away(ctx, k) { return ctx.solids[k + 1] = -900; }

function whales(ctx, objects, jobs, focus, riders) {
  const rnd = ctx.rnd, G = new Float32Array(48), e = onWhale(EYE.s, EYE.a), f = (x) => x.toFixed(4);
  const defs = `#define EX ${f(e.p[0] - e.n[0] * .036)}\n#define EY ${f(e.p[1] - e.n[1] * .036)}\n#define EZ ${f(e.p[2] - e.n[2] * .036)}\n`;
  const swarm = ctx.swarm({ n: 3, radius: 8.6, dist: [15, 24], cap: [1, 2], mat: ctx.mat({ vs: WHALE_V, fs: WHALE_F.replace('void main', 'vec3 qz(vec3 f){return nrm(vec3(0,1,0)-f*f.y);}\nvoid main'), swarm: true, defs, uniforms: { G: { value: G } } }) });
  objects.push(...swarm.objects); const geos = [];
  for (const k of [.28, .52, 1]) { const w = whaleParts(k, rnd); jobs.push(...w.jobs, () => { geos.unshift(merge(w.P)); if (geos.length == 3) swarm.setGeo(geos); }); }
  swarm.D[3] = .25; swarm.D[7] = .75; swarm.D[11] = 1.25; swarm.A[7] = HUMP.calf / HUMP.L; swarm.A[11] = HUMP.escort / HUMP.L;
  // The scene is staged for a swimmer who glides 16 m along the way of path.js (dive 1). The courses stand still in the water; seconds are those since his arrival.
  // Mother: up from the deep under his feet (5), round in front of him against the light (12 to 19), close past on his left with her eye on him (22 to 27), a wide
  // turn far behind his back, and once more straight over his head against the sun (68 to 80), before she leaves ahead. The way back to the start is never seen
  const track = new Track([[-6, -12, -17], [-2, -9.6, -9], [3.6, -6.8, -2.2], [7, -2.8, 4.4], [5.4, 2.2, 10], [.6, 4.6, 12.2], [-3.7, 3.3, 9.2], [-4.7, 1.1, 4], [-5, .3, -2], [-4.6, -.6, -9], [.6, -1.6, -15.4], [8.4, -1.4, -17.6], [14.6, 0, -13], [14.4, 2.6, -5.4],
    [9.6, 5.2, 1.6], [4.2, 6.8, 7.4], [.6, 7.4, 13.8], [-1.4, 6.8, 21], [-3.4, 5.2, 28.6], [-8, 2.4, 37], [-18, -2, 44], [-32, -6, 38], [-38, -10, 16], [-30, -13, -8], [-16, -14, -20]]);
  // Escort: only a shape in the haze. He crosses ahead from left to right, below the light, while she is behind (30 to 46), then falls in far behind her
  const track2 = new Track([[-30, -7, 4], [-24, -5.6, 14], [-15, -4.4, 21.4], [-4, -4, 25.4], [8, -4.6, 26], [18, -5, 21], [22.6, -4.4, 11], [20, -2, 0], [13.4, 1.4, -8.4], [5, 3.6, -9.6], [-1.6, 4.2, -4], [-6, 3.6, 5], [-9, 2, 15], [-14, -1, 28], [-26, -5, 36], [-40, -9, 26], [-40, -9, 8]]);
  const M = new Rider(swarm, 0, { ...HUMP, bank: 3.2, tau: .35, tauK: 1.4, bendMax: .6 }, .1), C = new Rider(swarm, 1, { ...HUMP, L: HUMP.calf, bank: 2.6, tau: .4, tauK: .8, bendMax: .7 }, .6), E = new Rider(swarm, 2, { ...HUMP, L: HUMP.escort, bank: 3.2, tau: .35, tauK: 1.4, bendMax: .6 }, .35);
  riders.push(M, C);
  // spheres that stand for the whales, for everyone who has to keep clear: six along the mother, one round the calf, three along the escort
  const at = [5.4, 3.2, 1.0, -1.2, -3.4, -5.8, 0, 3.6, 0, -4], rad = [1.0, 1.7, 1.8, 1.5, 1.1, 1.2, 1.3, 1.5, 1.7, 1.2], NW = at.length, S = rad.map((r) => solid(ctx, r)), w = new Float64Array(3), pc = new Float64Array(4), lk = new Float64Array(3), eyeAt = new Float64Array(1), pk = [0, 0, 0];
  // where the calf keeps beside her: seconds, metres to her right, up, ahead. Over her back while she passes him, out at her side where the two are seen against the sun
  const place = curve([[0, -2.6, 1.6, .2], [8, -2.5, 2.3, -.4], [17, -1.9, 2.8, -.6], [27, -1.7, 2.9, -1.0], [40, -2.6, 2.3, 0], [62, -3.5, .7, -.4], [84, -3.6, .5, .6], [110, -2.7, 2.2, 0]]);
  let u = 0, v = HUMP.U, clock = 0, beat = 1, cb = 1, blink = 3, cblink = 5, u2 = 0, v2 = HUMP.U, eb = 1;
  ctx.whales = new Float32Array(NW * 4); // the same spheres for the sardines
  const breath = new Breath(ctx, objects, jobs, 72), pod = dolphins(ctx, objects, jobs, riders, S); riders.push(E);
  // at the start of the scene she is deep down behind him
  const start = () => { clock = 0; u = 1; u2 = walk(track2, 0, -26); v = v2 = HUMP.U; beat = cb = eb = 1; M.rest(); C.rest(); E.rest(); breath.born.fill(-99); for (let i = 0; i < NW; i++) { ctx.whales[i * 4 + 1] = away(ctx, S[i]); } pod.start(); }; start();
  const run = (dt, time, cam) => {
    dt = Math.min(dt, .1); clock += dt;
    // four or five beats, then a long glide
    const cyc = clock % 37, want = cyc < 23 ? 1 : .08; beat += (want - beat) * (1 - Math.exp(-dt / 2.2)); v += (HUMP.drag * (HUMP.U * HUMP.U * 1.08 * beat * beat - v * v)) * dt; v = Math.max(v, 1.2);
    u = track.go(u, v * dt); track.at(u, _p); let x = _p[0], y = _p[1], z = _p[2]; const hx = _p[3], hy = _p[4], hz = _p[5];
  // over the sardines, not through them
    const ball = ctx.baitBall; if (ball) { const dx = x - ball[0], dy = y - ball[1] + 1.5, dz = z - ball[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, q = keepOff(d, ball[3] + 2.8) / d - 1; x += dx * q; y += dy * q; z += dz * q; }
    if (ctx.shy) { const dx = x - cam[0], dy = y - cam[1], dz = z - cam[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, q = keepOff(d, 4.4) / d; x = cam[0] + dx * q; y = cam[1] + dy * q; z = cam[2] + dz * q; }
    M.amp = beat; const d = M.local(cam[0], cam[1], cam[2], lk), near = ease(17, 8, d);
    // near the viewer she rolls a little on her side to bring the eye round
    M.roll += ((-lk[0] * .34 * near + .10 * Math.sin(clock * .17)) - M.roll) * (1 - Math.exp(-dt / 2.5)); M.move(dt, x, y, z, hx, hy, hz);
    flippers(0, M, clock, beat, lk[0] < 0 ? -near : near, 1); look(0, M, cam, near, blinkAt(clock, blink, 6.3));
    // the calf keeps close above her flank, sliding forward and back along her
    place(clock, pk); M.world(pk[0] - .12 * Math.sin(clock * .33), pk[1] + .15 * Math.sin(clock * .41 + 1), pk[2], w);
    if (!C.on) { pc[0] = w[0] - M.F[0] * v * .9; pc[1] = w[1] - M.F[1] * v * .9; pc[2] = w[2] - M.F[2] * v * .9; } const q = 1 - Math.exp(-dt / .9); pc[0] += (w[0] - pc[0]) * q + 0; pc[1] += (w[1] - pc[1]) * q; pc[2] += (w[2] - pc[2]) * q;
    const cc = (clock + 5) % 19, cw = cc < 11.5 ? 1 : .1; cb += (cw - cb) * (1 - Math.exp(-dt / .9)); C.amp = cb;
    const dc = C.local(cam[0], cam[1], cam[2], lk), nc = ease(15, 6, dc); C.roll += (.22 * Math.sin(clock * .23) - .16 * nc - C.roll) * (1 - Math.exp(-dt / 1.5)); C.move(dt, pc[0], pc[1], pc[2], M.F[0], M.F[1], M.F[2]);
    flippers(4, C, clock * 1.7 + 3, cb, 0, 1.15); G[16] += .22; G[20] += .22; look(4, C, cam, nc, blinkAt(clock, cblink, 4.7));
    // the escort goes his own way, never close
    { const cy = (clock + 21) % 33; eb += ((cy < 20 ? 1 : .08) - eb) * (1 - Math.exp(-dt / 2.2)); v2 += (HUMP.drag * (HUMP.U * HUMP.U * 1.08 * eb * eb - v2 * v2)) * dt; v2 = Math.max(v2, 1.2); u2 = track2.go(u2, v2 * dt); track2.at(u2, _p); let X = _p[0], Y = _p[1], Z = _p[2]; const fx = _p[3], fy = _p[4], fz = _p[5];
      { const dx = X - M.x, dy = Y - M.y, dz = Z - M.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, q = keepOff(d, 9) / d - 1; X += dx * q; Y += dy * q; Z += dz * q; }
      E.amp = eb; E.roll = .12 * Math.sin(clock * .15 + 2); E.move(dt, X, Y, Z, fx, fy, fz); flippers(8, E, clock * .9 + 7, eb, 0, 1); G[40] = 1; G[43] = 1; }
    for (let i = 0; i < NW; i++) { const r = i < 6 ? M : i < 7 ? C : E, k = S[i], q = i * 4; r.world(0, i == 6 ? 0 : -.2, at[i], w); ctx.whales[q] = ctx.solids[k] = w[0]; ctx.whales[q + 1] = ctx.solids[k + 1] = w[1]; ctx.whales[q + 2] = ctx.solids[k + 2] = w[2]; ctx.whales[q + 3] = rad[i]; }
    focus[0] = M.x; focus[1] = M.y; focus[2] = M.z; swarm.commit(cam);
    // a trickle of air from her blowholes now and then, a little from the calf
    const pb = (clock + 13) % 24, qb = (clock + 4) % 17; if (pb < 5) { M.world(0, .60, 4.72, w); breath.puff(13 * (1 - pb / 6), dt, w[0], w[1], w[2], M.F[0] * v, M.F[1] * v, M.F[2] * v, clock, .040, .13); } if (qb < 1.6) { C.world(0, .235, 1.75, w); breath.puff(9, dt, w[0], w[1], w[2], C.F[0] * v, C.F[1] * v, C.F[2] * v, clock, .017, .05); }
    breath.run(dt, clock, cam); pod(dt, clock, cam);
  };
  // weaker phones: the finest whale only from close by or not at all, coarser company, three dolphins instead of five
  run.quality = (q) => { swarm.cap[0] = q > .5 ? 1 : 0; swarm.dist[0] = q > .9 ? 225 : 100; swarm.cap[1] = q > .5 ? 2 : 1; pod.quality(q); };
  run.start = start; return run;
  // slow lids: closed for a third of a second
  function blinkAt(t, a, every) { const x = (t + a) % every; return 1 - ease(0, .28, x) + ease(.45, .95, x); }
  function look(k, r, cam, near, open) {
    for (let j = 0; j < 2; j++) { eyeAt[0] = (j ? -1 : 1) * e.p[0] * r.L / HUMP.L; r.world(eyeAt[0], e.p[1] * r.L / HUMP.L, e.p[2] * r.L / HUMP.L, w); r.local(cam[0] - w[0] + r.x, cam[1] - w[1] + r.y, cam[2] - w[2] + r.z, lk); if (!j && lk[0] > 0) break; } const l = lk; // where the eye points: at the viewer if it can, otherwise ahead and out
    const s = l[0] < 0 ? -1 : 1, x = s * Math.max(Math.abs(l[0]), .75); let y = l[1] * near, z = l[2] * near + .25 * (1 - near); y = clamp(y, -.35, .35); z = clamp(z, -.6, .6); G[(k + 2) * 4] = x; G[(k + 2) * 4 + 1] = y; G[(k + 2) * 4 + 2] = z; G[(k + 2) * 4 + 3] = open;
  }
  function flippers(k, r, t, beat, wave, m) {
    const turn = clamp(r.K[0] * r.R[0] + r.K[1] * r.R[1] + r.K[2] * r.R[2], -.12, .12), sc = (.10 + .10 * (1 - beat)) * m;
    for (let s = 0; s < 2; s++) { const o = (k + s) * 4, g = s ? -1 : 1, p = t * .52 + s * .35; // right, left
      G[o] = -.52 + sc * Math.sin(p) - g * turn * 2.2 + .22 * Math.max(0, g * wave); G[o + 1] = .62 - .14 * (1 - beat) + .10 * Math.sin(p * .61 + 1) - .1 * Math.max(0, g * wave); G[o + 2] = .10 * Math.cos(p) - .05; G[o + 3] = -.18 + .55 * sc * Math.sin(p - 1.1) * 1.6; }
  }
}

function dolphins(ctx, objects, jobs, riders, S) {
  const N = 5, swarm = ctx.swarm({ n: N, radius: 1.2, dist: [6, 13], cap: [2, 3], mat: ctx.mat({ vs: DOLPH_V, fs: DOLPH_F, swarm: true }) }), geos = []; objects.push(...swarm.objects);
  for (const k of [.32, .55, 1]) { let P; jobs.push(() => { P = dolphin(k); for (const a of P) normals(a); }, () => { geos.unshift(merge(P)); if (geos.length == 3) swarm.setGeo(geos); }); }
  // high across the light ahead of him (1 to 9), round behind, then they race past on his right (37 to 40) and over the sardines, two rounds outside the school while
  // it holds him (44 to 64), and up into the sun just before the whales come over
  const track = new Track([[-20, 5, 9], [-12, 7, 13], [-3, 8.6, 15.4], [6.4, 9, 14.6], [14.6, 7, 9], [19.4, 4.6, -1], [18, 3, -13], [10.6, 2, -19], [6, 1.2, -11.6], [4.2, .7, -3], [3.7, .4, 5.4], [3.6, 1.4, 10.4], [3.2, 5, 14.6], [-.6, 4.6, 20], [-7, 2, 18.6], [-8.6, -.4, 11.6], [-5.6, -2, 4.6], [1.6, -2, 2], [8.2, .2, 5.4], [9.6, 2.6, 12.4],
    [5.4, 3.2, 19], [-2.4, 2, 20.6], [-8.4, .6, 15.6], [-8, 1, 7.6], [-2.4, 3, 3.2], [4, 6, 5.4], [5.6, 9.2, 11.6], [2.8, 11.6, 18.4], [-2, 12.6, 26], [-6, 11, 36], [-14, 8, 44], [-28, 4, 40], [-36, 2, 22]]);
  const R = [], O = new Float64Array(N * 3), W = new Float64Array(N * 3), us = new Float64Array(N), sol = [], sd = [.3, 2.4, 4.4, 1.2, 5.6]; let v = DOLPH.U, beat = 1;
  for (let i = 0; i < N; i++) { R.push(new Rider(swarm, i, { ...DOLPH, U: DOLPH.U, bank: 3.4, tau: .12, tauK: .35, bendMax: .8 }, .2 + i * .31)); swarm.A[i * 4 + 3] = [1, .93, .87, .97, .90][i]; const c = .94 + .08 * (i % 3); swarm.D[i * 4] = c; swarm.D[i * 4 + 1] = c; swarm.D[i * 4 + 2] = c; swarm.D[i * 4 + 3] = (.15 + .33 * i) % 1; sol.push(solid(ctx, 1.1)); }
  ctx.predators = new Float32Array(N * 4); const NW = S.length, side = [0, 1.25, -1.2, .7, -.8]; for (const r of R) riders.push(r); const seen = new Uint8Array(N);
  const start = () => { for (let i = 0; i < N; i++) { us[i] = walk(track, 0, -[0, 1.5, 3, 6, 7.5][i]); R[i].rest(); seen[i] = 0; ctx.predators[i * 4 + 1] = away(ctx, sol[i]); } O.fill(0); W.fill(0); v = DOLPH.U; beat = 1; };
  const run = (dt, clock, cam) => {
    // bursts of beats with short glides between
    const c = clock % 7.3, want = c < 5.1 ? 1 : .1; beat += (want - beat) * (1 - Math.exp(-dt / .35)); v += DOLPH.drag * (DOLPH.U * DOLPH.U * 1.18 * beat * beat - v * v) * dt * 2; v = Math.max(v, 2.2);
    for (let i = 0; i < N; i++) {
      const r = R[i], t = clock * .37 + sd[i]; us[i] = track.go(us[i], (v + .21 * Math.cos(t * .8)) * dt); track.at(us[i], _p);
      // side by side, changing places slowly
      let fx = _p[3], fy = _p[4], fz = _p[5]; const l = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz), h = 1 / Math.max(Math.sqrt(fx * fx + fz * fz), 1e-3), a = side[i] + .3 * Math.sin(t + i), b = .45 * Math.sin(t * .77 + i * 2.1);
      let x = _p[0] + fz * h * a, y = _p[1] + b, z = _p[2] - fx * h * a; fx *= l; fy *= l; fz *= l; y = Math.min(y, ctx.surf - .42);
      // round the whales, along the edge of the sardines, round the viewer, each other and the sailfish, looking most of a second ahead: a sidestep of limited speed on top of the course
      const X = x + fx * v * .8, Y = y + fy * v * .8, Z = z + fz * v * .8, ball = ctx.baitBall, j = i * 3; let ox = 0, oy = 0, oz = 0;
      for (let q = 0; q < NW + 2 + N + 4; q++) {
        let cx, cy, cz, m; if (q < NW) { const k = S[q]; cx = ctx.solids[k]; cy = ctx.solids[k + 1]; cz = ctx.solids[k + 2]; m = ctx.solids[k + 3] + 2.0; } else if (q > NW + 1) { const f = q - NW - 2; if (f < N) { if (f >= i) continue; const k = f * 4; cx = ctx.predators[k] + fx * v * .8; cy = ctx.predators[k + 1] + fy * v * .8; cz = ctx.predators[k + 2] + fz * v * .8; m = 1.7; } else { const A = ctx.sails, k = (f - N) * 4; if (!A || k >= A.length) continue; cx = A[k]; cy = A[k + 1]; cz = A[k + 2]; m = 2.6; } } else if (q == NW) { if (!ball) continue; cx = ball[0]; cy = ball[1]; cz = ball[2]; m = ball[3] * .9 + .3; } else { if (!ctx.shy) continue; cx = cam[0]; cy = cam[1]; cz = cam[2]; m = 2.9; }
        const dx = X + ox - cx, dy = Y + oy - cy, dz = Z + oz - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6; if (d > 14) continue; const g = keepOff(d, m) / d - 1; ox += dx * g; oy += dy * g; oz += dz * g;
      }
      let ax = (ox - O[j]) * 1.7, ay = (oy - O[j + 1]) * 1.7, az = (oz - O[j + 2]) * 1.7; const al = Math.sqrt(ax * ax + ay * ay + az * az), lim = al > 1.2 ? 1.2 / al : 1, e = 1 - Math.exp(-dt / .4); if (!seen[i]) { O[j] = ox; O[j + 1] = oy; O[j + 2] = oz; seen[i] = 1; ax = ay = az = 0; }
      W[j] += (ax * lim - W[j]) * e; W[j + 1] += (ay * lim - W[j + 1]) * e; W[j + 2] += (az * lim - W[j + 2]) * e; O[j] += W[j] * dt; O[j + 1] += W[j + 1] * dt; O[j + 2] += W[j + 2] * dt;
      x += O[j]; y = Math.min(y + O[j + 1], ctx.surf - .42); z += O[j + 2]; if (ctx.shy) { const dx = x - cam[0], dy = y - cam[1], dz = z - cam[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, g = keepOff(d, 1.9) / d; x = cam[0] + dx * g; y = cam[1] + dy * g; z = cam[2] + dz * g; }
      // now and then one turns once about its own length for the fun of it
      const w = (clock + i * 9.7) % 29; r.amp = beat; r.roll = TAU * ease(0, 2.6, w) + .18 * Math.sin(t * 1.3); r.move(dt, x, y, z, fx, fy, fz);
      ctx.solids[sol[i]] = r.x; ctx.solids[sol[i] + 1] = r.y; ctx.solids[sol[i] + 2] = r.z; const f = i * 4; ctx.predators[f] = r.x; ctx.predators[f + 1] = r.y; ctx.predators[f + 2] = r.z; ctx.predators[f + 3] = .5;
    }
    swarm.commit(cam);
  };
  run.quality = (q) => { swarm.n = q > .5 ? N : 3; swarm.cap[0] = q > .9 ? 2 : q > .5 ? 1 : 0; };
  run.start = start; return run;
}

// keep a course clear of the sea bed and of standing obstacles: push the points of the curve out until it is
// clear = height above the ground, wide = distance from solid things, span = reach of the wings, whose tips beat .7 m down and lower still in a banked turn
function clearCourse(ctx, track, clear, wide, span = 0) {
  const N = track.N; for (let pass = 0; pass < 10; pass++) {
    let bad = false; for (let k = 0; k < N * 6; k++) {
      const u = k / 6; track.at(u, _p); const x = _p[0], y = _p[1], z = _p[2]; let need = 0;
      if (ctx.ground) need = Math.max(need, ctx.ground(x, z) + clear - y, ctx.ground(x + wide * .7, z) + clear * .7 - y, ctx.ground(x - wide * .7, z) + clear * .7 - y);
      if (span && ctx.ground) for (let a = 0; a < 8; a++) need = Math.max(need, ctx.ground(x + span * Math.sin(a * .785), z + span * Math.cos(a * .785)) + 1.7 - y);
      let px = 0, py = Math.max(need, 0), pz = 0;
      for (let i = 0; i < ctx.nSolids; i++) { const q = i * 4, S = ctx.solids; if (S[q + 1] < -800) continue; const dx = x - S[q], dy = y - S[q + 1], dz = z - S[q + 2], d = Math.hypot(dx, dy, dz) + 1e-6, g = S[q + 3] + wide - d; if (g > 0) { px += dx / d * g; py += dy / d * g; pz += dz / d * g; } }
      if (px * px + py * py + pz * pz > 4e-4) { bad = true; const i = Math.floor(u), f = u - i, a = track.pts[i], b = track.pts[(i + 1) % N], m = .6 * (1 - f), w = .6 * f; a[0] += px * m; a[1] += py * m; a[2] += pz * m; b[0] += px * w; b[1] += py * w; b[2] += pz * w; }
    }
    for (const p of track.pts) p[1] = Math.min(p[1], ctx.surf - 1); track.fit(); if (!bad) break;
  }
}
function manta(ctx, objects, jobs, focus, riders) {
  const G = new Float32Array(8), swarm = ctx.swarm({ n: 1, radius: 2.1, dist: [9, 20], mat: ctx.mat({ vs: MANTA_V, fs: MANTA_F, swarm: true, uniforms: { G: { value: G } } }) }), geos = []; objects.push(...swarm.objects); swarm.D[3] = .37;
  for (const k of [.32, .55, 1]) { const P = []; jobs.push(() => { P.push(mantaBody(k)); normals(P[0]); }, () => { P.push(...mantaBits(k)); }, () => { geos.unshift(merge(P)); if (geos.length == 3) swarm.setGeo(geos); }); }
  // in over the reef's arch, three backward somersaults in front of the viewer, up through the sun over his head, round over the left flank of the reef, and while he
  // swims towards the arch a last pass outside, right before him as he comes out (72 to 77); then slow rounds in the blue off the edge, where he comes to rest
  const P = [[9.3, 3.1, -1], [9.4, 3.2, 2.8], [9.2, 3.4, 7.6], [8, 3.6, 12.4], [5, 3.7, 15.6], [2.3, 3.6, 14.4], [1.1, 3.25, 11.6], [.85, 2.45, 9.0], [.7, 1.45, 6.9]], r = MANTA.loop, i0 = P.length; // i0 = start of the first loop
  for (let i = 0; i < 24; i++) { const a = i / 8 * TAU; P.push([.55 + i * .025, 1.1 + r * (1 - Math.cos(a)), 5.05 - r * Math.sin(a)]); }
  P.push([1.15, 1.18, 4.15], [1.15, 1.95, 2.85], [1.1, 2.85, 1.1], [.9, 3.2, -1.0], [-.7, 3.2, -3.0], [-3.2, 3.1, -3.6], [-5.8, 3.1, -2.2], [-7.4, 3.1, 1.0], [-7.8, 3.0, 5], [-7.4, 1.9, 9], [-5.7, 1.2, 12.9]);
  const i1 = P.length, NR = 10; for (let i = 0; i < NR + 8; i++) { const a = i / NR * TAU - .1; P.push([-2.3 + 3.6 * Math.sin(a), 2.1 - .8 * Math.cos(a), 19.8 - 3.8 * Math.cos(a)]); } // the rounds
  const track = new Track(P, i1, NR), M = new Rider(swarm, 0, { L: MANTA.L, U: MANTA.U, St: 0, sweep: 1, bank: 5.5, lift: .5, tau: .10, tauK: .45, bendMax: .75 }, .1); riders.push(M);
  jobs.push(() => clearCourse(ctx, track, 1.3, 1.2, 1.9)); const S = solid(ctx, .9); let u = 0, v = MANTA.U, clock = 0, beat = 1, feed = 0;
  // from the right flank of the reef round to the arch first, so the somersaults come half a minute into the scene
  const start = () => { u = 1.3; v = MANTA.U; feed = 0; clock = 2; beat = 1; G[1] = 0; M.rest(); away(ctx, S); };
  const run = (dt, time, cam) => {
    dt = Math.min(dt, .1); clock += dt;
    const eat = u > i0 - 2.5 && u < i0 + 23.5, c = clock % 21, want = eat ? .95 : c < 14 ? 1 : .12; beat += (want - beat) * (1 - Math.exp(-dt / .9)); v += ((eat ? 1.12 : MANTA.U) * (.80 + .26 * beat) - v) * (1 - Math.exp(-dt / 2.4)); feed += ((eat ? 1 : 0) - feed) * (1 - Math.exp(-dt / 1.1));
    u = track.go(u, v * dt); u = track.round(u); track.at(u, _p); let x = _p[0], y = _p[1], z = _p[2]; // the course is fixed to the reef
    if (ctx.shy) { const dx = x - cam[0], dy = y - cam[1] + .2, dz = z - cam[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, q = keepOff(d, 3.0) / d - 1; x += dx * q; y += dy * q; z += dz * q; }
    y = Math.min(y, ctx.surf - .9); M.amp = beat; M.sp.lift = .5 + 5 * feed; M.move(dt, x, y, z, _p[3], _p[4], _p[5]);
    // Rider's own Strouhal beat is off (St 0); mantas change their rate little with speed (Fish et al. 2016)
    M.hz = MANTA.f0 + MANTA.f1 * M.v / MANTA.L; M.ph = (M.ph + TAU * M.hz * dt) % TAU; swarm.C[0] = M.ph;
    G[0] = feed; const e = 1 - Math.exp(-dt / .6); G[1] += (clamp(-swarm.C[2] * .5, -.28, .28) - G[1]) * e; // the inner wing drops in a turn
    ctx.solids[S] = M.x; ctx.solids[S + 1] = M.y; ctx.solids[S + 2] = M.z; focus[0] = M.x; focus[1] = M.y; focus[2] = M.z; swarm.commit(cam);
  };
  run.start = start; return run;
}
function turtle(ctx, objects, jobs, riders) {
  const G = new Float32Array(16), swarm = ctx.swarm({ n: 1, radius: .95, dist: [6, 14], mat: ctx.mat({ vs: TURT_V.replace('flat out vec4 t;', 'flat out vec4 t;flat out vec3 upv;').replace('P=toWorld(p);', 'upv=qrot(iB,vec3(0,1,0));t.x=G[3].x;P=toWorld(p);'), fs: TURT_F, swarm: true, uniforms: { G: { value: G } } }) }), geos = []; objects.push(...swarm.objects); swarm.D[3] = .43;
  for (const k of [.32, .55, 1]) { const P = []; jobs.push(() => { P.push(turtleShell(k)); normals(P[0]); }, () => { P.push(...turtleBits(k)); }, () => { geos.unshift(merge(P)); if (geos.length == 3) swarm.setGeo(geos); }); }
  // through the arch and up the sand channel towards the viewer, past his left side (21), round behind him, then at his side at his own slow pace (36 to 52),
  // ahead of him through the arch (68), and slow rounds in the blue off the edge
  const P = [[.35, -.52, 11.4], [.15, -.72, 9.4], [.3, -.72, 7.2], [.25, -.6, 5], [-.4, -.35, 3.2], [-1.6, .05, 1.7], [-2.4, .6, .2], [-3.0, 1.1, -1.4], [-4.2, 1.5, -2.2], [-5.2, 1.6, -1.1], [-4.6, 1.5, .3], [-3.3, 1.2, 1.2], [-2.4, .9, 2.4],
    [-2.0, .7, 3.9], [-1.7, .5, 5.4], [-1.1, .0, 7.0], [-.3, -.35, 8.6], [-.1, -.35, 10.2], [-.5, .1, 12.0]], i1 = P.length, NR = 8; for (let i = 0; i < NR + 8; i++) { const a = i / NR * TAU + .9; P.push([-5.2 + 2.2 * Math.cos(a), .9 + .4 * Math.sin(a - .9), 10.9 + 2.1 * Math.sin(a)]); }
  const track = new Track(P, i1, NR), lead = curve([[11, .4], [12, .8], [13, 1.5], [14, 2.3], [15, 2.4], [16, 2.6], [18, 2.5]]), ld = [0]; // lead = how far ahead of him she keeps, by the points of her course
  const T = new Rider(swarm, 0, { ...TURT, bank: .7, tau: .3, tauK: .8, bendMax: .5 }, .95); riders.push(T); jobs.push(() => clearCourse(ctx, track, .9, .62));
  // the stroke as a table, so the frame loop only looks it up
  const TB = 128, tab = new Float32Array(TB * 3), kf = curve(TURT.stroke), o = []; for (let i = 0; i < TB; i++) { kf(i / TB, o); for (let a = 0; a < 3; a++) tab[i * 3 + a] = o[a]; }
  for (let pass = 0; pass < 40; pass++) { let px = tab[(TB - 1) * 3], py = tab[(TB - 1) * 3 + 1], pz = tab[(TB - 1) * 3 + 2]; for (let i = 0; i < TB; i++) for (let a = 0; a < 3; a++) { const k = i * 3 + a, q = a == 0 ? px : a == 1 ? py : pz, c = tab[k], w = tab[((i + 1) % TB) * 3 + a]; tab[k] = (q + 2 * c + w) / 4; if (a == 0) px = c; else if (a == 1) py = c; else pz = c; } }
  const pose = (f, a) => { f = (f - Math.floor(f)) * TB; const i = Math.floor(f), x = f - i; return tab[(i % TB) * 3 + a] * (1 - x) + tab[((i + 1) % TB) * 3 + a] * x; };
  const lk = new Float64Array(3), S = solid(ctx, .45), gl = TURT.glide; let u = 0, v = TURT.U, clock = 0, beat = 1, hy = 0, hp = 0;
  const start = () => { u = 0; v = TURT.U; clock = 2; beat = 1; hy = hp = 0; lk[0] = lk[1] = lk[2] = 0; T.rest(); away(ctx, S); };
  const run = (dt, time, cam) => {
    dt = Math.min(dt, .1); clock += dt;
    // three or four strokes, then a glide; the push comes from the downstroke and the sweep
    const c = (clock + 3) % 21, want = c < 14 ? 1 : 0; beat += (want - beat) * (1 - Math.exp(-dt / .8)); const f = T.ph / TAU, push = ease(0, .12, f) * (1 - ease(.32, .46, f)) * 2.6 * beat;
    v += TURT.drag * (TURT.U * TURT.U * 1.12 * (push + .12 * beat) - v * v) * dt; v = Math.max(v, .30);
    if (u > 10.8 && u < 18 && ctx.shy) { lead(u, ld); v += (clamp(.32 + .5 * (ld[0] - T.z + cam[2]), .2, .58) - v) * (1 - Math.exp(-dt / .7)); } // company: his pace, not hers
    u = track.go(u, v * dt); u = track.round(u); track.at(u, _p); let x = _p[0], y = _p[1], z = _p[2];
    if (ctx.shy) { const dx = x - cam[0], dy = y - cam[1], dz = z - cam[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, q = keepOff(d, 2.1) / d - 1; x += dx * q; y += dy * q; z += dz * q; }
    T.roll += ((lk[0] > 0 ? 1 : -1) * .55 * ease(5, 2.6, T.local(cam[0], cam[1], cam[2], lk)) * ctx.shy - T.roll) * (1 - Math.exp(-dt / 1.6)); // she leans her back towards him
    y += .025 * Math.sin(T.ph - 1.2) * beat; T.amp = 1; T.move(dt, x, y, z, _p[3], _p[4], _p[5]); const p = T.ph / TAU, turn = swarm.C[2];
    for (let s = 0; s < 2; s++) { const k = s * 4, g = s ? -1 : 1, e = pose(p, 0), t = pose(p - .075, 0); G[k] = gl[0] + (e - gl[0]) * beat - g * turn * .35; G[k + 1] = gl[1] + (pose(p, 1) - gl[1]) * beat + g * turn * .25; G[k + 2] = gl[2] + (pose(p, 2) - gl[2]) * beat; G[k + 3] = (t - e) * beat * .9 - .10; }
    // she turns her head to look at the viewer when he is near and not behind her
    const d = T.local(cam[0], cam[1], cam[2], lk), near = ease(6, 2.8, d) * ease(-.55, .0, lk[2]), k = 1 - Math.exp(-dt / .7); hy += (clamp(Math.atan2(lk[0], Math.max(lk[2], .15)) * .62, -.72, .72) * near + .10 * Math.sin(clock * .37) * (1 - near) - hy) * k; hp += (clamp(Math.asin(clamp(lk[1], -1, 1)), -.35, .45) * near - .05 * swarm.C[3] - hp) * k;
    G[8] = hy; G[9] = hp; G[10] = .10 * Math.sin(T.ph + 1) * beat; G[11] = .5 + .5 * Math.sin(clock * .5); const w = (clock + 2) % 7.1; G[12] = 1 - .97 * (ease(0, .2, w) - ease(.3, .65, w));
    ctx.solids[S] = T.x; ctx.solids[S + 1] = T.y; ctx.solids[S + 2] = T.z; swarm.commit(cam);
  };
  run.start = start; return run;
}
export { HUMP, DOLPH, MANTA, TURT, Track, Rider, keepOff, clamp, ease, dolphin, DOLPH_V, DOLPH_F, mantaBody, mantaBits, MANTA_V, MANTA_F, turtleShell, turtleBits, TURT_V, TURT_F, whaleParts, WHALE_V, WHALE_F, RAKE, Breath }; // for the more-*.js modules
