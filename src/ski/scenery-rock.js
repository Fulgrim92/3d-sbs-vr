// Rocks along The Descent: towers on the summit ridge with rime on the side of the wind, islands of rock with caps of snow in the powder, crags in the flank, boulders in the
// forest and round the lake; and the string of prayer flags where he leaves the camp.
// Every kind is carved out of a distance function (scenery-kit.js carve): blocks bounded by joints, beds that step back, cracks, and a cap of snow that swells over the edges.
// part = [open, thickness, 1 = snow, 0]. Rime grows into the wind (feathers of frozen fog, longest at exposed edges); wind from the right, as in air.js.
import { ORD, rng } from '../ocean/core.js';
import { ground, mid } from './ride.js';
import { ISLE, ROCKS } from './scenery-plan.js';
import { carve, vn, fbm, cell, smin, smax, sm, cl, Stands, quat, thing, cull, geo, gridI } from './scenery-kit.js';

const V_ROCK = /*glsl*/`out vec3 P,N;out vec4 t;out float id;void main(){P=toWorld(position);N=qrot(iB,normal);t=part;id=iD.w;gl_Position=proj(P);}`;
const F_ROCK = /*glsl*/`in vec3 P,N;in vec4 t;in float id;
void main(){
  vec3 E=eyeP()-P;float d=length(E);vec3 V=E/d,n=normalize(N),b=vec3(.23,.94,-.25);
  vec3 q=P+id*50.;float bed=dot(P,b);
  vec4 a=noid(q,.11,d),e=noid(q*vec3(1.,1.6,1.)+a.r*3.,.47,d),f=noid(q,1.9,d),g=noid(q,7.,d);
  float crack=smoothstep(.055,.0,abs(e.r-.5))*.7+smoothstep(.04,.0,abs(a.b-.5+(f.r-.5)*.1))*.5;
  vec3 dn=(vec3(e.r,e.b,e.a)-.5)*1.0+(vec3(f.b,f.r,f.a)-.5)*.75+(vec3(g.r,g.b,g.a)-.5)*.55;
  vec3 r=normalize(n+dn*.75);
  float st=sin(bed*5.1+(a.r-.5)*9.)*.5+.5,tone=sat(.42+(a.b-.5)*1.3+(e.r-.5)*.9+(f.a-.5)*.7+(st-.5)*.45);
  vec3 c=mix(vec3(.028,.029,.034),vec3(.155,.140,.130),tone*tone)*(1.-.75*sat(crack));
  c=mix(c,vec3(.20,.115,.055),.35*smoothstep(.55,.8,a.r+(f.r-.5)*.4)*tone); // rust
  c=mix(c,vec3(.17,.18,.08),.5*smoothstep(.60,.70,f.b+(g.r-.5)*.3)*smoothstep(-.2,.5,n.y)); // lichen
  // snow: the cap, dust on every ledge, and rime on the side the wind comes from
  float up=r.y*.55+n.y*.45,dust=smoothstep(.50,.66,up+(f.r-.5)*.35+(e.b-.5)*.3)*.95;
  vec2 w=-normalize(W[10].xy);float rime=smoothstep(.15,.62,dot(n.xz,w)*.8+t.x*.3+(e.r-.5)*.8+(f.r-.5)*.5-.12)*smoothstep(.1,.6,t.x);
  float cap=smoothstep(.4,.6,t.z+(f.r-.5)*.25),k=max(cap,max(dust,rime*.92));
  vec3 rn=normalize(n+(vec3(f.r,g.b,f.b)-.5)*mix(.35,1.3,rime*(1.-cap)));
  vec3 M=normalize(mix(r,rn,k));
  gAO=t.x*mix(1.,.8,sat(crack)*(1.-k));gWrap=.25*k;gRim=.6;
  o=vec4(shade(mix(c,vec3(.86,.88,.92)*mix(1.,.93,rime),k),P,M,V,mix(.22,.12,k),.12*cap,vec3(0)),1);
}`;

