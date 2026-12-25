// The salmon of The Salmon Run: the thread through the whole scene. Thousands stream round the viewer in the sea, bright silver; they fin and jump in the inlet; they stand packed in the
// river with their backs out of the water and leap at the falls; and in the clear pool, red with green heads, they dig their nests in the gravel.
//
// Every fish is a function of the seconds since arrival and of its own number: no state, so any moment can be drawn at once.
//   sea    lanes round the way; every lane drifts on at its own speed, inside a window that travels with him (it ends where the water hides it); fish give way to the hunters (life-cast.js)
//   river  the same on the bed of the river: near the ground where it is deep, with the back in the air where it is shallow
//   leaps  exact throws, v^2 = 2 g h: a leap of 2.9 m needs 7.5 m/s. Most fall short, hit the falling water and are washed down (sockeye clear 2 to 3 m; field reports, estimate)
//   pool   pairs over their nests, bucks that circle, does that turn on their side and dig, eggs between the stones
// Swimming: beats a second = 1.5 v / L about (Bainbridge 1958 gives .75 L f = v + ...), a little less here so that it can be seen.
import { ORD, rng } from '../ocean/core.js';
import { ball, merge } from '../ocean/mesh.js';
import { LEN, salmon, salmonMat } from './life-fish.js';
import { TAU, GR, cl, mix, ease, hs, headed, dist, mid, ground, water, surface, eye, when, GLSL_LIFE } from './life-kit.js';
import { shy } from './life-cast.js';
import { FALLS, lip, wide, POOL, LIP } from './ride.js';

