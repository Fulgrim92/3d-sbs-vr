// The ice of The Descent: the towers of the ice fall (seracs), the glacier with the tunnel through it, the frozen fall at its mouth, the walls of the chasm, icicles.
//
// All of it is carved out of distance functions (scenery-kit.js): towers bounded by crevasse walls, stepped layers of the years, shell-shaped scars where slabs broke away, snow caps.
// COLOUR. Pure ice takes red out of light about ten times faster than blue (absorption lengths of some metres to hundreds of metres, Warren and Brandt 2008); bubbles send
//   it back out. So ice is white where it is old and frosted, and bluer the longer light has been inside: deep in cracks, behind thick walls. That is what depth(), below, does; the lengths
//   are chosen by eye.
// THE TUNNEL. Scalloped by warm air: shallow bowls with sharp edges, longer along the stream of air (Curl 1974 for the habit of scallops). Light comes in at both mouths, through the
//   roof where it is thin, and through five shafts that point at the sun at the moment he passes under them; the shadow map makes the patches of sun on floor and wall, and BEAM
//   the light in the air. color (from paint) = [roof thickness over this point in metres, scar 0 edge .. 1 bowl, inside 0..1, 0].
import { ORD, rng } from '../ocean/core.js';
import { ground, mid, fall, sun, when, CAVE, AIR } from './ride.js';
import { TOWERS, SERACS } from './scenery-plan.js';
import { carve, vn, fbm, cell, smin, smax, sm, cl, mix, Stands, quat, thing, cull, ballOf, groundMap, geo, gridI } from './scenery-kit.js';

const RAD = Math.PI / 180;
export const [Z0, Z1] = [CAVE[0] - 1, CAVE[1] + 2]; // the two faces of the glacier
// ---- the tunnel: middle line, half width, height over the floor
const nz = (z, s) => vn(z, s, 7.7), room = (z) => Math.exp(-(((z - 661) / 15) ** 2));
export const tunX = (z) => mid(z) + .7 * nz(z / 17, 1), tunR = (z) => 5.3 + 1.0 * nz(z / 11, 3) + 3.0 * room(z), tunH = (z) => 5.9 + .9 * nz(z / 9, 5) + 2.6 * room(z) + 1.0 * sm(Z0 + 8, Z0, z) + 1.2 * sm(Z1 - 10, Z1, z);
// shafts to the sun: [middle of the beam on his way, direction, radius]
export const SHAFTS = [612, 632, 657, 679, 701].map((z, i) => { const o = sun(when(z - 3), [0, 0]), a = o[0] * RAD, e = (o[1] + [3, 2, 5, 2, 3][i]) * RAD; return { p: [mid(z) + [-.6, .9, -.4, .5, -.6][i], fall(z) + 2.2, z], d: [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], r: [.85, 1.05, 1.5, .9, 1.0][i] }; });

