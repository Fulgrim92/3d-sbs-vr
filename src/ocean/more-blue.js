// Giants of the Blue, the company. What happens, in seconds since the viewer arrived (0 = the way he faces, 90 = right, 180 = behind):
//  always a family of five sperm whales asleep, upright, like standing stones in the haze on the left and behind; a wall of trevally on the right behind; tuna round the ball
//   0-40  a bloom of moon jellies on all sides;  8-36 an ocean sunfish tilted in the light on the left while butterflyfish pick at it
//  26-46  a whale shark with pilot fish comes up from below on the right and passes under his feet
//  42-68  gannets shoot down through the surface at the sardines, each at the tip of a white trail of bubbles; yellowfin tuna rush the ball
//  70-    two hundred devil rays pass below and beside him and stay in sight;  84-108 scalloped hammerheads by the score over his head, against the light;  94-110 orcas ahead on the right
// Sources: sperm whales asleep upright near the surface: Miller et al. 2008; gannets dive at up to 24 m/s and swim down on their wings: Capuska et al. 2011, Chang et al. 2016;
// sunfish cleaned by reef fish and hammerhead schools as film from Bali, the Galapagos and Cocos shows them; that all of them come within two minutes is the art of the show.
import { ORD } from './core.js';
import { Crowd, Way, stream, swirl, cl, mix, ease, hash, keys, TAU } from './crowd.js';
import { SP } from './species.js';
import { school, motes, eye } from './more-reef.js';
import { BUTTER, coat, G, SKIN } from './school.js';
import { BufferGeometry } from 'three';

