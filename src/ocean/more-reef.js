// Coral Garden, the crowds. What happens, in seconds since the viewer arrived (compass: 0 = ahead, 90 = right, 180 = behind, all seen from where he is then):
//   0-14  thousands of silversides part round him as he sinks in, then hang as a glittering cloud behind him for the rest of the dive
//  always two rivers of fusiliers round the garden, clouds of anthias and chromis over every coral head, a snapper school at rest on the left, batfish that follow him
//  20-34  a squadron of eagle rays over his head, from behind to ahead right;  30-60 reef mantas at the cleaning station on the left, besides the one that loops
//  44-62  a herd of bumphead parrotfish grazes along the right flank, bites and sheds clouds of sand;  55-80 golden sweepers under the arch
//  82-110 corals let go pink bundles;  barracuda and grey reef sharks at the wall;  92-110 a tornado of bigeye trevally closes round him
// Sources: school shapes and places after field guides and film (estimates); trevally milling by day: common at Sipadan and Cabo Pulmo; daytime spawning is known
// from Pocillopora, shortly after sunrise (Hirose et al. 2000), most other corals spawn at night: shown here for its beauty.
import { ORD } from './core.js';
import { along, PATHS } from './path.js';
import { Crowd, Way, stream, swirl, hover, cl, mix, ease, hash, keys, far, slim, TAU } from './crowd.js';
import { SP } from './species.js';
import { ANTHIAS, coat, G, SKIN } from './school.js';
import { MANTA, MANTA_V, MANTA_F, mantaBody, mantaBits } from './giants.js';
import { merge, normals, sheet, tube, mirror } from './mesh.js';
import { octopus, cuttle, morays, gardenEels } from './critters.js';
import { field, seabed } from './reef.js';
import { BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute } from 'three';

const E = [0, 0, 0];
export const eye = (k, t, o = E) => { along(k, Math.max(0, t), o); return o; };
// a crowd of species nm from species.js: scales within near metres, the plain far coat beyond; K = detail of the two nearer models
export function school(ctx, objects, jobs, nm, o) {
  const s = SP[nm], near = o.near || s.spec.L * 7, m = s.mat(ctx), K = o.K || [.75, .32], three = !!s.slim, spec = { ...s.spec, ...o.spec };
  return new Crowd(ctx, objects, jobs, three ? { ...o, spec, hz: o.hz || s.hz, mat: [m, m, s.far(ctx)], dist: [near, o.mid || near * 2.4], geos: [() => s.build(K[0]), () => s.build(K[1]), s.slim] } : { ...o, spec, hz: o.hz || s.hz, mat: m, dist: [near, near * 2.6], geos: [() => s.build(K[0] * 1.2), () => s.build(K[1] * 1.4), () => s.build(.22)] });
}
// clouds of points with a life of their own: at = [[x, y, z, born], ...]; each drifts from there. Uniform T = seconds of the visit
export function motes(ctx, objects, { P, size, col, life, vel, spread, order = ORD.ADD - 1, blend = 'mix', fs, wig = .05, grow = 0, fade = .25 }) {
  const N = P.length, g = new InstancedBufferGeometry(), a = new Float32Array(N * 3), b = new Float32Array(N * 4); P.forEach((p, i) => { a.set([p[0], p[1], p[2]], i * 3); b.set([p[3], hash(i, 3), hash(i, 4), hash(i, 5)], i * 4); }); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new InstancedBufferAttribute(a, 3)); g.setAttribute('b', new InstancedBufferAttribute(b, 4)); g.instanceCount = N;
  const T = { value: new Float32Array([0]) }, f = (x) => x.toFixed(4), m = ctx.mesh(g, ctx.mat({ blend, uniforms: { T }, vs: /*glsl*/`uniform float T[1];in vec4 b;in vec3 a;out vec4 c;out vec2 qq;out float k;
    void main(){float t=T[0]-b.x,u=t/${f(life)};vec3 r=h31(b.y*917.+3.)*2.-1.;float e=1.-exp(-t*1.6);vec3 P=a+r*(${f(spread)}*e+${f(grow)}*t)+vec3(${vel.map(f).join(',')})*t*(.7+.6*b.z)+${f(wig)}*vec3(sin(T[0]*.9+b.y*40.),.5*sin(T[0]*.7+b.w*30.),cos(T[0]*.8+b.z*50.))*min(t,1.);
      float D=distance(P,uC.xyz),s=${f(size)}*(.6+.8*b.w)*(1.+${f(grow * 2)}*t),px=s*2./pix(max(D,.05));k=px;vec3 e2=nrm(uC.xyz-P),X=nrm(cross(vec3(0.,1.,.001),e2)),Y=cross(e2,X);qq=position.xy;gl_Position=proj(P+(X*qq.x-Y*qq.y)*s*max(1.,1.6/px)); // little squares that face the head's place
      float al=step(0.,u)*step(u,1.)*smoothstep(0.,.04,u)*(1.-smoothstep(${f(fade)},1.,u))*min(1.,px*px/2.56)*smoothstep(.15,.5,D);c=vec4(haze(${col}*(sunAt(P)*.55+wUp*.9),P),al);if(al<=0.)gl_Position=vec4(2,2,2,1);}`,
    fs: 'in vec4 c;in vec2 qq;in float k;void main(){vec2 q=qq;float r=dot(q,q),a=0.;vec3 h=c.rgb;' + (fs || 'a=smoothstep(1.,.45,r);h*=.75+.5*(.5-.5*q.y);') + 'a*=c.a;o=vec4(h*a,a);}' }), order); m.visible = false; objects.push(m);
  return { set(t) { T.value[0] = t; }, m, show(v) { m.visible = v; } };
}

