// Crowds: schools of thousands and lone travellers whose place is a plain function of time, so they can be as many as the picture can bear.
//
// class Crowd: n animals. where(i, t, o) writes the place of animal i at second t of the visit into o[0..2]; everything else follows from the way it
// really moves: nose along the path through the water (flow = the current it swims against, so a fish that holds its place faces into it), lean and bend
// from the turning, tail beat from the speed (Strouhal number, see school.js). off = metres it keeps from the viewer: the crowd parts round him and
// closes behind; floor = metres it keeps above ctx.ground. When = [first second, last second] it exists at all.
// class Way: a smooth line through points, by metres of its length. swirl() and stream() make the two kinds of where that most schools need.
// far(): a coat worked out per corner for animals too small to show scales. slim(): their model, 26 triangles.
import { ORD, quatFrom } from './core.js';
import { curve, merge } from './mesh.js';

export const TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const hash = (i, k = 0) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// value along keys [t, a, b, ...]: smooth, never overshoots
export const keys = (k) => { const f = curve(k), o = []; return (t) => f(t, o); };

export class Way {
  constructor(pts, closed = true, step = .12) {
    const N = pts.length, P = (i) => pts[closed ? (i % N + N) % N : cl(i, 0, N - 1)], M = closed ? N : N - 1, raw = []; let len = 0, last = null; const at = [0];
    for (let i = 0; i < M; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); for (let q = 0; q < 40; q++) { const x = q / 40, x2 = x * x, x3 = x2 * x, p = []; for (let k = 0; k < 3; k++) p.push(.5 * (2 * b[k] + (c[k] - a[k]) * x + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * x2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * x3)); if (last) { len += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); at.push(len); } raw.push(p); last = p; } }
    { const p = closed ? raw[0] : pts[N - 1]; len += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); at.push(len); raw.push(p); }
    this.len = len; this.closed = closed; const m = this.m = Math.max(8, Math.ceil(len / step)); this.p = new Float32Array((m + 1) * 3); let j = 0;
    for (let i = 0; i <= m; i++) { const s = i / m * len; while (j < raw.length - 2 && at[j + 1] < s) j++; const f = cl((s - at[j]) / (at[j + 1] - at[j] + 1e-9), 0, 1); for (let k = 0; k < 3; k++) this.p[i * 3 + k] = mix(raw[j][k], raw[j + 1][k], f); }
  }
  // place s metres along into o[0..2], direction into o[3..5]; beyond the ends of an open line it goes straight on
  at(s, o) {
    const { len, m, p } = this; let over = 0; if (this.closed) s -= Math.floor(s / len) * len; else if (s < 0) { over = s; s = 0; } else if (s > len) { over = s - len; s = len; }
    const x = s / len * m, i = Math.min(m - 1, Math.floor(x)), f = x - i, a = i * 3; let l = 0;
    for (let k = 0; k < 3; k++) { const d = p[a + 3 + k] - p[a + k]; o[k] = p[a + k] + d * f; o[3 + k] = d; l += d * d; } l = 1 / Math.sqrt(l + 1e-12);
    // the direction eases from one piece to the next
    const c = this.closed ? (i + 2 > m ? 1 : i + 2) * 3 : Math.min(m, i + 2) * 3, b = this.closed && i + 2 > m ? 0 : a + 3; for (let k = 0; k < 3; k++) { o[3 + k] = mix(o[3 + k] * l, (p[c + k] - p[b + k]) * l, f); if (over) o[k] += o[3 + k] * over; }
    return o;
  }
}
// fish that follow a way in a long loose column. U m/s; s0 = metres of column (0 = all of the way), wide, tall = its half widths, t0 = second its head is at the start of an open way
export function stream(way, { U = .5, s0 = 0, wide = 1, tall = .6, t0 = 0, weave = .25, pace }) {
  const L = s0 || way.len, w = [0, 0, 0, 0, 0, 0];
  return (i, t, o) => {
    const h0 = hash(i, 1), h1 = hash(i, 2), h2 = hash(i, 3), a = h1 * TAU + t * .05 * (h2 - .5), r = Math.sqrt(hash(i, 4)), run = pace ? pace(t) : U * (t - t0);
    const s = (way.closed ? h0 * L : -h0 * L) + run + .5 * Math.sin(t * .21 + h1 * 40) + .25 * Math.sin(t * .53 + h2 * 50); way.at(s, w);
    // the column breathes: thick and thin places run along it
    const k = 1 + .35 * Math.sin(s * .37 + t * .13) , x = Math.cos(a) * r * wide * k + weave * Math.sin(t * .37 + h2 * 30 + s * .2), y = Math.sin(a) * r * tall * k + weave * .5 * Math.sin(t * .43 + h1 * 30), h = 1 / Math.sqrt(w[3] * w[3] + w[5] * w[5] + 1e-6);
    o[0] = w[0] + w[5] * h * x; o[1] = w[1] + y; o[2] = w[2] - w[3] * h * x;
  };
}
// a milling school: each fish keeps to its own ring round an upright, slowly swaying axis. mid(t, o) puts the middle into o; R(t) outer radius, H(t) half height, hole(t) empty middle (m)
export function swirl({ mid, R, H, hole = () => .3, U = .5, dir = 1, lean = .12, lobes = .22 }) {
  const c = [0, 0, 0], F = (f) => typeof f == 'function' ? f : () => f, r1 = F(R), h1 = F(H), h0 = F(hole);
  let T = NaN, Rn = 0, Hn = 0, On = 0;
  return (i, t, o) => {
    if (t !== T) { T = t; mid(t, c); Rn = r1(t); Hn = h1(t); On = h0(t); }
    const a0 = hash(i, 1) * TAU, q = hash(i, 2), y = hash(i, 3) * 2 - 1, w = hash(i, 4), belly = Math.sqrt(1 - y * y * .72), r = (On + (Rn - On) * Math.pow(q, .62)) * belly;
    const rr = On + (Math.max(Rn, On + .1) - On) * Math.pow(q, .62), a = a0 + dir * U * (.92 + .16 * w) * t / Math.max(.45, Math.sqrt(rr * rr * .7 + .2)) ;
    // the whole shape sways and bulges: lobes that wander round it
    const b = 1 + lobes * Math.sin(a * 2 - t * .11 + y * 2.1) * .6 + lobes * .5 * Math.sin(a * 3 + t * .17 + y * 3.7), z = y * Hn + .16 * Math.sin(t * .31 * (.7 + w) + w * 40) * Math.min(1, Hn), sw = .16 * Math.sin(t * .47 + w * 60 + q * 9);
    o[0] = c[0] + Math.cos(a) * (r * b + sw) + z * lean * Math.sin(t * .09 + 1); o[1] = c[1] + z + lobes * .5 * Hn * .3 * Math.sin(a - t * .14); o[2] = c[2] + Math.sin(a) * (r * b + sw) + z * lean * Math.cos(t * .071);
  };
}
// fish that hang over a place in the current, dart a little, come back: spots = [[x, y, z, spread, height], ...]
export function hover(spots, dart = .10, sum) {
  const S = spots.map((s) => [...s]), w = S.map((s) => (s[3] * s[3] * s[4]) ** .6), tot = w.reduce((a, b) => a + b, 0), pick = []; { let a = 0; for (const x of w) pick.push(a += x / tot); }
  return (i, t, o) => {
    const f = hash(i, 9); let k = 0; while (f > pick[k] && k < S.length - 1) k++; const s = S[k], a = hash(i, 1) * TAU, r = Math.sqrt(hash(i, 2)) * s[3], y = Math.pow(hash(i, 3), 1.25), p = hash(i, 4) * 60, q = hash(i, 5) * 60, sp = .55 + .9 * hash(i, 6);
    // a dart to a morsel now and then, eased out and back
    const d = Math.pow(.5 + .5 * Math.sin(t * .9 * sp + p), 6) * 1.6, e = dart * (Math.sin(t * .71 * sp + p) + .6 * Math.sin(t * 1.37 * sp + q));
    o[0] = s[0] + Math.cos(a) * r + e + dart * d * Math.cos(p) + .10 * Math.sin(t * .23 + k); o[1] = s[1] + y * s[4] + dart * .7 * Math.sin(t * .83 * sp + q) + dart * d * .5 * Math.sin(q); o[2] = s[2] + Math.sin(a) * r + dart * Math.sin(t * .77 * sp + q) + dart * d * Math.sin(p) + .10 * Math.sin(t * .19 + 2 + k);
  };
}

