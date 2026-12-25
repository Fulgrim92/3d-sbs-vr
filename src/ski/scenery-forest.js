// The forest of The Descent: spruces and firs bowed down by snow, young ones, larches bare and furred with frost, dead trunks; logs, stumps, a frozen stream; snow that slips
// off a branch as he passes, and fine crystals that sink through the light.
//
// A TREE is a tapering trunk with whorls of branches. Every branch is a pad of snow (solid, lumpy, hanging over at its sides), a frond of twigs under it that reaches out a little further,
// and a curtain of twigs that hangs down from it (both cut out of one picture of needles, painted here at the start). High branches rise, low ones droop under the load, as in photos
// of taiga and Himalayan fir in midwinter. Three finenesses: every branch in full, every branch simply, and from about 85 m skirts of snow and shade only. All sizes are estimates.
// Where they stand: scenery-plan.js.
import { ORD, rng } from '../ocean/core.js';
import { RGBAFormat, UnsignedByteType, InstancedBufferGeometry as IG, InstancedBufferAttribute as IA } from 'three';
import { ground, mid, when } from './ride.js';
import { TREES, LOGS, STREAM } from './scenery-plan.js';
import { carve, vn, fbm, cell, smin, smax, sm, cl, mix, quat, Crowd, Baker, Stands, thing, cull, ballOf, geo, gridI } from './scenery-kit.js';

// kinds: height, reach, first branch, distance of whorls, branches in a whorl, droop, snow (m), curtain (m), width of a branch, needles 0 green .. 1 frosted
const KIND = [
  { H: 17, reach: 2.0, y0: .7, dy: .58, nb: 5, droop: .55, snow: .15, cur: .42, w: .30, bend: .3 },
  { H: 20, reach: 2.3, y0: 1.0, dy: .66, nb: 5, droop: .50, snow: .14, cur: .50, w: .28, bend: .5 },
  { H: 14, reach: 1.7, y0: .4, dy: .50, nb: 5, droop: .78, snow: .21, cur: .30, w: .36, bend: .5 },
  { H: 15, reach: 3.1, y0: .9, dy: .86, nb: 6, droop: .34, snow: .19, cur: .22, w: .34, bend: .3 },
  { H: 19, reach: 2.8, y0: 1.3, dy: .82, nb: 6, droop: .42, snow: .16, cur: .30, w: .31, bend: .6 },
  { H: 3.2, reach: 1.2, y0: .15, dy: .36, nb: 5, droop: .45, snow: .12, cur: .16, w: .38, bend: .1 },
  { H: 16, reach: 2.2, y0: 2.0, dy: .62, nb: 4, droop: .10, snow: .035, cur: .30, w: .30, bend: .5, bare: 1 },
  { H: 10, reach: .8, y0: 1.5, dy: 1.3, nb: 2, droop: .15, snow: .05, cur: .12, w: .20, bend: .4, bare: 1, snag: 1 },
  { H: 7, reach: 1.7, y0: .25, dy: .50, nb: 5, droop: 1.0, snow: .33, cur: .18, w: .46, bend: 2.6 }];