export function create(ctx) {
  const objects = [], jobs = [], C = [], add = (nm, o) => { const c = school(ctx, objects, jobs, nm, o); C.push(c); return c; }, q = [0, 0, 0], end = PATHS[0][PATHS[0].length - 1][0];

  // ---- silversides: first all round him, then behind
  { const mid = keys([[0, 0, .65, -2.0], [6, 0, .45, -2.2], [12, .1, .45, -2.6], [20, .1, .7, -5.0], [32, -.4, .9, -7.6], [60, -.8, 1.0, -7.4], [84, -.4, .9, -3.6], [120, .2, 1.1, 3.6]]), R = keys([[0, 3.3], [10, 3.2], [24, 2.5], [60, 2.3], [120, 2.3]]), H = keys([[0, 1.75], [12, 1.45], [24, 1.05], [120, 1.0]]);
    add('silverside', { n: 5200, near: 1.7, mid: 2.6, off: 1.0, floor: .3, where: swirl({ mid: (t, o) => { const m = mid(t); o[0] = m[0]; o[1] = m[1]; o[2] = m[2]; }, R: (t) => R(t)[0], H: (t) => H(t)[0], hole: (t) => mix(1.25, .3, ease(8, 22, t)), U: .20, lean: .2, lobes: .34 }), tint: [.9, 1.1] }); }

  // ---- fusiliers: one river round the garden at the height of his eyes and above, one that comes over the arch and turns back over the left flank
  const w1 = new Way([[-5.6, 1.5, -1], [-5, 1.8, 3.6], [-2.6, 2.3, 6.8], [1.6, 2.9, 8.2], [5, 2.6, 6.4], [6.2, 2.1, 2.2], [5.6, 2.0, -2.4], [3.2, 1.6, -5.8], [-.6, 1.4, -6.6], [-4, 1.4, -4.6]]), w2 = new Way([[-7.5, 3.4, 2], [-5, 3.2, 9], [-1.5, 3.4, 13], [3.5, 3.2, 15.5], [8, 3.2, 12], [9.5, 3.6, 5], [8.4, 3.9, -3], [3, 4.0, -9.5], [-4, 3.8, -8.5]]);
  add('fusilier', { n: 700, near: 2.2, mid: 4.6, off: 1.5, floor: .7, where: stream(w1, { U: .60, s0: 17, wide: .62, tall: .42, weave: .25 }) });
  add('fusilier', { n: 900, near: 2.2, mid: 4.6, off: 1.5, floor: .9, where: stream(w2, { U: -.66, s0: 24, wide: 1.0, tall: .55, weave: .35 }), scale: [.85, 1.1] });

  // ---- anthias and chromis over the coral heads all round. The places are found once the reef stands
  { const L = ANTHIAS.L, rows = [[0, .02, .02, -.05], [.12, .06, .11, -.12], [.32, .075, .17, -.16], [.6, .045, .12, -.11], [.82, .012, .04, -.04]], sp = { ...ANTHIAS, ease: .2 }, m = coat(ctx, ANTHIAS, { pec: [.05, -.03, .27], eye: [.045, .12, .026], iris: [.95, .55, .6], pupil: .5, mouth: [0, .04, 0], gill: .24, fold: 0, tint: '' }, SKIN.anthias), ml = far(ctx, ANTHIAS, 'gl=.5;return iD.x<.5?(id==1?vec3(1.,.45,.12):mix(vec3(1.,.62,.20),vec3(1.,.27,.06),smoothstep(-.4,.5,up))):iD.x<1.5?vec3(.80,.08,.36):mix(vec3(.62,.70,.95),vec3(.13,.27,.84),smoothstep(-.4,.5,up));', { tint: 'vec3(1.,iD.z,1.)*iD.y' });
    const c = new Crowd(ctx, objects, jobs, { spec: sp, n: 3400, mat: [m, m, ml], dist: [1.3, 2.9], geos: [() => G.anthias(.7), () => G.anthias(.3), () => slim(L, rows, { tail: [.17, .9] })], where: (i, t, o) => { o[0] = 0; o[1] = -50; o[2] = 0; }, flow: [.10, 0, -.05], off: 1.05, scale: [.62, 1.1], level: .5,
      dress: (i, D, k) => { const h = hash(i, 9); D[k] = h < .86 ? (hash(i, 40) < .16 ? 1 : 0) : 2; D[k + 1] = .85 + .3 * hash(i, 41); D[k + 2] = (D[k] == 2 ? .62 : .9) + .2 * hash(i, 42); } }); C.push(c); c.cost = 1;
    jobs.push(() => { const S = []; for (const [x, z, s, h] of [[-2.0, 2.9, .9, 1.0], [2.3, 3.4, .9, 1.0], [-1.8, 6.2, .9, 1.1], [-3.2, -3.0, 1.5, 1.2], [3.0, -5.2, 1.4, 1.3], [-3.7, 5.2, 1.3, 1.3], [4.4, 2.9, 1.7, 1.1], [-6.2, -1.2, 1.7, 1.4], [2.5, 1.6, 1.0, .9], [-2.2, .4, 1.1, .9], [-1.6, 4.4, .9, .8], [.4, 9.4, 2.2, 1.0], [2.2, 6.4, 1.2, .9], [0, -5.0, 1.8, 1.1], [5.6, -1.4, 1.6, 1.2], [-1.7, 12.2, 1.2, 1.4], [3.6, 13.2, 1.8, 1.4], [-6.6, 3.4, 1.8, 1.3], [-5.2, -6.4, 2.0, 1.5], [6.8, -5.6, 2.0, 1.5], [1.6, -9.2, 2.2, 1.6], [6.8, 6.0, 2.0, 1.4]]) S.push([x, ctx.ground(x, z) + .25, z, s * .72, h * 1.15]);
      const at = hover(S, .11); c.where = (i, t, o) => { at(i, t, o); const g = ctx.ground(o[0], o[2]) + .14; if (g < -1.6) { o[1] = Math.max(o[1], -1.1 + .8 * hash(i, 6)); } else if (o[1] < g) o[1] = g + .05 * hash(i, 6); }; }); }

  // ---- bluestripe snappers rest in a tight school over the slope on the left, then hang by the way out
  { const g = keys([[0, -3.4, .15, 1.6], [28, -3.3, .1, 2.2], [46, -3.0, .2, 3.2], [60, -2.6, 1.0, 5.0], [76, -2.4, 1.2, 11.2], [110, -2.8, .4, 13.6]]);
    add('snapper', { n: 340, near: 1.9, mid: 4, off: 1.3, floor: .35, flow: [.16, 0, .10], level: .6, where: (i, t, o) => { const m = g(t), a = hash(i, 1) * TAU, r = Math.sqrt(hash(i, 2)), p = hash(i, 3) * 50, y = hash(i, 4) * 2 - 1; o[0] = m[0] + Math.cos(a) * r * .75 + .07 * Math.sin(t * .5 + p); o[1] = m[1] + y * .55 * Math.sqrt(1.05 - r * r) + .04 * Math.sin(t * .63 + p * 2); o[2] = m[2] + Math.sin(a) * r * 1.7 + .10 * Math.sin(t * .41 + p * 3); } }); }

  // ---- golden sweepers in the shade of the arch
  { const S = [[-1.0, -.55, 9.5, .75, 1.3], [1.75, -.7, 9.7, .75, 1.3], [.3, .05, 9.8, 1.1, .6], [2.0, -.9, 8.6, .5, .8]], at = hover(S, .05); add('sweeper', { n: 1100, near: .9, mid: 1.6, off: .85, floor: .12, flow: [.05, 0, .08], level: .5, where: at }); }

  // ---- batfish keep him company, curious, two metres behind and beside him
  add('batfish', { n: 7, near: 3.2, off: 1.35, floor: .5, spec: { ease: .5 }, where: (i, t, o) => { eye(0, t - 2.5 - i * .5, q); const a = 2.2 + i * .9 + .5 * Math.sin(t * .07 + i * 2), r = 2.0 + .7 * hash(i, 3) + .4 * Math.sin(t * .13 + i), up = ease(4, 16, t); o[0] = q[0] + Math.sin(a) * r; o[1] = q[1] + .35 + .8 * hash(i, 5) + .15 * Math.sin(t * .3 + i * 3) + 1.5 * (1 - up); o[2] = q[2] - .4 + Math.cos(a) * r * .9; }, flow: [.02, 0, -.12], level: .5 });

  // ---- eagle rays over his head
  { const w = new Way([[-9, 3.4, -14], [-5, 3.2, -9], [-1.6, 3.0, -4], [.8, 2.9, .5], [2.4, 3.2, 5], [3.4, 4.0, 10], [2.5, 4.6, 16], [-2, 4.8, 23], [-10, 4.4, 30]], false), o6 = [0, 0, 0, 0, 0, 0], F = [[0, 0, 0], [1.9, .1, -1.3], [-1.9, .15, -1.5], [3.7, .35, -2.9], [-3.6, .3, -3.1], [.2, .6, -3.2], [5.4, .6, -4.6], [-5.2, .5, -4.8], [1.9, .8, -5.2]];
    add('eagleray', { n: 9, near: 5, off: 1.5, when: [12, 52], spec: { ease: .5 }, scale: [.85, 1.1], where: (i, t, o) => { const f = F[i]; w.at(1.02 * (t - 13) + f[2] + .25 * Math.sin(t * .31 + i), o6); const h = 1 / Math.hypot(o6[3], o6[5]); o[0] = o6[0] + o6[5] * h * f[0]; o[1] = Math.max(o6[1] + f[1] + .12 * Math.sin(t * .4 + i * 2), ctx.ground(o6[0], o6[2]) + 1); o[2] = o6[2] - o6[3] * h * f[0]; } }); }

  // ---- mantas that wait their turn over the coral head on the left flank
  { const GU = new Float32Array([.12, 0, 0, 0, 0, 0, 0, 0]), m = ctx.mat({ vs: MANTA_V, fs: MANTA_F, swarm: true, uniforms: { G: { value: GU } } }), w = new Way([[-5.2, 1.6, -2.4], [-6.4, 1.8, 1.0], [-5.8, 1.7, 4.6], [-3.6, 2.2, 6.4], [-2.6, 2.6, 3.8], [-2.8, 2.4, .2], [-3.4, 1.9, -3.2]]), o6 = [0, 0, 0, 0, 0, 0], build = (k) => { const b = mantaBody(k); normals(b); return merge([b, ...mantaBits(k)]); };
    C.push(new Crowd(ctx, objects, jobs, { spec: { L: MANTA.L, bank: .9, bankMax: .8, ease: .55, bendMax: .6 }, n: 2, mat: m, dist: [8], geos: [() => build(.8), () => build(.35)], reach: 1.2, off: 2.6, hz: (u) => .19 + .1 * u, beat: (i, t) => .62 + .25 * Math.sin(t * .2 + i * 2), scale: [.88, 1.05], where: (i, t, o) => { w.at(.82 * t + i * w.len * .5 + .6 * Math.sin(t * .1 + i), o6); o[0] = o6[0] - 1.2 * i; o[1] = o6[1] + .5 * i + .2 * Math.sin(t * .15 + i); o[2] = o6[2]; } })); }

  // ---- bumphead parrotfish: along the right flank, from ahead to beside him, stopping to bite
  const bites = [];
  { const w = new Way([[7.6, .5, 13.4], [6.4, .5, 10.8], [5.4, .3, 8.0], [4.3, .1, 6.2], [3.5, -.1, 4.4], [3.1, -.1, 2.4], [3.4, .1, .2], [4.4, .3, -2.4], [5.8, .6, -5], [7.4, .9, -9], [8, 1.2, -15]], false), o6 = [0, 0, 0, 0, 0, 0], n = 16;
    // each swims its slot in the herd, halts at a coral at its own moments and strikes at it, head down
    const s = (i, t) => { const p = hash(i, 7) * 11, x = t - 34 + p, c = Math.floor(x / 11), f = x / 11 - c, go = f < .72 ? f / .72 : 1; return .62 * 11 * (c + go * go * (3 - 2 * go) * .75 + go * .25) - .62 * p - (i >> 1) * .85 - .5 * hash(i, 8); }, halt = (i, t) => { const f = ((t - 34 + hash(i, 7) * 11) / 11) % 1; return ease(.70, .76, f) * (1 - ease(.96, 1.0, f)); };
    const place = (i, t, o) => { w.at(s(i, t) + 1.5, o6); const h = 1 / Math.hypot(o6[3], o6[5]), a = ((i & 1) ? 1 : -1) * (.35 + .55 * hash(i, 9)) + .1 * Math.sin(t * .3 + i), k = halt(i, t); o[0] = o6[0] + o6[5] * h * a; o[2] = o6[2] - o6[3] * h * a; const g = ctx.ground(o[0], o[2]); o[1] = mix(Math.max(o6[1] + .4 * hash(i, 10), g + .55), g + .34, k) + .03 * k * Math.sin(t * 5 + i); };
    const c = add('bumphead', { n, near: 4.5, off: 1.45, when: [30, 100], scale: [.78, 1.08], where: place, beat: (i, t, u) => cl(.3 + .5 * u, .3, 1) }); c.pitch = halt;
    jobs.push(() => { for (let i = 0; i < n; i++) for (let k = 0; k < 7; k++) { const f0 = 34 - hash(i, 7) * 11 + 11 * (k + .80); if (f0 < 31 || f0 > 96) continue; place(i, f0, q); const P = [q[0], q[1], q[2]]; place(i, f0 - 3, q); const dx = P[0] - q[0], dz = P[2] - q[2], l = Math.hypot(dx, dz) + 1e-3; for (let m = 0; m < 60; m++) bites.push([P[0] + dx / l * .52 + .1 * (hash(m, i) - .5), P[1] - .16, P[2] + dz / l * .52 + .1 * (hash(m, i + 50) - .5), f0 + (m % 3) * .7 + .25 * hash(m, k)]);
        for (let m = 0; m < 70; m++) bites.push([P[0] - dx / l * .45, P[1] - .05, P[2] - dz / l * .45, f0 + 4 + 1.6 * hash(m, k + 3)]); } sand = motes(ctx, objects2, { P: bites, size: .011, col: 'vec3(.95,.90,.78)', life: 7, vel: [.03, -.035, -.02], spread: .16, wig: .02, grow: .012 }); }); }
  let sand = null, spawn = null; const objects2 = { push(m) { box.add(m); } }, box = { list: [], add(m) { this.list.push(m); } };

  // ---- hunters at the wall: a slow silver ring of barracuda, grey reef sharks below and behind them
  add('barracuda', { n: 110, near: 5, off: 2.0, floor: 1, spec: { ease: .7 }, where: swirl({ mid: (t, o) => { const e = ease(70, 104, t); o[0] = mix(9, 6.4, e); o[1] = mix(2.6, 1.6, e) + .2 * Math.sin(t * .1); o[2] = mix(9, 16.5, e); }, R: 3.0, H: 1.1, hole: 1.5, U: .42, dir: -1, lobes: .2 }) });
  { const w = [new Way([[-9, -1.6, 13], [-4, -2.2, 16.6], [1.6, -2.4, 17.4], [6.5, -1.8, 19.6], [8, -.6, 25], [2, -.4, 28], [-6, -.8, 25], [-11, -1.2, 19]]), new Way([[-12, 1.6, -12], [-6.4, 1.9, -8.6], [0, 2.2, -9.6], [6.4, 2.4, -7.6], [9.6, 2.4, -1], [12, 2.8, 5], [6, 5.0, 12], [-4, 4.6, 11.5], [-9.4, 2.4, 6.6], [-11, 1.8, -2]])], o6 = [0, 0, 0, 0, 0, 0];
    add('shark', { n: 9, near: 6, off: 2.2, floor: .7, scale: [1.0, 1.35], where: (i, t, o) => { const k = i < 6 ? 0 : 1, W = w[k]; W.at((k ? .62 : .68) * t + (k ? i * 13.7 : i * 7.3 + 2), o6); o[0] = o6[0] + .8 * Math.sin(i * 2.2 + t * .05); o[1] = o6[1] + (k ? 0 : .9 * Math.sin(i * 1.7)) + .15 * Math.sin(t * .17 + i); o[2] = o6[2] + .8 * Math.cos(i * 3.1); } }); }

  // ---- the tornado of bigeye trevally: a tower in the blue that opens and takes him in
  { const mid = keys([[0, -1.0, 1.6, 27], [70, -1.0, 1.4, 25], [84, -.6, .9, 21.5], [94, .1, .5, 18.4], [103, .8, .45, 16.6], [120, .85, .7, 16.6]]), hole = (t) => mix(.7, 2.0, ease(90, 102, t)), R = (t) => mix(3.0, 4.6, ease(88, 104, t)), H = (t) => mix(4.2, 3.7, ease(88, 104, t));
    add('trevally', { n: 1500, near: 2.6, mid: 5.2, off: 1.75, floor: .5, when: [50, 1e9], where: swirl({ mid: (t, o) => { const m = mid(t); o[0] = m[0]; o[1] = m[1]; o[2] = m[2]; }, R, H, hole, U: .78, lean: .22, lobes: .16 }) }); }

  // ---- pink bundles rise from the corals
  jobs.push(() => { const P = []; for (let i = 0; i < 5200; i++) { const a = hash(i, 1) * TAU, r = 1.0 + 7.5 * Math.pow(hash(i, 2), .8), k = hash(i, 6), z0 = mix(8.5, 15.0, k), x = .7 + Math.cos(a) * r, z = z0 + Math.sin(a) * r * .7, g = ctx.ground(x, z); if (g < -2.6 || g > 2.4) continue; P.push([x, g + .12, z, 78 + 27 * hash(i, 7)]); } spawn = motes(ctx, objects2, { P, size: .0055, col: 'vec3(1.25,.42,.55)', life: 34, vel: [.018, .135, -.012], spread: .10, wig: .05, fade: .75, fs: 'a=smoothstep(1.,.8,r);h*=.55+.75*smoothstep(1.,.0,length(q-vec2(-.25,-.35)));' }); });

  // ---- the octopus that hunts across the sand, and changes its colour at every step of it
  const rockY = (x, z) => { let y = seabed(x, z) + .9; for (let i = 0; i < 24; i++) { const d = field(x, y, z); if (d < .004) break; y -= Math.max(.006, d * .85); } return y; };
  const wo = new Way([[-.55, 0, 5.4], [.0, 0, 4.9], [.42, 0, 4.35], [.85, 0, 4.0], [1.4, 0, 4.0], [1.9, 0, 4.4]], false, .05), o6 = [0, 0, 0, 0, 0, 0], run = keys([[30, 0], [33, .3], [36, .72], [38.5, .75], [42.5, 1.35], [45, 1.45], [51, 2.4], [55, 2.6], [66, 3.0]]), sk = keys([[24, .30, 1, .1, 0, .9, 0], [32.5, .34, 1, .1, 0, .95, .1], [35, .92, .25, 0, 0, 1, 0], [38, .90, .3, 0, .0, 1.05, .2], [39, .10, .5, .9, .9, 1.15, 1], [42, .12, .5, .8, 1, 1.1, .8], [44, .75, .8, 0, .7, .95, .2], [47.5, .88, .3, 0, 0, .95, 0], [52, .30, 1, .5, .3, .85, .2], [62, .28, 1, .2, 0, .6, .1], [70, .28, 1, .2, 0, .6, 0]]), octo = octopus(ctx, objects, jobs, { size: 1.15, when: [22, 76], ground: rockY,
    at(t, o) { wo.at(run(t)[0], o6); o[0] = o6[0]; o[2] = o6[2]; o[3] = o6[3]; o[4] = o6[5]; }, look(t, o) { const v = sk(t); for (let i = 0; i < 6; i++) o[i] = v[i]; } });

  // ---- Christmas tree worms on the rock close to his way, in all colours. Whatever passes makes them snap shut, neighbour after neighbour; then they unfold slowly
  const xmas = ctx.swarm({ n: 240, radius: .07, dist: [1.5, 3], order: ORD.SOLID + 1, mat: ctx.mat({ swarm: true, side: 'both', vs: /*glsl*/`out vec3 P,N;out vec4 q;flat out vec4 t;out float ex;void main(){vec3 p=position,n=normal;q=part;t=iD;ex=iC.y;if(partId(part)==0){float s=sign(p.x),u=part.x;vec3 c=vec3(s*.020,p.y,0.);float w=mix(.08,1.,smoothstep(0.,.8,ex));p=vec3(c.x*mix(.4,1.,ex)+(p.x-c.x)*w,p.y*mix(.02,1.,ex)-.012*(1.-ex),p.z*w);p.xz+=.0025*u*sin(uTime*1.7+iD.w*40.+vec2(0,2));}P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`,
    fs: /*glsl*/`in vec3 P,N;in vec4 q;flat in vec4 t;in float ex;void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V),c;float D=distance(P,uC.xyz);if(partId(q)==0){float k=q.y,a=smoothstep(.40,.15,abs(fract(q.x*46.)-.5)),f=1.-smoothstep(.0015,.006,pix(D)*3.);if(k>.55&&mix(.5,a,f)<.35)discard;c=mix(t.rgb*.35,t.rgb,k);c=mix(c,vec3(.95,.92,.85),smoothstep(.86,.98,k)*.8+.35*step(.8,fract(q.x*3.+t.w*7.)));}else c=vec3(.50,.42,.36);o=vec4(shade(c,P,n,V,.3,.5,vec3(0)),1);}` }) }); objects.push(...xmas.objects);
  const NX = 240, near0 = new Float32Array(NX), HUE = [[.95, .28, .05], [.10, .22, .95], [.98, .72, .06], [.92, .10, .28], [.10, .70, .85], [.80, .72, .66], [.55, .12, .80]];
  jobs.push(() => { xmas.setGeo([[84, 2], [40, 2], [18, 1]].map(([a, b], j) => { const c = sheet(a, b, false, (u, v) => { const an = u * TAU * 4.2, r = (.021 * (1 - u) ** .8 + .0025) * v; return [.020 + Math.cos(an) * r, .004 + u * .052 + .005 * v, Math.sin(an) * r, u, v, 0]; }, 0), P = [c, mirror(c)]; if (j < 2) P.push(tube({ pts: [[.020, -.02, 0, .0030], [.020, .056, 0, .0012]], seg: [3, 5], id: 1 }), tube({ pts: [[-.020, -.02, 0, .0030], [-.020, .056, 0, .0012]], seg: [3, 5], id: 1 })); return merge(P); })); });
  jobs.push(() => { let i = 0; for (let g = 0; g < 400 && i < NX; g++) { const tt = 104 * hash(g, 31), e = [0, 0, 0]; along(0, tt, e); const s = hash(g, 32) < .5 ? -1 : 1, x0 = e[0] + s * (.95 + 1.0 * hash(g, 33)), z0 = e[2] + 1.2 * (hash(g, 34) - .3); if (seabed(x0, z0) < -1.80 && field(x0, seabed(x0, z0) + .12, z0) > .05) continue;
      for (let m = 0; m < 9 && i < NX; m++) { const x = x0 + .42 * (hash(g * 9 + m, 35) - .5), z = z0 + .42 * (hash(g * 9 + m, 36) - .5), y = rockY(x, z), h = .015, nx = field(x + h, y, z) - field(x - h, y, z), ny = field(x, y + h, z) - field(x, y - h, z), nz = field(x, y, z + h) - field(x, y, z - h), l = Math.hypot(nx, ny, nz); if (ny / l < .3 || y < -1.7 || Math.hypot(x - e[0], y - e[1], z - e[2]) < .75) continue; let ok = true; for (let j = Math.max(0, i - 40); j < i; j++) if (Math.hypot(xmas.A[j * 4] - x, xmas.A[j * 4 + 2] - z) < .07) ok = false; if (!ok) continue;
        const k = i * 4, a = nx / l, b = ny / l, c = nz / l, w = Math.sqrt((1 + b) / 2); xmas.A[k] = x; xmas.A[k + 1] = y - .002; xmas.A[k + 2] = z; xmas.A[k + 3] = .9 + .7 * hash(i, 37); xmas.Q[k] = c / (2 * w); xmas.Q[k + 1] = 0; xmas.Q[k + 2] = -a / (2 * w); xmas.Q[k + 3] = w; const u = HUE[Math.floor(hash(i, 38) * HUE.length)]; for (let j = 0; j < 3; j++) xmas.D[k + j] = u[j]; xmas.D[k + 3] = hash(i, 39); xmas.C[k + 1] = 1; near0[i] = tt; i++; } } });
  const shut = (t, cam) => { for (let i = 0; i < NX; i++) { const k = i * 4; if (!xmas.A[k + 3]) continue; const T = 13 + 9 * hash(Math.round(near0[i] * 7), 40), ph = (t + near0[i] * 3.1 + .35 * hash(i, 41)) % T; xmas.C[k + 1] = ph < .10 ? 1 - ph / .10 : ph < 2.2 ? 0 : Math.min(1, ease(2.2, 6.5, ph)); } xmas.commit(cam); };

  // ---- two cuttlefish court in front of him: zebra stripes for each other, dark bands that run, arms raised; they back away before him and leave to the left
  const cz = keys([[38, -2.2, -.15, 5.6], [44, -1.0, -.15, 4.7], [48, -.35, -.15, 4.35], [55, -.10, -.28, 5.45], [61, -.05, -.42, 6.9], [65, -.9, .1, 7.4], [70, -2.6, .9, 7.2], [78, -5, 1.4, 6]]);
  C.push(cuttle(ctx, objects, jobs, { n: 2, when: [37, 79], off: 1.05, scale: [1.25, 1.4], where: (i, t, o) => { const m = cz(t), a = .35 * t * .25 + i * Math.PI, r = .40 + .05 * Math.sin(t * .5); o[0] = m[0] + Math.cos(a) * r; o[1] = m[1] + .06 * Math.sin(t * .6 + i * 2) + .05 * i; o[2] = m[2] + Math.sin(a) * r; },
    face: (i, t, o) => { const m = cz(t + .3), p = cz(t - .3), go = ease(62, 65, t), a = .35 * t * .25 + i * Math.PI, x = m[0] - p[0], z = m[2] - p[2], l = Math.hypot(x, z) + 1e-4; o[0] = mix(-Math.cos(a), x / l, go); o[1] = .06 * Math.sin(t * .7 + i); o[2] = mix(-Math.sin(a), z / l, go); },
    look: (i, t, B, k) => { const s = Math.sin(t * .55 + i * 1.6), z = ease(43, 46, t) * (1 - ease(62, 64, t)); B[k] = .42 + .22 * Math.sin(t * .8 + i * 2.2); B[k + 1] = z * ease(-.5, .2, s); B[k + 2] = z * ease(.2, -.5, s); B[k + 3] = z * ease(.1, .8, Math.sin(t * .42 + i * 2.6)); } }));

  // ---- garden eels in the sand of the channel and of the two clearings; morays that lean out of the rock on both sides
  const eels = gardenEels(ctx, objects, jobs, { n: 520, near: [1.35, 2.3], spots() { const S = []; for (let i = 0; S.length < 520 && i < 60000; i++) { const x = -3 + 11 * hash(i, 1), z = -10.5 + 22 * hash(i, 2), y = seabed(x, z); if (y > -1.86 || Math.sin(x * 1.7 + 1) * Math.sin(z * 1.3) < -.25 - .4 * hash(i, 3)) continue; let ok = true; for (let j = S.length - 1; j >= 0; j--) if (Math.hypot(S[j][0] - x, S[j][2] - z) < .115) { ok = false; break; } if (ok) S.push([x, y, z]); } return S; } });
  const hole = (t, yaw, pitch, out) => () => { const e = eye(0, t, [0, 0, 0]), a = yaw / 57.3, b = pitch / 57.3, d = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; let s = .8, x, y, z; for (let i = 0; i < 200; i++) { x = e[0] + d[0] * s; y = e[1] + d[1] * s; z = e[2] + d[2] * s; const f = field(x, y, z); if (f < .01) break; s += f * .7; if (s > 7) return null; } const g = .05, nx = field(x + g, y, z) - field(x - g, y, z), ny = field(x, y + g, z) - field(x, y - g, z), nz = field(x, y, z + g) - field(x, y, z - g), l = 1 / Math.hypot(nx, ny, nz); let hx = nx * l * .55 - d[0] * .6, hy = ny * l * .35 + .10, hz = nz * l * .55 - d[2] * .6; const m = 1 / Math.hypot(hx, hy, hz); return [x, y, z, hx * m, hy * m, hz * m, .46, 0]; };
  const eelsM = morays(ctx, objects, jobs, [hole(4, 150, -24, 0), hole(22, 68, -20, 0), hole(30, -58, -24, 0), hole(52, 78, -18, 0), hole(66, -100, -10, 0), hole(88, 100, -12, 0)]);

  // ---- a cloud passes over the sun while he nears the arch; when it has gone the beams break through the roof
  const W = ctx.water.uniforms.W.value, W0 = W.slice(), dim = (t) => { const k = 1 - .62 * ease(54, 58.5, t) * (1 - ease(64.5, 68, t)), s = 1 - (1 - k) * .42; for (let i = 0; i < 3; i++) { W[16 + i] = W0[16 + i] * k; W[8 + i] = W0[8 + i] * s; W[20 + i] = W0[20 + i] * s; W[28 + i] = W0[28 + i] * s; } W[31] = W0[31] * k * k; };

  // objects made in a job join the scene through this holder: the app has taken the list by then
  const root = ctx.mesh(new BufferGeometry(), ctx.mat({ vs: 'void main(){gl_Position=vec4(2,2,2,1);}', fs: 'void main(){o=vec4(0);}' }), 0); root.geometry.setDrawRange(0, 0); objects.push(root); box.add = (m) => { root.parent.add(m); };
  let clock = 0; const start = () => { clock = 0; for (const c of C) c.start(); octo.start(); eels.start(); dim(0); };
  const focus = new Float32Array(3);
  return { objects, jobs, dive: 0, crowds: C, focus, start, update(dt, time, cam) {
    dt = Math.min(dt, .1); clock += dt; for (const c of C) c.update(dt, clock, cam); octo.update(dt, clock, cam); eels.update(dt, clock, cam); eelsM.update(dt, clock, cam); shut(clock, cam); dim(clock);
    if (sand) { sand.set(clock); sand.show(clock > 31 && clock < 108); } if (spawn) { spawn.set(clock); spawn.show(clock > 78); }
  } };
}
