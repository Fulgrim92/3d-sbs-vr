// What the animals do to the snow: tracks, bursts of powder at every footfall, breath in the cold, the dark under a body.
// All of it is worked out anew for every picture from the list of footfalls (life-rig.js) and the time, so nothing depends on what was drawn before.
// Powder: a grain of dust starts with the foot's speed and is braked by the air (closed form: p = p0 + v0 (1 - exp(-k a)) / k), then drifts with the wind and settles.
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, DynamicDrawUsage } from 'three';
import { ORD } from '../ocean/core.js';
import { cl, sm, mix } from './life-body.js';

const hs = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
// small pictures face the place of the head, not the camera, so they go on unbroken from one face of the film's cube to the next
const FACE = /*glsl*/`vec3 facing2(vec3 at,vec2 c){vec3 d=normalize(at-eyeP()),r=normalize(vec3(d.z,0.,-d.x)+vec3(1e-5,0,0));return at+r*c.x+cross(d,r)*c.y;}
`;
const V_PUFF = FACE + /*glsl*/`in vec4 iP,iS;out vec3 P,C;out vec2 u;out vec4 s;void main(){vec2 c=position.xy;u=c;s=iS;vec3 v=toView(facing2(iP.xyz,c*iP.w));P=iP.xyz;
  vec3 V=normalize(eyeP()-P);float m=dot(-V,L_SUN),l=.35+.65*shadow(P);
  C=(sunAt(P)*l*(.50+.30*m*m+1.15*pow(sat(m*.5+.5),9.))+ambient(vec3(0,1,0))*1.25)*.3183*.92;gl_Position=projV(v);}`;
const F_PUFF = /*glsl*/`in vec3 P,C;in vec2 u;in vec4 s;void main(){float r=dot(u,u);if(r>1.){o=vec4(0);return;}
  vec4 z=noi(vec3(u*.17+s.yz,s.w),0.),y=noi(vec3(u*.42+s.zy,s.w*1.7),0.);float f=1.-r,a=s.x*f*f*sat((z.r-.40)*3.2+(y.r-.5)*2.2+f*.50);
  a*=smoothstep(.45,1.1,distance(P,eyeP()));o=vec4(haze(C*(.86+.28*sat(dot(u,vec2(.35,.8))+.5)*z.g*1.6),P)*a,a);}`;
// a lump of snow thrown up: a small bright bead, never thinner than a pixel
const V_BIT = FACE + /*glsl*/`in vec4 iP,iS;out vec4 c;out vec2 u;void main(){u=position.xy;float r=max(iP.w,pix(distance(iP.xyz,eyeP()))*.8);vec3 v=toView(facing2(iP.xyz,u*r));vec3 V=normalize(eyeP()-iP.xyz);float m=dot(-V,L_SUN);
  c=vec4(haze((sunAt(iP.xyz)*(.3+.7*shadow(iP.xyz))*(.75+.6*sat(m))+ambient(vec3(0,1,0))*1.2)*.3183*.9,iP.xyz),iS.x*min(1.,iP.w*iP.w/(r*r)*1.6));gl_Position=projV(v);}`;
const F_BIT = /*glsl*/`in vec4 c;in vec2 u;void main(){float a=c.a*smoothstep(1.,.5,dot(u,u));o=vec4(c.rgb*a,a);}`;
// flat things on the snow. iS: x strength, y kind (0 a print, 1 the dark under a body, 2 a furrow), z yaw; iQ = normal of the ground and length / width
const V_FLAT = /*glsl*/`in vec4 iP,iS,iQ;out vec3 P,N,T;out vec2 u;flat out vec4 s;void main(){u=position.xy;s=iS;N=iQ.xyz;vec3 f=nrm(vec3(sin(iS.z),0,cos(iS.z)));f=nrm(f-N*dot(f,N));vec3 r=cross(N,f);T=f;
  P=iP.xyz+r*u.x*iP.w+f*u.y*iP.w*iQ.w;vec3 v=toView(P);v*=1.-.03/max(length(v),.8);gl_Position=projV(v);}`;
