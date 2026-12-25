// Small things in the air close by: golden maple leaves that fall from the trees over the river, and dragonflies (darners) over the pool.
//   Bigleaf and vine maple leaves are 8 to 25 cm wide and sink at about 1 m/s, swinging and turning (estimate). Darner: 7 cm long, wings 9 cm across, 30 beats a second, hovers and darts.
// Both are pure functions of the seconds since arrival. Nothing comes nearer to the eyes than .7 m.
import { ORD, rng } from '../ocean/core.js';
import { tube, ball, merge } from '../ocean/mesh.js';
import { TAU, cl, ease, hs, headed, mid, water, eye, GLSL_LIFE, POOL } from './life-kit.js';

const F_LEAF = GLSL_LIFE + /*glsl*/`in vec3 P,N,M;flat in vec4 d;
void main(){
  // five lobes with a stalk; coordinates in half widths
  vec2 u=M.xz;float r=length(u),a=atan(u.x,u.y+.12),px=pix(distance(P,uC.xyz))/d.w,lobe=.50+.42*pow(abs(cos(a*2.5*.72)),1.6)*(1.-.10*abs(a))-.07*abs(sin(a*11.))*step(.3,r);float e=lobe-r,stalk=step(u.y,-.2)*(.018+px*.5-abs(u.x));
  if(max(e,stalk)<-.5*px)discard;
  vec3 n=nrm(gl_FrontFacing?N:-N),V=nrm(eyeP()-P);float vein=smoothstep(.05,.0,abs(sin(a*1.8))*r)*.5;vec3 c=mix(vec3(.62,.34,.035),vec3(.52,.13,.02),d.x*d.x);c=mix(c,vec3(.30,.33,.05),step(.8,d.y)*.7);c*=.75+.5*noi(vec3(u*1.3,d.z*9.),0.).r;c=mix(c,c*1.5,vein);c=mix(c,vec3(.12,.05,.02),smoothstep(.16,.0,e)*.5);if(e<0.)c=vec3(.25,.12,.03);
  o=vec4(shade(c,P,n,V,.25,.75,vec3(0)),1);}`;
