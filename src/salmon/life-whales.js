// The whales of the inlet: resident orcas, modelled here, and humpbacks, whose body and skin are borrowed from ocean/giants.js and learn to open their mouths.
//
// Orca: males of the northern residents 6.5 to 7.5 m with a back fin to 1.8 m, females 5.5 to 6.2 m with a low curved one (Ford, Ellis and Balcomb, Killer Whales; field guides).
//   Outline and the pattern (eye patch, saddle, white chin, belly and the lobe that climbs the flank) by eye after side photographs: estimates.
//   ids: 0 body, 1 tall fin of a bull, 6 curved fin of a cow, 2 flukes, 3/4 flippers, 5 eye.  iD = 1 bull 0 cow, height of the water, mouth 0..1, seed
// Humpback: lower jaw and throat are turned and blown up in the vertex shader; an inner skin (palate, tongue side, baleen) is made from the borrowed body.
//   The mouth opens to about 80 degrees in a lunge (Goldbogen et al. 2006, 2007 for fin and humpback whales; angles here by eye).  iD = mouth 0..1.3 rad, height of the water, throat 0..1, seed (.25 adult, 1.25 other)
import { BufferGeometry, BufferAttribute } from 'three';
import { create as giants } from '../ocean/giants.js';
import { rng } from '../ocean/core.js';
import { loft, fin, ball, sheet, curve, mirror, merge, n } from '../ocean/mesh.js';
import { GLSL_LIFE } from './life-kit.js';