const F_FLAT = /*glsl*/`in vec3 P,N,T;in vec2 u;flat in vec4 s;void main(){float r2=dot(u,u);if(r2>1.){o=vec4(0);return;}
  if(s.y>.5&&s.y<1.5){float a=s.x*exp(-r2*2.6)*sat((1.-r2)*3.);o=vec4(haze(vec3(0),P)*a,a);return;}
  // a hollow with a raised, crumbly rim, lit like the snow round it
  float D=distance(P,uC.xyz);vec4 z=noid(P,3.1,D),y=noid(P,11.,D);float r=sqrt(r2)+(z.r-.5)*.55+(y.r-.5)*.25;vec2 d=u/max(sqrt(r2),1e-3);
  float wall=smoothstep(.16,.42,r)*smoothstep(.74,.50,r),in1=smoothstep(.62,.30,r);
  vec3 R=cross(N,T),n=nrm(N-(R*d.x+T*d.y)*wall*.95+(z.rgb-.5)*.3+(y.rgb-.5)*.3),V=normalize(eyeP()-P);gWrap=.25;gAO=1.-.34*in1;gSun=1.-in1*.62;
  float a=s.x*smoothstep(.92,.55,r)*smoothstep(1.,.8,r2);o=vec4(shade(vec3(.84,.86,.90),P,n,V,.05,0.,vec3(0))*a,a);}`;