function tree(k, lod, seed) {
  const R = rng(seed), K = KIND[k], S = { p: [], n: [], q: [], I: [] }, T = { p: [], n: [], q: [], I: [] }, H = K.H, ba = R() * 6.283, bx = Math.cos(ba) * K.bend, bz = Math.sin(ba) * K.bend;
  const axis = (y) => { const t = y / H; return [bx * t * t * (K.bend > 2 ? t : 1), y - (K.bend > 2 ? .18 * H * t * t * t : 0), bz * t * t * (K.bend > 2 ? t : 1)]; }, rad = (y) => (.011 * H + .03) * (1 - y / H) ** .8 + .02;
  const grid = (G, nu, nv, f, sgn = 1) => { const v0 = G.p.length / 3, P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const e = f(i / nu, j / nv); P.push(e); }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const w = nu + 1, a = P[j * w + Math.min(nu, i + 1)], b = P[j * w + Math.max(0, i - 1)], c = P[Math.min(nv, j + 1) * w + i], d = P[Math.max(0, j - 1) * w + i], ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2]; let X = (uy * vz - uz * vy) * sgn, Y = (uz * vx - ux * vz) * sgn, Z = (ux * vy - uy * vx) * sgn; const l = Math.hypot(X, Y, Z) || 1, e = P[j * w + i]; G.p.push(e[0], e[1], e[2]); G.n.push(X / l, Y / l, Z / l); G.q.push(e[3], e[4], e[5], e[6]); } gridI(G.I, v0, nu, nv); };
  const top = K.snag ? H * .97 : H, prof = (t) => (K.snag ? .6 + .4 * R() : k == 3 || k == 4 ? Math.pow(1 - t, .72) * (1 - .15 * sm(.12, 0, t)) : Math.pow(1 - t, .85)) * (.94 + .06 * Math.sin(t * 23));
  // trunk: part = [open, height, 0 bark, -]
  { const n = [9, 6, 4][lod], m = [14, 7, 3][lod], y1 = lod == 2 ? H * .5 : top; grid(S, n, m, (u, v) => { const y = -.8 + (y1 + .8) * v, a = u * 6.2832, x = axis(Math.max(0, y)), r = rad(Math.max(0, y)) * (1 + .35 * Math.exp(-Math.max(0, y) * 2.2)) * (y > top - .01 && K.snag ? .5 : 1); return [x[0] + Math.cos(a) * r, x[1] + (y < 0 ? y : 0) + (K.snag && v == 1 ? .5 * Math.sin(a * 2 + 1) : 0), x[2] + Math.sin(a) * r, K.bare ? .8 : .35, y, 0, 0]; }, -1); }
  if (lod == 2) { // skirts
    if (!K.snag) { const m = Math.max(4, Math.round((H - K.y0) / (k == 5 ? .8 : 1.55))); for (let i = 0; i < m; i++) { const t0 = i / m, y = K.y0 + (H - K.y0) * t0, r = K.reach * prof(t0) * (.92 + .2 * R()) + .12, x = axis(y), h = (H - K.y0) / m * 1.5, dr = K.droop * r * .55 + .1, f0 = R() * 6; if (K.bare && i % 2) continue;
      grid(S, 8, 2, (u, v) => { const a = u * 6.2832, l = 1 + .20 * Math.sin(a * 3 + f0) + .13 * Math.sin(a * 5 + f0 * 2), q = v == 0 ? .10 : v < 1 ? .62 : 1; return [x[0] + Math.cos(a) * r * l * q, x[1] + h * (1 - q) * .75 - dr * q * q * l, x[2] + Math.sin(a) * r * l * q, .45 + .5 * q, q, K.bare ? .35 : .5, f0]; }, -1); } }
    return [S, T]; }
  const cr = lod == 0, up = [0, 1, 0]; let y = K.y0, a0 = R() * 6.283; const leader = K.snag ? H * .9 : H - .35;
  while (y < leader) {
    const t = (y - K.y0) / (H - K.y0), n = Math.max(3, Math.round((K.nb + (K.bare ? 0 : 2)) * (t > .8 ? .65 : 1)));
    for (let i = 0; i < n; i++) { const a = a0 + (i + (R() - .5) * .45) / n * 6.283, yy = y + (R() - .5) * K.dy * .7, X = axis(yy), L = Math.max(.12, K.reach * prof(t) * (.62 + .52 * R()) * (R() < .06 ? .5 : 1)), rise = mix(.10, .75, t * t) + (R() - .5) * .16, dro = K.droop * (1.15 - .5 * t) * (.8 + .4 * R()), W = Math.min(L * .5, K.w * .70 * L * (.75 + .5 * R()) + .09), th = K.snow * (.65 + .6 * R()) * Math.min(1, .35 + L * .6), ca = Math.cos(a), sa = Math.sin(a), s = R() * 99, open = mix(.42, 1, t) * (K.bare ? 1.4 : 1);
      const C = (u) => [ca * L * u, L * (rise * u - dro * u * u), sa * L * u], shp = (u) => Math.pow(Math.sin(Math.min(1, u * .93 + .05) * 3.1416 * .86 + .22), .75), at = (u, v, w, dy) => { const c = C(u); return [X[0] + c[0] - sa * v * w, X[1] + c[1] + dy, X[2] + c[2] + ca * v * w]; };
      // the snow: loaded where the branch is broad, lumps where twigs carry it, bare gaps near the trunk
      const nu = cr ? 7 : 3, nv = cr ? 4 : 2; if (K.snow > .04 || cr) grid(S, nu, nv, (p, q) => { const u = .10 + .92 * p, v = q * 2 - 1, lob = 1 + .34 * Math.sin(u * 13 + s + v * 1.5) * Math.abs(v) + .3 * vn(u * 4, v * 1.3 + s, s), w = W * shp(u) * lob * .97, c = Math.sqrt(Math.max(0, 1 - v * v)), e = p == 0 || p == 1 ? 0 : 1, h = th * c * (.75 + .7 * vn(u * 3.3 + s, v * 2.1, s)) * (e ? 1 : .15), P = at(u, v, w, h - .62 * w * Math.abs(v) ** 1.6 * (.6 + dro) + (e ? 0 : -.03)); return [...P, open * mix(.45, 1, u) * mix(.75, 1, c), 0, 1, (1 - c) * .8 + (e ? 0 : .2)]; }, -1);
      const fr = K.bare ? .8 : R() * .25, ao = open * .75, fu = cr ? 5 : 2, W2 = W * 1.24 + .06;
      grid(T, fu, 2, (p, q) => { const u = .02 + 1.10 * p, v = q * 2 - 1, w = W2 * shp(Math.min(1, u * .9)) ; return [...at(u, v, w, -.03 - .78 * w * Math.abs(v) ** 1.5 * (.6 + dro)), p, .5 + .5 * q, fr, ao * mix(.35, 1, u)]; }, -1);
      const cu = K.cur * (.7 + .6 * R()) * Math.min(1, .3 + L * .5); if (cu > .08) for (const o of cr ? [-.55, .1, .6] : [0]) grid(T, cr ? 4 : 2, 1, (p, q) => { const u = .10 + .92 * p, w = W * shp(u); return [...at(u, o + (q ? .12 * Math.sin(u * 9 + s) : 0), w, -.02 - .60 * w * Math.abs(o) ** 1.6 - q * cu * (.75 + .25 * Math.sin(u * 7 + s))), p * Math.min(1, L * .7) + s, .48 - .48 * q, fr, ao * mix(.4, 1, u) * mix(1, .7, q)]; }); }
    a0 += 2.4; y += K.dy * mix(1.12, .55, t) * (.6 + .8 * R()); }
  // the tip
  if (!K.snag) { const x = axis(H - .5), g = K.snow * .55 + .02; grid(S, cr ? 6 : 4, cr ? 5 : 3, (u, v) => { const a = u * 6.2832, r = v == 1 ? .004 : g * (1 - v * .7) * (1 + .3 * Math.sin(v * 9 + u * 6)); return [x[0] + Math.cos(a) * r, x[1] - .1 + .95 * v, x[2] + Math.sin(a) * r, 1, 0, K.bare ? 0 : 1, 0]; }, -1); }
  return [S, T];
}
const pack = (G) => (G.I.length ? geo({ position: [G.p, 3], normal: [G.n, 3], part: [G.q, 4] }, G.I) : null);