const O = [0, 0, 0];
export class Crowd {
  // spec: L, St, sweep, bank, bankMax, ease as in Movers; hz(u) beats a second instead of St; mat one or one per level; build(k) for each of details, or geos a list of functions
  constructor(ctx, objects, jobs, o) {
    this.ctx = ctx; this.o = o; this.sp = { St: .3, sweep: .2, bank: .25, bankMax: .7, ease: .22, bendMax: .9, glide: 0, ...o.spec }; this.n = o.n; this.where = o.where;
    const s = this.s = ctx.swarm({ n: o.n, radius: this.sp.L * (o.reach || .7), mat: o.mat, dist: o.dist || [], cap: o.cap || [], levels: (o.dist || []).length + 1, order: o.order ?? ORD.SOLID }); objects.push(...s.objects); this.A = s.A; this.D = s.D; this.C = s.C; this.Q = s.Q;
    const G = [], list = o.geos || (o.details || [.8, .4, .12]).map((k) => () => o.build(k)); for (const f of list) jobs.push(() => { G.push(f()); if (G.length == list.length) s.setGeo(G); });
    const [a, b] = o.scale || [.85, 1.12], [v, w] = o.tint || [.86, 1.1]; this.sc = new Float32Array(o.n); this.P = new Float32Array(o.n * 3); this.H = new Float32Array(o.n * 3); this.roll = new Float32Array(o.n); this.u = new Float32Array(o.n); this.gw = Float32Array.from({ length: o.n * 2 }, (_, i) => i & 1 ? hash(i >> 1, 34) * 40 : .5 + .5 * hash(i >> 1, 33));
    for (let i = 0; i < o.n; i++) { const c = mix(v, w, hash(i, 21)); this.sc[i] = mix(a, b, hash(i, 20)); this.D[i * 4] = c; this.D[i * 4 + 1] = c * mix(.97, 1.03, hash(i, 22)); this.D[i * 4 + 2] = c * mix(.96, 1.04, hash(i, 23)); this.D[i * 4 + 3] = hash(i, 24); this.C[i * 4] = hash(i, 25) * TAU; if (o.dress) o.dress(i, this.D, i * 4, this); }
    this.fresh = true; this.hold = o.off || 0; this.live = true;
  }
  start() { this.fresh = true; for (let i = 0; i < this.n; i++) { this.C[i * 4] = hash(i, 25) * TAU; this.C[i * 4 + 2] = this.C[i * 4 + 3] = this.roll[i] = 0; } }
  spot(i, t, cam) {
    this.where(i, t, O); const m = this.hold;
    if (m) { let x = O[0] - cam[0], y = O[1] - cam[1], z = O[2] - cam[2]; const a = x * x + y * y + z * z + 1e-4, q = m * m * (.8 + .5 * hash(i, 30)); if (a < q * 9) { const k = Math.sqrt(Math.sqrt(a * a + q * q) / a); O[0] = cam[0] + x * k; O[1] = cam[1] + y * k; O[2] = cam[2] + z * k; } }
    if (this.o.floor && this.ctx.ground) { const g = this.ctx.ground(O[0], O[2]) + this.o.floor * (.7 + .6 * hash(i, 31)), d = O[1] - g; if (d < .5) O[1] = g + (d > -.5 ? (d + .5) * (d + .5) * .5 : 0); }
    if (O[1] > this.ctx.surf - .25) O[1] = this.ctx.surf - .25;
  }
  update(dt, t, cam) {
    const { A, Q, C, P, H, sc, roll, sp, o } = this, w = o.when; if (w && (t < w[0] || t > w[1])) { if (this.live) { for (const m of this.s.objects) m.visible = false; this.live = false; } this.fresh = true; return; }
    this.live = true; const fl = o.flow, e = 1 - Math.exp(-dt / sp.ease), e2 = 1 - Math.exp(-dt / (sp.ease * 2.2)), hz = o.hz, L0 = sp.L, first = this.fresh; if (dt <= 0) dt = 1e-3;
    for (let i = 0; i < this.n; i++) {
      const k = i * 4, j = i * 3, L = L0 * sc[i]; if (first) { this.spot(i, t - dt, cam); P[j] = O[0]; P[j + 1] = O[1]; P[j + 2] = O[2]; }
      this.spot(i, t, cam); let vx = (O[0] - P[j]) / dt, vy = (O[1] - P[j + 1]) / dt, vz = (O[2] - P[j + 2]) / dt; if (fl) { vx -= fl[0]; vy -= fl[1]; vz -= fl[2]; } const u = Math.sqrt(vx * vx + vy * vy + vz * vz) + 1e-6; this.u[i] = u;
      A[k] = P[j] = O[0]; A[k + 1] = P[j + 1] = O[1]; A[k + 2] = P[j + 2] = O[2]; A[k + 3] = sc[i];
      vx /= u; vy /= u; vz /= u; if (o.level) vy *= o.level; if (o.aim) { o.aim(i, t, O, cam); vx = O[0]; vy = O[1]; vz = O[2]; } let hx = H[j], hy = H[j + 1], hz1 = H[j + 2]; const q = first ? 1 : o.aim ? e : e * Math.min(1, u / (L * .12 + .01)); // almost still: it keeps the heading it has
      let nx = hx + (vx - hx) * q, ny = hy + (vy - hy) * q, nz = hz1 + (vz - hz1) * q; let l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < .05) { nx = hx + vz * .1; nz = hz1 - vx * .1; ny = hy; l = Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6; } nx /= l; ny /= l; nz /= l;
      const hr = nx * nx + nz * nz + .02, yaw = first ? 0 : ((nx - hx) * nz - (nz - hz1) * nx) / hr / dt, pit = first ? 0 : (ny - hy) / dt; H[j] = nx; H[j + 1] = ny; H[j + 2] = nz;
      const f = hz ? hz(u, i) : sp.St * u / (sp.sweep * L); C[k] = (C[k] + TAU * Math.min(f, 9) * dt) % TAU; C[k + 1] = o.beat ? o.beat(i, t, u) : cl(.35 + .65 * u / (L * 1.6), .3, 1.15); if (sp.glide) C[k + 1] *= 1 - sp.glide * ease(-.1, .7, Math.sin(t * this.gw[i * 2] + this.gw[i * 2 + 1])); // a few strokes, then a glide, each at its own time
      const b = L / Math.max(u, L * .4); C[k + 2] += (cl(yaw * b, -sp.bendMax, sp.bendMax) - C[k + 2]) * e2; C[k + 3] += (cl(pit * b, -.5, .5) - C[k + 3]) * e2; roll[i] += (cl(yaw * sp.bank * Math.min(3, u / L), -sp.bankMax, sp.bankMax) - roll[i]) * e2;
      quatFrom(Q, k, nx, ny, nz, roll[i] + (o.tilt ? o.tilt(i, t) : 0));
    }
    this.fresh = false; if (o.after) o.after(this, dt, t, cam); this.s.commit(cam);
  }
}