export const OL = 7.2, HL = 14;
const g2 = (x, w) => Math.exp(-x * x / (w * w)), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function orca(k) {
  const L = OL, z = (s) => (.5 - s) * L, P = [], K = (r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4] || 2, r[5] ?? .5];
  P.push(loft({ len: L, to: .975, seg: [n(84, k, 16), n(40, k, 10)], nose: .02, tail: .02, crowd: .22, id: 0, keys: [[0, .018, -.004, -.034], [.012, .030, .010, -.043], [.035, .045, .028, -.053], [.07, .061, .050, -.066, 2.1], [.11, .074, .068, -.079, 2.1], [.16, .086, .084, -.092, 2.1], [.24, .099, .101, -.106, 2.1],
    [.34, .106, .112, -.115, 2.1], [.44, .103, .113, -.113, 2], [.54, .089, .101, -.099, 2], [.64, .069, .082, -.079, 1.9], [.73, .049, .062, -.058, 1.8], [.81, .031, .046, -.040, 1.6], [.88, .018, .033, -.027, 1.5], [.935, .0105, .021, -.016, 1.6], [.975, .005, .008, -.006, 2]].map(K),
    disp: (s, a) => { const y = Math.sin(a); return L * (-.0026 * g2(y + .06 - s * 2.2, .07) * sm(.004, .015, s) * (1 - sm(.075, .095, s)) - .0040 * g2((s - .098) / .006, 1) * g2(y - .97, .10) + .0022 * g2((s - .108) / .02, 1) * g2(y - .16, .16)); } }));
  const F = (id, lead, trail, thick) => P.push(fin({ id, len: L, thick: thick * L, tip: .3, seg: [n(20, k, 6), n(8, k, 3)], flex: 1, at: .47, lead: lead.map((p) => [0, p[0] * L, z(p[1])]), trail: trail.map((p) => [0, p[0] * L, z(p[1])]) }));
  F(1, [[.080, .385], [.135, .412], [.200, .436], [.270, .456], [.325, .470], [.352, .482]], [[.080, .530], [.135, .516], [.200, .508], [.270, .502], [.325, .497], [.351, .490]], .024);
  F(6, [[.080, .390], [.130, .425], [.170, .458], [.197, .490], [.206, .514]], [[.080, .525], [.120, .507], [.158, .506], [.188, .514], [.2055, .521]], .022);
  const fl = fin({ id: 2, len: L, thick: .024 * L, tip: .25, seg: [n(20, k, 5), n(8, k, 3)], flex: 1, lead: [[0, 0, z(.905)], [.035 * L, 0, z(.922)], [.080 * L, 0, z(.948)], [.118 * L, 0, z(.980)], [.137 * L, 0, z(1.006)]], trail: [[0, 0, z(.980)], [.028 * L, 0, z(.994)], [.072 * L, 0, z(.994)], [.112 * L, 0, z(1.002)], [.1365 * L, 0, z(1.011)]] }); P.push(fl, mirror(fl));
  const pc = fin({ id: 3, len: L, at: .24, thick: .030 * L, tip: .4, seg: [n(18, k, 5), n(8, k, 3)], flex: 1, lead: [[.045 * L, 0, z(.198)], [.090 * L, 0, z(.205)], [.135 * L, 0, z(.222)], [.172 * L, 0, z(.250)], [.190 * L, 0, z(.285)]], trail: [[.045 * L, 0, z(.275)], [.085 * L, 0, z(.292)], [.125 * L, 0, z(.310)], [.160 * L, 0, z(.318)], [.186 * L, 0, z(.302)]] }); P.push(pc, mirror(pc, 4));
  if (k > .3) { const e = ball({ r: .034, sub: 1, id: 5, at: [.0655 * L, .006 * L, z(.100)], squash: [.6, .7, 1], s: .100 }); P.push(e, mirror(e)); }
  return merge(P);
}
const V_ORCA = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p/LO;vec4 pt=part;
  if(id==1&&iD.x<.5||id==6&&iD.x>.5)p=vec3(0,0,p.z);
  if(id==1)p.x+=.10*LO*part.w*part.w*(iC.z*.6+.10*sin(iD.w*9.));
  if(id==1||id==6)pt.w=0.;
  if(id==3||id==4){float s=id==3?1.:-1.;float k=mix(.80,1.12,iD.x);vec3 r=vec3(s*.070,-.062,.262)*LO;p=r+(p-vec3(r.x,0.,r.z))*k;M.y=p.y/LO;
    float w=sin(uTime*1.3+iD.w*40.)*.08;hinge(p,n,r,vec3(0,1,0),s*(.22+.15*part.w));hinge(p,n,r,vec3(0,0,1),s*(-.62+w-iC.z*s*.5));}
  swimUp(p,n,pt,LO,iC,CETACEA,1.25,.2);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const F_ORCA = GLSL_LIFE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){
  gTop=t.y;vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float s=q.x,y=M.y,an=q.y,D=distance(P,uC.xyz),px=pix(D)/LO,g=.86,tl=0.,sd=M.x>0.?1.:-1.;
  vec4 a=noid(M*LO+t.w*3.,.35,D),b=noid(M*LO+t.w*5.,2.6,D),f=noid(M*LO+t.w*5.,14.,D);
  vec3 blk=mix(vec3(.010,.012,.016),vec3(.026,.030,.036),b.r),wh=mix(vec3(.70,.70,.66),vec3(.82,.82,.79),b.g)*mix(1.,vec3(.96,.93,.84),.5);float w=.0016+px,j=(a.r-.5)*.012+(b.r-.5)*.003,white=0.;c=blk;
  if(id==0){
    // eye patch: a long oval behind and above the eye
    vec2 e=vec2(s-.150-.004*sd*(t.w-.5),y-.0235+.10*(s-.15));e.x/=e.x<0.?.036:.046;e.y/=.0165+.004*smoothstep(-1.,1.,e.x);float ep=length(e);white=max(white,smoothstep(1.+w*60.,1.-w*60.,ep));
    // chin and throat up to the lips, the chest between the flippers, a narrow band, then the lobe that climbs the flank behind the back fin
    float lip=-.0115-.095*s,ch=mix(lip,-.050,smoothstep(.075,.17,s));ch=mix(ch,-.070,smoothstep(.17,.235,s));ch=mix(ch,-.098,smoothstep(.25,.36,s));
    float lobe=mix(-.105,.012,smoothstep(.555,.675,s))-.060*smoothstep(.665,.735,s);float bot=mix(-.2,.0,smoothstep(.64,.70,s))-.020;
    float belly=max(ch*step(s,.5)-.3*step(.5,s),mix(-.100,-.082,smoothstep(.45,.56,s))-.3*step(s,.45));belly-=.12*smoothstep(.70,.78,s);
    white=max(white,smoothstep(w,-w,y-belly-j*.5));
    float lb=smoothstep(w,-w,y-lobe-j)*smoothstep(-w,w,y-bot+.055*smoothstep(.66,.60,s))*smoothstep(.555,.575,s)*smoothstep(.745,.735,s);white=max(white,lb*smoothstep(.0,.02,abs(M.x)));
    // the saddle: a grey cape on both sides behind the fin, every whale's own
    vec2 u=vec2((s-.565-.045*(an-.8)+.012*sd*(t.w-.4))/.066,(an-.86)/.38);float sa=smoothstep(1.05,.70,length(u)+(a.g-.5)*.25)*smoothstep(.20,.5,an);
    c=mix(blk,vec3(.215,.225,.235)*(.75+.5*b.b),sa*.85);
    float ml=y-lip;gAO=1.-.75*smoothstep(.0022+px,.0006,abs(ml))*smoothstep(.085,.075,s)*smoothstep(.002,.01,s);
    float bh=smoothstep(.010,.005,length(vec2(M.x,(s-.098)*1.8)))*step(0.,y);gAO*=1.-.8*bh;
    c=mix(c,wh*(.62+.38*smoothstep(-.6,.6,N.y)),white);
  }else if(id==5){c=vec3(.004);g=1.2;}
  else if(id==2){float und=smoothstep(.12,-.12,dot(N,qz(vec3(0))));white=0.;c=blk;}
  if(id==2){float x=abs(M.x)/.137,u=smoothstep(.2,-.2,N.y);c=mix(blk,wh*.8,u*smoothstep(.93,.80,q.y)*smoothstep(.02,.12,q.y)*smoothstep(1.,.86,x)*smoothstep(.0,.06,x));tl=.05;}
  if(id==1)c=blk*(1.+.6*smoothstep(.4,.7,a.g));
  c*=.86+.28*f.g;n=nrm(n+(vec3(b.r,b.b,b.g)-.5)*.05);
  // fine pale scratches on old skin
  float ln=1.-smoothstep(.0,.012+px*18.,abs(noid(vec3(M.x*.3,M.y*2.,M.z*.4)*LO+t.w*7.,.8,D).b-.5));c=mix(c,c*.7+vec3(.045),ln*.30*smoothstep(.45,.7,a.b)*(1.-white));
  if(P.y>gTop+.02)g=1.05; // wet and in the air: like polished stone
  float nv=1.-sat(dot(n,V));vec3 em=mirrorOf(P,reflect(-V,n))*(.03+.35*nv*nv*nv*nv)*(P.y<gTop?1.:.0);gRim=1.2;gCau=1.35;o=vec4(shade(c,P,n,V,g,tl,em),1);
}`;
export const orcaSwarm = (ctx, N, jobs) => { const s = ctx.swarm({ n: N, radius: 4, dist: [30, 90], mat: ctx.mat({ vs: V_ORCA, fs: F_ORCA.replace('float und=smoothstep(.12,-.12,dot(N,qz(vec3(0))));white=0.;c=blk;', 'c=blk;'), swarm: true, cast: true, defs: `#define LO ${OL.toFixed(2)}` }) }); s.A.fill(0); const G = []; for (const k of [1, .5, .2]) jobs.push(() => { G.push(orca(k)); }); jobs.push(() => s.setGeo(G)); return s; };