const V_SNOW = /*glsl*/`out vec3 P,N;out vec4 t;flat out float id;void main(){P=toWorld(position);N=qrot(iB,normal);t=part;id=iD.w;gl_Position=proj(P);}`;
const F_SNOW = /*glsl*/`in vec3 P,N;in vec4 t;flat in float id;
void main(){
  vec3 E=eyeP()-P;float d=length(E);vec3 V=E/d;vec3 n=normalize(N);bool back=dot(n,V)<-.08;if(dot(n,V)<0.)n=-n;vec3 q=P+id*41.;
  vec4 a=noid(q,1.1,d),b=noid(q,4.7,d),c=noid(q,17.,d);vec2 w=-normalize(W[10].xy);vec3 snow=vec3(.86,.885,.92),green=mix(vec3(.012,.024,.013),vec3(.030,.045,.028),b.r);
  float s=t.z,ao=sat(t.x);vec3 col;vec3 M;
  if(s<.15){ // bark
    vec4 e=noid(P*vec3(1.,.16,1.)+id*9.,11.,d);float cr=smoothstep(.40,.56,e.r);col=mix(vec3(.030,.023,.018),vec3(.135,.110,.088),cr*(.6+.8*(a.r-.2)));
    float k=smoothstep(.35,.62,dot(n.xz,w)*.62+(a.b-.5)*.9+(b.r-.5)*.6+.12+smoothstep(.5,.0,t.y)*.4);M=normalize(n+(e.gba-.5)*.7*(1.-k));col=mix(col,snow,k);
  }else if(s<.75){ // far trees: skirts of snow with shade between them
    float gap=smoothstep(.36,.58,b.r*.55+a.b*.45+(t.y-.62)*.42-(n.y-.5)*.28);if(back)gap=1.;col=mix(snow,mix(green*1.6,vec3(.20,.19,.19),smoothstep(.45,.3,s)),gap*.86);M=normalize(n+(a.gba-.5)*.9+(b.gba-.5)*.6);ao*=mix(1.,.55,gap);
  }else{
    M=normalize(n+(a.gba-.5)*.40+(b.gba-.5)*.42+(c.gba-.5)*.20);float g=smoothstep(.52,.70,t.w+(b.r-.5)*.8+(c.r-.5)*.55);col=mix(snow,green*1.5,g*.9);if(back){col=green;ao*=.5;}
  }
  gAO=ao;gWrap=.30*step(.5,s);gRim=.5;o=vec4(shade(col,P,M,V,.10,s>.75&&!back?.22:0.,vec3(0)),1);
}`;
const V_TWIG = /*glsl*/`out vec3 P,N;out vec4 t;flat out float id;void main(){P=toWorld(position);N=qrot(iB,normal);t=part;id=iD.w;gl_Position=proj(P);}`;
const F_TWIG = /*glsl*/`uniform sampler2D tT;in vec3 P,N;in vec4 t;flat in float id;
void main(){
  vec2 uv=t.xy;
#if CAST
  float l=2.;
#else
  float l=max(log2(pix(length(eyeP()-P))/.0021),0.);
#endif
  vec4 x=textureLod(tT,uv,l);float al=x.a*(1.+.35*l);if(al<.30)discard;
#if !CAST
  vec3 E=eyeP()-P;float d=length(E);vec3 V=E/d,n=facing(normalize(N),V);vec4 a=noid(P+id*31.,2.3,d);
  float f=sat(t.z+x.g*.55+(a.r-.5)*.5);vec3 col=mix(mix(vec3(.010,.021,.012),vec3(.040,.060,.030),x.r),vec3(.62,.66,.70),f*f*.85);if(t.z>.6)col=mix(col,vec3(.70,.72,.74),.55);
  gAO=sat(t.w);gWrap=.35;gRim=.35;gLift=2.;o=vec4(shade(col,P,normalize(n+(x.b-.5)*vec3(.6,.2,.6)),V,.08,.5,vec3(0)),sat((al-.42)*3.+.5));
#else
  o=vec4(1);
#endif
}`;
// one twig picture: upper half a frond seen from above (stem along u), lower half twigs hanging from its underside. r = light needle, g = frost at the tips, b = tilt, a = there
const F_BAKE = /*glsl*/`precision highp float;in vec2 uv;out vec4 o;float h1(float n){return fract(sin(n*91.345)*47453.5453);}
void add(vec2 p,vec2 a,vec2 b,float w,float sd,inout vec4 c){vec2 d=b-a;float L=length(d);d/=L;vec2 q=p-a;float t=dot(q,d),s=q.x*d.y-q.y*d.x;if(t<-.02||t>L+.02)return;float e=t/L,nl=w*(1.-.55*e)*(.8+.3*sin(t*90.+sd));float ph=fract((t-abs(s)*.75)*74.+sd),k=step(ph,.50)*step(abs(s),nl*smoothstep(L+.02,L-.03,t))+step(abs(s),.0035*(1.2-e));if(k>0.&&t>0.)c=vec4(.35+.65*abs(s)/nl*ph*2.,smoothstep(.55,1.,e)*.7+.4*smoothstep(.5,1.,abs(s)/nl),step(0.,s)*.6+.2,1);}
void main(){vec4 c=vec4(.3,.0,.5,0);
  if(uv.y>.5){vec2 p=vec2(uv.x,(uv.y-.75)*4.);p.y*=.62;for(int i=0;i<34;i++){float f=float(i),u=(f+.3)/36.,sg=mod(f,2.)<1.?1.:-1.,L=.62*pow(sin(min(1.,u*.9+.12)*3.0),.7)*(.8+.35*h1(f)),an=.95+.25*(h1(f+7.)-.5)-.35*u;vec2 a=vec2(u*.93,0.),b=a+vec2(cos(an),sin(an)*sg)*L;add(p,a,b,.052,f*3.1,c);for(int j=1;j<4;j++){float g=float(j)*.24;vec2 m=mix(a,b,g+.05);float ab=an-(mod(float(j),2.)<1.?.75:-.75);add(p,m,m+vec2(cos(ab),sin(ab)*sg)*L*.30*(1.1-g),.036,f+g*9.,c);}}add(p,vec2(0),vec2(.99,0),.05,.3,c);}
  else{vec2 p=vec2(uv.x*2.,(.5-uv.y)*2.);for(int i=-1;i<27;i++){float f=mod(float(i)+26.,26.),u=(float(i)+.5)/13.+.03*h1(f+3.),L=.45+.52*h1(f+1.);vec2 a=vec2(u,-.02),b=a+vec2((h1(f+5.)-.5)*.26,L);add(p,a,b,.055,f*2.3,c);vec2 m=mix(a,b,.35);add(p,m,m+vec2((h1(f+9.)-.5)*.35,L*.42),.042,f*1.7,c);}if(p.y<.035)c=vec4(.3,.1,.5,1);}
  o=c;}`;