export function create(ctx) {
  const objects = [], jobs = [], C = [], add = (nm, o) => { const c = school(ctx, objects, jobs, nm, o); C.push(c); return c; }, q = [0, 0, 0], o6 = [0, 0, 0, 0, 0, 0], off = (w, s, x, y, o) => { w.at(s, o6); const h = 1 / Math.max(.05, Math.hypot(o6[3], o6[5])); o[0] = o6[0] + o6[5] * h * x; o[1] = o6[1] + y; o[2] = o6[2] - o6[3] * h * x; };
  // boxes in the solids of the scene for the big ones, so that dolphins and sardines keep clear
  const solid = (r) => { const k = ctx.nSolids * 4; ctx.addSolid(0, -900, 0, r); return k; }, put = (k, x, y, z) => { ctx.solids[k] = x; ctx.solids[k + 1] = y; ctx.solids[k + 2] = z; };

  // ---- moon jellies: they beat upwards slowly, drift down, never the same way up
  C.push(new Crowd(ctx, objects, jobs, { spec: SP.jelly.spec, n: 460, mat: SP.jelly.mat(ctx), dist: [2.6, 6], geos: [() => SP.jelly.build(1), () => SP.jelly.build(.55), () => SP.jelly.build(.22)], order: ORD.MIX, hz: (u, i) => .38 + .22 * hash(i, 3), scale: [.55, 1.35], off: 1.15,
    where: (i, t, o) => { const a = hash(i, 1) * TAU, r = 1.6 + 12.5 * Math.pow(hash(i, 2), .75), p = hash(i, 5) * 50; o[0] = Math.sin(a) * r + .25 * Math.sin(t * .11 + p); o[1] = -6.5 + 14 * hash(i, 4) + .35 * Math.sin(t * .13 + p * 2); o[2] = 3.4 + Math.cos(a) * r + .25 * Math.cos(t * .09 + p); },
    aim: (i, t, o) => { const p = hash(i, 6) * 60; o[0] = .75 * Math.sin(p + t * .06) ; o[1] = .9; o[2] = .75 * Math.cos(p * 1.7 + t * .05); }, dress: (i, D, k) => { const h = hash(i, 7), v = .9 + .4 * hash(i, 8); D[k] = (h < .3 ? 1.15 : .80) * v; D[k + 1] = (h < .3 ? .72 : .92) * v; D[k + 2] = (h < .3 ? .95 : 1.1) * v; } }));

  // ---- sunfish and its cleaners
  const mo = (t, o) => { o[0] = -4.6 + .035 * t; o[1] = 2.3 + .35 * Math.sin(t * .12); o[2] = 7.0 + .02 * t; }, away = (t) => ease(34, 60, t);
  { const c = add('mola', { n: 1, near: 9, off: 2.4, when: [0, 70], where: (i, t, o) => { mo(t, o); const a = away(t); o[0] -= 16 * a; o[1] += 1.5 * a; o[2] += 6 * a; }, aim: (i, t, o) => { const a = .9 + .012 * t - 1.9 * ease(28, 40, t); o[0] = Math.sin(a); o[1] = .30 - .2 * away(t); o[2] = Math.cos(a); }, tilt: (i, t) => .45 + .2 * Math.sin(t * .1) }); c.k = 1;
    C.push(new Crowd(ctx, objects, jobs, { spec: { ...BUTTER, ease: .2 }, n: 22, mat: coat(ctx, BUTTER, { pec: [.05, -.03, .27], eye: [.02, .1, .02], iris: [.1, .1, .1], pupil: .6, mouth: [9, 0, 0], gill: -1 }, SKIN.butterfly), dist: [3], geos: [() => G.butterfly(.7), () => G.butterfly(.2)], when: [0, 70], scale: [.8, 1.1],
      where: (i, t, o) => { mo(t, o); const a = away(t), p = hash(i, 1) * 40, y = (hash(i, 2) * 2 - 1) * .8, s = hash(i, 3) < .5 ? 1 : -1, r = .30 + .30 * (.5 + .5 * Math.sin(t * .5 + p)); o[0] += s * r * .8 + .7 * Math.sin(t * .13 + p) * .6; o[1] += y + .15 * Math.sin(t * .7 + p); o[2] += -s * r * .5 + .75 * Math.cos(t * .17 + p * 2); o[1] -= 3 * a; o[0] -= 9 * a; } })); }

  // ---- whale shark: from the deep on the right, under him, away ahead on the left; its company at its lips and under its belly
  const ws = new Way([[24, -12, -6], [16, -8.5, 1], [9.5, -5.4, 5.2], [4.4, -3.3, 7.8], [-.6, -2.9, 10.6], [-6, -3.6, 14.6], [-12, -5.2, 20], [-22, -9, 28]], false), wsAt = (t) => 1.02 * (t - 20) ;
  add('whaleshark', { n: 1, near: 14, off: 0, K: [1, .5], when: [14, 66], where: (i, t, o) => { ws.at(wsAt(t), o6); o[0] = o6[0]; o[1] = o6[1]; o[2] = o6[2]; } });
  add('pilot', { n: 90, near: 2.4, mid: 6, when: [14, 66], off: 1, scale: [.7, 1.2], where: (i, t, o) => { const f = hash(i, 1) < .45, p = hash(i, 2) * 40, s = f ? 4.6 + 1.1 * hash(i, 3) : 3.6 - 5.5 * hash(i, 3), a = hash(i, 4) * TAU, r = f ? .15 + .55 * hash(i, 5) : 1.15 + .5 * hash(i, 5); off(ws, wsAt(t) + s + .18 * Math.sin(t * .8 + p), Math.cos(a) * r + .1 * Math.sin(t * .9 + p), (f ? Math.sin(a) * r * .7 : -.35 - Math.abs(Math.sin(a)) * r * .8) + .08 * Math.sin(t * 1.1 + p * 2), o); } });
  const Sw = [solid(1.6), solid(1.6), solid(1.2)];

  // ---- five sperm whales asleep
  { const S = [[-12.5, -2.5, 4.5, 1], [-17, .5, 8.5, .92], [-14.5, -5.5, -1.5, .85], [-20.5, -1.5, 1.5, 1.05], [-16.5, 1.5, -7.5, .8], [-24, -4, 10, .95]];
    const c = add('sperm', { n: 6, near: 16, K: [.9, .5], scale: [1, 1], hz: () => .05, beat: () => .10, off: 0, where: (i, t, o) => { const s = S[i], p = i * 1.7; o[0] = s[0] + .3 * Math.sin(t * .05 + p); o[1] = s[1] + .45 * Math.sin(t * .07 + p); o[2] = s[2] + .3 * Math.cos(t * .06 + p); }, aim: (i, t, o) => { const p = i * 2.1; o[0] = .10 * Math.sin(p + t * .04); o[1] = 1; o[2] = .10 * Math.cos(p * 1.3 + t * .03); }, tilt: (i, t) => i * 1.9 + .012 * t }); for (let i = 0; i < 6; i++) c.sc[i] = S[i][3]; }

  // ---- gannets and their trails
  const N = 26, D0 = []; for (let i = 0; i < N; i++) { const a = hash(i, 1) * TAU, r = 3.2 + 6 * hash(i, 2); D0.push({ t: 42.5 + i * .92 + .5 * hash(i, 3), x: .6 + Math.sin(a) * r, z: 9.6 + Math.cos(a) * r, d: 7 + 5.5 * hash(i, 4), a: hash(i, 5) * TAU }); }
  const plunge = (b, u, o) => { const S = ctx.surf, d = b.d * (1 - Math.exp(-Math.max(u, 0) * 2.1)), k = ease(1.7, 3.2, u), up = Math.max(0, u - 2.2); o[0] = b.x + Math.sin(b.a) * (d * .30 + 1.3 * up * k); o[2] = b.z + Math.cos(b.a) * (d * .30 + 1.3 * up * k); o[1] = S - d + 1.35 * up * k; if (u < 0) o[1] = S - .3 - u * 20; };
  { const w = new Crowd(ctx, objects, jobs, { spec: SP.gannet.spec, hz: SP.gannet.hz, n: N, mat: SP.gannet.mat(ctx), dist: [7], geos: [() => SP.gannet.build(1), () => SP.gannet.build(.4)], when: [42, 74], scale: [.95, 1.05], where: (i, t, o) => plunge(D0[i], t - D0[i].t, o) }); w.o.after = (c, dt, t) => { for (let i = 0; i < N; i++) { const u = t - D0[i].t; plunge(D0[i], u, q); c.A[i * 4 + 3] = u > .02 && q[1] < ctx.surf - .2 && u < 12 ? c.sc[i] : 0; } }; C.push(w); }
  const P = []; for (let i = 0; i < N; i++) for (let j = 0; j < 520; j++) { const u = Math.pow(hash(j, i + 60), 1.5) * 2.0; plunge(D0[i], u, q); const s = .05 + .10 * u; P.push([q[0] + s * (hash(j, i + 90) - .5), Math.min(q[1], ctx.surf - .1), q[2] + s * (hash(j, i + 120) - .5), D0[i].t + u]); }
  const trail = motes(ctx, objects, { P, size: .020, col: 'vec3(1.35,1.45,1.5)', life: 7, vel: [0, .34, 0], spread: .28, wig: .06, grow: .05, fade: .15, fs: 'a=smoothstep(1.,.6,r)*(.35+.65*smoothstep(.25,.9,r)+.6*smoothstep(.12,.0,length(q-vec2(-.3,-.35))));' });

  // ---- yellowfin tuna: round the ball and through its edge
  add('tuna', { n: 46, near: 7, K: [.8, .4], off: 2.6, when: [36, 78], spec: { ease: .3 }, scale: [.75, 1.1], where: (() => { const S = [0, 0, 0]; return (i, t, o) => { eye(1, t, S); const g = i % 4, k = ease(38, 44, t) * (1 - ease(66, 76, t)), a = (g & 1 ? 1 : -1) * (t * .40 + g * 1.6) + (i >> 2) * .16 + .2 * hash(i, 2), r = mix(26, 7.4 + 1.6 * Math.sin(t * .5 + g * 2 + (i >> 2) * .2) + 1.2 * hash(i, 3), k); o[0] = S[0] + Math.cos(a) * r; o[1] = S[1] + [-.5, 1.8, -2.6, 3.6][g] + 1.1 * Math.sin(a * 2 + g) + .8 * (hash(i, 4) - .5); o[2] = S[2] + Math.sin(a) * r; }; })() });

  // ---- a tower of trevally off to the right and behind, all the time; it comes nearer at the end
  { const mid = keys([[0, 11, -3.5, -4], [30, 11.5, -3, 0], [60, 13, -3, 3], [90, 10, -4.5, 9], [115, 8.5, -4, 12]]);
    add('trevally', { n: 1500, near: 3.5, mid: 7, off: 2.4, where: swirl({ mid: (t, o) => { const m = mid(t); o[0] = m[0]; o[1] = m[1]; o[2] = m[2]; }, R: 4.6, H: 5.2, hole: 1.5, U: .8, dir: -1, lean: .3, lobes: .22 }), scale: [.85, 1.15] }); }

  // ---- devil rays in fever
  { const w = new Way([[-7, -13, -26], [-4, -8, -14], [-1.5, -4.6, -3], [.5, -3.2, 7], [1.5, -3.6, 17], [3, -3.0, 27], [8, -1, 38], [18, 2, 52]], false), n = 260;
    add('mobula', { n, near: 4.5, off: 1.9, when: [58, 1e9], spec: { ease: .45 }, scale: [.75, 1.2], where: (i, t, o) => { const a = hash(i, 1) * TAU, r = Math.sqrt(hash(i, 2)), p = hash(i, 3) * 40; off(w, 1.28 * (t - 60) - 19 * hash(i, 4) + .5 * Math.sin(t * .2 + p) + 8, Math.cos(a) * r * 6.2 + .3 * Math.sin(t * .23 + p), Math.sin(a) * r * 1.9 + .2 * Math.sin(t * .31 + p), o); } }); }

  // ---- hammerheads against the light
  { const w = new Way([[14, 5, 44], [10, 6.0, 34], [5, 6.4, 25], [1, 6.0, 17], [-2.5, 5.6, 9], [-4, 5.2, 0], [-3, 4.8, -10], [2, 4.6, -22]], false);
    add('hammer', { n: 95, near: 9, K: [.8, .4], off: 2.8, when: [70, 1e9], scale: [.75, 1.12], where: (i, t, o) => { const a = hash(i, 1) * TAU, r = Math.sqrt(hash(i, 2)), p = hash(i, 3) * 40; off(w, 1.15 * (t - 74) - 24 * hash(i, 4) + .4 * Math.sin(t * .17 + p) + 9, Math.cos(a) * r * 5.6 + .5 * Math.sin(t * .13 + p), Math.sin(a) * r * 1.8 + .25 * Math.sin(t * .19 + p), o); } }); }

  // ---- orcas, last
  { const w = new Way([[26, -3, 40], [17, -2, 34], [9.5, -1, 28.5], [4.4, -.4, 23.8], [-3, -.2, 26.5], [-10, .5, 31], [-20, 2, 38]], false), F = [[0, 0, 0], [2.6, .7, -3.2], [-2.6, -.8, -4.6], [1.6, -1.6, -8.4], [-1.4, 1.2, -10.5], [.4, .5, 1.6, .5]];
    const c = add('orca', { n: 6, near: 12, beat: (i, t) => .30 + .65 * ease(-.55, .1, Math.sin(t * .75 + i * 2.1)), dress: (i, D, k) => { D[k] = i ? 0 : 1; D[k + 3] = .13 + .15 * i; }, K: [.9, .45], off: 3.2, when: [84, 1e9], scale: [1, 1], where: (i, t, o) => { const f = F[i]; off(w, 2.2 * (t - 90) + f[2] + .3 * Math.sin(t * .3 + i), f[0], f[1] + .25 * Math.sin(t * .35 + i * 2), o); } }); [.95, .78, .74, .80, .72, .42].forEach((s, i) => { c.sc[i] = s; }); }

  let clock = 0; const start = () => { clock = 0; for (const c of C) c.start(); for (const k of Sw) put(k, 0, -900, 0); };
  return { objects, jobs, dive: 1, crowds: C, focus: new Float32Array(3), start, update(dt, time, cam) {
    dt = Math.min(dt, .1); clock += dt; for (const c of C) c.update(dt, clock, cam); trail.set(clock); trail.show(clock > 42 && clock < 82);
    if (clock > 14 && clock < 66) [2.6, 0, -2.4].forEach((s, i) => { ws.at(wsAt(clock) + s, o6); put(Sw[i], o6[0], o6[1], o6[2]); }); else for (const k of Sw) put(k, 0, -900, 0);
  } };
}