export class Fx {
  constructor(ctx, ground) {
    this.H = ground; this.ctx = ctx; const quad = (n, names) => { const g = new InstancedBufferGeometry(), A = {}; g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex(new BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1)); for (const k of names) { A[k] = new InstancedBufferAttribute(new Float32Array(n * 4), 4); A[k].setUsage(DynamicDrawUsage); g.setAttribute(k, A[k]); } g.instanceCount = 0; return { g, A, n, c: 0 }; };
    this.a = quad(2600, ['iP', 'iS']); this.b = quad(2600, ['iP', 'iS']); this.f = quad(2400, ['iP', 'iS', 'iQ']);
    this.objects = [ctx.mesh(this.f.g, ctx.mat({ vs: V_FLAT, fs: F_FLAT, blend: 'mix', side: 'both' }), ORD.MIX - 3), ctx.mesh(this.a.g, ctx.mat({ vs: V_PUFF, fs: F_PUFF, blend: 'mix', side: 'both' }), ORD.MIX + 6), ctx.mesh(this.b.g, ctx.mat({ vs: V_BIT, fs: F_BIT, blend: 'mix', side: 'both' }), ORD.MIX + 5)];
    this.w = [ctx.water.windDir ? ctx.water.windDir[0] * 1.6 : 0, ctx.water.windDir ? ctx.water.windDir[1] * 1.6 : 0]; this.N = [0, 1, 0]; this.pr = new WeakMap(); this.cam = [0, 0, 0];
  }
  begin(cam) { this.a.c = this.b.c = this.f.c = 0; for (let i = 0; i < 3; i++) this.cam[i] = cam[i]; }
  put(q, x, y, z, w, a, b, c, d) { if (q.c >= q.n) return -1; const k = q.c++ * 4, P = q.A.iP.array, S = q.A.iS.array; P[k] = x; P[k + 1] = y; P[k + 2] = z; P[k + 3] = w; S[k] = a; S[k + 1] = b; S[k + 2] = c; S[k + 3] = d; return k; }
  normal(x, z, e, o) { const H = this.H, a = (H(x + e, z) - H(x - e, z)) / (2 * e), b = (H(x, z + e) - H(x, z - e)) / (2 * e), l = 1 / Math.hypot(a, 1, b); o[0] = -a * l; o[1] = l; o[2] = -b * l; return o; }
  flat(x, y, z, w, strength, kind, yaw, long, n) { const k = this.put(this.f, x, y, z, w, strength, kind, yaw, 0); if (k >= 0) { const Q = this.f.A.iQ.array; Q[k] = n[0]; Q[k + 1] = n[1]; Q[k + 2] = n[2]; Q[k + 3] = long; } }
  // a cloud of powder: age a, from p with speed v; e = size, n = puffs, m = lumps
  burst(a, x, y, z, vx, vy, vz, e, n, m, seed, life = 1.5, thick = .55) {
    if (a < 0 || a > life) return; const k = 3.2, g = (1 - Math.exp(-k * a)) / k, u = a / life, dx = x - this.cam[0], dz = z - this.cam[2], far = Math.hypot(dx, dz); if (far > 90) return; if (far > 35) { n = Math.max(1, n >> 1); m = 0; }
    for (let i = 0; i < n; i++) { const r = hs(seed, i), r2 = hs(seed + 3, i), r3 = hs(seed + 7, i), r4 = hs(seed + 11, i), sp = .35 + .9 * r, an = r2 * 6.283, w = Math.hypot(vx, vz) * .38 + .5; this.put(this.a, x + (vx * sp + Math.cos(an) * w * r3) * g + this.w[0] * (a - g) * .8, y + vy * (.35 + 1.0 * r4) * g - .35 * a * a * (.4 + r) + e * .2, z + (vz * sp + Math.sin(an) * w * r3) * g + this.w[1] * (a - g) * .8, e * (.42 + .75 * r3) * (1 + 4.2 * Math.sqrt(u)), thick * .78 * (.5 + .5 * r) * sm(0, .05, a) * Math.pow(1 - u, 1.6), r2 * 7, r4 * 7, seed + a * .12); }
    for (let i = 0; i < m; i++) { const r = hs(seed + 21, i), r2 = hs(seed + 23, i), r3 = hs(seed + 27, i), an = r2 * 6.283, d = .8, q = (1 - Math.exp(-d * a)) / d, w = .4 + Math.hypot(vx, vz) * .30, X = x + (vx * (.5 + r) + Math.cos(an) * w * r3) * q, Z = z + (vz * (.5 + r) + Math.sin(an) * w * r3) * q, Y = y + vy * (.6 + 1.5 * r3) * q - 4.5 * a * a; if (Y < y - .25) continue; this.put(this.b, X, Y, Z, (.003 + .012 * r * r) * (.5 + 2.5 * e), .95 * sm(life * .8, life * .5, a), 0, 0, 0); }
  }
  // where a leap ends the powder flies, and it falls in a sheet from the feet where one begins
  leaps(A, t) { for (const [i, p] of (A.hp || []).entries()) for (const w of [0, 1]) { const b = p.t + (w ? p.T : 0), a = t - b; if (a < 0 || a > 1.9) continue; const k = A.ix(b), v = A.V[k], q = A.ix(b - .1), d = Math.hypot(A.X[k] - A.X[q], A.Z[k] - A.Z[q]) || 1, sx = (A.X[k] - A.X[q]) / d, sz = (A.Z[k] - A.Z[q]) / d, f = w ? .1 : -A.LB; const X = A.X[k] + sx * f, Z = A.Z[k] + sz * f, y = this.H(X, Z); if (A.over || (A.ground && A.ground(X, Z) > y + .1)) continue;
    this.burst(a, X, y + .03, Z, sx * v * (w ? .22 : -.05), 1.5 + p.H * 1.3, sz * v * (w ? .22 : -.05), A.h * (w ? .30 : .2), w ? 9 : 5, w ? 22 : 10, A.seed * 31 + i * 7 + w * 3, 1.9, w ? .5 : .32); } }
  // tracks and powder of one animal at time t
  tread(A, t, deep = 1) {
    const S = A.S, h = A.h, r0 = (S.hoof ? .040 : .048) * Math.sqrt(A.scale * S.L / .6) * (S.id == 5 ? .7 : 1), n = this.N;
    for (let i = 0; i < A.steps.length; i++) { const e = A.steps[i], a = t - e[0]; if (a < 0) break; const X = e[1], Y = e[2], Z = e[3], v = e[5], dx = X - this.cam[0], dz = Z - this.cam[2], d2 = dx * dx + dz * dz; if (d2 > 8100) continue; const fast = sm(1.2, 7, v), sx = Math.sin(e[6]), sz = Math.cos(e[6]);
      if (!e[7]) { let q = this.pr.get(e); if (!q) { const y = this.H(X, Z); q = [...this.normal(X, Z, .12, n), y]; this.pr.set(e, q); } if (!(A.over && Y > q[3])) this.flat(X, q[3] + .012, Z, r0 * mix(1.7, 3.4, fast * deep), .9 * sm(0, .06, a), 0, e[6], mix(1.15, 1.6, fast), q); }
      if (a < 1.6 && v > .8) { const p = fast * deep, sz0 = h * mix(.05, .20, p), sd = (e[4] & 1 ? 1 : -1), seed = i * 1.37 + A.seed * 19; if (e[7]) this.burst(a, X, Y + .03, Z, sx * v * -.10 + sz * sd * .4, 1.0 + 1.3 * p, sz * v * -.10 - sx * sd * .4, sz0 * 1.1, 3 + 4 * p | 0, 3 + 9 * p | 0, seed, 1.5, .5 * mix(.3, 1, p)); else this.burst(a, X, Y + .03, Z, sx * v * .12 + sz * sd * .8, .8 + 1.1 * p, sz * v * .12 - sx * sd * .8, sz0, 3 + 4 * p | 0, 2 + 7 * p | 0, seed, 1.2, .55 * mix(.3, 1, p)); }
    }
    const hx = Math.sin(A.yp), hz = Math.cos(A.yp), cx = (A.x + A.px) / 2, cz = (A.z + A.pz) / 2, y = this.H(cx, cz), up = Math.max(0, (A.ya + A.yb) / 2 - y - S.A[1] * A.scale); if (!A.over) this.flat(cx, y + .02, cz, A.LB * .62, .42 / (1 + up * up * 9 / (h * h)), 1, A.yp, 1.7, this.normal(cx, cz, A.LB * .5, n));
    for (let i = 0; i < 4; i++) { const w = A.W, y = this.H(w[i * 4], w[i * 4 + 2]), g = 1 - (w[i * 4 + 1] - y) * 6 / h; if (g > 0 && !A.over) this.flat(w[i * 4] - hx * .0, y + .015, w[i * 4 + 2], r0 * 2.4, .55 * Math.min(1, g), 1, A.yp, 1.2, n); }
  }
  old(A, t) { const deep = A.deep ?? 1, r0 = (A.S.hoof ? .040 : .048) * Math.sqrt(A.scale * A.S.L / .6) * (A.S.id == 5 ? .7 : 1); for (const e of A.steps) { if (e[7]) continue; const dx = e[1] - this.cam[0], dz = e[3] - this.cam[2]; if (dx * dx + dz * dz > 8100) continue; const q = this.pr.get(e); if (q && !(A.over && e[2] > q[3])) { const f = sm(1.2, 7, e[5]); this.flat(e[1], q[3] + .012, e[3], r0 * mix(1.7, 3.4, f * deep), .9, 0, e[6], mix(1.15, 1.6, f), q); } } }
  // breath: a puff with every stride when it gallops, else about twenty a minute. Its start is read back from where the animal was then
  breath(A, t, size = 1) {
    const f = mix(.42, 2.0, A.nr), T = 1 / f, n = Math.floor(t * f + A.seed); for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const b = (n - j - A.seed) * T + k * .05 / f, a = t - b, q = mix(1.3, .42, A.nr); if (a < 0 || a > q || b < A.t0) continue; const i = A.ix(b), v = A.V[i], g = (1 - Math.exp(-3 * a)) / 3, hx = Math.sin(A.hy), hz = Math.cos(A.hy), i1 = A.ix(t), ox = A.X[i] - A.X[i1], oz = A.Z[i] - A.Z[i1], oy = A.yA[i] + A.sA[i] - A.yA[i1] - A.sA[i1], u = a / q, sd = (k - 1) * .10 * A.nr * A.h * (1 + 6 * u);
      const x = A.nose[0] + ox + hx * (.6 + v * .9) * g + hz * sd + this.w[0] * (a - g), y = A.nose[1] + oy - .10 * g + .10 * a, z = A.nose[2] + oz + hz * (.6 + v * .9) * g - hx * sd + this.w[1] * (a - g); this.put(this.a, x, y, z, size * A.h * (.045 + .34 * Math.sqrt(u)), mix(.42, .30, A.nr) * sm(0, .06, a) * (1 - u) * (1 - u), k + A.seed, n % 7, b + a * .2); }
  }
  end() { for (const q of [this.a, this.b, this.f]) { q.g.instanceCount = q.c; for (const k in q.A) { q.A[k].clearUpdateRanges(); q.A[k].addUpdateRange(0, q.c * 4); q.A[k].needsUpdate = true; } } for (const [i, q] of [this.f, this.a, this.b].entries()) this.objects[i].visible = q.c > 0; }
}
export { hs };