// ---- logs and stumps
function log(seed, o) {
  const R = rng(seed), s = seed * 5.1, L = o.L, r = o.r, C = [0, 0, 0], st = []; for (let i = 0; i < 7; i++) { const a = -.3 + 3.7 * R(); st.push([(R() - .5) * L * .85, Math.cos(a), Math.sin(a), .25 + .5 * R()]); }
  const wood = (x, y, z) => { if (o.stump) { const q = Math.hypot(x, z), a = Math.atan2(z, x), w = r * (1 + .5 * Math.exp(-Math.max(0, y) * 5) * (1 + .4 * Math.sin(a * 5 + s))); return smax(q - w + .02 * vn(a * 6, y * 1.5, s), y - L - .10 * vn(x * 6, z * 6, s) - .12 * x, .03); }
    const w = r * (1 - .32 * (z / L + .5)), dy = y - r * .55, q = Math.hypot(x, dy), a = Math.atan2(dy, x); let d = Math.max(q - w - .035 * vn(a * 5, z * .8, s) - .015 * vn(a * 14, z * 1.5, s), Math.abs(z) - L / 2 - .12 * vn(x * 7, y * 7, s)); for (const b of st) { const t = cl((x * b[2] + dy * b[1]), 0, w + b[3]); d = smin(d, Math.hypot(x - b[2] * t, dy - b[1] * t, z - b[0]) - .045, .05); }
    if (o.root) { const e = z + L / 2; cell(a * 1.6, q * 2.2, s, C); d = smin(d, Math.max(Math.abs(e) - .16 - .1 * vn(x * 4, y * 4, s), q - .85 + .35 * sm(.0, .35, C[1] - C[0]) * sm(.3, .8, q)), .1); } return d; };
  const snow = (x, y, z) => { if (o.stump) return smax(Math.hypot(x, (y - L - .16) * 1.25, z) - r * 1.42 - .08 * vn(x * 3, s, z * 3), L - .03 - y, .12); const w = r * (1 - .32 * (z / L + .5)), t = .26 + .10 * vn(z * .9, s, 3); return smax(Math.hypot(x * 1.02, y - r * .55 - t * .75) - w * 1.04 - t * .25, Math.max(Math.abs(z) - L / 2 + .15 + .1 * vn(z, s, 1), r * .62 - y + .05 * vn(z * 2, x * 3, s)), .12); };
  const f = (x, y, z) => smin(wood(x, y, z), snow(x, y, z), .03), e = o.stump ? r * 2.2 : L / 2 + .4, u = o.stump ? r * 2.2 : 1.25; return { f, tag: (x, y, z) => (snow(x, y, z) < wood(x, y, z) ? 1 : 0), box: [-u, -.5, -e, u, (o.stump ? L + r * 2 : r * 2 + .9), e] };
}

