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
import { ground, mid, fall, sun, when, noise, CAVE, AIR } from './ride.js';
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
const vec3 INK=vec3(1.0,.335,.128); // how fast a metre of bubbly ice takes light away
vec3 depth(float m){return exp(-INK*m);}
// light inside the tunnel at P arriving on N: both mouths, the shafts, and the glow of the walls themselves
vec3 inside(vec3 P,vec3 N,float roof){
  float a=P.z-${Z0.toFixed(1)},b=${Z1.toFixed(1)}-P.z;vec3 up=ambient(vec3(0,1,0)),S=sunAt(P);
  vec3 g=up*(.62*sq(max(.30+.70*dot(N,normalize(vec3(.05,.25,-1.))),0.))/(1.+a*a*.018))+(up*1.2+S*.55)*sq(max(.30+.70*dot(N,normalize(vec3(.2,-.1,1.))),0.))/(1.+b*b*.010);
  for(int i=0;i<5;i++){vec3 v=HOLE[i]-P;float d=dot(v,v);g+=(up*2.4+S*.9)*sq(max(.30+.70*dot(N,v)/sqrt(d),0.))/(1.+d*.30);}
  // what comes through the roof: blue, bluer where it is thicker
  vec3 thr=(S*.55+up*1.5)*(depth(roof*.60)*.95+vec3(.0008,.0055,.018));
  return g*vec3(.55,.80,.95)+thr*(.62+.38*N.y*-1.)+up*vec3(.003,.013,.036);}