// ---- small far animals. rows as in school.js anatomy(): [s, half width, back, belly]; tail = [height of the tips, where the fork is]
export function slim(L, rows, { tail = [.13, .92], at = [.10, .32, .62] } = {}) {
  const f = curve(rows.map((r) => [r[0], r[1], r[2], r[3]])), k = [], p = [], q = [], i = [], N = [], z = (s) => (.5 - s) * L, v = (x, y, s, nx, ny, nz, fl = 0, id = 0) => { p.push(x * L, y * L, z(s)); q.push(s, ny, id, fl); const l = 1 / Math.hypot(nx, ny, nz); N.push(nx * l, ny * l, nz * l); return p.length / 3 - 1; };
  const nose = v(0, f(.01, k)[2] * .3, 0, 0, .25, .5), R = at.map((s) => { f(s, k); const [w, t, b] = k, m = (t + b) / 2; return [v(w, m, s, 1, .05, 0), v(0, t, s, 0, 1, 0), v(-w, m, s, -1, .05, 0), v(0, b, s, 0, -1, 0)]; }), end = v(0, 0, tail[1] - .05, 0, .4, -.3);
  for (let a = 0; a < 4; a++) { const b = (a + 1) & 3; i.push(nose, R[0][a], R[0][b]); for (let r = 0; r + 1 < R.length; r++) i.push(R[r][a], R[r + 1][a], R[r][b], R[r][b], R[r + 1][a], R[r + 1][b]); i.push(R[R.length - 1][a], end, R[R.length - 1][b]); }
  const m = v(0, 0, tail[1] - .08, 1, 0, 0, .1, 1), h = v(0, 0, tail[1], 1, 0, 0, .6, 1), u = v(0, tail[0], 1, 1, 0, 0, 1, 1), d = v(0, -tail[0], 1, 1, 0, 0, 1, 1); i.push(m, u, h, m, h, d); return merge([{ p, q, i, n: N }]);
}
// hue = GLSL body of vec3 hue(float s, float up, int id): the colour; may set gMir (mirror) and gl
export function far(ctx, spec, hue, { env = 'SUBCAR', lam = 1, tint = 'iD.rgb' } = {}) {
  return ctx.mat({ swarm: true, side: 'both', vs: /*glsl*/`out vec3 c;float gl=.7;
vec3 hue(float s,float up,int id){` + hue + /*glsl*/`}
void main(){vec3 p=position,n=normal;int id=partId(part);float up=normal.y;swimSide(p,n,part,LEN,iC,ENV,LAM,.2);vec3 P=toWorld(p),N=qrot(iB,n),V=nrm(eyeP()-P);if(id==1)N=facing(N,V);
  N=nrm(N+(h31(iD.w*97.)-.5)*.14);vec3 a=hue(part.x,up,id);c=max(shade(a*` + tint + /*glsl*/`,P,N,V,gl,id==1?.6:.1,sunAt(P)*pow(max(dot(N,nrm(wL+V)),0.),6.)*gMir*.9),0.);gl_Position=proj(P);}`,
    fs: 'in vec3 c;void main(){o=vec4(max(c,0.),1);}', defs: `#define LEN ${spec.L.toFixed(4)}\n#define ENV ${env}\n#define LAM ${lam.toFixed(3)}` });
}