// ---- the stream
const V_STR = /*glsl*/`out vec3 P,N;out vec4 t;void main(){P=position;N=normal;t=part;gl_Position=proj(P);}`;
const F_STR = /*glsl*/`in vec3 P,N;in vec4 t;
void main(){
  vec3 E=eyeP()-P;float d=length(E);vec3 V=E/d,n=normalize(N);vec4 a=noid(P,.42,d),b=noid(P*vec3(1.,1.,.5),1.7,d),c=noid(P,6.1,d);
  vec3 M=normalize(n+(b.gba-.5)*.30+(c.gba-.5)*.10);float edge=abs(t.x),sn=smoothstep(.50,.64,a.r*.45+edge*.55+(b.r-.5)*.4+(c.r-.5)*.14),st=t.y;
  vec3 T=-V/max(dot(V,n),.2);float k=smoothstep(.03,.0,abs(noid(P+T*.10,.8,d).b-.5+(noid(P+T*.10,3.,d).r-.5)*.12))*.7+smoothstep(.04,.0,abs(noid(P+T*.3,.6,d).r-.5))*.4,bub=smoothstep(.66,.80,noid(P+T*.16,9.,d).r)*smoothstep(.45,.62,a.b);
  vec3 ice=mix(vec3(.035,.085,.110),vec3(.30,.48,.55),sat(st*.8+(a.b-.5)*.8+k*.5+bub*.5));vec3 col=mix(ice,vec3(.86,.885,.92),sn);
  gAO=.85;gWrap=.2*sn;o=vec4(shade(col,P,M,V,mix(.82,.12,sn),0.,(1.-sn)*ambient(n)*vec3(.004,.020,.032)*.6),1);
}`;