// kind of rock: r = half size, h = height over the ground, n = joints, sharp = 1 tower .. 0 boulder
function rock(seed, r, h, o = {}) {
  const R = rng(seed), tall = o.tall || 0, cap = o.cap ?? .35, base = -Math.max(1.6, h * .5), pl = [], s = seed * 7.13, bed = [.23 + (R() - .5) * .2, .94, -.25 + (R() - .5) * .2];
  for (let i = 0; i < 11; i++) { const a = R() * 6.283, y = i < 6 ? (R() - .2) * .42 * Math.min(1, 1.2 * r / h) : .25 + .75 * R(), l = Math.sqrt(1 - Math.min(.98, y * y)); pl.push([Math.cos(a) * l, y, Math.sin(a) * l, 0]); }
  // each joint cuts at a distance measured in an egg with the wanted shape
  for (const p of pl) { const w = Math.sqrt((p[0] * p[0] + p[2] * p[2]) * r * r + (Math.max(p[1], 0) * h) ** 2); p[3] = w * (.70 + .34 * R()); }
  const C = [0, 0, 0], step = Math.max(.35, h * .11), bw = Math.min(.5, r * .1);
  const hull = (x, y, z, k) => { let d = -1e9; for (const p of pl) d = smax(d, x * p[0] + y * p[1] + z * p[2] - p[3], k); return d; };
  const f0 = (x, y, z) => { const wx = x + .13 * r * vn(x / r * .9 + s, y / r * .7, z / r * .9), wz = z + .13 * r * vn(z / r * .9 + s, y / r * .7 + 5, x / r * .9), t = tall ? 1 + .35 * tall * sm(.2, 1, y / h) : 1; let d = hull(wx * t, y, wz * t, .015 * r); if (d > 1.2 + r * .2) return d;
    const u = (x * bed[0] + y * bed[1] + z * bed[2]) / step + .5 * vn(x / r + s, z / r, 2.2), fr = u - Math.floor(u), id = Math.floor(u); d += bw * (.55 * (fr < .82 ? fr / .82 : (1 - fr) / .18) + .5 * (vn(id * 3.7 + s, 1.5, 0))); // beds step back
    cell(x / (r * .55) + s, y / (h * .42), z / (r * .55), C); d += .10 * r * (Math.max(0, .16 - (C[1] - C[0])) / .16) + .06 * r * (T3(C[2]) - .5) + .20 * (x * (T3(C[2] + 7) - .5) + z * (T3(C[2] + 3) - .5)) * sm(0, .2, C[1] - C[0]); // blocks, each with its own tilt, and cracks between them
    return d + .035 * r * fbm(x / r * 3.1, y / r * 3.1 + s, z / r * 3.1, 3); };
  const cy = h * (o.from ?? .34), fc = (x, y, z) => smax(hull(x * 1.02, y - cap * (.7 + .6 * vn(x / r * 1.4 + s, 3.3, z / r * 1.4)), z * 1.02, .45 * r) + .16 * cap, cy + .3 * vn(x / r * 3 + 9, s, z / r * 3) * h * .3 - y, .5);
  const f = (x, y, z) => { const d = f0(x, y, z); return cap ? smin(d, fc(x, y, z), .10) : d; };
  return { f, tag: (x, y, z) => (cap && fc(x, y, z) < f0(x, y, z) + .01 ? 1 : 0), box: [-r * 1.5, base, -r * 1.5, r * 1.5, h + cap * 1.5 + .4, r * 1.5], r, h };
}
const T3 = (i) => (Math.sin(i * 12.9898) * 43758.5453) % 1 * .5 + .5;

// ---- prayer flags: a cord between two poles, five colours, waving in the wind (sag and flutter as in peak/camp.js, an estimate)
const V_FLAG = /*glsl*/`out vec3 P,N;out vec2 uv;flat out vec3 c;
void main(){float k=part.z,x=position.x,y=-position.y;vec2 w=W[10].xy;float g=length(wind(normal).xz)/W[10].z,ph=uTime*(6.+k*1.7)+k*11.;
  vec3 A=normal,D=vec3(part.x,0,part.y);float a=y*(1.15+.35*g),lift=.35+.5*g;
  vec3 fl=vec3(w.x,0,w.y)*sin(lift)+vec3(0,-cos(lift),0);float r=sin(ph-y*9.+x*3.)*.10*y+sin(ph*.6+x*8.)*.04*y;
  vec3 S=normalize(cross(fl,D));P=A+D*x+fl*y*(1.-.1*abs(r))+S*r;N=normalize(S-fl*cos(ph-y*9.+x*3.)*.8*step(.01,y));uv=vec2(x,y);c=color.rgb;gl_Position=proj(P);}`;
const F_FLAG = /*glsl*/`in vec3 P,N;in vec2 uv;flat in vec3 c;void main(){vec3 V=normalize(eyeP()-P);vec2 q=uv*vec2(4.,3.6);float e=max(smoothstep(.09,.05,abs(fract(uv.y*14.)-.5)*.3)*step(.05,uv.y)*step(uv.y,.24)*step(abs(uv.x),.12),0.);
  float w=smoothstep(.40,.75,noi(vec3(uv*3.,c.r*9.),0.).r+uv.y);o=vec4(shade(c*mix(1.,.45,e*.8)*(.75+.4*w),P,facing(normalize(N),V),V,0.,.75,vec3(0)),1);}`;
const V_LINE = /*glsl*/`out vec3 P,N;flat out float k;void main(){P=position;N=normal;k=part.x;gl_Position=proj(P);}`;
const F_LINE = /*glsl*/`in vec3 P,N;flat in float k;void main(){vec3 V=normalize(eyeP()-P);vec4 n=noid(P*vec3(1.,.2,1.),3.,2.);o=vec4(shade(k>.5?vec3(.55,.52,.48):mix(vec3(.10,.065,.04),vec3(.24,.17,.11),n.r),P,normalize(N),V,.1,0.,vec3(0)),1);}`;