const GL = /*glsl*/`
const vec3 HOLE[5]=vec3[5](${SHAFTS.map((s) => { let t = 0; const q = (k) => s.p.map((v, i) => v + s.d[i] * k); while (t < 40 && q(t)[1] < fall(q(t)[2]) + tunH(q(t)[2]) - .3) t += .1; s.top = t; return `vec3(${q(t).map((x) => x.toFixed(2)).join()})`; }).join()});
const vec3 INK=vec3(1.05,.235,.115); // how fast a metre of bubbly ice takes light away
vec3 depth(float m){return exp(-INK*m);}
// light inside the tunnel at P arriving on N: both mouths, the shafts, and the glow of the walls themselves
vec3 inside(vec3 P,vec3 N,float roof){
  float a=P.z-${Z0.toFixed(1)},b=${Z1.toFixed(1)}-P.z;vec3 up=ambient(vec3(0,1,0)),S=sunAt(P);
  vec3 g=up*(.75*max(.22+.78*dot(N,normalize(vec3(.05,.25,-1.))),0.)/(1.+a*a*.018))+(up*1.2+S*.55)*max(.22+.78*dot(N,normalize(vec3(.2,-.1,1.))),0.)/(1.+b*b*.010);
  for(int i=0;i<5;i++){vec3 v=HOLE[i]-P;float d=dot(v,v);g+=(up*2.2+S*.8)*max(.35+.65*dot(N,v)/sqrt(d),0.)/(1.+d*.32);}
  // what comes through the roof: blue, bluer where it is thicker
  vec3 thr=(S*.55+up*1.5)*(depth(roof*.62)*1.35+vec3(.0012,.010,.026));
  return g*vec3(.55,.80,.95)+thr*(.62+.38*N.y*-1.)+up*vec3(.006,.030,.062);}
`;
const V_ICE = /*glsl*/`out vec3 P,N;out vec4 t,k;out float id;void main(){
#if ONE
P=toWorld(position);N=qrot(iB,normal);id=iD.w;
#else
P=position;N=normal;id=0.;
#endif
t=part;k=color;gl_Position=proj(P);}`;
const F_ICE = GL + /*glsl*/`in vec3 P,N;in vec4 t,k;in float id;
void main(){
  vec3 E=eyeP()-P;float d=length(E);vec3 V=E/d,n=normalize(N),q=P+id*37.;
  float in0=
#if TUN
  k.z;
#else
  0.;
#endif
  vec4 a=noid(q,.093,d),b=noid(q*vec3(1.,1.3,1.)+a.r,.41,d),c=noid(q,1.7,d),f=noid(q,6.3,d);
  // layers of the years: bands of clear, bubbly and dusty ice, gently folded
  float y=dot(q,vec3(.10,1.,.06))+(a.r-.5)*2.6+(b.r-.5)*.35,l1=noid(vec3(y*.9,.3,id),.35,d).r,l2=noid(vec3(.7,y,id*3.),.9,d*.6).b,dust=smoothstep(.60,.74,l1+(c.r-.5)*.12)*.8;
  float vein=smoothstep(.035,.0,abs(b.b-.5+(c.r-.5)*.12))+.6*smoothstep(.03,.0,abs(a.b-.5+(b.a-.5)*.2));
  vec3 dn=(vec3(b.r,b.b,b.a)-.5)*.55+(vec3(c.b,c.r,c.a)-.5)*.38+(vec3(f.r,f.b,f.a)-.5)*.14;
  vec3 M=normalize(n+dn*mix(1.,.62,in0));
  // how weathered: frosted white outside and above, clear in cracks, under overhangs and on fresh scars
  float open=t.x,wea=sat(.30+.55*(open-.55)+.55*n.y+(a.b-.5)*1.5+(b.r-.5)*.9+(l1-.5)*1.3)*(1.-in0);
  float snow=max(smoothstep(.40,.62,n.y+(b.r-.5)*.5+(c.r-.5)*.25),smoothstep(.4,.6,t.z+(c.r-.5)*.2))*(1.-in0*.9);
  float m=mix(2.4,.35,wea)+1.9*(1.-open)+vein*1.1;vec3 col=mix(vec3(.80,.90,.96),vec3(.88,.93,.97),wea)*depth(m*.62);
  col*=1.-dust*vec3(.34,.38,.42)*(1.-snow);
  gAO=mix(open,1.,.25);gWrap=.28;gRim=.7;
  vec3 sn=vec3(.86,.88,.92),alb=mix(col,sn,snow);vec3 em=vec3(0);
  // light that wandered through the tower: from the sunny side, bluer the longer it took; cracks glow, they are not black
  vec3 S=sunAt(P)*gVal,up=ambient(vec3(0,1,0));float th=t.y;
  em+=(1.-snow)*(up*.55*depth(1.5+2.6*(1.-open))*(.35+.65*(1.-open))+S*depth(.6+th*.85)*(.10+.32*pow(sat(dot(-V,L_SUN)),3.)));
  vec3 A=shade(alb,P,normalize(mix(M,normalize(n+(vec3(c.r,f.b,c.b)-.5)*.25),snow)),V,mix(mix(.62,.32,wea),.12,snow),.0,em);
#if TUN
  if(in0>0.){
    // the wall as light sees it from inside: bowls gather, edges shine
    float bowl=k.y,edge=smoothstep(.22,.0,bowl);vec3 I=inside(P,M,k.x+(b.r-.5)*1.2+(1.-bowl)*.0);
    vec3 ice=mix(vec3(.40,.74,.90),vec3(.70,.90,.97),edge*.7+(c.r-.5)*.3)*(1.-dust*vec3(.42,.46,.5)*.8);
    vec3 g=ice*I*(.70+.45*bowl*0.+.5*edge)*.42;
    // wet, polished: it mirrors the bright mouths and the walls beyond
    vec3 R=reflect(-V,normalize(n+dn*.35));float nv=sat(dot(M,V)),fr=.04+.96*pow(1.-nv,5.);
    vec2 r=vec2(R.x,R.y+.36*R.z);float run=mix(3.,16.,sat(1.-length(r)));vec3 Q=P+R*run;vec3 mir=inside(vec3(P.x,P.y-.36*R.z*run*.0,Q.z),-R*.6+vec3(0,-.3,0),k.x)*.33;
    float ex=pow(sat(dot(R,normalize(vec3(.20,-.30,1.)))),mix(8.,60.,sat((${Z1.toFixed(1)}-P.z)/90.)))*sat(1.3-(${Z1.toFixed(1)}-P.z)/140.);mir+=(sky(vec3(.2,.05,.97))*1.6+sunAt(P)*.10)*ex*.5;
    g+=mir*fr*1.5+mir*.05;
    gVal=0.;float sh=shadow(P+N*.05);vec3 H=normalize(L_SUN+V);g+=ice*sunAt(P)*sh*max(dot(M,L_SUN)*.8+.2,0.)*.3183*(1.+.6*bowl)+sunAt(P)*sh*pow(sat(dot(M,H)),120.)*.35;
    A=mix(A,haze(g,P),in0);}
#endif
  o=vec4(A,1);
}`;