// ---- snow that slips off a branch: clumps, and the veil of powder they leave in the air. iA = where it lets go, iB = [time, age when gone, size, speed aside], place(tau) falls with drag
const V_SLIP = /*glsl*/`uniform float uT;out vec3 P;out vec2 q;flat out float a,sd;
void main(){float t=uT-iB.x,e=iD.w,k=iB.w;vec2 w=normalize(W[10].xy);float v=mix(2.2,6.5,k),T=v/9.8,fall=v*(t-T*(1.-exp(-t/T)));vec3 r=vec3(h31(vec3(e,1.,2.)),h31(vec3(e,3.,4.)),h31(vec3(e,5.,6.)))-.5;
  P=iA.xyz+r*vec3(1.1,.5,1.1)*(1.+t*mix(.55,.25,k))-vec3(0,fall,0)+vec3(w.x,0,w.y)*t*mix(.75,.2,k);float s=iB.z*(1.+t*mix(1.5,.3,k));a=t<0.||t>iB.y?0.:smoothstep(0.,.10,t)*pow(1.-t/iB.y,1.5)*mix(.30,.8,k);sd=e;
  vec3 V=normalize(eyeP()-P),X=normalize(cross(vec3(0,1,0),V)),Y=cross(V,X);q=position.xy;P+=(X*q.x+Y*q.y)*s;gl_Position=a>0.?proj(P):vec4(2,2,2,1);}`;
const F_SLIP = /*glsl*/`in vec3 P;in vec2 q;flat in float a,sd;void main(){float r=dot(q,q);if(r>1.)discard;vec4 n=noi(vec3(q*.9+sd*19.,sd*7.),0.);float k=a*(1.-r)*(1.-r)*smoothstep(.25,.75,n.r+(1.-r)*.25);vec3 V=normalize(eyeP()-P),N=normalize(V+vec3(q,0.)*.5);
  vec3 S=sunAt(P)*shadow(P)*valley(P);float c=dot(-V,L_SUN),ph=.25+1.3*pow(sat(c*.5+.5),5.);o=vec4(haze((S*ph+ambient(vec3(0,1,0))*1.0)*.3183*.9,P),k);}`;
// ---- crystals that sink through the light: a box of them that goes with the viewer, each one flashing as it turns
const V_DUST = /*glsl*/`uniform vec4 uD;out vec2 q;flat out vec3 c;
void main(){vec3 B=vec3(15.,9.,15.),e=eyeP(),h=iA.xyz,v=vec3(W[10].x*.45,-.32,W[10].y*.45);float s=iD.w*6.283;vec3 p=h*B+v*uD.x+vec3(sin(uD.x*.7+s),sin(uD.x*.5+s*3.)*.4,cos(uD.x*.6+s*2.))*.22;p=e+mod(p-e,B)-B*.5;vec3 g=p-e;float d=length(g);
  float f=pow(.5+.5*sin(uD.x*mix(1.2,2.6,iD.w)+s*7.),14.),k=smoothstep(.7,1.8,d)*smoothstep(7.4,5.,d)*uD.y;vec3 V=-g/d;float ph=.35+3.2*pow(sat(dot(-V,L_SUN)*.5+.5),6.);
  c=k<.001?vec3(0):sunAt(p)*shadow(p)*valley(p)*(.10+f*2.4)*ph*k*.055;float r=max(.0016,pix(d)*.85);c*=sq(.0028/r)*1.6;vec3 X=normalize(cross(vec3(0,1,0),V)),Y=cross(V,X);q=position.xy;p+=(X*q.x+Y*q.y)*r*1.5;gl_Position=k<.001?vec4(2,2,2,1):proj(p);}`;