export function create(ctx) {
  const jobs = [], S = new Stands(ctx, ctx.mat({ vs: V_ROCK, fs: F_ROCK, swarm: true, cast: true }), ORD.SOLID + 1, [30, 90]), objects = S.objects;
  const make = (seed, r, h, o) => { const k = rock(seed, r, h, o), kind = { ball: [0, h * .4, 0, Math.hypot(r * 1.2, h * .75)], r, h, geo: null }, g = []; const m = Math.max(r, h * .5); for (const e of [.036, .075, .16]) jobs.push(carve(k.f, k.box, m * e, (G) => { g.push(G); if (g.length == 3) kind.geo = g; }, { ao: [m * .1, m * .3, m * .9], deep: [m * .2], one: 1, tag: k.tag })); return kind; };
  const kinds = ISLE.map((k) => make(...k));
  for (const o of ROCKS) { const kind = kinds[o.k], { x, z, s } = o; let y = 1e9; for (let i = 0; i < 6; i++) { const a = i * 1.047; y = Math.min(y, ground(x + Math.cos(a) * kind.r * s * .7, z + Math.sin(a) * kind.r * s * .7)); }
    S.put(kind, [x, Math.min(y, ground(x, z)) - (o.k > 7 ? .15 * kind.h : .14 * kind.r) * s, z], quat(o.yaw, o.lx, o.lz), s, o.id); if (Math.abs(x - mid(z)) < 60) ctx.addSolid(x, y + kind.h * s * .4, z, Math.max(kind.r, kind.h * .5) * s * .8); }

  // the flags
  const fm = ctx.mat({ vs: V_FLAG, fs: F_FLAG, side: 'both', cast: true }), lm = ctx.mat({ vs: V_LINE, fs: F_LINE, side: 'both', cast: true }), fl = thing(ctx, fm, ORD.SOLID), ln = thing(ctx, lm, ORD.SOLID); objects.push(fl, ln);
  jobs.push(() => {
    const POLES = [[-6.4, -2.6, 3.0], [-4.3, 6.2, 3.3], [4.6, 7.6, 3.2], [7.2, -1.8, 2.9]].map(([x, z, h]) => [x, ground(x, z), z, h]), COL = [[.05, .13, .42], [.80, .80, .78], [.60, .035, .03], [.045, .30, .10], [.80, .52, .04]];
    const p = [], n = [], q = [], c = [], I = [], lp = [], lN = [], lq = [], lI = [];
    const tube = (a, b, r0, r1, k, sag = 0, m = 1) => { const v = lp.length / 3, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), T = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L], U = Math.abs(T[1]) > .9 ? [1, 0, 0] : [-T[2], 0, T[0]], W = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]]; for (let j = 0; j <= m; j++) for (let i = 0; i <= 8; i++) { const u = j / m, w = i / 8 * 6.2832, r = r0 + (r1 - r0) * u, X = [0, 1, 2].map((e) => U[e] * Math.cos(w) + W[e] * Math.sin(w)); lp.push(a[0] + (b[0] - a[0]) * u + X[0] * r, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u) + X[1] * r, a[2] + (b[2] - a[2]) * u + X[2] * r); lN.push(...X); lq.push(k, 0, 0, 0); } gridI(lI, v, 8, m); };
    for (const P of POLES) tube([P[0], P[1] - .6, P[2]], [P[0], P[1] + P[3], P[2]], .045, .03, 0, 0, 2);
    let id = 0; for (const [a, b] of [[0, 1], [2, 3], [1, 2]]) { const A = POLES[a], B = POLES[b], L = Math.hypot(A[0] - B[0], A[2] - B[2]), up = 0, sag = a == 1 ? .16 : .5, ya = A[1] + A[3] - .04 + up, yb = B[1] + B[3] - .04 + up; tube([A[0], ya, A[2]], [B[0], yb, B[2]], .006, .006, 1, sag, 24);
      const N = Math.floor(L / .37); for (let i = 1; i < N; i++) { const u = i / N, v = p.length / 3, k = COL[id++ % 5]; for (let y = 0; y <= 7; y++) for (let x = 0; x <= 6; x++) { p.push((x / 6 - .5) * .29, -y / 7 * .30, 0); n.push(A[0] + (B[0] - A[0]) * u, ya + (yb - ya) * u - sag * 4 * u * (1 - u), A[2] + (B[2] - A[2]) * u); q.push((B[0] - A[0]) / L, (B[2] - A[2]) / L, (id * .618) % 1, 0); c.push(...k, 1); } gridI(I, v, 6, 7); } }
    fl.geometry = geo({ position: [p, 3], normal: [n, 3], part: [q, 4], color: [c, 4] }, I, fl.geometry); ln.geometry = geo({ position: [lp, 3], normal: [lN, 3], part: [lq, 4] }, lI, ln.geometry); cull(ctx, fl, 0, 2, 3, 13); cull(ctx, ln, 0, 2, 3, 13);
  });
  let start = null; return { objects, jobs, update(dt, t, c) { S.update(c); fl.visible = ln.visible = c[2] < 160; } };
}