// ---- one tower of the ice fall: half widths, height, how much it leans
function serac(seed, w, dp, h, lean) {
  const R = rng(seed), s = seed * 3.77, la = R() * 6.283, lx = Math.cos(la) * lean, lz = Math.sin(la) * lean, pl = [], cr = [], C = [0, 0, 0];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + R() * .9, y = (R() - .35) * .5, l = Math.sqrt(1 - y * y), X = Math.cos(a) * l, Z = Math.sin(a) * l; pl.push([X, y, Z, Math.abs(X) * w + Math.abs(Z) * dp + Math.max(0, y) * h * .8 - (.15 + .5 * R()) * Math.min(w, dp)]); }
  for (let i = 0; i < 3; i++) { const a = R() * 3.14; cr.push([Math.cos(a), Math.sin(a), (R() - .5) * w * .9, .25 + .4 * R()]); }
  const st = 1.0 + .8 * R(), split = h * (.55 + .25 * R()), sa = R() * 6.283;
  const parts = (x, y, z, o) => {
    const t = cl(y / h, -.3, 1.3), g = t * t * (y > 0 ? 1 : 0); x -= lx * g; z -= lz * g;
    x += 1.5 * vn(x * .13 + s, y * .11, z * .13); z += 1.5 * vn(z * .13 + s, y * .11 + 3, x * .13); y += .5 * vn(x * .2, s, z * .2);
    const wx = w * (1 - .16 * t + .16 * Math.sin(t * 4.2 + s)), wz = dp * (1 - .20 * t + .18 * Math.sin(t * 3.7 + s * 2)); let side = smax(Math.abs(x) - wx, Math.abs(z) - wz, .7);
    for (const p of pl) side = smax(side, x * p[0] + y * p[1] + z * p[2] - p[3], .35);
    const top = h - (x * Math.cos(sa) + z * Math.sin(sa) > .1 * w ? h - split : 0) * .55 + .7 * vn(x * .35 + s, 1.1, z * .35) - .12 * Math.abs(x * Math.sin(sa));
    if (side < 1.6 && side > -1.6) {
      cell(x * .42 + s, y * .55, z * .42, C); side += .34 * (C[0] * C[0] * 1.5 - .35) - .22 * Math.max(0, .12 - C[1] + C[0]) / .12 * -1; // shell-shaped scars, their edges
      const u = y / st + .35 * vn(x * .3, y * .2, z * .3 + s), f = u - Math.floor(u); side += .17 * (Math.abs(f * 2 - 1) - .5) + .06 * fbm(x * .9, y * 1.6, z * .9 + s, 3); }
    for (const c of cr) { const q = Math.abs(x * c[0] + z * c[1] - c[2] + .45 * vn(y * .35, s, c[2]) + .12 * vn(y * 1.4, s, 3)), wd = .05 + .85 * Math.max(0, t - c[3]) ** 1.3; side = smax(side, wd - q, .12); }
    o[0] = side; o[1] = y - top; return o; };
  const O = [0, 0], cap = .55 + .5 * R(), solid = (o) => smax(o[0], o[1], .25), snow = (o) => smax(o[1] - cap - .25 * vn(o[0], s, 2), smax(o[0] + .12, -o[1] - .7, .2), 1.1);
  const f = (x, y, z) => { parts(x, y, z, O); return smin(solid(O), snow(O), .18); };
  const r = Math.max(w, dp) * 1.35 + Math.abs(lean) + .8; return { f, tag: (x, y, z) => { parts(x, y, z, O); return snow(O) < solid(O) ? 1 : 0; }, box: [-r, -4, -r, r, h + 2.6, r], r: Math.max(w, dp), h };
}