`;
const V_ICE = /*glsl*/`out vec3 P,N;out vec4 tt,kk;out float id;void main(){
#if ONE
P=toWorld(position);N=qrot(iB,normal);id=iD.w;
#else
P=position;N=normal;id=0.;
#endif
tt=part;kk=color;gl_Position=proj(P);}`;
const F_ICE = GL + /*glsl*/`in vec3 P,N;in vec4 tt,kk;in float id;
void main(){
  vec4 t=vec4(sat(tt.x),max(tt.y,0.),tt.zw),k=vec4(clamp(kk.x,0.,12.),sat(kk.y),sat(kk.z),kk.w);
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
  vec3 M=normalize(n+dn*mix(1.,.22,in0))*.9999;
  // how weathered: frosted white outside and above, clear in cracks, under overhangs and on fresh scars
  float open=t.x,wea=sat(.30+.55*(open-.55)+.55*n.y+(a.b-.5)*1.5+(b.r-.5)*.9+(l1-.5)*1.3)*(1.-in0);
  float snow=max(smoothstep(.50,.66,n.y+(b.r-.5)*.30+(c.r-.5)*.2),smoothstep(.4,.6,t.z+(c.r-.5)*.2))*(1.-in0*.9);
  float m=mix(.85,.05,wea)+3.6*sq(1.-open)+vein*.55;vec3 col=mix(vec3(.80,.90,.96),vec3(.88,.93,.97),wea)*depth(m*.62);
  col*=1.-dust*vec3(.34,.38,.42)*(1.-snow);
  gAO=mix(open,1.,.25);gWrap=.28;gRim=.7;
  vec3 sn=vec3(.86,.88,.92),alb=mix(col,sn,snow);vec3 em=vec3(0);
  // light that wandered through the tower: from the sunny side, bluer the longer it took; cracks glow, they are not black
  vec3 S=sunAt(P)*gVal,up=ambient(vec3(0,1,0));float th=t.y;
  em+=.3183*(1.-snow)*(up*.42*depth(1.2+3.4*(1.-open)+vein)*(.25+.75*(1.-open))+S*exp(-th*.9)*depth(.8+th*.8)*(.022+.45*pow(sat(dot(-V,L_SUN)),3.)));
  vec3 A=shade(alb,P,normalize(mix(M,normalize(n+(vec3(c.r,f.b,c.b)-.5)*.25),snow))*.9999,V,mix(mix(.62,.32,wea),.12,snow),.0,em);
#if TUN
  if(in0>0.){
    // the wall as light sees it from inside: bowls gather, edges shine
    float bowl=k.y,edge=smoothstep(.16,.0,bowl)*smoothstep(75.,20.,d);vec3 I=inside(P,M,k.x+(a.r-.5)*5.+(b.r-.5)*1.2+(1.-bowl)*1.1);
    vec3 ice=mix(vec3(.36,.70,.90),vec3(.66,.88,.97),edge*.5+(b.b-.5)*.5)*(1.-dust*vec3(.42,.46,.5)*.9);
    vec3 g=ice*I*mix(.62,1.25,mix(.6,bowl,smoothstep(90.,25.,d)))*.40;
    // wet, polished: it mirrors the bright mouths and the walls beyond
    vec3 R=reflect(-V,normalize(n+dn*.12));float nv=sat(dot(M,V)),fr=.04+.96*pow(1.-nv,5.);
    vec2 r=vec2(R.x,R.y+.36*R.z);float run=mix(3.,16.,sat(1.-length(r)));vec3 Q=P+R*run;vec3 mir=inside(vec3(P.x,P.y-.36*R.z*run*.0,Q.z),-R*.6+vec3(0,-.3,0),k.x)*.33;
    float ex=pow(sat(dot(R,normalize(vec3(.20,-.30,1.)))),mix(8.,60.,sat((${Z1.toFixed(1)}-P.z)/90.)))*sat(1.3-(${Z1.toFixed(1)}-P.z)/140.);mir+=(sky(vec3(.2,.05,.97))*1.6+sunAt(P)*.10)*ex*.5;
    g+=mir*fr*1.6+mir*.04;
    gVal=0.;float sh=shadow(P+N*.05);vec3 H=normalize(L_SUN+V);g+=ice*sunAt(P)*sh*max(dot(M,L_SUN)*.8+.2,0.)*.3183*(1.+.6*bowl)+sunAt(P)*sh*pow(sat(dot(M,H)),120.)*.35;
    A=mix(A,haze(g,P),in0);}
#endif
  o=vec4(A,1);
}`;
const V_FLOOR = /*glsl*/`out vec3 P,N;out float k;void main(){P=position;N=normal;k=part.x;gl_Position=proj(P);}`;
// polished ice: dark and clear, white cracks at two depths, drifted snow; it mirrors the tunnel, whose wall is met by calculation
const F_FLOOR = GL + /*glsl*/`in vec3 P,N;in float k;
void main(){
  vec3 E=eyeP()-P;float d=length(E);vec3 V=E/d;vec4 a=noid(P*vec3(1.,1.,.45),.16,d),b=noid(P,.75,d),c=noid(P*vec3(1.,1.,.3),2.6,d),f=noid(P,9.,d);
  vec3 n=normalize(N+vec3(a.b-.5,0,a.r-.5)*.10+vec3(b.b-.5,0,b.r-.5)*.09+vec3(c.b-.5,0,c.r-.5)*.05)*.9999;
  float snow=smoothstep(.55,.68,a.r*.7+b.r*.35+abs(P.x-0.)*0.+(c.r-.5)*.25),nv=sat(dot(n,V)),fr=.045+.955*pow(1.-nv,5.);
  vec3 R=reflect(-V,n);float rt=mix(2.5,30.,sat(1.-R.y-.36*R.z*0.));vec3 q=P+R*(5.5/max(length(vec2(R.x,R.y+.36*R.z)),.12));
  vec3 mir=inside(vec3(q.x,q.y,clamp(q.z,P.z-60.,P.z+60.)),-R,4.5+(noid(q,.2,d).r-.5)*5.)*vec3(.42,.72,.90)*.42;
  float ex=pow(sat(dot(R,normalize(vec3(.20,-.28,1.)))),mix(10.,70.,sat((${Z1.toFixed(1)}-P.z)/90.)))*sat(1.35-(${Z1.toFixed(1)}-P.z)/130.);mir+=(sky(vec3(.2,.05,.97))*2.2+sunAt(P)*.2)*ex;
  // cracks, white where they catch light, seen through the ice: the deeper ones slide under the upper ones as he moves
  vec3 T=-V/max(V.y,.12);vec3 p1=P+T*.12,p2=P+T*.45;float w=pix(d)*1.5,k1=abs(noid(p1,.33,d).b-.5+(noid(p1,1.9,d).r-.5)*.09),k2=abs(noid(p2+7.,.21,d).r-.5+(noid(p2,1.3,d).b-.5)*.1),cr=smoothstep(.012+w*.3,.0,k1)*.6+smoothstep(.02+w*.2,.0,k2)*.35;
  vec3 I=inside(P,N,4.);vec3 deep=I*vec3(.05,.20,.34)*.6+ambient(vec3(0,1,0))*vec3(.001,.006,.016);
  vec3 col=mix(deep+I*cr*vec3(.35,.55,.62)*.5,I*vec3(.62,.80,.90)*.36,snow)+mir*fr*1.25*(1.-snow*.85);
  gVal=0.;float sh=shadow(P+N*.03);col+=sunAt(P)*sh*(mix(vec3(.03,.10,.15)+cr*.2,vec3(.70,.76,.82),snow)*max(L_SUN.y,0.)*.3183*1.6+pow(sat(dot(R,L_SUN)),220.)*1.6*fr*(1.-snow)*4.);
  float al=k*smoothstep(0.,.06,1.);o=vec4(haze(mix(col*1.,col,al),P),1);
}`;
const V_BEAM = /*glsl*/`flat out vec4 h;flat out float s;out vec3 P;
void main(){vec3 L=L_SUN,X=normalize(cross(vec3(0,1,0),L)),Y=cross(L,X);h=part;float r=part.w*1.5,t=mix(-26.,3.,position.y);P=part.xyz+L*t+(X*cos(position.x)+Y*sin(position.x))*r;
  float c=dot(L,normal);s=smoothstep(.985,.9985,c);gl_Position=s>.01?proj(P):vec4(2,2,2,1);}`;
const F_BEAM = /*glsl*/`flat in vec4 h;flat in float s;in vec3 P;
void main(){
  vec3 E=eyeP(),v=normalize(P-E),L=L_SUN,w=E-h.xyz;float a=dot(v,L),b=dot(w,L);vec3 vp=v-L*a,wp=w-L*b;float A=dot(vp,vp),B=dot(vp,wp),r=h.w*1.08,C=dot(wp,wp)-r*r,D=B*B-A*C;if(D<=0.||A<1e-5)discard;
  D=sqrt(D);float t0=max((-B-D)/A,.0),t1=(-B+D)/A;
  // cut off at the floor, which falls by .36 a metre, and at the roof
  float fy=0.;vec3 F=vec3(0,1,.36);float f0=dot(E,F)-(FLOORK),fv=dot(v,F);if(fv<0.)t1=min(t1,-f0/fv);
  float up=(2.5-b)/(abs(a)<1e-4?1e-4:a);if(a>0.)t1=min(t1,up);else t0=max(t0,up);
  if(t1<=t0||t1>90.)discard;float I=0.;for(int i=0;i<6;i++){float t=mix(t0,t1,(float(i)+.5)/6.);vec3 p=E+v*t,q=w+v*t;q-=L*dot(q,L);float e=1.-dot(q,q)/(r*r);vec4 n=noi(p*.21+vec3(0,-uTime*.03,uTime*.02),0.),m=noi(p*.9+vec3(uTime*.02,-uTime*.06,0),0.);I+=smoothstep(0.,.55,e)*(.45+1.3*sat(n.r*1.5-.3)+.5*(m.r-.5));}
  I*=min(t1-t0,9.+.25*(t1-t0))/6.;float c=dot(v,L),ph=.10+.9*pow(sat(c*.5+.5),6.)+.7*pow(sat(c),40.);
  o=vec4(sunAt(P)*vec3(.92,.98,1.)*I*s*ph*.022*smoothstep(.0,.6,t1),0);
}`.replace('FLOORK', (() => { const z = 660; return (fall(z) + .36 * z).toFixed(2); })());

// the face of broken ice: blocks that stand out or lie back, each with its own tilt; ledges where layers melt unlike each other; shallow scars. Metres outwards (minus) or inwards (plus)
const T3 = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); }, CR = [0, 0, 0];
function relief(x, y, z, s, k = 1) {
  cell(x * .25 + s, y * .17, z * .25, CR); const e = CR[1] - CR[0], i = CR[2], b = sm(0, .10, e); let d = b * (1.25 * (T3(i) - .5) + .8 * (T3(i + 5) - .5) * (CR[0] - .4)) + .16 * (1 - sm(0, .07, e));
  const u = (y + .13 * x - .08 * z) / 1.25 + 1.1 * vn(x * .10 + s, y * .27, z * .10), l = Math.floor(u), f = u - l; d += (.03 + .36 * T3(l + s) ** 2) * ((f < .72 ? f / .72 : (1 - f) / .28) - .5);
  cell(x * .62 + 7, y * .55, z * .62 + s, CR); d += .20 * (Math.min(.6, CR[0] * CR[0]) - .3); return k * d + .10 * fbm(x * .8, y * 1.3, z * .8 + s, 3); }

// ---- one tower of the ice fall: half widths, height, how much it leans
function serac(seed, w, dp, h, lean) {
  const R = rng(seed), s = seed * 3.77, la = R() * 6.283, lx = Math.cos(la) * lean, lz = Math.sin(la) * lean, pl = [], cr = []; const C = 0;
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + R() * .9, y = (R() - .35) * .5, l = Math.sqrt(1 - y * y), X = Math.cos(a) * l, Z = Math.sin(a) * l; pl.push([X, y, Z, Math.abs(X) * w + Math.abs(Z) * dp + Math.max(0, y) * h * .8 - (.15 + .5 * R()) * Math.min(w, dp)]); }
  for (let i = 0; i < 3; i++) { const a = R() * 3.14; cr.push([Math.cos(a), Math.sin(a), (R() - .5) * w * .9, .25 + .4 * R()]); }
  const st = 1.0 + .8 * R(), split = h * (.55 + .25 * R()), sa = R() * 6.283;
  const parts = (x, y, z, o) => {
    const t = cl(y / h, -.3, 1.3), g = t * t * (y > 0 ? 1 : 0); x -= lx * g; z -= lz * g;
    x += 1.5 * vn(x * .13 + s, y * .11, z * .13); z += 1.5 * vn(z * .13 + s, y * .11 + 3, x * .13); y += .5 * vn(x * .2, s, z * .2);
    const wx = w * (1 - .16 * t + .16 * Math.sin(t * 4.2 + s)), wz = dp * (1 - .20 * t + .18 * Math.sin(t * 3.7 + s * 2)); let side = smax(Math.abs(x) - wx, Math.abs(z) - wz, .7);
    for (const p of pl) side = smax(side, x * p[0] + y * p[1] + z * p[2] - p[3], .35);
    const top = h - (x * Math.cos(sa) + z * Math.sin(sa) > .1 * w ? h - split : 0) * .55 + .7 * vn(x * .35 + s, 1.1, z * .35) - .12 * Math.abs(x * Math.sin(sa));
    if (side < 1.8 && side > -1.8) side += relief(x, y, z, s);
    for (const c of cr) { const q = Math.abs(x * c[0] + z * c[1] - c[2] + .45 * vn(y * .35, s, c[2]) + .12 * vn(y * 1.4, s, 3)), wd = -.25 + 1.5 * Math.max(0, t - c[3]) ** 1.2; if (wd > 0) side = smax(side, wd - q, .08); }
    o[0] = side; o[1] = y - top; return o; };
  const O = [0, 0], cap = .55 + .5 * R(), solid = (o) => smax(o[0], o[1], .25), snow = (o) => smax(o[1] - cap - .25 * vn(o[0], s, 2), smax(o[0] + .12, -o[1] - .7, .2), 1.1);
  const f = (x, y, z) => { parts(x, y, z, O); return smin(solid(O), snow(O), .18); };
  const r = Math.max(w, dp) * 1.35 + Math.abs(lean) + .8; return { f, tag: (x, y, z) => { parts(x, y, z, O); return snow(O) < solid(O) ? 1 : 0; }, box: [-r, -4, -r, r, h + 2.6, r], r: Math.max(w, dp), h };
}

export function create(ctx) {
  const jobs = [], R = rng(5150), objects = [];
  const one = ctx.mat({ vs: V_ICE, fs: F_ICE, swarm: true, cast: true, defs: '#define ONE 1\n#define TUN 0\n' }), S = new Stands(ctx, one, ORD.SOLID + 1, [34, 100]);
  const make = (seed, w, d, h, l) => { const k = serac(seed, w, d, h, l), kind = { ball: [0, h * .45, 0, Math.hypot(k.r * 1.2 + Math.abs(l) * .5, h * .62)], r: k.r, h, geo: null }, g = []; for (const e of [.26, .52, 1.2]) jobs.push(carve(k.f, k.box, e * (.6 + h / 40), (G) => { g.push(G); if (g.length == 3) kind.geo = g; }, { ao: [.5, 1.5, 4], deep: [.5, 1.3, 3.2], one: 1, tag: k.tag })); return kind; };
  const K = TOWERS.map((k) => make(...k));
  for (const o of SERACS) { const k = K[o.k], { x, z, s } = o; let y = 1e9; for (let i = 0; i < 6; i++) { const a = i * 1.047; y = Math.min(y, ground(x + Math.cos(a) * k.r * s * .8, z + Math.sin(a) * k.r * s * .8)); } S.put(k, [x, y - 1.2 * s, z], quat(o.yaw, o.lx, o.lz), s, o.id); if (s > .5) ctx.addSolid(x, y + k.h * s * .4, z, k.r * s * 1.3); }

  // ---- the glacier with the tunnel
  const tun = ctx.mat({ vs: V_ICE, fs: F_ICE, cast: true, defs: '#define ONE 0\n#define TUN 1\n' }); let G = null;
  jobs.push(() => { G = groundMap(ground, -70, 560, 70, 830, .5); });
  const hill = (x, z) => { const o = x - mid(z), a = Math.abs(o), g = G(x, z); let h = fall(z) + 12.2 + 2.6 * room(z) + 2.2 * vn(x * .09, z * .09, 4.4) + .8 * vn(x * .3, z * .3, 1.4) - 2.5 * sm(8, 26, a); const u = z * .21 + 1.6 * vn(x * .08, z * .06, 9.1), fr = Math.abs(u - Math.floor(u) - .5); h -= 4.5 * sm(.09, .0, fr) * sm(.1, .5, vn(x * .06, z * .05, 2.2) + .35); return mix(h, g - 1.5, sm(20, 38, a)); };
  const face = (x, y, z) => { if (z > Z0 + 7 && z < Z1 - 7) return Math.max(Z0 - z, z - Z1) + 2.5; const b = 1.6 * vn(x * .13, y * .16, 3.3), c = relief(x, y, 0, z < 660 ? 2.2 : 6.1, 1.7) - .9 * sm(3, 0, Math.abs(y - hill(x, z) + 2.2)); return smax(Z0 + b + c - z + .10 * (y - fall(Z0) - 6), z - Z1 - b * .9 + c - .06 * (y - fall(Z1) - 6), .5); }; // both walls, leaning a little over him
  const outer = (x, y, z) => smax((y - hill(x, z)) * .85, face(x, y, z), .8);
  const B3 = [0, 0, 0]; let bowl = 0, thick = 0;
  const voidAt = (x, y, z) => { // < 0 in the air of the tunnel
    const r = tunR(z), h = tunH(z), fl = fall(z), X = x - tunX(z), Y = y - fl - h * .34, up = Y > 0 ? h * .66 : h * .62, q = Math.sqrt((X / r) ** 2 + (Y / up) ** 2); let d = (q - 1) * Math.min(r, up) * .93;
    bowl = 0; if (d < 1.3 && d > -1.0) { const wx = x + .5 * vn(x * .4, y * .4, z * .4), wy = y + .36 * z + .5 * vn(x * .4 + 9, y * .4, z * .4); cell(wx * .72, wy * .80, z * .43, B3); const e = B3[1] - B3[0]; bowl = sm(0, .5, e); d -= .50 * Math.max(0, .62 - B3[0] * B3[0]) - .10; cell(wx * 1.9 + 5, wy * 2.0, z * 1.25, B3); d -= .11 * Math.max(0, .6 - B3[0] * B3[0]); bowl = bowl * .75 + .25 * sm(0, .4, B3[1] - B3[0]); d += .5 * vn(x * .24, y * .5, z * .13) + .8 * vn(x * .13 + 4, y * .2, z * .075); }
    for (const s of SHAFTS) { const a = x - s.p[0], b = y - s.p[1], c = z - s.p[2], t = a * s.d[0] + b * s.d[1] + c * s.d[2]; if (t < s.top - 4) continue; const e = Math.sqrt(Math.max(0, a * a + b * b + c * c - t * t)), w = s.r * (1 + .10 * Math.max(0, t - s.top)) + .22 * vn(x * .9, y * .9, z * .9); d = smin(d, e - w, .8); }
    return d; };
  const body = (x, y, z) => smax(outer(x, y, z), -voidAt(x, y, z), .25);
  const paint = (x, y, z, X, Y, Z, o) => { const v = voidAt(x, y, z), bw = bowl; let th = 0; const s = [0, 1, .0]; for (th = .4; th < 9; th += .7) if (outer(x + X * -th * .5, y + th, z - Z * th * .5) > 0) break; o[0] = th; o[1] = bw; o[2] = sm(-.05, -.75, outer(x, y, z) + .15) * sm(.9, .3, Math.abs(v)); o[2] *= sm(Z0 - .5, Z0 + 3, z) * sm(Z1 + .5, Z1 - 2.5, z); o[3] = 0; };
  const chunk = (f, box, h, keep) => { const m = thing(ctx, tun, ORD.SOLID); objects.push(m); jobs.push(carve(f, box, h, (g) => { g.boundingSphere = m.geometry.boundingSphere; m.geometry = g; if (g.index.count) cull(ctx, m, ...ballOf(m)); }, { ao: [.5, 1.5, 4], deep: [.5, 1.3, 3.2], keep, paint, lip: 2 })); return m; };
  const back = (x, y, z) => { const v = voidAt(x, y, z); return smax(outer(x, y, z) + .05 * sm(2.4, 1.3, Math.abs(v)), -v - .1, .25); }, nearFace = (Z) => Z < Z0 + 5.5 || Z > Z1 - 5.5, cave = [], gl = []; for (let z = Z0 - 5; z < Z1 + 5; z += 17.5) { const a = z, b = z + 17.5, x = mid(z + 9), y0 = fall(b) - 1.2, y1 = fall(a) + 19; cave.push(chunk(body, [x - 14, y0, a, x + 14, y1, b + .3], .185, (X, Y, Z) => Z >= a && Z < b + .19 && (nearFace(Z) ? Math.abs(X - tunX(Z)) < 8.8 : Math.abs(voidAt(X, Y, Z)) < 1.65) && Y > G(X, Z) - .4)); }
  for (let z = Z0 - 5; z < Z1 + 5; z += 36) { const a = z, b = z + 36, x = mid(z + 18); gl.push(chunk(back, [x - 42, fall(b) - 6, a, x + 42, fall(a) + 20, b + .6], a < Z0 || b > Z1 - 4 ? .4 : .6, (X, Y, Z) => Z >= a && Z < b + .6 && (nearFace(Z) ? Math.abs(X - tunX(Z)) > 8.3 : Math.abs(voidAt(X, Y, Z)) > 1.45) && Y > G(X, Z) - 1.5)); }

  // ---- the frozen fall over the mouth he leaves by: pillars at the sides, a fringe above him, all grown into each other
  const COL = []; for (let i = 0; i < 64; i++) { const u = i / 63 * 2 - 1, o = u * 6.4 + (R() - .5) * .5, z = Z1 - .6 + 2.4 * R() + 1.2 * Math.abs(u), x = tunX(Z1) + o, r = Math.sqrt(Math.max(0, 1 - (o / 7) ** 2)), top = fall(z) + 4 + 4.9 * r + .6 * R(), low = Math.abs(o) > 3.9 ? fall(z) - 1 : fall(z) + Math.max(3.5, 5.6 - 1.4 * R() - Math.abs(o) * .25); COL.push([x, top, low, z, .16 + .20 * R() + (Math.abs(o) > 3.9 ? .14 : 0), .3 * (R() - .5)]); }
  const icef = (x, y, z) => { let d = 9; for (const c of COL) { if (Math.abs(x - c[0]) > 1.5 || y > c[1] + 1.5 || y < c[2] - 1.5) continue; const t = cl((c[1] - y) / (c[1] - c[2]), 0, 1), dx = x - c[0] - c[5] * t, dz = z - c[3], q = Math.sqrt(dx * dx + dz * dz); if (q > d + .9 && q > 1.4) continue; const free = c[2] > fall(c[3]) + 1, w = c[4] * (free ? Math.pow(1 - t, .55) + .12 : 1 - .3 * Math.sin(t * 3.14)) * (1 + .5 * vn(c[0] * 9, y * .9, 0) + .22 * vn(c[0] * 9, y * 3.1, 4)); let e = q - w; if (y < c[2]) e = Math.hypot(Math.max(0, q - w * .2), c[2] - y); if (y > c[1]) e = Math.max(e, y - c[1]); d = smin(d, e, .22); } return d; };
  { const x = tunX(Z1), y = fall(Z1 + 2), m = thing(ctx, tun, ORD.SOLID); objects.push(m); jobs.push(carve(icef, [x - 8.2, y - 1.4, Z1 - 2.4, x + 8.2, y + 10.5, Z1 + 4.4], .10, (g) => { g.boundingSphere = m.geometry.boundingSphere; m.geometry = g; cull(ctx, m, ...ballOf(m)); }, { ao: [.15, .4, 1], deep: [.1, .25, .5], lip: 1.6, paint: (x, y, z, X, Y, Z, o) => { o[0] = .5; o[1] = .7 + .3 * vn(x * 3, y, z * 3); o[2] = .55; o[3] = 0; } })); }
  // ---- icicles under the roof, the mouths and the lips of the chasm
  const ic = { p: [], n: [], q: [], c: [], I: [] };
  const icicle = (x, y, z, len, r, inn, roof) => { const v = ic.p.length / 3, m = 7, k = 7, sd = R() * 99; for (let j = 0; j <= m; j++) { const u = j / m, w = r * (Math.pow(1 - u, .8) * (1 + .22 * Math.sin(u * len * 11 + sd)) + .004); for (let i = 0; i <= k; i++) { const a = i / k * 6.2832, e = w * (1 + .16 * Math.sin(a * 2 + sd)); ic.p.push(x + Math.cos(a) * e + len * .03 * Math.sin(u * 3 + sd), y + .4 - (len + .4) * u, z + Math.sin(a) * e); const ny = -.18, l = Math.hypot(1, ny); ic.n.push(Math.cos(a) / l, ny / l, Math.sin(a) / l); ic.q.push(.85, .12, 0, 0); ic.c.push(roof, .8, inn, 0); } } gridI(ic.I, v, k, m); };
  jobs.push(() => { for (let i = 0; i < 900; i++) { const cl0 = i % 6, z = cl0 ? ic.z + (R() - .5) * 1.1 : (ic.z = Z0 - .5 + (Z1 - Z0 + .5) * R()), a = cl0 ? ic.a + (R() - .5) * .16 : (ic.a = (R() - .5) * 2.0), x0 = tunX(z), y0 = fall(z) + 2.4; let t = 1; while (t < 13 && voidAt(x0 + Math.sin(a) * t, y0 + Math.cos(a) * t, z) < 0) t += .12; if (t >= 13) continue;
      const x = x0 + Math.sin(a) * t, y = y0 + Math.cos(a) * t, room = y - fall(z) - (Math.abs(x - mid(z)) < 3 ? 3.3 : 1), len = Math.min(room, (.16 + 1.5 * R() * R() * R()) * (cl0 ? 1 : 1.5)); if (len < .1) continue; let th = .4; for (; th < 8; th += .7) if (outer(x, y + th, z) > 0) break; icicle(x, y, z, len, .022 + .05 * len, sm(Z0 - 1, Z0 + 3, z) * sm(Z1 + 1, Z1 - 2, z), Math.min(th, 2.5)); } });
  const im = thing(ctx, tun, ORD.SOLID); objects.push(im);
  // ---- the floor of the tunnel: a sheet of polished ice over the snow, uneven at its sides
  const fm = ctx.mat({ vs: V_FLOOR, fs: F_FLOOR }), fo = ctx.mesh(ctx.empty(), fm, ORD.SOLID + 1); objects.push(fo);
  jobs.push(() => { const p = [], n = [], q = [], I = [], nu = 60, nv = 460, a = Z0 + 1.5, b = Z1 - 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const z = a + (b - a) * j / nv, u = i / nu * 2 - 1, x = mid(z) + u * (tunR(z) + 1.3), h = (X, Z) => ground(X, Z) + .012 + .05 * sm(3.2, 6, Math.abs(X - mid(Z))) * (1 + vn(X * .8, Z * .5, 3)), y = h(x, z), e = .1, gx = (h(x + e, z) - y) / e, gz = (h(x, z + e) - y) / e, l = Math.hypot(gx, 1, gz); p.push(x, y, z); n.push(-gx / l, 1 / l, -gz / l); q.push(sm(0, 6, j) * sm(0, 8, nv - j), 0, 0, 0); } gridI(I, 0, nu, nv); fo.geometry = geo({ position: [p, 3], normal: [n, 3], part: [q, 4] }, I, fo.geometry); cull(ctx, fo, ...ballOf(fo)); });
  // ---- light in the air under the shafts
  const bm = ctx.mat({ vs: V_BEAM, fs: F_BEAM, blend: 'add', side: 'front' }); bm.depthTest = false; const be = ctx.mesh(ctx.empty(), bm, ORD.ADD - 2); objects.push(be);
  jobs.push(() => { const p = [], q = [], I = []; for (const s of SHAFTS) { const v = p.length / 3, o = s.p.map((x, i) => x + s.d[i] * s.top); for (let j = 0; j <= 1; j++) for (let i = 0; i <= 20; i++) { p.push(i / 20 * 6.2832, j, 0); q.push(...o, s.r * .92); } gridI(I, v, 20, 1); for (const j of [0, 1]) for (let i = 1; i < 19; i++) { const e = v + j * 21; if (j) I.push(e, e + i, e + i + 1); else I.push(e, e + i + 1, e + i); } } const nn = SHAFTS.flatMap((s) => Array(42).fill(s.d).flat()); be.geometry = geo({ position: [p, 3], normal: [nn, 3], part: [q, 4] }, I, be.geometry); });

  // ---- the chasm: walls of blue ice in front of the snow of run.js, whose edges are the same (ride.js ground)
  const wob = (x) => 3 * noise(x / 9, 5.5) + 1.2 * noise(x / 2.6, 9.5), inv = (t) => .5 - Math.sin(Math.asin(1 - 2 * cl(t, 0, 1)) / 3), tab = (f, n = 1024) => { const a = new Float32Array(n + 1); for (let i = 0; i <= n; i++) a[i] = f(-128 + 256 * i / n); return (x) => { const u = cl((x + 128) / 256 * n, 0, n - .001), i = u | 0; return a[i] + (a[i + 1] - a[i]) * (u - i); }; };
  let L0, L1, W; const xm = mid(774); jobs.push(() => { W = tab((x) => wob(x + xm)); L0 = tab((x) => ground(x + xm, 753.2)); L1 = tab((x) => ground(x + xm, 794.6)); });
  const wallTop = (x, z) => (z < 774 ? L0(x - xm) - .32 * (z - 753.2) - .10 : L1(x - xm) + .9 * (794.6 - z) - .3);
  const cliff = (x, y, z) => { const X = x - xm, w = W(X), near = z < 774, top = wallTop(x, z), D = top - y, k = inv(D / 40); const fl = vn(x * .42 + .8 * vn(x * .1, y * .12, 2), y * .07, near ? 3 : 8), n = .9 + 1.3 * vn(x * .11, y * .10, 5.1) + .75 * (1 - Math.abs(fl) * 2.6) - .8 * relief(x, y, 0, near ? 1.5 : 8.5);
    const d = near ? z - (754.2 + w * .6 + .5 + 5.4 * k + Math.max(.1, n) * sm(.3, 3, D)) : (792.6 - w * .9 - .5 - 6.4 * k - Math.max(.1, n) * sm(.3, 3, D)) - z; return smax(d * .8, (y - top) * .9, .5); };
  for (const [a, b, zz] of [[749.5, 768, 0], [776, 797.5, 1]]) for (let x = -120; x < 118; x += 40) jobs.push((() => { let j = null; const m = thing(ctx, tun, ORD.SOLID); objects.push(m); const u = xm + x; return () => { if (!j) { const y1 = Math.max(...[0, 10, 20, 30, 40].map((q) => (zz ? L1 : L0)(x + q))) + 2.5, y0 = Math.min(...[0, 10, 20, 30, 40].map((q) => (zz ? L1 : L0)(x + q))) - 42; j = carve(cliff, [u, y0, a, u + 40.6, y1, b], .38, (g) => { g.boundingSphere = m.geometry.boundingSphere; m.geometry = g; if (g.index.count) cull(ctx, m, ...ballOf(m)); }, { ao: [.8, 2.4, 7], deep: [.6, 1.6, 4], lip: 1.7, keep: (X, Y, Z) => X < u + 40.4 && (zz ? Z < 794.3 : Z > 753.4), paint: (X, Y, Z, NX, NY, NZ, o) => { o[0] = 3; o[1] = 0; o[2] = 0; o[3] = Math.max(0, wallTop(X, Z) - Y); } }); } return j(); }; })());
  jobs.push(() => { for (let i = 0; i < 420; i++) { const far = i & 1, x = xm + (R() - .5) * 150, z = far ? 792.6 - W(x - xm) * .9 - .6 : 754.2 + W(x - xm) * .6 + .55, y = wallTop(x, z) - (far ? .5 : 1.3); icicle(x, y, z, .4 + 2.6 * R() * R(), .05 + .06 * R(), 0, 1); }
    im.geometry = geo({ position: [ic.p, 3], normal: [ic.n, 3], part: [ic.q, 4], color: [ic.c, 4] }, ic.I, im.geometry); });

  return { objects: [...S.objects, ...objects], jobs, update(dt, t, c) { S.update(c); const z = c[2]; be.visible = z > Z0 + 1 && z < Z1 + 1; fo.visible = z > 540 && z < 800; for (const m of [...cave, im]) m.visible = z > 380 && z < 1000; } };
}