export function air(ctx, jobs) {
  const N = 150, L = ctx.swarm({ n: N, radius: .2, dist: [], mat: ctx.mat({ swarm: true, side: 'both', cast: true, fs: F_LEAF, vs: /*glsl*/`out vec3 P,N,M;flat out vec4 d;void main(){vec3 p=position;float s=iC.x;p.y=.22*dot(p.xz,p.xz)*s;d=vec4(iD.xyz,iA.w);M=position;P=toWorld(p);N=qrot(iB,nrm(vec3(-.44*p.x*s,1.,-.44*p.z*s)));gl_Position=proj(P);}` }) }); L.A.fill(0);
  jobs.push(() => { const g = { p: [], q: [], i: [], n: [] }, K = 4; for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) { g.p.push(i / K * 2 - 1, 0, j / K * 2 - 1); g.q.push(0, 0, 0, 0); } for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i; g.i.push(a, a + K + 1, a + 1, a + 1, a + K + 1, a + K + 2); } delete g.n; L.setGeo([merge([g])]); });
  const rnd = rng(99), leaf = Array.from({ length: N }, () => ({ x: rnd(), z: rnd(), T: 9 + 6 * rnd(), o: rnd() * 40, w: rnd() * TAU, s: .055 + .05 * rnd(), k: rnd(), g: rnd() }));
  const ND = 5, fly = ctx.swarm({ n: ND, radius: .06, dist: [], mat: ctx.mat({ swarm: true, side: 'both', vs: /*glsl*/`out vec3 P,N,M;out vec4 q;flat out float sd;void main(){vec3 p=position,n=normal;int id=partId(part);q=part;M=p;sd=iD.w;if(id==2){float s=sign(p.x),w=s*(.55*sin(iC.x+(p.z<.004?2.2:0.))+.12);float c=cos(w),z=sin(w);p.xy=vec2(c*p.x-z*p.y,z*p.x+c*p.y);p.y+=.008;n=vec3(-z,c,0.);}P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`,
    fs: GLSL_LIFE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in float sd;void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=nrm(N),c;if(id==2){if(!gl_FrontFacing)n=-n;float v=max(abs(sin(M.x*520.+M.z*160.)),abs(sin(M.z*700.)));if(v<.93&&h11(floor(P.x*4e3)+floor(P.y*4e3)*17.+floor(P.z*4e3)*5.)>.34)discard;o=vec4(shade(vec3(.35,.36,.34),P,n,V,.9,.8,vec3(0)),1);return;}
      float b=step(.0,sin(M.z*1500.));c=id==1?vec3(.02,.05,.05):mix(vec3(.012),mix(vec3(.03,.22,.42),vec3(.18,.34,.05),step(.5,sd)),M.z>.0?.5+.5*sin(M.x*900.):b);o=vec4(shade(c,P,n,V,.6,.05,vec3(0)),1);}` }) }); fly.A.fill(0);
  jobs.push(() => { const wing = (s, z, w, l) => { const p = [], q = [], i = []; for (let k = 0; k <= 8; k++) { const u = k / 8, x = s * (.003 + l * u), W = w * Math.sin(Math.PI * Math.min(1, .16 + u * .84)) ** .5 * (.55 + .45 * u) + .0008; p.push(x, 0, z + W * .45, x, 0, z - W * .55); q.push(u, 0, 2, 0, u, 1, 2, 0); if (k < 8) { const a = k * 2; i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } return { p, q, i }; };
    fly.setGeo([merge([tube({ id: 0, seg: [22, 7], pts: [[0, 0, -.050, .0016], [0, .001, -.030, .0015], [0, .002, -.010, .0021], [0, .002, .000, .0042], [0, .003, .012, .0046], [0, .001, .019, .0024]] }), ball({ r: .0045, sub: 2, id: 1, at: [0, .001, .0225], squash: [1.25, 1, .8] }), wing(1, .008, .011, .046), wing(-1, .008, .011, .046), wing(1, .001, .015, .042), wing(-1, .001, .015, .042)])]); });
  const E = [0, 0, 0], p = [0, 0, 0], o = [0, 0, 0], X = 11, Z = 24;
  // hovers on a spot, darts to the next: each stay .7 to 1.6 s
  const hover = (i, t, o) => { const T = 1.15 + .25 * i / ND, q = t / T + i * .37, c = Math.floor(q), u = ease(.0, .22, q - c), at = (k, h) => (hs(i * 7.3 + h, k) * 2 - 1); const a = [], b = []; for (const [r, k] of [[a, c - 1], [b, c]]) { const an = at(k, 1) * 2.4 + (i & 1 ? .5 : -.3), d = 1.15 + 1.7 * hs(i, k + 50); r[0] = E[0] + Math.sin(an) * d; r[1] = POOL.y + .24 + .42 * hs(i + 9, k); r[2] = E[2] + .15 + Math.cos(an) * d; } for (let k = 0; k < 3; k++) o[k] = a[k] + (b[k] - a[k]) * u; o[1] += .02 * Math.sin(t * 5 + i); o[3] = u > 0 && u < 1 ? 1 : 0; o[4] = b[0] - a[0]; o[5] = b[2] - a[2]; return o; };
  return { objects: [...L.objects, ...fly.objects], update(t, cam) {
    eye(t, E); const on = ease(60, 68, t);
    for (let i = 0; i < N; i++) { const f = leaf[i], k = i * 4, q = (t + f.o) / f.T, c = Math.floor(q), u = q - c; if (on <= 0) { L.A[k + 3] = 0; continue; }
      const wx = -.35, wz = -.45, h0 = f.T * .95, sw = Math.sin(t * 2.1 + f.w), y = h0 * (1 - u) + .10 * Math.sin(t * 4.2 + f.w), m = (a, n) => a - Math.floor(a / n) * n; let x = m((hs(i, c) + f.x) * 2 * X + wx * t + .28 * sw - E[0] + X, 2 * X) - X, z = m((hs(i + 50, c) + f.z) * Z + wz * t + .22 * Math.cos(t * 1.7 + f.w) - E[2] + 9, Z) - 9;
      const fade = Math.min(ease(X, X - 1.5, Math.abs(x)), ease(-9, -7.5, z), ease(Z - 9, Z - 11, z)) * ease(0, .05, u) * on; const W = water(E[0] + x, E[2] + z), Y = W + y - .02; const dy = Y - E[1], d = Math.hypot(x, dy, z); if (d < 1.4) { const g = Math.sqrt(d * d * .75 + .5) / Math.max(d, .05); x *= g; z *= g; }
      L.A[k] = E[0] + x; L.A[k + 1] = Y; L.A[k + 2] = E[2] + z; L.A[k + 3] = f.s * fade * ease(-.02, .05, y); headed(L.Q, k, Math.sin(f.w + t * (f.k - .5) * 3), .55 * Math.cos(t * 2.1 + f.w), Math.cos(f.w + t * (f.k - .5) * 3), .6 * sw); L.C[k] = .5 + f.g; L.D[k] = f.k; L.D[k + 1] = f.g; L.D[k + 2] = f.w / 7; }
    const fo = ease(121, 125, t); for (let i = 0; i < ND; i++) { const k = i * 4; if (fo <= 0) { fly.A[k + 3] = 0; continue; } hover(i, t, p); hover(i, t + .03, o); fly.A[k] = p[0]; fly.A[k + 1] = p[1]; fly.A[k + 2] = p[2]; fly.A[k + 3] = fo; const a = hs(i, 4) * TAU + .4 * Math.sin(t * .6 + i), w = cl(p[3], 0, 1), l = Math.hypot(p[4], p[5]) || 1; headed(fly.Q, k, Math.sin(a) * (1 - w) + p[4] / l * w, .12 - .2 * w, Math.cos(a) * (1 - w) + p[5] / l * w, 0); fly.C[k] = t * 30 * TAU % TAU + i; fly.D[k + 3] = hs(i, 8); }
    L.commit(cam); fly.commit(cam);
  } };
}