const mod = (a, b) => a - Math.floor(a / b) * b, KH = 4; // KH: eye may come no nearer than .85 m
export function create(ctx) {
  const rnd = rng(4711), objects = [], jobs = [], F = [0, 1].map((b) => ctx.swarm({ n: b ? 110 : 6400, radius: .5, dist: [4.5, 13], mat: salmonMat(ctx, b) })), [S, B] = F; for (const s of F) { objects.push(...s.objects); s.A.fill(0); }
  for (const b of [0, 1]) { const G = []; for (const k of [1, .42, .16]) jobs.push(() => { G.push(salmon(k, b)); if (G.length == 3) F[b].setGeo(G); }); }
  const p = [0, 0, 0], q = [0, 0, 0], E = [0, 0, 0]; let n = 0, nb = 0;
  // writes one fish: place, where it was a moment ago -> heading; beat phase, strength, turn; ripeness; roll
  const put = (s, i, P, dx, dy, dz, size, ph, on, turn, rip, seed, roll = 0, lit = 1, gape = 0) => { const k = i * 4, A = s.A; A[k] = P[0]; A[k + 1] = P[1]; A[k + 2] = P[2]; A[k + 3] = size; headed(s.Q, k, dx, dy, dz, roll); s.C[k] = ph % TAU; s.C[k + 1] = on + gape; s.C[k + 2] = turn; s.C[k + 3] = 0; s.D[k] = rip; s.D[k + 1] = P[3] ?? 0; s.D[k + 2] = lit; s.D[k + 3] = seed; };

  // ---- the sea
  const NS = 3500, W = 62, BACK = 25, sea = Array.from({ length: NS }, () => { const near = rnd() < .28, r = near ? 1.0 + 1.9 * rnd() : 2.4 + 9.5 * Math.pow(rnd(), .75), a = rnd() * TAU; return { a, r, z: rnd() * W, v: 1.75 + .75 * rnd() + (near ? .25 : 0), w: rnd() * TAU, s: (.74 + .5 * rnd() ** 2), g: rnd(), f: 1.7 + .5 * rnd() }; });
  const seaAt = (f, t, D, o) => {
    const u = mod(f.z + f.v * t + .8 * Math.sin(t * .31 + f.w) - D + BACK, W) - BACK, z = D + u, up = ease(33, 39, t), r = f.r * (1 + .10 * Math.sin(t * .37 + f.w * 3)), a = f.a + .22 * Math.sin(t * .23 + f.w) + .10 * Math.sin(z * .21 + f.w);
    let x = mid(z) + r * 1.45 * Math.cos(a) + .35 * Math.sin(z * .33 + f.w * 2 + t * .4), y = mix(-4.9 + r * .62 * Math.sin(a), -.62 - .5 * r * (.5 + .5 * Math.sin(a)) ** 1.5, up) + .12 * Math.sin(t * .9 + f.w * 5);
    o[0] = x; o[1] = y; o[2] = z; if (t < 39) shy(x, y, z, t, o); const dz = depthAt(o[0], o[2]); o[1] = Math.max(Math.min(o[1], -.30 - .12 * f.g), dz + .35); o[4] = u; return o;
  };
  // the sea floor is costly: a coarse table is read instead
  const X0 = -44, Z0 = -30, NX = 45, NZ = 120, DX = 2, GT = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j += 10) jobs.push(() => { for (let b = j; b < j + 10; b++) for (let i = 0; i < NX; i++) GT[b * NX + i] = ground(X0 + i * DX, Z0 + b * DX); });
  const depthAt = (x, z) => { const u = cl((x - X0) / DX, 0, NX - 1.01), v = cl((z - Z0) / DX, 0, NZ - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return mix(mix(GT[k], GT[k + 1], a), mix(GT[k + NX], GT[k + NX + 1], a), b); };

  // ---- the river: packed, facing the current, each creeping up and dropping back, with short dashes over the shallows
  const NR = 2600, WR = 52, BR = 18, riv = Array.from({ length: NR }, () => ({ u: (rnd() * 2 - 1) * (.6 + .36 * rnd()), z: rnd() * WR, v: .42 + .3 * rnd(), w: rnd() * TAU, s: .78 + .42 * rnd() ** 2, g: rnd(), h: rnd() }));
  const rivAt = (f, t, D, o) => { // o: place, height of the water, window
    const k = mod(f.z + f.v * t + 1.1 * Math.sin(t * .23 + f.w) + .5 * Math.sin(t * .71 + f.w * 3) - D + BR, WR) - BR, z = D + k; o[4] = k; o[2] = z; if (z < 137 || z > 228.4) { o[1] = -99; return o; }
    const m = mid(z), side = f.u < 0 ? -1 : 1; let x = m + f.u * wide(z, side) * .96 + .30 * Math.sin(z * .5 + f.w) + .16 * Math.sin(t * .6 + f.w * 2); const w = water(x, z), g = ground(x, z), d = w - g; o[0] = x; o[3] = w;
    if (d < .16) { o[1] = -99; return o; } const top = w - .035 - .05 * f.g, low = g + .11; o[1] = Math.max(low, mix(low, top, d < .4 ? .8 : f.h < .4 ? 1 : (f.h - .4) * 1.4)); if (o[1] > w + .02) o[1] = w + .02; return o;
  };

  // ---- leaps at the falls. Each place has its own rhythm; every turn is a new fish at a new spot
  const NL = 60, leaps = Array.from({ length: NL }, (_, i) => ({ T: 4.4 + 3.4 * rnd(), o: rnd() * 8, i })), foot = (x) => Math.max(FALLS.foot, water(x, lip(x) - 3)), top = FALLS.top;
  const spot = (i, c) => { let x = (hs(i * 3.1, c) * 2 - 1) * 10.6; for (const l of LIP) if (Math.abs(x - l[0]) < 1.5) x += x < l[0] ? -1.3 : 1.3; return x; };
  const leapAt = (L, t, o) => { // returns state; o: x, y, z, vy, vz, seconds since the leap, roll
    const q = (t + L.o) / L.T, c = Math.floor(q), s = (q - c) * L.T - 1.1, h = hs(L.i * 7.7, c), x0 = spot(L.i, c), y0 = foot(x0) - .10, ok = h > .80, H = (ok ? 3.25 : .9 + 1.9 * h / .8), vy = Math.sqrt(2 * GR * H), zl = lip(x0) - .25, run = ok ? 2.5 : 1.2 + 1.1 * hs(L.i, c + 5), up = vy / GR, vz = (ok ? run + .55 : run) / (ok ? up * 1.12 : up * (.9 + .25 * hs(L.i, c + 9))), z0 = zl - run; o[7] = H; o[6] = 0; o[8] = z0; o[9] = x0;
    if (s < 0) { const e = -s; o[0] = x0 + .25 * e; o[1] = y0 - .75 * e * e - .15 * e; o[2] = z0 - vz * e * .9; o[3] = 1.4 * e + 1.5; o[4] = vz; o[5] = s; return e < 1 ? 1 : 0; }
    let y = y0 + vy * s - GR / 2 * s * s, z = z0 + vz * s; o[0] = x0; o[5] = s; o[3] = vy - GR * s; o[4] = vz;
    if (ok && z > zl + .5 && s > up) { const b = s - (run + .75) / vz; if (y < top + .03 || b > 0) { const e = Math.max(b, 0); o[1] = top - .02; o[2] = zl + .75 + 1.5 * Math.min(e, 2.4) - .5 * 0; o[3] = 0; o[4] = 1.5; return e < 2.2 ? 3 : 0; } }
    if (!ok && z > zl - .15) { // it hits the wall of water and goes down with it
      const th = (zl - .15 - z0) / vz, e = s - th, yh = y0 + vy * th - GR / 2 * th * th, vh = Math.min(vy - GR * th, .6); y = yh + vh * e - .5 * GR * .85 * e * e; z = zl - .22 - .5 * e; o[3] = vh - GR * .85 * e; o[4] = -.4; o[6] = (h > .4 ? 1 : -1) * Math.min(e * 3.2, 2.2); if (y < y0) { const f = y0 - y; o[1] = y0 - Math.min(f * .25, .9); o[2] = z - .4; o[3] = -1; return f < 2.6 ? 1 : 0; } o[1] = y; o[2] = z; return 2; }
    if (y < y0 - .02 && s > .1) { const f = y0 - y; o[1] = y0 - Math.min(f * .35, .8); o[2] = z; o[3] = -1.5; return f < 2.4 ? 1 : 0; }
    o[1] = y; o[2] = z; return 2;
  };
  // jumps in the inlet: fish that throw themselves out of the sea, no one knows quite why. Near him, one every second or so
  const NJ = 12, jump = (i, t, o) => { const T = 7.5 + 2 * hs(i), q = (t + i * 1.31) / T, c = Math.floor(q), s = (q - c) * T, t0 = c * T - i * 1.31; if (t0 < 38.5 || t0 > 65) return 0; const h = hs(i * 5.3, c), a = (hs(i, c + 3) - .5) * 4.6, r = 3.0 + 12 * h, zz = dist(t0 + .4) + Math.cos(a) * r + 2, xx = mid(zz) + Math.sin(a) * r, H = .45 + .65 * hs(i, c + 7), vy = Math.sqrt(2 * GR * H), T1 = 2 * vy / GR, e = s - .25; o[5] = t0 + .25; o[6] = T1; o[7] = xx; o[8] = zz; const d = hs(i, c + 11) * TAU, v = 1.6; o[9] = Math.sin(d) * v; o[10] = Math.cos(d) * v; if (e < -.25 || e > T1 + .3) return 0; o[0] = xx + o[9] * e; o[2] = zz + o[10] * e; o[1] = -.08 + vy * e - GR / 2 * e * e; o[3] = vy - GR * e; o[4] = e; return 1; };

  // ---- the pool: nests, each with a doe and her buck, and other bucks about
  const nests = [[1.35, 1.1], [-1.2, 1.7], [.5, 2.9], [-2.5, .5], [2.6, -.5], [-1.6, -.9], [2.7, 2.5], [-2.6, 3.4], [1.0, -1.9], [3.4, 4.2], [-.6, 5.0], [-3.6, 4.6], [1.6, 7.4], [-2.4, 8.0], [4.6, 7.6], [-4.4, .8], [4.0, .2], [2.6, -2.6], [-2.4, -2.2], [-5.6, 7.4], [.2, 10.4], [3.6, 11], [-3.6, 11.6], [6.0, 3.4], [.4, -4.6]].map(([dx, dz], i) => ({ x: 1.4 + dx, z: 244 + dz, w: rnd() * TAU, yaw: (rnd() - .5) * 1.7, i, s: .92 + .16 * rnd() }));
  const extra = Array.from({ length: 84 }, (_, i) => ({ a: rnd() * TAU, r: 1.7 + 6.5 * rnd() ** 1.25, v: (rnd() < .5 ? -1 : 1) * (.16 + .13 * rnd()), h: rnd(), w: rnd() * TAU, s: .9 + .2 * rnd(), i }));

  // eggs: pearls of orange light between the stones of the nests nearest to him
  const NE = 260, eggs = ctx.swarm({ n: NE, radius: .01, dist: [3], order: ORD.SOLID, mat: ctx.mat({ swarm: true, vs: /*glsl*/`out vec3 P,N;flat out float sd;void main(){sd=iD.w;P=iA.xyz+position*iA.w;N=normal;gl_Position=proj(P);}`,
    fs: GLSL_LIFE + /*glsl*/`in vec3 P,N;flat in float sd;void main(){gTop=${POOL.y.toFixed(3)};vec3 V=nrm(eyeP()-P),n=nrm(N);float f=1.-max(dot(n,V),0.),e=smoothstep(.93,.97,dot(n,nrm(vec3(.4*sin(sd*40.),.75,.5*cos(sd*70.)))));vec3 c=mix(vec3(.95,.26,.055),vec3(.98,.40,.10),h11(sd*91.));
      vec3 em=sunAt(P)*c*(.05+.10*pow(sat(.5+.5*dot(n,-wL)),3.))*(1.-.5*f)+waterLight(vec3(0,1,0))*c*.20;c=mix(c,vec3(.03,.012,.01),e);o=vec4(shade(c*.8,P,n,V,.9,.35,em*(1.-e)+mirrorOf(P,reflect(-V,n))*f*f*f*.25),1);}` }) });
  objects.push(...eggs.objects); jobs.push(() => { eggs.setGeo([merge([ball({ sub: 2 })]), merge([ball({ sub: 1 })])]); for (let i = 0; i < NE; i++) { const N = nests[i < 150 ? 0 : i < 210 ? 1 : 2], a = rnd() * TAU, r = .26 * Math.sqrt(rnd()) * (rnd() < .15 ? 1.7 : 1), x = N.x + Math.sin(a) * r * .8, z = N.z - .25 + Math.cos(a) * r; eggs.A.set([x, ground(x, z) + .0035 + .004 * rnd() * (r < .15 ? 2 : 1), z, .0036], i * 4); eggs.Q.set([0, 0, 0, 1], i * 4); eggs.D[i * 4 + 3] = rnd(); } });

  // splashes of the leaps are all known beforehand
  const ev = ctx.water.event, o = new Array(12).fill(0); if (ev) {
    for (let i = 0; i < NJ; i++) for (let t = 38; t < 66; t += .3) { if (!jump(i, t, o)) continue; const k = o[5] + '|' + i; if (jump[k]) continue; jump[k] = 1; ev({ t: o[5], x: o[7], z: o[8], size: .35, kind: 'leap' }); ev({ t: o[5] + o[6], x: o[7] + o[9] * o[6], z: o[8] + o[10] * o[6], size: .55, kind: 'leap' }); }
    for (const L of leaps) { let was = 0; for (let t = 84; t < 122; t += .04) { const s = leapAt(L, t, o); if (s == 2 && was == 1 || s == 1 && was == 2) ev({ t, x: o[0], z: Math.min(o[2], lip(o[0]) - .6), size: s == 2 ? .30 : .45, kind: 'leap' }); was = s; } }
  }

  return { objects, jobs, dive: 7, update(dt, time, cam) {
    const t = ctx.water.age, D = dist(t); eye(t, E); n = nb = 0; const h = .12;
    if (t < 72) for (const f of sea) { // sea
      seaAt(f, t, D, p); const e = Math.min(ease(-BACK, -BACK + 3, p[4]), ease(W - BACK, W - BACK - 4, p[4])) * ease(143, 135, p[2]); if (e < .02) continue; const Dq = dist(t + h); seaAt(f, t + h, Dq, q); if (Math.abs(q[2] - p[2]) > 5) continue;
      // nobody bumps into his mask
      let dx = p[0] - E[0], dy = p[1] - E[1], dz = p[2] - E[2], d = Math.hypot(dx, dy, dz); if (d < 1.5 && E[1] < .2) { const k = Math.sqrt(d * d * .62 + .86) / Math.max(d, .05); p[0] = E[0] + dx * k; p[1] = Math.min(E[1] + dy * k, -.28); p[2] = E[2] + dz * k; }
      const vx = (q[0] - p[0]) / h * .9, vy = (q[1] - p[1]) / h * .6, vz = (q[2] - p[2]) / h, v = Math.hypot(vx, vy, vz), z = f.v; p[3] = 0; put(S, n++, p, vx, vy, Math.max(vz, .2), f.s * e, (f.v * f.f / f.s * t / LEN * .62 + f.g) * TAU, (.78 + .35 * ease(2.4, 5, v)) * (1 - .35 * ease(.1, .8, Math.sin(t * (.6 + .5 * f.g) + f.w * 5))), .25 * Math.sin(t * .5 + f.w), 0, f.g, .12 * Math.sin(t * .4 + f.w * 2), .9 + .2 * f.g);
    }
    if (t > 40 && t < 118) for (const f of riv) { // river
      rivAt(f, t, D, p); if (p[1] < -50) continue; const e = Math.min(ease(-BR, -BR + 2, p[4]), ease(WR - BR, WR - BR - 3, p[4])) * ease(137, 145, p[2]) * ease(228.4, 226.5, p[2]); if (e < .03) continue; const lit = p[3], x = p[0], y = p[1], z = p[2]; rivAt(f, t + h, dist(t + h), q); if (q[1] < -50 || Math.abs(q[2] - z) > 5) continue; p[3] = lit;
      const dash = Math.max(0, Math.sin(t * 1.1 + f.w * 4) - .75) * 4, far = ease(150, 225, z); put(S, n++, p, (q[0] - x) / h * .5, (q[1] - y) / h * .3, 1.3, f.s * e, (t * (2.6 + .8 * f.g) + dash * .3 + f.g * 9) * TAU, .85 + .5 * dash, .18 * Math.sin(t * .8 + f.w), cl(.10 + .55 * f.h * .8 + far * .45 * (f.g > .35 ? 1 : .2) + (f.g > .86 ? .4 : 0), 0, 1), f.g, 0, .95);
    }
    if (t > 38 && t < 67) for (let i = 0; i < NJ; i++) if (jump(i, t, o)) { p[0] = o[0]; p[1] = o[1]; p[2] = o[2]; p[3] = surface(o[0], o[2], t); put(S, n++, p, o[9], o[3] * .8, o[10], .95, t * 5 * TAU, 1.3, .3, 0, hs(i), (hs(i, 9) - .5) * 3 * ease(0, .6, o[4]), 1.1); }
    if (t > 82 && t < 124) for (const L of leaps) { const s = leapAt(L, t, o); if (!s) continue; p[0] = o[0]; p[1] = o[1]; p[2] = o[2]; p[3] = s == 3 ? top : foot(o[0]); const g = hs(L.i, 3); put(S, n++, p, .15 * (g - .5), o[3], Math.max(o[4], .35), 1.05 + .35 * g, t * (s == 1 ? 6 : 7.5) * TAU, s == 2 ? 1.45 : 1.15, .35 * Math.sin(t * 9 + L.i), .25 + .7 * hs(L.i, 17), g, o[6]); }
    if (t > 108) { // pool
      const lev = POOL.y; for (const N of nests) { const T = 11 + (N.i % 4), c = mod(t + N.w * 3 + (N.i ? 0 : 6.4 - 131.5 % T + 0), T), dig = N.i ? pulse3(c, 2, 5.2) : pulse3(t, 130.6, 134.2), g = ground(N.x, N.z), beat = Math.sin(t * 2.2 * TAU);
        p[0] = N.x + .06 * Math.sin(t * .7 + N.w); p[2] = N.z + .12 * Math.sin(t * .43 + N.w * 2); p[1] = g + .17 - .06 * dig + .02 * Math.sin(t * 1.1 + N.w); p[3] = lev; put(S, n++, p, Math.sin(N.yaw), -.06 * dig, Math.cos(N.yaw), N.s * .92, t * (dig > .3 ? 3.4 : 1.5) * TAU + N.w, .35 + 1.15 * dig, .10 * Math.sin(t * .6 + N.w), .96, hs(N.i, 5), 1.25 * dig);
        const a = N.w + .55 * Math.sin(t * .31 + N.w), qv = pulse3(c, 6.5, 8.5); p[0] = N.x + Math.cos(N.yaw) * (.42 - .16 * qv) * (N.i & 1 ? -1 : 1) + .10 * Math.sin(t * .5 + a); p[2] = N.z - .22 - Math.sin(N.yaw) * .4 * (N.i & 1 ? -1 : 1) + .25 * Math.sin(t * .37 + a) + .15 * qv; p[1] = Math.min(g + .27 + .03 * Math.sin(t * .8 + a), lev - .17); put(B, nb++, p, Math.sin(N.yaw + .12 * Math.sin(t * .5 + a)), 0, Math.cos(N.yaw), N.s, (t * 1.5 + .2 * Math.sin(t * .5)) * TAU + a, .42 + .5 * qv, .14 * Math.sin(t * .45 + a), 1, hs(N.i, 8), 0, 1, .5 * qv); }
      for (const f of extra) { const a = f.a + f.v * t / f.r * 1.6 + .3 * Math.sin(t * .21 + f.w), r = f.r + .7 * Math.sin(t * .27 + f.w * 2), x = 1.4 + r * Math.sin(a), z = 246.5 + r * 1.15 * Math.cos(a), g = ground(x, z), d = lev - g; if (d < .34) continue; let X = x, Z = z; const ex = x - E[0], ez = z - E[2], ed = Math.hypot(ex, ez); if (ed < 1.6) { const k = Math.sqrt(ed * ed * .5 + 1.28) / Math.max(ed, .05); X = E[0] + ex * k; Z = E[2] + ez * k; }
        const s = Math.sign(f.v); p[0] = X; p[1] = Math.min(g + .16 + (d - .32) * f.h * .95, lev - .15); p[2] = Z; p[3] = lev; put(f.i % 3 ? B : S, f.i % 3 ? nb++ : n++, p, Math.cos(a) * s, 0, -Math.sin(a) * s, f.s, (t * (1.5 + .4 * f.h) + f.h * 7) * TAU, .6, .22 * s, .97, f.h, 0); } }
    for (let i = n; i < S.n; i++) S.A[i * 4 + 3] = 0; for (let i = nb; i < B.n; i++) B.A[i * 4 + 3] = 0; if (n > S.n) console.warn('salmon', n); S.commit(cam); B.commit(cam); eggs.commit(cam); if (t < 105) for (const x of eggs.objects) x.visible = false;
  } };
}
const pulse3 = (c, a, b) => ease(a, a + .5, c) * ease(b, b - .5, c);