// ---- humpback
const GAPE = /*glsl*/`
// J = opening of the mouth in rad, E = throat filled 0..1. y = q.y of the body: below 0 the lower jaw. Fades out behind the corner of the mouth
void gape(inout vec3 p,inout vec3 n,float s,float y,float J,float E){
  float f=smoothstep(.275,.20,s);vec3 h=vec3(0.,-.036*14.,(.5-.240)*14.);
  float pr=smoothstep(.0,.16,s)*smoothstep(.60,.34,s)*smoothstep(-.02,-.45,y);p.y-=1.15*E*pr;p.x*=1.+.32*E*pr;p.x*=1.+.16*min(J,1.)*f*smoothstep(.0,.10,s)*step(y,-.012);
  if(J>.001&&f>0.){float a=(y<-.012?J*.86:-J*.14)*f;hinge(p,n,h,vec3(1,0,0),a);}
}
`;
const V_MAW = GAPE + /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p;gape(p,n,part.x,id==9?-1.:1.,iD.x,iD.z);if(iD.x<.02)p=vec3(0,0,3);vec4 pt=part;pt.w=0.;swimUp(p,n,pt,14.,iC,CETACEA,1.35,.2);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const F_MAW = GLSL_LIFE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){gTop=t.y;vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);int id=partId(q);float D=distance(P,uC.xyz),s=q.x,g=.7;vec4 a=noid(M,1.6,D),b=noid(M,7.,D);vec3 c;
  if(id==11){ // baleen: dark plates side by side, frayed and paler at the hanging edge
    float u=M.z*26.,k=1.-smoothstep(.2,.7,pix(D)*26.),r=.5+.5*sin(u*6.2832);if(q.y>.90+.10*b.r)discard;c=mix(vec3(.050,.048,.046),vec3(.24,.21,.16),smoothstep(.45,1.,q.y+(b.g-.5)*.4))*mix(1.,.45+.75*r,k);n=nrm(n+vec3(0,0,cos(u*6.2832)*.5*k));g=.4;gAO=.45+.55*q.y;}
  else{c=mix(vec3(.30,.15,.13),vec3(.42,.24,.20),a.r)*(.75+.5*b.r);if(id==9)c=mix(c,vec3(.20,.13,.125),smoothstep(.3,.7,a.g));gAO=mix(1.,.10,smoothstep(.12,.30,s))*(id==10?.7:1.);}
  o=vec4(shade(c,P,n,V,g,.05,vec3(0)),1);}`;
function maw(body) { // inner skin from the borrowed body: part.x, part.y and positions of its fine model
  const P = body.getAttribute('position').array, Q = body.getAttribute('part'), I = body.index.array, q = Q.array, K = 1 / 32767, p = [], qq = [], idx = [], map = new Map();
  const N = body.getAttribute('normal').array, put = (v) => { let r = map.get(v); if (r != null) return r; r = p.length / 3; map.set(v, r); const s = q[v * 4] * K, y = q[v * 4 + 1] * K, f = 1 - sm(.24, .325, s), i = .055 / 127; let x = P[v * 3] - N[v * 4] * i, yy = P[v * 3 + 1] - N[v * 4 + 1] * i; const z = P[v * 3 + 2] - N[v * 4 + 2] * i;
    if (y >= 0) yy = -.03 * 14 + (yy + .03 * 14) * (.55 + .3 * (1 - f)); x *= f; yy = -.045 * 14 + (yy + .045 * 14) * f; p.push(x, yy, z); qq.push(s, y, y < 0 ? 9 : 10, 0); return r; };
  for (let k = 0; k < I.length; k += 3) { const v = [I[k], I[k + 1], I[k + 2]]; if (v.some((i) => q[i * 4 + 2] != 0 || q[i * 4] * K > .33)) continue; const s = v.map((i) => q[i * 4 + 1] * K < -.0126); if (s[0] != s[1] || s[1] != s[2]) { if (v.every((i) => q[i * 4] * K < .25)) continue; } idx.push(put(v[0]), put(v[2]), put(v[1])); }
  const lip = curve([[0, .014, -.016], [.02, .025, -.015], [.06, .038, -.013], [.11, .049, -.015], [.16, .058, -.022], [.195, .067, -.034], [.225, .076, -.043]]), h = curve([[.02, .06], [.05, .22], [.10, .44], [.16, .62], [.20, .56], [.225, .30]]), o = [], u = [];
  const bal = sheet(40, 5, false, (a, b) => { const s = .02 + .205 * a; lip(s, o); h(s, u); return [(o[0] - .010 * b) * HL * .95, o[1] * HL + .03 - u[0] * b, (.5 - s) * HL, s, b, 0]; }, 11), pack = [{ p, q: qq, i: idx }, bal, mirror(bal)];
  return merge(pack);
}
export function humpback(ctx, N, jobs) { // the borrowed animal: giants.js sets up its own scene with a make-believe context, which is never shown
  const got = [], rnd = rng(77), fake = { dive: 1, seed: 1, quality: 1, rnd, range: (a, b) => a + (b - a) * rnd(), shy: 0, ground: null, surf: 8, nSolids: 0, solids: new Float32Array(1024), addSolid() { fake.nSolids++; }, water: { sun: new Float32Array(3), uniforms: {} }, empty: () => ({}), mat: (o) => ({ ...o }), mesh: () => ({ material: {}, geometry: {} }),
    swarm(o) { const m = o.n, s = { o, objects: [], A: new Float32Array(m * 4), Q: new Float32Array(m * 4), C: new Float32Array(m * 4), D: new Float32Array(m * 4), setGeo(g) { s.geo = g; }, commit() {} }; got.push(s); return s; } };
  const g = giants(fake); jobs.push(...g.jobs); const s = got.find((x) => x.o.radius == 8.6), m = s.o.mat;
  const vs = m.vs.replace('void main(){', 'flat out vec4 wD;' + GAPE + 'void main(){wD=iD;').replace('vec4 pt=part;if(id>5)pt.w=0.;', 'if(id==0||id==5||id==6||id==7||id==8)gape(p,n,part.x,id==5||id==6?1.:part.y,iD.x,iD.z);vec4 pt=part;if(id>5)pt.w=0.;');
  const i = m.fs.lastIndexOf('void main(){'), fs = m.fs.slice(0, i).replace(/\bwUp\b/g, 'kUp') + 'flat in vec4 wD;vec3 kUp=vec3(0);\nvoid main(){gTop=wD.y;kUp=P.y<gTop?wUp:vec3(.10,.13,.17);if(partId(q)==0&&wD.x>.02&&q.x<.236&&q.y>-.0245&&q.y<-.0008)discard;' + m.fs.slice(i + 12).replace(/\bwUp\b/g, 'kUp').replace(/t\.rgb/g, 'vec3(1)');
  const sw = ctx.swarm({ n: N, radius: 9, dist: [70, 160], mat: ctx.mat({ ...m, vs, fs, cast: true }) }), mw = ctx.swarm({ n: N, radius: 9, dist: [200], mat: ctx.mat({ vs: V_MAW, fs: F_MAW, side: 'both', swarm: true }) }); sw.A.fill(0); mw.A.fill(0);
  sw.G = m.uniforms.G.value; jobs.push(() => sw.setGeo(s.geo)); jobs.push(() => mw.setGeo([maw(s.geo[0])]));
  // flippers: how far they hang, sweep, twist, bend; look, blink. Three sets, chosen by iD.w * 2
  for (const k of [0, 4, 8]) { sw.G.set([-.55, .35, .1, .25], k * 4); sw.G.set([-.55, .35, .1, .25], k * 4 + 4); sw.G.set([.6, -.2, .7, .9], k * 4 + 8); }
  return { objects: [...sw.objects, ...mw.objects], body: sw, commit(cam) { mw.A.set(sw.A); for (let i = 0; i < N; i++) if (sw.D[i * 4] < .03) mw.A[i * 4 + 3] = 0; mw.Q.set(sw.Q); mw.C.set(sw.C); mw.D.set(sw.D); sw.commit(cam); mw.commit(cam); } };
}