const F_DUST = /*glsl*/`in vec2 q;flat in vec3 c;void main(){float r=dot(q,q);if(r>1.)discard;o=vec4(c*(1.-r)*(1.-r)*3.,0);}`;

export function create(ctx) {
  const jobs = [], B = new Baker(ctx), tT = { value: null }, objects = [], sn = ctx.mat({ vs: V_SNOW, fs: F_SNOW, swarm: true, side: 'both', cast: true }), tw = ctx.mat({ vs: V_TWIG, fs: F_TWIG, swarm: true, side: 'both', blend: 'cut', cast: 'cut', uniforms: { tT } });
  let T; jobs.push(() => { T = B.target(1024, 1024, RGBAFormat, UnsignedByteType, { mip: 1, wrap: 1 }); tT.value = T.texture; }); const bm = B.pass(F_BAKE, {}); B.tiles(jobs, () => bm, () => T, 4, 4);
  const kinds = KIND.map((K) => ({ ball: [0, K.H * .5, 0, Math.hypot(K.H * .52, K.reach + K.bend)], a: [], b: [] }));
  for (let k = 0; k < KIND.length; k++) for (let l = 0; l < 3; l++) jobs.push(() => { const [S, N] = tree(k, l, 700 + k); kinds[k].a[l] = pack(S); kinds[k].b[l] = pack(N); });
  const crowd = new Crowd(ctx, kinds, [{ mat: sn, order: ORD.SOLID + 1, pick: (K) => K.a }, { mat: tw, order: ORD.CUT, lods: 2, pick: (K) => K.b }], [27, 85], 800);
  for (const t of TREES) { crowd.put(t.k, [t.x, ground(t.x, t.z) - .25 * t.s, t.z], quat(t.yaw, t.lx, t.lz), t.s, t.id); } crowd.build();

  // logs, stumps
  const LK = [log(3, { L: 8.5, r: .30, root: 1 }), log(4, { L: 6.2, r: .24 }), log(5, { L: .75, r: .30, stump: 1 }), log(6, { L: 1.15, r: .24, stump: 1 })].map((o, i) => { const g = [], K = { ball: [0, .5, 0, i < 2 ? 4.8 : 1.3], geo: null }; for (const h of i < 2 ? [.055, .13] : [.04, .10]) jobs.push(carve(o.f, o.box, h, (G) => { g.push(G); if (g.length == 2) K.geo = [g[0], g[1], g[1]]; }, { ao: [.08, .25, .7], deep: [.1], tag: o.tag })); return K; });
  const logs = new Stands(ctx, sn, ORD.SOLID + 1, [24, 60]); for (const l of LOGS) { const e = l.k < 2 ? 3 : .1, dx = Math.sin(l.yaw) * e, dz = Math.cos(l.yaw) * e, a = ground(l.x - dx, l.z - dz), b = ground(l.x + dx, l.z + dz), q = quat(l.yaw); const p = Math.atan2(a - b, 2 * e) / 2, x = [Math.sin(p), 0, 0, Math.cos(p)], Q = [q[3] * x[0], q[1] * x[3], -q[1] * x[0], q[3] * x[3]]; logs.put(LK[l.k], [l.x, (a + b) / 2 - .08, l.z], Q, l.s, (l.z * .37) % 1); }

  // the stream
  const sm0 = ctx.mat({ vs: V_STR, fs: F_STR, side: 'both' }), st = [];
  for (let z = STREAM.z0; z < STREAM.z1; z += 38) { const m = thing(ctx, sm0, ORD.SOLID + 1); st.push(m); objects.push(m); jobs.push(() => { const p = [], n = [], q = [], I = [], nu = 12, nv = 152, C = [0, 0, 0]; const h = (x, Z, v) => { const c = STREAM.off(Z) + mid(Z), a = Z / 2.6 + .5 * vn(x * .7, Z * .3, 1) + .16 * Math.abs(x - c), f = a - Math.floor(a), t = .20 * (f < .8 ? f / .8 * .35 : .35 + .65 * (f - .8) / .2); cell(x * .9, Z * .7, 3, C); return ground(x, Z) + (.10 + .24 * (1 - v ** 4) - t + .06 * (.5 - C[0])) * sm(1, .82, Math.abs(v)) - .10 * sm(.86, 1, Math.abs(v)); };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const Z = z + 38 * j / nv, v = i / nu * 2 - 1, w = STREAM.half(Z) * sm(STREAM.z0, STREAM.z0 + 6, Z) * sm(STREAM.z1, STREAM.z1 - 6, Z) + .05, x = mid(Z) + STREAM.off(Z) + v * w, y = h(x, Z, v), e = .08, gx = (h(x + e, Z, cl(v + e / w, -1, 1)) - y) / e, gz = (h(x, Z + e, v) - y) / e, l = Math.hypot(gx, 1, gz); p.push(x, y, Z); n.push(-gx / l, 1 / l, -gz / l); const a = Z / 2.6 + .16 * Math.abs(x - mid(Z) - STREAM.off(Z)); q.push(v, sm(.75, .95, a - Math.floor(a)), 0, 0); }
    gridI(I, 0, nu, nv); m.geometry = geo({ position: [p, 3], normal: [n, 3], part: [q, 4] }, I, m.geometry); cull(ctx, m, ...ballOf(m)); }); }

  // snow slips off a branch: just before he comes by, to one side and a little above him
  const quad = geo({ position: [[-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3] }, [0, 1, 2, 0, 2, 3]), uT = { value: 0 }, uD = { value: new Float32Array(4) };
  const swarm = (n, mat, order, fill) => { const A = [0, 1, 2, 3].map(() => new Float32Array(n * 4)); fill(A); const g = new IG(); g.setIndex(quad.index); g.setAttribute('position', quad.attributes.position); A.forEach((a, i) => g.setAttribute('iA iB iC iD'.split(' ')[i], new IA(a, 4))); g.instanceCount = n; g.boundingSphere = ctx.empty().boundingSphere; const m = ctx.mesh(g, mat, order); objects.push(m); return m; };
  const R = rng(4711), SL = []; const slip = swarm(9 * 46, ctx.mat({ vs: V_SLIP, fs: F_SLIP, blend: 'mix', swarm: true, uniforms: { uT } }), ORD.MIX, (A) => { const near = TREES.filter((t) => t.k < 5 && t.s > .6); let n = 0; for (const [s, side] of [[884, 1], [921, -1], [962, 1], [1003, -1], [1044, 1], [1088, -1], [1125, 1], [1164, -1], [1201, 1]]) { let b = null, bd = 1e9; for (const t of near) { const o = (t.x - mid(t.z)) * side, e = Math.abs(t.z - s) * .5 + Math.abs(o - 6.5) * 2; if (o > 3 && e < bd) { bd = e; b = t; } }
      const K = KIND[b.k], h = (3.4 + 2.6 * R()) * 1, r = K.reach * (1 - h / K.H / b.s) * b.s * .7, x = b.x - side * r, y = ground(b.x, b.z) + h, t0 = when(b.z) - 2.1; SL.push([b.x, b.z, t0]); for (let i = 0; i < 46; i++, n++) { const k = i < 14 ? 1 : 0; A[0].set([x, y, b.z - .6, 1], n * 4); A[1].set([t0 + (k ? .5 * R() : .9 * R()), k ? 1.6 : 4.5 + 2 * R(), k ? .05 + .10 * R() : .28 + .30 * R(), k ? .5 + .5 * R() : .25 * R()], n * 4); A[3][n * 4 + 3] = R(); } } });
  const dust = swarm(2600, ctx.mat({ vs: V_DUST, fs: F_DUST, blend: 'add', swarm: true, uniforms: { uD } }), ORD.ADD, (A) => { for (let i = 0; i < 2600; i++) { A[0].set([R(), R(), R(), 1], i * 4); A[3][i * 4 + 3] = R(); } });

  return { objects: [...objects, ...logs.objects, ...crowd.objects], jobs, update(dt, t, c) { const T = ctx.water.age, z = c[2]; crowd.update(c); logs.update(c); uT.value = T; slip.visible = T > 78 && T < 118; uD.value[0] = T; uD.value[1] = Math.max(sm(812, 900, z) * sm(1330, 1240, z), .45 * sm(1560, 1640, z), .30 * sm(60, 0, z)); dust.visible = uD.value[1] > 0; } };
}