export function create(ctx) {
  const jobs = [], R = rng(5150), objects = [];
  const one = ctx.mat({ vs: V_ICE, fs: F_ICE, swarm: true, cast: true, defs: '#define ONE 1\n#define TUN 0\n' }), S = new Stands(ctx, one, ORD.SOLID + 1, [60, 170]);
  const make = (seed, w, d, h, l) => { const k = serac(seed, w, d, h, l), kind = { ball: [0, h * .45, 0, Math.hypot(k.r * 1.2 + Math.abs(l) * .5, h * .62)], r: k.r, h, geo: null }, g = []; for (const e of [.21, .42, .9]) jobs.push(carve(k.f, k.box, e * (.6 + h / 40), (G) => { g.push(G); if (g.length == 3) kind.geo = g; }, { ao: [.5, 1.5, 4], deep: [.5, 1.3, 3.2], tag: k.tag })); return kind; };
  const K = TOWERS.map((k) => make(...k));
  for (const o of SERACS) { const k = K[o.k], { x, z, s } = o; let y = 1e9; for (let i = 0; i < 6; i++) { const a = i * 1.047; y = Math.min(y, ground(x + Math.cos(a) * k.r * s * .8, z + Math.sin(a) * k.r * s * .8)); } S.put(k, [x, y - 1.2 * s, z], quat(o.yaw, o.lx, o.lz), s, o.id); if (s > .5) ctx.addSolid(x, y + k.h * s * .4, z, k.r * s * 1.3); }

  // ---- the glacier with the tunnel
  const tun = ctx.mat({ vs: V_ICE, fs: F_ICE, cast: true, defs: '#define ONE 0\n#define TUN 1\n' }), C3 = [0, 0, 0]; let G = null;
  jobs.push(() => { G = groundMap(ground, -70, 560, 70, 830, .5); });
  const hill = (x, z) => { const o = x - mid(z), a = Math.abs(o), g = G(x, z); let h = fall(z) + 12.2 + 2.6 * room(z) + 2.2 * vn(x * .09, z * .09, 4.4) + .8 * vn(x * .3, z * .3, 1.4) - 2.5 * sm(8, 26, a); const u = z * .21 + 1.6 * vn(x * .08, z * .06, 9.1), fr = Math.abs(u - Math.floor(u) - .5); h -= 4.5 * sm(.09, .0, fr) * sm(.1, .5, vn(x * .06, z * .05, 2.2) + .35); return mix(h, g - 1.5, sm(20, 38, a)); };
  const face = (x, y, z) => { const b = 1.7 * vn(x * .17, y * .2, 3.3) + .8 * vn(x * .5, y * .45, 1.1); cell(x * .30, y * .34, 1.5, C3); const c = .9 * (T3(C3[2]) - .5) + .5 * C3[0] * C3[0] - .35 * sm(.10, 0, C3[1] - C3[0]); return smax(Z0 + b + c - z + .10 * (y - fall(Z0) - 6), z - Z1 - b * .9 + c - .06 * (y - fall(Z1) - 6), .5); }; // both walls, leaning a little over him
  const outer = (x, y, z) => smax((y - hill(x, z)) * .85, face(x, y, z), .8);
  const B3 = [0, 0, 0]; let bowl = 0, thick = 0;
  const voidAt = (x, y, z) => { // < 0 in the air of the tunnel
    const r = tunR(z), h = tunH(z), fl = fall(z), X = x - tunX(z), Y = y - fl - h * .34, up = Y > 0 ? h * .66 : h * .62, q = Math.sqrt((X / r) ** 2 + (Y / up) ** 2); let d = (q - 1) * Math.min(r, up) * .93;
    bowl = 0; if (d < 1.4 && d > -1.8) { const wx = x + .5 * vn(x * .4, y * .4, z * .4), wy = y + .36 * z + .5 * vn(x * .4 + 9, y * .4, z * .4); cell(wx * .72, wy * .80, z * .43, B3); const e = B3[1] - B3[0]; bowl = sm(0, .5, e); d -= .50 * Math.max(0, .62 - B3[0] * B3[0]) - .10; cell(wx * 1.9 + 5, wy * 2.0, z * 1.25, B3); d -= .11 * Math.max(0, .6 - B3[0] * B3[0]); bowl = bowl * .75 + .25 * sm(0, .4, B3[1] - B3[0]); d += .35 * vn(x * .24, y * .5, z * .13); }
    for (const s of SHAFTS) { const a = x - s.p[0], b = y - s.p[1], c = z - s.p[2], t = a * s.d[0] + b * s.d[1] + c * s.d[2]; if (t < s.top - 4) continue; const e = Math.sqrt(Math.max(0, a * a + b * b + c * c - t * t)), w = s.r * (1 + .10 * Math.max(0, t - s.top)) + .22 * vn(x * .9, y * .9, z * .9); d = smin(d, e - w, .8); }
    return d; };
  const body = (x, y, z) => smax(outer(x, y, z), -voidAt(x, y, z), .25);
  const paint = (x, y, z, X, Y, Z, o) => { const v = voidAt(x, y, z), bw = bowl; let th = 0; const s = [0, 1, .0]; for (th = .4; th < 9; th += .7) if (outer(x + X * -th * .5, y + th, z - Z * th * .5) > 0) break; o[0] = th; o[1] = bw; o[2] = sm(-.05, -.75, outer(x, y, z) + .15) * sm(.9, .3, Math.abs(v)); o[2] *= sm(Z0 - .5, Z0 + 3, z) * sm(Z1 + .5, Z1 - 2.5, z); o[3] = 0; };
  const chunk = (f, box, h, keep) => { const m = thing(ctx, tun, ORD.SOLID); objects.push(m); jobs.push(carve(f, box, h, (g) => { g.boundingSphere = m.geometry.boundingSphere; m.geometry = g; if (g.index.count) cull(ctx, m, ...ballOf(m)); }, { ao: [.5, 1.5, 4], deep: [.5, 1.3, 3.2], keep, paint, lip: 1.45 })); return m; };
  const cave = [], gl = []; for (let z = Z0 - 5; z < Z1 + 5; z += 17.5) { const a = z, b = z + 17.5, x = mid(z + 9), y0 = fall(b) - 1.2, y1 = fall(a) + 19; cave.push(chunk(body, [x - 14, y0, a, x + 14, y1, b + .3], .2, (X, Y, Z) => Z >= a && Z < b + .2 && Math.abs(voidAt(X, Y, Z)) < 1.1 && Y > G(X, Z) - .4)); }
  for (let z = Z0 - 5; z < Z1 + 5; z += 36) { const a = z, b = z + 36, x = mid(z + 18); gl.push(chunk(body, [x - 42, fall(b) - 6, a, x + 42, fall(a) + 20, b + .6], .6, (X, Y, Z) => Z >= a && Z < b + .6 && Math.abs(voidAt(X, Y, Z)) > .9 && Y > G(X, Z) - 1.5)); }
  return { objects: [...S.objects, ...objects], jobs, update(dt, t, c) { S.update(c); } };
}
const T3 = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
